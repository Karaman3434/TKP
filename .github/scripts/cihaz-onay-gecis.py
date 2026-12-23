#!/usr/bin/env python3
"""cihaz-onay-gecis.py — İSTİSNASIZ CİHAZ ONAYI geçişi / kurtarma (23.12.2026, Abdullah onayı).

Yeni kuralda onay CİHAZ + HESAP için cihazOnaylari/{uid}/{cihazId} altında tutulur. Bu betik:
  1) GEÇİŞ (her çalıştırmada, yalnız EKSİK kayıtları ekler — var olana dokunmaz):
     • Çalışan (kısıtlı) hesap: cihazlar'da onayDurumu "onayli", engelli değil ve son giriş hesabı
       o kullanıcı olan cihaz → o hesap için onaylı.
     • Yönetici hesabı (kısıtlı olmayan): son giriş yapanı yönetici olan, engelli olmayan ve son
       GUN_SINIRI gün içinde görülmüş cihaz → yönetici için onaylı (bugün kullandığın cihazlar kilitlenmesin).
  2) KURTARMA (isteğe bağlı CIHAZ_KODU): onay ekranında görünen "Cihaz kodu" yönetici hesabı için
     onaylanır (tüm yönetici cihazları kaybolursa).
Kayıtlarda kişisel bilgi olduğundan GitHub günlüğüne yalnız SAYILAR yazılır.
"""
import os, json, time, re, urllib.request, urllib.parse
import google.auth, google.auth.transport.requests

DB = "https://weicon-asist-default-rtdb.europe-west1.firebasedatabase.app"
GUN_SINIRI = 60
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

kisitli = istek("kisitliKullanicilar") or {}
cihazlar = istek("cihazlar") or {}
onaylar = istek("cihazOnaylari") or {}
simdi = int(time.time() * 1000)
esik = simdi - GUN_SINIRI * 86400 * 1000
g = {}
say = {"calisan": 0, "yonetici": 0, "kurtarma": 0}

def var_mi(uid, cid):
    return isinstance(onaylar.get(uid), dict) and cid in onaylar[uid]

def ekle(uid, cid, c, tur):
    if var_mi(uid, cid) or ("cihazOnaylari/%s/%s" % (uid, cid)) in g:
        return
    g["cihazOnaylari/%s/%s" % (uid, cid)] = {
        "durum": "onayli", "istek": int(c.get("ilkGorulme") or c.get("sonGorulme") or simdi),
        "onayTarihi": simdi, "onaylayanCihaz": "Geçiş (" + tur + ")",
        "cihazAdi": str(c.get("ad") or "")[:60],
        "hesap": "Yönetici" if tur in ("yonetici", "kurtarma") else str(c.get("sonGirisHesabi") or "")[:60]}
    say[tur] += 1

yonetici_son = {}
for cid, c in (cihazlar.items() if isinstance(cihazlar, dict) else []):
    if not isinstance(c, dict) or c.get("engelli") is True:
        continue
    for uid in {c.get("sonGirisHesabiUid"), c.get("sonKullaniciUid")} - {None, ""}:
        if uid in kisitli:
            if c.get("onayDurumu") == "onayli" and c.get("sonGirisHesabiUid", uid) == uid:
                ekle(uid, cid, c, "calisan")
        else:
            gor = int(c.get("sonGorulme") or 0)
            if gor >= esik:
                ekle(uid, cid, c, "yonetici")
            if gor > yonetici_son.get(uid, 0):
                yonetici_son[uid] = gor

kod = os.environ.get("CIHAZ_KODU", "").strip()
if kod:
    if not re.match(r"^c[0-9a-z]{6,24}$", kod):
        print("::error::Cihaz kodu geçersiz (c ile başlayan harf/rakam olmalı).")
        raise SystemExit(1)
    if not yonetici_son:
        print("::error::Yönetici hesabı bulunamadı; kurtarma yapılamadı.")
        raise SystemExit(1)
    uid = max(yonetici_son, key=yonetici_son.get)
    c = cihazlar.get(kod) if isinstance(cihazlar.get(kod), dict) else {}
    if var_mi(uid, kod) and (onaylar[uid][kod] or {}).get("durum") != "onayli":
        g["cihazOnaylari/%s/%s/durum" % (uid, kod)] = "onayli"
        g["cihazOnaylari/%s/%s/onayTarihi" % (uid, kod)] = simdi
        say["kurtarma"] += 1
    else:
        ekle(uid, kod, c, "kurtarma")

if g:
    istek("", "PATCH", g)
print("::notice::Cihaz onayı geçişi: çalışan cihazı %d, yönetici cihazı %d, kurtarma %d kayıt eklendi (var olanlara dokunulmadı)."
      % (say["calisan"], say["yonetici"], say["kurtarma"]))
