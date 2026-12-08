#!/usr/bin/env python3
"""firebase-tani.py — Firebase'i YALNIZ OKUYAN tanılama (hiçbir şey yazmaz/silmez).

Hizmet hesabıyla (google-github-actions/auth ile kurulan kimlik) şunları sayar ve
GitHub "notice" notu olarak yazar (ürün/müşteri içeriği yazılmaz, yalnız sayılar):
  • urunler/       : kayıt sayısı, "urun" alanı olan kayıt sayısı, alan adları
  • ekstraUrunler/ : kayıt sayısı
  • hatalar/       : kayıt sayısı ve en sık tekrar eden mesajlar (ilk 80 harf)
"""
import json, collections, urllib.request
import google.auth, google.auth.transport.requests

DB = "https://weicon-asist-default-rtdb.europe-west1.firebasedatabase.app"
kimlik, _ = google.auth.default(scopes=[
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email"])
kimlik.refresh(google.auth.transport.requests.Request())

def oku(yol, shallow=False):
    url = DB + "/" + yol + ".json" + ("?shallow=true" if shallow else "")
    istek = urllib.request.Request(url, headers={"Authorization": "Bearer " + kimlik.token})
    with urllib.request.urlopen(istek, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))

def kayitlar(v):
    if isinstance(v, list): return [x for x in v if x is not None]
    if isinstance(v, dict): return list(v.values())
    return []

def notu(metin):
    print("::notice::" + metin.replace("\n", " "))

kok = oku("", shallow=True) or {}
notu("Kök anahtarlar: " + ", ".join(sorted(kok.keys())))

u = kayitlar(oku("urunler"))
alanlar = collections.Counter(k for x in u if isinstance(x, dict) for k in x.keys())
notu("urunler/: %d kayıt, 'urun' alanı olan: %d" % (len(u), sum(1 for x in u if isinstance(x, dict) and x.get("urun"))))
notu("urunler/ alan adları: " + ", ".join("%s(%d)" % kv for kv in alanlar.most_common(12)))

e = kayitlar(oku("ekstraUrunler"))
notu("ekstraUrunler/: %d kayıt" % len(e))

h = kayitlar(oku("hatalar"))
notu("hatalar/: %d kayıt" % len(h))
sayac = collections.Counter(str(x.get("mesaj", ""))[:80] for x in h if isinstance(x, dict))
for m, n in sayac.most_common(15):
    notu("hata %3d× %s" % (n, m))
