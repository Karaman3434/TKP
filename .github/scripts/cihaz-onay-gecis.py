#!/usr/bin/env python3
"""cihaz-onay-gecis.py — İSTİSNASIZ CİHAZ ONAYI: temizlik / kurtarma (Abdullah onayı).

Onay CİHAZ + HESAP için cihazOnaylari/{uid}/{cihazId} altında tutulur.
Tek seferlik geçiş 23.12.2026'da yapıldı (1898) ve kaldırıldı: tekrar çalışsa temizlenen
eski yönetici cihazlarını geri eklerdi. İşlemler (ISLEM):
  • temizlik-deneme (varsayılan): HİÇBİR ŞEY SİLMEZ, yalnız sayar.
  • temizlik: geçişle onaylanmış yönetici cihazlarından son TEMIZLIK_GUN gün içinde görülmeyenleri
    siler. Elle (panelden) onaylananlara ve en son kullanılan yönetici cihazına asla dokunmaz.
    Silinen cihaz tekrar girerse yönetici onayı ister.
  • kurtarma: CIHAZ_KODU'ndaki cihaz yönetici hesabı için onaylanır (tüm yönetici cihazları kaybolursa).
Kayıtlarda kişisel bilgi olduğundan GitHub günlüğüne yalnız SAYILAR yazılır.
"""
import os, json, time, re, urllib.request, urllib.parse
import google.auth, google.auth.transport.requests

DB = "https://weicon-asist-default-rtdb.europe-west1.firebasedatabase.app"
TEMIZLIK_GUN = 7
kimlik, _ = google.auth.default(scopes=[
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email"])
kimlik.refresh(google.auth.transport.requests.Request())

def istek(yol, yontem="GET", veri=None):
    url = DB + "/" + urllib.parse.quote(yol) + ".json"
    govde = None if veri is None else json.dumps(veri).encode("utf-8")
    r = urllib.request.Request(url, data=govde, method=yontem,
        headers={"Authorization": "Bearer " + kimlik.token, "Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=60) as y:
        return json.loads(y.read().decode("utf-8") or "null")

ISLEM = (os.environ.get("ISLEM") or "temizlik-deneme").strip()
if ISLEM not in ("temizlik-deneme", "temizlik", "kurtarma"):
    print("::error::Geçersiz işlem: temizlik-deneme, temizlik veya kurtarma olmalı.")
    raise SystemExit(1)
kisitli = istek("kisitliKullanicilar") or {}
cihazlar = istek("cihazlar") or {}
onaylar = istek("cihazOnaylari") or {}
if not isinstance(cihazlar, dict): cihazlar = {}
if not isinstance(onaylar, dict): onaylar = {}
simdi = int(time.time() * 1000)
g = {}

def gorulme(cid):
    c = cihazlar.get(cid)
    return int(c.get("sonGorulme") or 0) if isinstance(c, dict) else 0

yonetici_uidler = [u for u in onaylar if u not in kisitli and isinstance(onaylar[u], dict)]

if ISLEM == "kurtarma":
    kod = os.environ.get("CIHAZ_KODU", "").strip()
    if not re.match(r"^c[0-9a-z]{6,24}$", kod):
        print("::error::Cihaz kodu geçersiz (c ile başlayan harf/rakam olmalı).")
        raise SystemExit(1)
    if not yonetici_uidler:
        print("::error::Yönetici hesabı bulunamadı; kurtarma yapılamadı.")
        raise SystemExit(1)
    uid = max(yonetici_uidler, key=lambda u: max([gorulme(c) for c in onaylar[u]] or [0]))
    c = cihazlar.get(kod) if isinstance(cihazlar.get(kod), dict) else {}
    g["cihazOnaylari/%s/%s/durum" % (uid, kod)] = "onayli"
    g["cihazOnaylari/%s/%s/onayTarihi" % (uid, kod)] = simdi
    g["cihazOnaylari/%s/%s/onaylayanCihaz" % (uid, kod)] = "Kurtarma"
    g["cihazOnaylari/%s/%s/istek" % (uid, kod)] = int((onaylar[uid].get(kod) or {}).get("istek") or simdi)
    g["cihazOnaylari/%s/%s/hesap" % (uid, kod)] = "Ana hesap"
    if c.get("ad"): g["cihazOnaylari/%s/%s/cihazAdi" % (uid, kod)] = str(c["ad"])[:60]
    istek("", "PATCH", g)
    print("::notice::Kurtarma: 1 cihaz yönetici hesabı için onaylandı.")
    raise SystemExit(0)

esik = simdi - TEMIZLIK_GUN * 86400 * 1000
say = {"toplam": 0, "elle": 0, "yakin": 0, "korunan_son": 0, "silinecek": 0}
for uid in yonetici_uidler:
    kayitlar = {cid: k for cid, k in onaylar[uid].items() if isinstance(k, dict) and k.get("durum") == "onayli"}
    if not kayitlar: continue
    en_son = max(kayitlar, key=gorulme)
    for cid, k in kayitlar.items():
        say["toplam"] += 1
        if not str(k.get("onaylayanCihaz") or "").startswith("Geçiş"):
            say["elle"] += 1
        elif cid == en_son:
            say["korunan_son"] += 1
        elif gorulme(cid) >= esik:
            say["yakin"] += 1
        else:
            say["silinecek"] += 1
            g["cihazOnaylari/%s/%s" % (uid, cid)] = None

kalan = say["toplam"] - say["silinecek"]
if ISLEM == "temizlik" and g:
    istek("", "PATCH", g)
    print("::notice::Temizlik YAPILDI: %d eski yönetici onayı silindi, %d onay kaldı (son %d günde kullanılan %d, elle onaylanan %d, en son cihaz %d)."
          % (say["silinecek"], kalan, TEMIZLIK_GUN, say["yakin"], say["elle"], say["korunan_son"]))
else:
    print("::notice::Temizlik %s: toplam %d yönetici onayı · silinecek %d · kalacak %d (son %d günde kullanılan %d, elle onaylanan %d, en son cihaz %d)."
          % ("DENEMESİ (hiçbir şey silinmedi)" if ISLEM == "temizlik-deneme" else "(silinecek kayıt yok)",
             say["toplam"], say["silinecek"], kalan, TEMIZLIK_GUN, say["yakin"], say["elle"], say["korunan_son"]))
