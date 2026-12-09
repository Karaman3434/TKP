/*
  functions/kart-oku.js — kartOku'nun Firebase'den bağımsız mantığı (test edilebilir)
  ======================================================================================
  09.12.2026 (Abdullah onayı — "B yolu"): eski kartOku bulut fonksiyonunun kodu depoda yoktu ve
  Google'dan indirilemedi; uygulamanın (foto-doldur.js) beklediği giriş/çıkışa birebir uyan yeni kod.

  GİRİŞ  (POST, JSON):  { resim: "<base64>", mimeType: "image/jpeg" }
          Başlık:       Authorization: Bearer <Firebase ID token>
  ÇIKIŞ  (200, JSON):   { firmaAdi, sehir, il, acikAdres, teslimatAdresi, telefon, eposta,
                          yetkiliIsim, yetkiliGorev, vergiDairesi, vergiNo }   (okunamayan alan = "")
  HATA   (4xx/5xx):     { hata: "<Türkçe açıklama>" }  — foto-doldur.js bunu ekranda gösterir.
*/
"use strict";

const ALANLAR = ["firmaAdi", "sehir", "il", "acikAdres", "teslimatAdresi", "telefon", "eposta",
  "yetkiliIsim", "yetkiliGorev", "vergiDairesi", "vergiNo"];

const IZINLI_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const AZAMI_BASE64 = 8 * 1024 * 1024;   // ≈ 6 MB resim; uygulama zaten 1600px JPEG'e küçültüp gönderiyor

// İzinli kaynaklar: GitHub Pages sitesi + yerel deneme.
const IZINLI_KAYNAK = [/^https:\/\/karaman3434\.github\.io$/i, /^http:\/\/localhost(:\d+)?$/i, /^http:\/\/127\.0\.0\.1(:\d+)?$/i];

const YONERGE = [
  "Sen Türkiye'de çalışan bir satış temsilcisinin asistanısın. Görsel bir kartvizit, dükkân tabelası,",
  "fatura/irsaliye başlığı, kargo etiketi ya da WhatsApp/e-posta ekran görüntüsü olabilir.",
  "Görselde AÇIKÇA yazan bilgileri oku ve alanlara dağıt. Görselde olmayan hiçbir bilgiyi uydurma;",
  "emin olmadığın alanı boş string bırak.",
  "Kurallar:",
  "- firmaAdi: şirketin/dükkânın tam ticari adı (Ltd. Şti., A.Ş. gibi ekleriyle).",
  "- sehir: ilçe (yoksa boş). il: il adı. Örn. 'Altınordu' / 'Ordu'.",
  "- acikAdres: mahalle, cadde/sokak, no, ilçe/il dahil tek satır açık adres (firma/fatura adresi).",
  "- teslimatAdresi: yalnız görselde ayrıca 'teslimat/sevk/kargo adresi' yazıyorsa; yoksa boş.",
  "- telefon: en önemli bir numara, '0532 123 45 67' biçiminde (sabit hat: '0212 123 45 67').",
  "- eposta: küçük harfle.",
  "- yetkiliIsim / yetkiliGorev: kartvizitteki kişinin adı soyadı ve unvanı.",
  "- vergiDairesi: yalnız daire adı ('V.D.' ekini yazma). vergiNo: 10 haneli VKN veya 11 haneli TCKN, yalnız rakam.",
  "Türkçe karakterleri (ç, ğ, ı, İ, ö, ş, ü) doğru yaz."
].join("\n");

const SEMA = {
  type: "object",
  additionalProperties: false,
  required: ALANLAR,
  properties: Object.fromEntries(ALANLAR.map((a) => [a, { type: "string" }]))
};

class KartOkuHata extends Error {
  constructor(durum, mesaj){ super(mesaj); this.durum = durum; }
}

function kaynakIzinliMi(kaynak){
  return !!kaynak && IZINLI_KAYNAK.some((d) => d.test(kaynak));
}

function girdiyiDogrula(govde){
  if(!govde || typeof govde !== "object") throw new KartOkuHata(400, "İstek boş geldi.");
  let resim = govde.resim, mime = String(govde.mimeType || "image/jpeg").toLowerCase();
  if(typeof resim !== "string" || !resim) throw new KartOkuHata(400, "Fotoğraf gönderilmedi.");
  const v = resim.indexOf(",");
  if(resim.startsWith("data:") && v > 0){ mime = resim.slice(5, resim.indexOf(";")) || mime; resim = resim.slice(v + 1); }
  resim = resim.replace(/\s+/g, "");
  if(resim.length > AZAMI_BASE64) throw new KartOkuHata(413, "Fotoğraf çok büyük. Daha küçük bir fotoğrafla tekrar deneyin.");
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(resim)) throw new KartOkuHata(400, "Fotoğraf verisi bozuk geldi.");
  if(!IZINLI_MIME.includes(mime)) throw new KartOkuHata(415, "Bu fotoğraf biçimi desteklenmiyor (" + mime + "). JPEG veya PNG kullanın.");
  return { resim, mime };
}

// AI'nin döndürdüğü değerleri temizler: yalnız bilinen alanlar, metin, kırpılmış; telefon/e-posta/vergi no biçimi.
function sonucuDuzenle(ham){
  const s = {};
  for(const a of ALANLAR){
    let d = ham && ham[a];
    d = (d === null || d === undefined) ? "" : String(d);
    s[a] = d.replace(/\s+/g, " ").trim().slice(0, 300);
  }
  s.eposta = s.eposta.toLowerCase().replace(/\s/g, "");
  if(s.eposta && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.eposta)) s.eposta = "";
  s.vergiNo = s.vergiNo.replace(/\D/g, "");
  if(s.vergiNo && s.vergiNo.length !== 10 && s.vergiNo.length !== 11) s.vergiNo = "";
  s.vergiDairesi = s.vergiDairesi.replace(/\s*(V\.?\s*D\.?|vergi dairesi)\s*$/i, "").trim();
  s.telefon = telefonBicimle(s.telefon);
  return s;
}

function telefonBicimle(t){
  let r = String(t || "").replace(/\D/g, "");
  if(!r) return "";
  if(r.startsWith("90") && r.length === 12) r = "0" + r.slice(2);
  if(r.length === 10 && r[0] !== "0") r = "0" + r;
  if(r.length !== 11) return String(t).trim();   // tanınmayan biçim: olduğu gibi bırak
  return r.slice(0, 4) + " " + r.slice(4, 7) + " " + r.slice(7, 9) + " " + r.slice(9);
}

// OpenAI'ye gönderir. fetchFn test için değiştirilebilir.
async function yapayZekayaSor({ resim, mime }, { anahtar, model, fetchFn }){
  if(!anahtar) throw new KartOkuHata(503, "Okuma servisi ayarlanmamış (yapay zekâ anahtarı yok). Yöneticiye bildirin.");
  const f = fetchFn || fetch;
  let yanit;
  try{
    yanit = await f("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + anahtar },
      body: JSON.stringify({
        model: model || "gpt-4o-mini",
        temperature: 0,
        max_tokens: 800,
        response_format: { type: "json_schema", json_schema: { name: "cari_bilgisi", strict: true, schema: SEMA } },
        messages: [
          { role: "system", content: YONERGE },
          { role: "user", content: [
            { type: "text", text: "Bu görseldeki firma ve kişi bilgilerini oku." },
            { type: "image_url", image_url: { url: "data:" + mime + ";base64," + resim, detail: "high" } }
          ] }
        ]
      }),
      signal: AbortSignal.timeout(50000)
    });
  }catch(e){
    throw new KartOkuHata(504, "Yapay zekâ servisi zamanında yanıt vermedi. Tekrar deneyin.");
  }
  if(!yanit.ok){
    if(yanit.status === 401) throw new KartOkuHata(503, "Yapay zekâ anahtarı geçersiz. Yöneticiye bildirin.");
    if(yanit.status === 429) throw new KartOkuHata(503, "Yapay zekâ servisinin kullanım sınırı doldu. Biraz sonra tekrar deneyin; sürerse yöneticiye bildirin.");
    if(yanit.status === 400) throw new KartOkuHata(422, "Fotoğraf okunamadı. Daha net bir fotoğrafla tekrar deneyin.");
    throw new KartOkuHata(502, "Yapay zekâ servisi hata verdi (" + yanit.status + "). Tekrar deneyin.");
  }
  const veri = await yanit.json();
  const ileti = veri && veri.choices && veri.choices[0] && veri.choices[0].message;
  if(!ileti || ileti.refusal || !ileti.content) throw new KartOkuHata(422, "Fotoğraftaki bilgiler okunamadı.");
  let ham;
  try{ ham = JSON.parse(ileti.content); }catch(e){ throw new KartOkuHata(502, "Yapay zekâ servisinden geçerli bir yanıt alınamadı."); }
  return sonucuDuzenle(ham);
}

module.exports = { ALANLAR, KartOkuHata, kaynakIzinliMi, girdiyiDogrula, sonucuDuzenle, telefonBicimle, yapayZekayaSor };
