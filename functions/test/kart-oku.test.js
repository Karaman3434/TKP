"use strict";
// node --test test/  — ağ kullanmaz; OpenAI yanıtı sahte fetch ile verilir.
const test = require("node:test");
const assert = require("node:assert");
const K = require("../kart-oku");

const PNG1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
function sahte(durum, govde){ return async () => ({ ok: durum >= 200 && durum < 300, status: durum, json: async () => govde }); }
function yanit(icerik){ return { choices: [{ message: { content: JSON.stringify(icerik) } }] }; }

test("izinli kaynaklar", () => {
  assert.ok(K.kaynakIzinliMi("https://karaman3434.github.io"));
  assert.ok(K.kaynakIzinliMi("https://Karaman3434.github.io"));
  assert.ok(K.kaynakIzinliMi("http://localhost:5000"));
  assert.ok(!K.kaynakIzinliMi("https://karaman3434.github.io.kotu.com"));
  assert.ok(!K.kaynakIzinliMi("https://baskasi.github.io"));
  assert.ok(!K.kaynakIzinliMi(""));
});

test("girdi doğrulama", () => {
  assert.deepStrictEqual(K.girdiyiDogrula({ resim: PNG1, mimeType: "image/png" }), { resim: PNG1, mime: "image/png" });
  assert.strictEqual(K.girdiyiDogrula({ resim: "data:image/jpeg;base64," + PNG1 }).mime, "image/jpeg");
  assert.throws(() => K.girdiyiDogrula(null), (e) => e.durum === 400);
  assert.throws(() => K.girdiyiDogrula({}), (e) => e.durum === 400);
  assert.throws(() => K.girdiyiDogrula({ resim: "<<bozuk>>" }), (e) => e.durum === 400);
  assert.throws(() => K.girdiyiDogrula({ resim: PNG1, mimeType: "image/heic" }), (e) => e.durum === 415);
  assert.throws(() => K.girdiyiDogrula({ resim: "A".repeat(8 * 1024 * 1024 + 4) }), (e) => e.durum === 413);
});

test("sonuç düzenleme", () => {
  const s = K.sonucuDuzenle({ firmaAdi: "  WEICON  Ltd. Şti. ", telefon: "+90 532 123 4567", eposta: " Info@Firma.COM ",
    vergiNo: "123 456 7890", vergiDairesi: "Kadıköy V.D.", fazla: "x", il: null });
  assert.strictEqual(s.firmaAdi, "WEICON Ltd. Şti.");
  assert.strictEqual(s.telefon, "0532 123 45 67");
  assert.strictEqual(s.eposta, "info@firma.com");
  assert.strictEqual(s.vergiNo, "1234567890");
  assert.strictEqual(s.vergiDairesi, "Kadıköy");
  assert.strictEqual(s.il, "");
  assert.ok(!("fazla" in s));
  assert.deepStrictEqual(Object.keys(s).sort(), K.ALANLAR.slice().sort());
  assert.strictEqual(K.sonucuDuzenle({ eposta: "geçersiz", vergiNo: "123" }).eposta, "");
  assert.strictEqual(K.sonucuDuzenle({ vergiNo: "123" }).vergiNo, "");
  assert.strictEqual(K.telefonBicimle("2121234567"), "0212 123 45 67");
  assert.strictEqual(K.telefonBicimle("dahili 12"), "dahili 12");
});

test("yapay zekâ: başarılı okuma ve istek içeriği", async () => {
  let gonderilen;
  const fetchFn = async (url, o) => { gonderilen = { url, o: JSON.parse(o.body), yetki: o.headers.Authorization };
    return { ok: true, status: 200, json: async () => yanit({ firmaAdi: "Örnek A.Ş.", sehir: "Altınordu", il: "Ordu", telefon: "05321234567" }) }; };
  const s = await K.yapayZekayaSor({ resim: PNG1, mime: "image/png" }, { anahtar: "test-anahtar", model: "m1", fetchFn });
  assert.strictEqual(s.firmaAdi, "Örnek A.Ş.");
  assert.strictEqual(s.il, "Ordu");
  assert.strictEqual(s.telefon, "0532 123 45 67");
  assert.strictEqual(s.eposta, "");
  assert.strictEqual(gonderilen.url, "https://api.openai.com/v1/chat/completions");
  assert.strictEqual(gonderilen.yetki, "Bearer test-anahtar");
  assert.strictEqual(gonderilen.o.model, "m1");
  assert.strictEqual(gonderilen.o.response_format.json_schema.strict, true);
  assert.ok(gonderilen.o.messages[1].content[1].image_url.url.startsWith("data:image/png;base64,"));
});

test("yapay zekâ: hata durumları Türkçe mesaj ve doğru kod", async () => {
  const g = { resim: PNG1, mime: "image/png" };
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "" }), (e) => e.durum === 503 && /anahtarı yok/.test(e.message));
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(401, {}) }), (e) => e.durum === 503 && /geçersiz/.test(e.message));
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(429, {}) }), (e) => e.durum === 503 && /sınırı/.test(e.message));
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(400, {}) }), (e) => e.durum === 422);
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(500, {}) }), (e) => e.durum === 502);
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: async () => { throw new Error("ağ"); } }), (e) => e.durum === 504);
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(200, { choices: [{ message: { refusal: "hayır" } }] }) }), (e) => e.durum === 422);
  await assert.rejects(K.yapayZekayaSor(g, { anahtar: "k", fetchFn: sahte(200, { choices: [{ message: { content: "{bozuk" } }] }) }), (e) => e.durum === 502);
});
