#!/usr/bin/env python3
"""tds-resim.py — TKP.09.12.26-04:26.1797
09.12.2026 (Abdullah onayı): TDS PDF'lerinin ilk sayfasındaki ürün fotoğrafını çıkarıp
resimler/tds/ABAS_BERTA_urun-adi.webp olarak kaydeder ve resimler/indeks.json'a yazar
(t = resim yolu, ti = TDS belge no). Sitede hiçbir şey değiştirilmez; PDF'ler yalnız okunur
ve kaydedilmez.

Kullanım: python3 tds-resim.py eslesme.json tds-listesi.json
  eslesme.json: tds-eslestir.js çıktısı [{abas, berta, ad, ti}, ...]
Seçim kuralı: sayfa 1'deki resimlerden, belgelerin çoğunda tekrar eden (logo, şerit, simge)
olanlar atılır; kalanlardan en büyük alanlı ve makul en/boy oranlı olan ürün fotoğrafı sayılır.
Saydamlık maskesi (smask) varsa resim beyaz zemine oturtulur.
"""
import json, os, re, subprocess, sys, time, hashlib, glob, urllib.request, collections
from PIL import Image, ImageStat

ESLESME, TDS = sys.argv[1], sys.argv[2]
KOK = "resimler"
TARAYICI = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"
GECICI = "tds-gecici"

def slug(s):
    s = str(s).replace("İ", "I").replace("ı", "i")
    for a, b in zip("ŞşĞğÜüÖöÇç", "SsGgUuOoCc"):
        s = s.replace(a, b)
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")[:60].strip("-")

def indir(ti, sablon):
    yol = f"{GECICI}/{ti}.pdf"
    if os.path.exists(yol) and os.path.getsize(yol) > 1000:
        return yol
    url = sablon.replace("{id}", str(ti))
    for deneme in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": TARAYICI})
            with urllib.request.urlopen(req, timeout=60) as r, open(yol, "wb") as f:
                f.write(r.read())
            if open(yol, "rb").read(4) == b"%PDF":
                return yol
        except Exception as e:
            print(f"  {ti}: indirme hatası ({e}), tekrar…")
        time.sleep(3)
    return None

def sayfa1_resimleri(pdf, ti):
    """[(dosya, en, boy, tur, no)] — pdfimages -list + -png ile sayfa 1."""
    hedef = f"{GECICI}/r{ti}"
    for f in glob.glob(hedef + "-*"):
        os.remove(f)
    subprocess.run(["pdfimages", "-f", "1", "-l", "1", "-png", "-p", pdf, hedef], check=False,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    liste = subprocess.run(["pdfimages", "-f", "1", "-l", "1", "-list", pdf], capture_output=True, text=True).stdout.splitlines()[2:]
    dosyalar = sorted(glob.glob(hedef + "-*.png"))
    sonuc = []
    for satir, dosya in zip(liste, dosyalar):
        p = satir.split()
        if len(p) < 5:
            continue
        sonuc.append({"dosya": dosya, "no": int(p[1]), "tur": p[2], "en": int(p[3]), "boy": int(p[4])})
    return sonuc

def ozet(dosya):
    im = Image.open(dosya).convert("L").resize((24, 24))
    return hashlib.md5(im.tobytes()).hexdigest()

def main():
    es = json.load(open(ESLESME, encoding="utf-8"))
    tds = json.load(open(TDS, encoding="utf-8"))
    os.makedirs(GECICI, exist_ok=True)
    os.makedirs(f"{KOK}/tds", exist_ok=True)
    belgeler = sorted({e["ti"] for e in es})
    print(f"{len(belgeler)} TDS belgesi işlenecek")
    adaylar = {}
    for i, ti in enumerate(belgeler, 1):
        pdf = indir(ti, tds["pdf"])
        if not pdf:
            print(f"[{i}] {ti}: indirilemedi")
            continue
        r = sayfa1_resimleri(pdf, ti)
        for x in r:
            x["ozet"] = ozet(x["dosya"]) if x["tur"] != "smask" else None
        adaylar[ti] = r
        time.sleep(1)
    # Belgelerin çoğunda tekrar eden resimler (logo, simge, şerit) ürün fotoğrafı değildir
    sayac = collections.Counter(x["ozet"] for r in adaylar.values() for x in r if x["ozet"])
    secilen = {}
    for ti, r in adaylar.items():
        maskeler = {x["no"]: x for x in r if x["tur"] == "smask"}
        iyi = []
        for j, x in enumerate(r):
            if x["tur"] != "image" or sayac[x["ozet"]] > 3:
                continue
            oran = x["en"] / max(1, x["boy"])
            if x["en"] * x["boy"] < 120 * 120 or oran > 3.2 or oran < 0.25:
                continue
            g = Image.open(x["dosya"]).convert("L").resize((48, 48))
            if ImageStat.Stat(g).stddev[0] < 10:
                continue
            iyi.append((x["en"] * x["boy"], j, x))
        if not iyi:
            print(f"{ti}: uygun resim yok")
            continue
        _, j, x = max(iyi)
        im = Image.open(x["dosya"]).convert("RGB")
        # pdfimages smask'ı resmin hemen ardından yazar
        if j + 1 < len(r) and r[j + 1]["tur"] == "smask":
            m = Image.open(r[j + 1]["dosya"]).convert("L").resize(im.size)
            zemin = Image.new("RGB", im.size, "white")
            zemin.paste(im, (0, 0), m)
            im = zemin
        im.thumbnail((480, 480))
        secilen[ti] = im
    print(f"Resim çıkan belge: {len(secilen)} / {len(belgeler)}")
    # indeks
    ind_yol = f"{KOK}/indeks.json"
    ind = json.load(open(ind_yol, encoding="utf-8")) if os.path.exists(ind_yol) else {"surum": 1, "urunler": {}}
    ur = ind.setdefault("urunler", {})
    for f in glob.glob(f"{KOK}/tds/*.webp"):
        os.remove(f)
    for k in ur.values():
        k.pop("t", None); k.pop("ti", None)
    adet = 0
    for e in es:
        im = secilen.get(e["ti"])
        if im is None:
            continue
        ad = f"tds/{e['abas']}_{slug(e['berta'])}_{slug(e['ad'])}.webp"
        im.save(f"{KOK}/{ad}", "WEBP", quality=74, method=6)
        k = ur.setdefault(e["abas"], {"ad": e["ad"], "b": e["berta"]})
        k["t"] = ad; k["ti"] = e["ti"]
        adet += 1
    # resmi kalmayan kayıtları temizle
    for a in [a for a, k in ur.items() if not k.get("k") and not k.get("t") and not k.get("w")]:
        del ur[a]
    json.dump(ind, open(ind_yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"TDS resmi kaydedilen ürün: {adet}")
    # kontrol sayfası (iş akışı çıktısı olarak indirilir)
    tum = list(secilen.items())
    W = 160
    sat = (len(tum) + 9) // 10
    k = Image.new("RGB", (W * 10, W * max(1, sat)), "white")
    for i, (ti, im) in enumerate(tum):
        t = im.copy(); t.thumbnail((W - 4, W - 4))
        k.paste(t, ((i % 10) * W + 2, (i // 10) * W + 2))
    k.save(f"{GECICI}/kontrol.png")

main()
