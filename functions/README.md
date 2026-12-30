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


## TKP satış brifingi — salt-okunur veri servisi

| | |
|---|---|
| Adres | `https://europe-west1-weicon-asist.cloudfunctions.net/satisBrifingiVerisi` |
| Yöntem | Yalnız `GET` (OPTIONS yalnız CORS ön kontrolü için) |
| Kimlik doğrulama | `Authorization: Bearer <Firebase ID token>`; sunucuda iptal kontrolüyle doğrulanır |
| Veri kaynakları | Yalnız `kisitliKullanicilar/{uid}`, `musteriler` ve `arsiv` |
| Yetki | TKP'nin mevcut müşteri ve işlem geçmişi okuma izinleri sunucu tarafında ayrıca uygulanır |
| Çıktı | Müşteri adı/kodu/konumu/temas geçmişi ile numune, teklif, proforma ve siparişlerin brifing için gerekli alanları |
| Yazma | **YOK** — endpoint yalnız GET kabul eder; hiçbir Firebase yazma/silme/güncelleme çağrısı içermez |

Telefon, e-posta, fatura/teslimat adresleri, cihaz bilgileri, kullanıcı/şifre kayıtları,
yönetici ayarları ve ürün maliyeti gibi brifing için gerekmeyen alanlar yanıta dahil edilmez.
Müşteri ve arşiv erişim yetkileri ayrı ayrı kontrol edilir; kısıtlı kullanıcıda ilgili
izinlerden biri yoksa veri okunmadan 403 döndürülür. Yanıtlar `no-store` ile önbelleğe alınmaz.

**Önemli:** Bu endpoint'in GitHub'da hazırlanması veya Firebase'e yüklenmesi, ChatGPT'nin
Firebase oturumunu otomatik olarak aldığı anlamına gelmez. ChatGPT tarafındaki bağlantı,
kullanıcının kimliğini güvenli biçimde doğrulayabilen ayrı bir OAuth/connector akışıyla
tamamlanmalı ve test edilmelidir. Firebase ID token'ı sohbete, kaynak koda veya kalıcı
bir metin dosyasına yapıştırılmamalıdır.

### Test

```
cd functions && npm ci && npm test
```

### Yükleme

GitHub Actions › **kartOku yükle** görevi artık `kartOku` ve
`satisBrifingiVerisi` fonksiyonlarını birlikte yükleyecek şekilde güncellenmiştir.
Görev yalnız elle başlatılır; bu geliştirme dalındaki kod, `main` dalına alınmadan
ve yükleme görevi çalıştırılmadan canlı TKP'ye uygulanmaz.
