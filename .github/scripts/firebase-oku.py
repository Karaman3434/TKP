#!/usr/bin/env python3
"""firebase-oku.py — Firebase'i YALNIZ OKUR (yalnız GET isteği; yazmaz, silmez).

YOL ortam değişkenindeki bölümü okur, sonucu GitHub "notice" notları olarak yazar.
  • Ürün / hata bölümleri (urunler, ekstraUrunler, hatalar, kökteki sayısal kayıtlar,
    kur, surum): yapı + içerik (kısaltılmış JSON). ARA verilirse ürünlerde süzer.
  • Diğer bölümler (müşteriler, maaş, arşiv vb.): yalnız kayıt sayısı ve alan adları.
"""
import os, re, json, collections, urllib.request, urllib.parse
import google.auth, google.auth.transport.requests

DB = "https://weicon-asist-default-rtdb.europe-west1.firebasedatabase.app"
ICERIK_ACIK = ("urunler", "ekstraUrunler", "hatalar", "kur", "surum")
NOT_SINIRI = 3500   # bir notun en fazla uzunluğu (GitHub sınırı 4 KB)
NOT_ADEDI = 9       # bir adımda gösterilen not sayısı sınırı (10) içinde kal

kimlik, _ = google.auth.default(scopes=[
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email"])
kimlik.refresh(google.auth.transport.requests.Request())

def oku(yol, shallow=False):
    url = DB + "/" + urllib.parse.quote(yol) + ".json" + ("?shallow=true" if shallow else "")
    istek = urllib.request.Request(url, method="GET", headers={"Authorization": "Bearer " + kimlik.token})
    with urllib.request.urlopen(istek, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))

notlar = []
def notu(m): notlar.append(m.replace("\n", " "))

yol = os.environ.get("YOL", "").strip().strip("/")
ara = os.environ.get("ARA", "").strip().lower()
bas = yol.split("/")[0] if yol else ""
icerikAcik = bas in ICERIK_ACIK or bas.isdigit()

def cocuklar(v):
    if isinstance(v, dict): return list(v.items())
    if isinstance(v, list): return [(str(i), x) for i, x in enumerate(v) if x is not None]
    return []

if not yol:
    kok = oku("", shallow=True) or {}
    say = sum(1 for k in kok if k.isdigit())
    notu("Kök: %d sayısal anahtar; adlı anahtarlar: %s" % (say, ", ".join(sorted(k for k in kok if not k.isdigit()))))
else:
    v = oku(yol)
    if v is None:
        notu("'%s': kayıt yok (boş)." % yol)
    elif not isinstance(v, (dict, list)):
        notu("'%s' = %s" % (yol, json.dumps(v, ensure_ascii=False) if icerikAcik else "(değer; kişisel bölüm, gösterilmez)"))
    else:
        c = cocuklar(v)
        alan = collections.Counter(a for _, x in c if isinstance(x, dict) for a in x)
        notu("'%s': %d alt kayıt. Alan adları: %s" % (yol, len(c), ", ".join("%s(%d)" % kv for kv in alan.most_common(20)) or "-"))
        if icerikAcik:
            if ara:
                c = [(k, x) for k, x in c if ara in json.dumps(x, ensure_ascii=False).lower()]
                notu("'%s' araması: %d eşleşme" % (ara, len(c)))
            metin = json.dumps(dict(c), ensure_ascii=False)
            for i in range(0, len(metin), NOT_SINIRI):
                notu(metin[i:i + NOT_SINIRI])
        else:
            notu("Kişisel bölüm: içerik gösterilmez (yalnız sayı ve alan adları).")

if len(notlar) > NOT_ADEDI:
    kalan = len(notlar) - (NOT_ADEDI - 1)
    notlar = notlar[:NOT_ADEDI - 1] + ["… %d not daha var; daha dar bir yol ya da 'ara' kullanın." % kalan]
for m in notlar:
    print("::notice::" + m)
