#!/usr/bin/env python3
"""web-resim.py — TKP.09.12.26-04:26.1797
09.12.2026 (Abdullah onayı): Ürünün resmini weicon.com.tr'den ürün numarasıyla bulur ve
resimler/web/ABAS_BERTA_urun-adi.webp olarak kaydeder; resimler/indeks.json'a w alanını yazar.
Sitede hiçbir şey değiştirilmez; sayfalar yalnız okunur.

Kullanım: python3 -I web-resim.py urunler.json [sonuc.json]
  urunler.json: [{abas, berta, ad}, ...] (yalnız bu ürünler aranır)
Doğrulama: ürün sayfası, aranan ürün numarasını (Berta / ABAS) içermiyorsa resim ALINMAZ;
böylece yanlış ürünün resmi klasöre girmez.
"""
import json, os, re, sys, time, html, urllib.request, urllib.parse, io
from PIL import Image, ImageStat

URUNLER = sys.argv[1]
SONUC = sys.argv[2] if len(sys.argv) > 2 else "web-gecici/sonuc.json"
KOK = "resimler"
SITE = "https://www.weicon.com.tr"
GECICI = "web-gecici"
TARAYICI = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"
os.makedirs(GECICI, exist_ok=True)
os.makedirs(f"{KOK}/web", exist_ok=True)
ornek = [0]
ardisik_hata = [0]   # art arda alınamayan sayfa sayısı (site erişimi kesilirse erken dur)
BASLA = time.time()
SURE_SN = int(os.environ.get("SURE_DK", "70")) * 60   # bu süre dolunca bulunanlar kaydedilip durulur
SINIR = int(os.environ.get("SINIR", "0") or 0)          # 0 = hepsi

def slug(s):
    s = str(s).replace("İ", "I").replace("ı", "i")
    for a, b in zip("ŞşĞğÜüÖöÇç", "SsGgUuOoCc"):
        s = s.replace(a, b)
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")[:60].strip("-")

def al(url, ikili=False):
    hata = None
    for deneme in range(2):
        try:
            url = urllib.parse.quote(url, safe=":/?&=%#+,;@~!$'()*")   # resim adlarında boşluk olabiliyor
            req = urllib.request.Request(url, headers={"User-Agent": TARAYICI, "Accept-Language": "tr-TR,tr;q=0.9"})
            with urllib.request.urlopen(req, timeout=20) as r:
                veri = r.read()
                ardisik_hata[0] = 0
                return (veri if ikili else veri.decode("utf-8", "replace")), r.geturl()
        except Exception as e:
            hata = e
            time.sleep(2)
    ardisik_hata[0] += 1
    print(f"  alınamadı: {url} ({hata})")
    return None, url

def ornekle(ad, metin):
    # ilk birkaç sayfa, sayfa yapısı değişirse incelemek için saklanır
    if ornek[0] < 6 and metin:
        ornek[0] += 1
        open(f"{GECICI}/ornek-{ornek[0]}-{ad}.html", "w", encoding="utf-8").write(metin)

def urun_sayfasi_mi(metin):
    return bool(re.search(r'og:type"\s+content="product|itemprop="sku"|product-detail-ordernumber', metin))

def aday_linkler(metin):
    l = []
    for m in re.finditer(r'<a\b[^>]*>', metin):
        a = m.group(0)
        if not re.search(r'class="[^"]*(product-image-link|product-name)', a):
            continue
        h = re.search(r'href="([^"]+)"', a)
        if h:
            u = html.unescape(h.group(1))
            if u.startswith("/"):
                u = SITE + u
            if u.startswith(SITE) and u not in l:
                l.append(u)
    return l[:4]

def resim_adresi(metin):
    for d in (r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', r'<meta[^>]+content="([^"]+)"[^>]+property="og:image"',
              r'<img[^>]+class="[^"]*gallery-slider-image[^"]*"[^>]+src="([^"]+)"', r'<img[^>]+src="([^"]+)"[^>]+class="[^"]*gallery-slider-image'):
        m = re.search(d, metin)
        if m:
            u = html.unescape(m.group(1))
            return SITE + u if u.startswith("/") else u
    return None

def sku_listesi(metin):
    l = re.findall(r'itemprop="sku"[^>]*content="([^"]+)"', metin) + re.findall(r'content="([^"]+)"[^>]*itemprop="sku"', metin)
    l += re.findall(r'(?:itemprop="sku"|product-detail-ordernumber)[^>]*>\s*([^<]+?)\s*<', metin)
    return {re.sub(r"\D", "", x) for x in l if re.sub(r"\D", "", x)}

def numara_var(metin, numaralar):
    duz = re.sub(r"[\s.\-]", "", re.sub(r"<[^>]+>", " ", metin))
    return any(n and n in duz for n in numaralar)

def bul(u):
    b = str(u.get("berta") or "").strip()
    taban = b.split("-")[0]
    numaralar = [x for x in {re.sub(r"\D", "", b), re.sub(r"\D", "", taban), re.sub(r"\D", "", str(u.get("abas") or ""))} if len(x) >= 6]
    for q in [x for x in dict.fromkeys([taban, b, str(u.get("abas") or "")]) if x]:
        metin, son = al(f"{SITE}/search?search={urllib.parse.quote(q)}")
        if not metin:
            continue
        ornekle("arama", metin)
        sayfalar = [(metin, son)] if urun_sayfasi_mi(metin) else []
        for link in ([] if sayfalar else aday_linkler(metin)):
            d, s2 = al(link)
            time.sleep(0.3)
            if d:
                ornekle("urun", d)
                sayfalar.append((d, s2))
        # 1) sayfanın kendi ürün numarası (sku) eşleşiyorsa kesin
        for d, s2 in sayfalar:
            if sku_listesi(d) & set(numaralar):
                r = resim_adresi(d)
                if r:
                    return r, s2
        # 2) numara yalnız sayfa metninde geçiyorsa (boy seçenekli ürünler) yalnız kontrollü
        #    çalışmada kabul edilir; gece main'e doğrudan yazan çalışmada (SIKI=1) alınmaz
        if os.environ.get("SIKI") != "1":
            for d, s2 in sayfalar:
                if numara_var(d, numaralar):
                    r = resim_adresi(d)
                    if r:
                        return r, s2
        time.sleep(0.4)
    return None, None

def resmi_kaydet(url, hedef):
    veri, _ = al(url, ikili=True)
    if not veri:
        return False
    try:
        im = Image.open(io.BytesIO(veri))
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            zemin = Image.new("RGB", im.size, "white")
            zemin.paste(im, (0, 0), im)
            im = zemin
        im = im.convert("RGB")
        if min(im.size) < 60 or ImageStat.Stat(im.convert("L").resize((48, 48))).stddev[0] < 8:
            return False
        im.thumbnail((480, 480))
        im.save(hedef, "WEBP", quality=74, method=6)
        return True
    except Exception as e:
        print(f"  resim açılamadı: {url} ({e})")
        return False

def main():
    urunler = json.load(open(URUNLER, encoding="utf-8"))
    ind_yol = f"{KOK}/indeks.json"
    ind = json.load(open(ind_yol, encoding="utf-8")) if os.path.exists(ind_yol) else {"surum": 1, "urunler": {}}
    ur = ind.setdefault("urunler", {})
    bulunan, bulunamayan, yeni = [], [], []
    if SINIR:
        urunler = urunler[:SINIR]
    print(f"{len(urunler)} ürün aranacak")
    # bağlantı denemesi: site hiç açılmıyorsa saatlerce beklemeden dur
    deneme, son = al(f"{SITE}/search?search=10150020")
    print(f"Bağlantı denemesi: {'açıldı, ' + str(len(deneme)) + ' karakter, ' + son if deneme else 'AÇILMADI'}")
    if deneme:
        ornekle("baglanti", deneme)
    else:
        json.dump({"bulunan": [], "bulunamayan": [], "hata": "site açılmadı"}, open(SONUC, "w", encoding="utf-8"))
        Image.new("RGB", (10, 10), "white").save(f"{GECICI}/kontrol.png")
        sys.exit(0)
    def kaydet_indeks():
        json.dump(ind, open(ind_yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # 6 paralel kol: site yorulmasın diye her kol istekler arasında kısa bekler
    import concurrent.futures, threading
    kilit = threading.Lock()
    def isle(iu):
        i, u = iu
        abas = str(u.get("abas") or "").strip()
        if not abas or time.time() - BASLA > SURE_SN or ardisik_hata[0] >= 15:
            return i, u, abas, None, False
        r, sayfa = bul(u)
        ad = f"web/{abas}_{slug(u.get('berta') or '')}_{slug(u.get('ad') or '')}.webp"
        ok = bool(r) and resmi_kaydet(r, f"{KOK}/{ad}")
        return i, u, abas, ad, ok
    atlanan = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as h:
        for n, (i, u, abas, ad, ok) in enumerate(h.map(isle, enumerate(urunler, 1)), 1):
            if ad is None:
                if abas: atlanan += 1
                continue
            with kilit:
                if ok:
                    eski = (ur.get(abas) or {}).get("w")
                    if eski and eski != ad and os.path.exists(f"{KOK}/{eski}"):
                        os.remove(f"{KOK}/{eski}")
                    k = ur.setdefault(abas, {"ad": u.get("ad"), "b": u.get("berta")})
                    k["w"] = ad
                    bulunan.append(abas); yeni.append(ad)
                    print(f"[{i}] {abas} {u.get('ad')}: bulundu")
                else:
                    bulunamayan.append(abas)
                    print(f"[{i}] {abas} {u.get('ad')}: bulunamadı")
                if n % 25 == 0:
                    kaydet_indeks()
    if atlanan:
        print(f"Süre doldu ya da site yanıt vermedi: {atlanan} ürün aranmadı, sonraki çalıştırmada aranır")
    kaydet_indeks()
    json.dump({"bulunan": bulunan, "bulunamayan": bulunamayan}, open(SONUC, "w", encoding="utf-8"))
    print(f"Web resmi bulunan: {len(bulunan)} / {len(urunler)}")
    # kontrol sayfası
    W = 160
    sat = (len(yeni) + 9) // 10
    k = Image.new("RGB", (W * 10, W * max(1, sat)), "white")
    for i, ad in enumerate(yeni):
        t = Image.open(f"{KOK}/{ad}"); t.thumbnail((W - 4, W - 4))
        k.paste(t, ((i % 10) * W + 2, (i // 10) * W + 2))
    k.save(f"{GECICI}/kontrol.png")
    with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as f:
        f.write(f"Web resmi bulunan: {len(bulunan)} / {len(urunler)}\n")

main()
