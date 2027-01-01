# kartOku — Fotoğraftan cari okuma (bulut fonksiyonu)

**09.12.2026** — Eski `kartOku` fonksiyonunun kodu depoda yoktu ve Google'dan indirilemedi
(hizmet hesabının Cloud Functions okuma yetkisi yok; proje ödeme hesabı uyarısı veriyordu).
Bu klasör, uygulamanın (`foto-doldur.js`) beklediği giriş/çıkışa birebir uyan **sıfırdan yazılmış** koddur.

| | |
|---|---|
| Adres | `https://europe-west1-weicon-asist.cloudfunctions.net/kartOku` (ai-config.js — değişmez) |
| Çalışma ortamı | Firebase Functions 2. nesil, Node.js 22, bölge `europe-west1` |
| Yapay zekâ | OpenAI (`gpt-4o-mini`, değiştirmek için `KARTOKU_MODEL` parametresi) |
| Gizli değer | `OPENAI_API_KEY` — Google Secret Manager'da; **kodda ve depoda yok** |
| Giriş kontrolü | Firebase oturum anahtarı (ID token) doğrulanır; yalnız `karaman3434.github.io` sitesine CORS izni |

**Giriş** (POST, JSON): `{ "resim": "<base64>", "mimeType": "image/jpeg" }` + `Authorization: Bearer <ID token>`
**Çıkış** (200): `firmaAdi, sehir (ilçe), il, acikAdres, teslimatAdresi, telefon, eposta, yetkiliIsim, yetkiliGorev, vergiDairesi, vergiNo` — okunamayan alan `""`.
**Hata**: `{ "hata": "<Türkçe açıklama>" }` (400/401/405/413/415/422/5xx) — uygulama bu metni ekranda gösterir.

## Test (ağ kullanmaz)
```
cd functions && npm ci && npm test
```

## Yükleme (GitHub › Actions › "kartOku yükle" › Run workflow)
Yükleme **yalnız elle** başlatılır. Önce şunlar hazır olmalı:

1. **Ödeme hesabı:** Firebase Console › weicon-asist › Usage and billing — plan **Blaze**, ödeme hesabı **etkin**.
2. **OpenAI anahtarı:** GitHub › Settings › Secrets and variables › Actions › **New repository secret**
   adı `OPENAI_API_KEY`. (Görev bunu Google Secret Manager'a aktarır; sohbete/koda yazılmaz.)
3. **Hizmet hesabı yetkileri:** Google Cloud Console › IAM › `FIREBASE_SERVICE_ACCOUNT`'taki hesaba roller:
   Cloud Functions Admin · Cloud Run Admin · Service Account User · Secret Manager Admin ·
   Artifact Registry Administrator · Cloud Build Editor · Service Usage Consumer.
4. Görev "1st Gen → 2nd Gen yükseltme desteklenmiyor" hatası verirse eski fonksiyon 1. nesildir:
   görevi **"Eski kartOku'yu önce sil"** kutusu işaretli olarak yeniden çalıştırın (birkaç dakika kesinti olur).

Görev sonunda adres bir CORS denemesiyle yoklanır; "kartOku yanıt veriyor" notu görünmelidir.

---

# Günün Özeti — her sabah 08:00 asistan notları (30.12.2026)

| | |
|---|---|
| Fonksiyonlar | `gununOzeti` (zamanlanmış, her gün 08:00 İstanbul) · `gununOzetiHazirla` (elle, POST + oturum) |
| Mantık | `gunun-ozeti.js` — kurallarla tespit (uydurma yok), OpenAI yalnız dili samimileştirir; OpenAI yanıt vermezse aynı tespitler hazır cümlelerle yazılır |
| Okunan | `musteriler`, `arsiv`, `ayarlar/hedef`, `gunlukOzet` (son 30 gün), `gunlukOzetIsaret` |
| Yazılan | **yalnız** `gunlukOzet/{YYYY-MM-DD}` |
| Yapay zekâya gitmeyen | telefon, e-posta, adres, imza, vergi bilgisi |

**Yükleme:** 01.01.2027'den beri `gunun-ozeti.js`, `resmi-tatiller.js`, `index.js`, `package*.json` veya `.env` main'e alınınca **kendiliğinden** yüklenir (bugünün özeti de yeniden hazırlanır). Yedek: GitHub › Actions › **"Günün Özeti yükle"** › Run workflow. Ek olarak hizmet hesabına
**Cloud Scheduler Admin** rolü gerekir (zamanlanmış görev için). `OPENAI_API_KEY` gizli değeri kartOku ile ortaktır.
