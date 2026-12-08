#!/usr/bin/env python3
"""resim-istek.py — TKP.09.12.26-02:01.1794
09.12.2026 (Abdullah onayı): Cihazda resmi olmayan ürüne dokunulunca uygulama Firebase'e
resimIstek/<ABAS> = {b, ad, z} yazar. Gece çalışan iş bu istekleri okur, web resmini arar,
sonra yalnız resimIstek bölümünü günceller (başka hiçbir bölüme dokunmaz).

  python3 resim-istek.py oku cikti.json        → istekleri ürün listesine çevirir
  python3 resim-istek.py temizle sonuc.json    → bulunanları siler, bulunamayanların deneme sayısını artırır
  python3 resim-istek.py hepsi cikti.json      → web resmi olmayan TÜM ürünler (ürün listesi dosyasından)
"""
import json, sys, os, urllib.request, urllib.parse

DB = "https://weicon-asist-default-rtdb.europe-west1.firebasedatabase.app"
BOLUM = "resimIstek"
EN_COK_DENEME = 3

def token():
    import google.auth, google.auth.transport.requests
    k, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/firebase.database",
                                       "https://www.googleapis.com/auth/userinfo.email"])
    k.refresh(google.auth.transport.requests.Request())
    return k.token

def istek(yontem, yol, veri=None, tk=None):
    url = DB + "/" + urllib.parse.quote(yol) + ".json"
    govde = None if veri is None else json.dumps(veri).encode("utf-8")
    r = urllib.request.Request(url, data=govde, method=yontem,
                               headers={"Authorization": "Bearer " + tk, "Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=60) as c:
        return json.loads(c.read().decode("utf-8") or "null")

islem, dosya = sys.argv[1], sys.argv[2]
if islem == "hepsi":
    ind = json.load(open("resimler/indeks.json", encoding="utf-8")).get("urunler", {})
    l = [{"abas": str(u["abas"]).strip(), "berta": str(u.get("berta") or "").strip(), "ad": u.get("urun") or u.get("ad") or ""}
         for u in json.load(open("urunler-21092026.json", encoding="utf-8")) if u.get("abas")]
    l = [u for u in l if not (ind.get(u["abas"]) or {}).get("w")]
    json.dump(l, open(dosya, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"Web resmi olmayan ürün: {len(l)}")
elif islem == "oku":
    tk = token()
    v = istek("GET", BOLUM, tk=tk) or {}
    l = [{"abas": a, "berta": str(x.get("b") or ""), "ad": str(x.get("ad") or "")}
         for a, x in v.items() if isinstance(x, dict) and int(x.get("deneme") or 0) < EN_COK_DENEME]
    json.dump(l, open(dosya, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"Bekleyen resim isteği: {len(l)} (toplam kayıt {len(v)})")
elif islem == "temizle":
    tk = token()
    s = json.load(open(dosya, encoding="utf-8"))
    for a in s.get("bulunan", []):
        istek("DELETE", f"{BOLUM}/{a}", tk=tk)
    for a in s.get("bulunamayan", []):
        x = istek("GET", f"{BOLUM}/{a}", tk=tk)
        if isinstance(x, dict):
            istek("PATCH", f"{BOLUM}/{a}", {"deneme": int(x.get("deneme") or 0) + 1}, tk=tk)
    print(f"Silinen istek: {len(s.get('bulunan', []))}, tekrar denenecek: {len(s.get('bulunamayan', []))}")
else:
    sys.exit("bilinmeyen işlem: " + islem)
