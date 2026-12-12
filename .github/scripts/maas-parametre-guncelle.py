#!/usr/bin/env python3
"""
maas-parametre-guncelle.py — Yeni yılın ücretli gelir vergisi dilimlerini ve
brüt asgari ücretini Resmî Gazete'den okur; maas-hesaplama-data.js içindeki
YIL_PARAMETRELERI tablosuna eklenecek bloğu üretir.

Kullanım:
  python3 maas-parametre-guncelle.py --yil 2027            # bul + dosyayı güncelle
  python3 maas-parametre-guncelle.py --yil 2026 --test     # bul + tablodaki 2026 ile karşılaştır
Çıktı (GITHUB_OUTPUT varsa oraya da): durum=eklendi|zaten-var|bulunamadi|supheli|test-ok|test-hata

Asla kendisi main'e yazmaz; dosyayı değiştirir, iş akışı PR açar ve
kullanıcı "Main'e al" demeden canlıya çıkmaz.
"""
import argparse, datetime, html, json, os, re, sys, urllib.request, urllib.error
from urllib.parse import urljoin

KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATA = os.path.join(KOK, "maas-hesaplama-data.js")
RG = "https://www.resmigazete.gov.tr/eskiler/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; TKP-maas-parametre/1.0)"}


def cikti(**kv):
    for k, v in kv.items():
        print(f"{k}={v}")
    yol = os.environ.get("GITHUB_OUTPUT")
    if yol:
        with open(yol, "a", encoding="utf-8") as f:
            for k, v in kv.items():
                if "\n" in str(v):
                    f.write(f"{k}<<SON\n{v}\nSON\n")
                else:
                    f.write(f"{k}={v}\n")


class Erisilemedi(Exception):
    pass


AG_HATASI = [0]


def getir(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=15) as r:
            ham = r.read()
        AG_HATASI[0] = 0
    except urllib.error.HTTPError as e:      # 404 vb.: sayfa yok, site çalışıyor
        AG_HATASI[0] = 0
        return None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        AG_HATASI[0] += 1
        print(f"  ağ hatası ({AG_HATASI[0]}): {url} -> {e}", flush=True)
        if AG_HATASI[0] >= 4:
            raise Erisilemedi(str(e))
        return None
    for kod in ("utf-8", "cp1254", "iso-8859-9"):
        try:
            return ham.decode(kod)
        except UnicodeDecodeError:
            pass
    return ham.decode("utf-8", "ignore")


TR = str.maketrans("İIıŞşĞğÜüÖöÇç", "iiissgguuoocc")


def sade(s):
    """Etiketsiz, küçük harf, Türkçe karaktersiz, tek boşluklu metin."""
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s)
    s = re.sub(r"(?s)<[^>]+>", " ", s)
    s = html.unescape(s).replace("\xa0", " ")
    s = s.replace("’", "'").replace("‘", "'").replace("`", "'")
    s = s.translate(TR).lower()
    return re.sub(r"\s+", " ", s)


def sayi(t):
    """'1.500.000' -> 1500000 ; '33.030,00' -> 33030.0"""
    t = t.strip()
    if "," in t:
        tam, kus = t.split(",", 1)
        return float(tam.replace(".", "") + "." + kus)
    return int(t.replace(".", ""))


# ---------------------------------------------------------------- ayrıştırıcılar
def dilimleri_ayikla(m):
    """Gelir Vergisi Genel Tebliği metninden ÜCRETLİ tarifesini çıkarır."""
    bas = m.find("'ye kadar")
    if bas < 0:
        return None
    blok = m[max(0, bas - 40): bas + 2500]
    ilk = re.search(r"([\d.]+) tl'ye kadar\s*%\s*(\d+)", blok)
    if not ilk:
        return None
    dilimler = [{"ust": sayi(ilk.group(1)), "oran": int(ilk.group(2)) / 100}]
    kalan = blok[ilk.end():]
    # Sonraki satırlar: "A TL'nin B TL'si için C TL, (ücret gelirlerinde A2 TL'nin ...), fazlası %R"
    for satir in re.finditer(r"(.*?)fazlasi\s*%\s*(\d+)", kalan):
        govde, oran = satir.group(1), int(satir.group(2)) / 100
        if "fazlasinin" in govde:
            dilimler.append({"ust": None, "oran": oran})
            break
        ucret = re.search(r"ucret gelirlerinde ([\d.]+) tl'nin", govde)
        genel = re.search(r"([\d.]+) tl'nin", govde)
        if not genel:
            return None
        dilimler.append({"ust": sayi((ucret or genel).group(1)), "oran": oran})
    return dilimler if len(dilimler) >= 4 and dilimler[-1]["ust"] is None else None


def asgari_ayikla(m):
    """Asgari Ücret Tespit Komisyonu Kararı metninden aylık BRÜT tutarı çıkarır."""
    for kalip in (r"aylik (?:brut )?(?:asgari ucret(?:i)? )?([\d.]+,\d{2}) (?:turk lirasi|tl)",
                  r"aylik[^.%]{0,80}?([\d.]+,\d{2}) (?:turk lirasi|tl)"):
        b = re.search(kalip, m)
        if b:
            return sayi(b.group(1))
    return None


# ---------------------------------------------------------------- Resmî Gazete tarama
def tara(yil):
    bas = datetime.date(yil - 1, 11, 15)
    son = min(datetime.date.today(), datetime.date(yil, 1, 31))
    gv, au, kaynak = None, None, {}
    gun = son
    while gun >= bas and (gv is None or au is None):   # en yeniden geriye
        print(f"tarih {gun}", flush=True)
        for ek in ("", "M1", "M2", "M3"):
            url = f"{RG}{gun:%Y}/{gun:%m}/{gun:%Y%m%d}{ek}.htm"
            sayfa = getir(url)
            if not sayfa:
                if ek:
                    break
                continue
            for href, metin in re.findall(r'(?is)<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', sayfa):
                ad = sade(metin)
                hedef = urljoin(url, href)
                if gv is None and "gelir vergisi genel tebligi" in ad:
                    belge = getir(hedef)
                    d = dilimleri_ayikla(sade(belge)) if belge else None
                    if d:
                        gv, kaynak["gv"] = d, hedef
                if au is None and "asgari ucret tespit komisyonu" in ad:
                    belge = getir(hedef)
                    a = asgari_ayikla(sade(belge)) if belge else None
                    if a:
                        au, kaynak["au"] = a, hedef
        gun -= datetime.timedelta(days=1)
    return gv, au, kaynak


# ---------------------------------------------------------------- tablo
def tablodan(yil, js):
    b = re.search(rf"\n    {yil}: \{{(.*?)\n    \}}", js, re.S)
    if not b:
        return None
    g = b.group(1)
    au = float(re.search(r"asgariUcretBrut:\s*([\d.]+)", g).group(1))
    d = [{"ust": None if u == "Infinity" else int(u), "oran": float(o)}
         for u, o in re.findall(r"ust:\s*(Infinity|\d+),\s*oran:\s*([\d.]+)", g)]
    return au, d


def mantikli_mi(gv, au, onceki):
    sorun = []
    ustler = [x["ust"] for x in gv[:-1]]
    if any(b <= a for a, b in zip(ustler, ustler[1:])):
        sorun.append("dilim sınırları artan sırada değil")
    oranlar = [x["oran"] for x in gv]
    if any(b <= a for a, b in zip(oranlar, oranlar[1:])):
        sorun.append("oranlar artan sırada değil")
    if onceki:
        p_au, p_d = onceki
        if not (p_au < au <= p_au * 2):
            sorun.append(f"asgari ücret önceki yıla göre mantıksız ({p_au} -> {au})")
        if len(p_d) == len(gv):
            for x, y in zip(p_d[:-1], gv[:-1]):
                if not (x["ust"] <= y["ust"] <= x["ust"] * 2.5):
                    sorun.append(f"dilim sınırı mantıksız ({x['ust']} -> {y['ust']})")
            if [x["oran"] for x in p_d] != oranlar:
                sorun.append("vergi oranları önceki yıldan farklı (kontrol et)")
        else:
            sorun.append("dilim sayısı önceki yıldan farklı")
    return sorun


def blok_yaz(yil, gv, au, kaynak):
    satirlar = []
    for i, x in enumerate(gv):
        ust = "Infinity" if x["ust"] is None else str(x["ust"])
        satirlar.append(f"        {{ust: {ust + ',':<15}oran: {x['oran']:.2f}}}" + ("," if i < len(gv) - 1 else ""))
    return (f"    {yil}: {{\n"
            f"      asgariUcretBrut: {au:.2f}, // {yil} brüt asgari ücret — otomatik: {kaynak.get('au', '?')}\n"
            f"      // Ücretliler için {yil} kümülatif yıllık matrah dilimleri — otomatik: {kaynak.get('gv', '?')}\n"
            f"      dilimler: [\n" + "\n".join(satirlar) + "\n      ]\n    }")


def surum_guncelle(yil, au, gv):
    sk = os.path.join(KOK, "surum-kaydi.json")
    d = json.load(open(sk, encoding="utf-8"))
    no = int(d["current"]["version"].rsplit(".", 1)[1]) + 1
    simdi = datetime.datetime.utcnow() + datetime.timedelta(hours=3)
    v = f"TKP.{simdi:%d.%m.%y-%H:%M}.{no:04d}"
    for kok, _, dosyalar in os.walk(KOK):
        if "/.git" in kok:
            continue
        for ad in dosyalar:
            if ad.endswith((".html", ".js")):
                p = os.path.join(kok, ad)
                s = open(p, encoding="utf-8").read()
                y = re.sub(r"maas-hesaplama-data\.js\?v=[^\"' )]+", f"maas-hesaplama-data.js?v={v}", s)
                if y != s:
                    open(p, "w", encoding="utf-8").write(y)
    sinirlar = " / ".join(f"{x['ust']:,}".replace(",", ".") for x in gv[:-1])
    e = {"id": v, "timestamp": int(simdi.timestamp() * 1000) - 3 * 3600 * 1000,
         "dateTime": f"{simdi:%d.%m.%Y %H:%M}",
         "title": f"{yil} maaş parametreleri (otomatik)",
         "summary": f"{yil} brüt asgari ücret {au:,.2f} TL; ücretli gelir vergisi dilim sınırları {sinirlar} TL. Resmî Gazete'den otomatik okundu, kullanıcı onayıyla alındı.",
         "changedFiles": ["maas-hesaplama-data.js"]}
    d["history"].insert(0, e)
    d["current"] = dict(e, version=v, date=e["dateTime"], deploymentStatus="Kayıtlı")
    open(sk, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
    return v


def main():
    ap = argparse.ArgumentParser()
    bugun = datetime.date.today()
    ap.add_argument("--yil", type=int, default=bugun.year + 1 if bugun.month == 12 else bugun.year)
    ap.add_argument("--test", action="store_true")
    a = ap.parse_args()
    js = open(DATA, encoding="utf-8").read()

    if not a.test and tablodan(a.yil, js):
        return cikti(durum="zaten-var", yil=a.yil)

    try:
        gv, au, kaynak = tara(a.yil)
    except Erisilemedi as e:
        print("Resmî Gazete'ye erişilemedi:", e)
        cikti(durum="bulunamadi", yil=a.yil, eksik="Resmî Gazete sitesine erişilemedi")
        sys.exit(1 if a.test else 0)
    print("Bulunan dilimler:", gv)
    print("Bulunan asgari ücret:", au)
    print("Kaynaklar:", kaynak)

    if a.test:
        beklenen = tablodan(a.yil, js)
        ok = beklenen and gv and au and abs(beklenen[0] - au) < 0.01 and \
            [(x["ust"], round(x["oran"], 2)) for x in beklenen[1]] == [(x["ust"], round(x["oran"], 2)) for x in gv]
        cikti(durum="test-ok" if ok else "test-hata", yil=a.yil)
        sys.exit(0 if ok else 1)

    if not gv or not au:
        eksik = ", ".join(n for n, v in (("gelir vergisi dilimleri", gv), ("brüt asgari ücret", au)) if not v)
        return cikti(durum="bulunamadi", yil=a.yil, eksik=eksik)

    onceki = tablodan(a.yil - 1, js)
    sorun = mantikli_mi(gv, au, onceki)
    if any("kontrol et" not in s for s in sorun):
        return cikti(durum="supheli", yil=a.yil, sorun="; ".join(sorun))

    blok = blok_yaz(a.yil, gv, au, kaynak)
    yeni = js.replace("\n    }\n  };\n  function parametreAl", "\n    },\n" + blok + "\n  };\n  function parametreAl", 1)
    if yeni == js:
        return cikti(durum="supheli", yil=a.yil, sorun="tablo yapısı tanınmadı")
    open(DATA, "w", encoding="utf-8").write(yeni)
    v = surum_guncelle(a.yil, au, gv)
    ozet = (f"| | {a.yil} | {a.yil - 1} |\n|---|---|---|\n"
            f"| Brüt asgari ücret | {au:,.2f} TL | {onceki[0]:,.2f} TL |\n" if onceki else "")
    if onceki:
        for i, (x, y) in enumerate(zip(gv, onceki[1])):
            f = lambda u: "üstü" if u is None else f"{u:,} TL".replace(",", ".")
            ozet += f"| {i + 1}. dilim (%{round(x['oran'] * 100)}) | {f(x['ust'])} | {f(y['ust'])} |\n"
    cikti(durum="eklendi", yil=a.yil, surum=v, uyari="; ".join(sorun),
          kaynak_gv=kaynak.get("gv", ""), kaynak_au=kaynak.get("au", ""), ozet=ozet)


if __name__ == "__main__":
    main()
