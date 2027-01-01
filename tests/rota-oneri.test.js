"use strict";
// rota-oneri.js: tek bölge gruplama, 14 gün filtresi, A/B/C niteliği, randevu otomatik (01.01.2027)
const assert = require("assert");
const R = require("../rota-oneri.js");
const G = 86400000, S = Date.parse("2027-01-04T10:00:00+03:00");
const z = (gun, ek) => Object.assign({ ts: S - gun * G, tur: "ziyaret", not: "" }, ek || {});
const s = (id, gun, e) => ({ ts: S - gun * G, musteriId: id, urunler: [{ toplamEuro: e }] });
const musteriler = [
  { id: "M1", ad: "Akın", sehir: "Sincan", ziyaretGecmisi: [z(40), z(80), z(120)] },             // 3 ziyaret, hepsi siparişli → A
  { id: "M2", ad: "Kuzu", sehir: "SİNCAN", ziyaretGecmisi: [z(35), z(70), z(100), z(130)] },      // 1/4 verimli → B
  { id: "M3", ad: "Öz", bolge: "Sincan", ziyaretGecmisi: [z(31), z(60)] },                          // siparişsiz ziyaret → C
  { id: "M4", ad: "Hitit", sehir: "Sincan", ziyaretGecmisi: [z(5), { ts: S - 3 * G, tur: "telefon", randevu: true, hatirlatmaTarihi: "2027-01-04", hatirlatmaSaat: "14:30", not: "Teklif" }] },
  { id: "M5", ad: "Sampa", sehir: "Sincan", ziyaretGecmisi: [z(5, { not: "teklif verildi" })] },    // 14 gün filtresi
  { id: "M6", ad: "BMC", sehir: "Ostim", ziyaretGecmisi: [] },                                      // hiç ziyaret yok, 12 ay 2000 € → A
  { id: "M7", ad: "Ölü", sehir: "Kazan", ziyaretGecmisi: [] }                                       // siparişi yok → aday değil
];
const siparisler = [s("M1", 35, 500), s("M1", 75, 500), s("M1", 115, 500), s("M2", 95, 300), s("M3", 200, 100),
  s("M6", 60, 1000), s("M6", 120, 1000), s("M4", 20, 900), s("M5", 30, 100), { ts: S - 10 * G, musteriId: "M1", durum: "iptal", urunler: [{ toplamEuro: 9 }] }];
const r = R.hesapla(musteriler, siparisler, S);
const sincan = r.bolgeler.find((b) => b.ad === "Sincan");
assert.ok(sincan, "Sincan/SİNCAN/bölge Sincan tek bölge");
assert.strictEqual(r.bolgeler[0].ad, "Sincan", "randevulu bölge önce");
assert.deepStrictEqual(sincan.musteriler.map((x) => x.ad + ":" + x.not), ["Hitit:B", "Akın:A", "Kuzu:B", "Öz:C"]);
assert.ok(sincan.musteriler[0].randevu && sincan.musteriler[0].neden.includes("14:30 randevu"));
assert.ok(sincan.musteriler[1].neden.includes("Son 3 ziyaret → 3 sipariş"));
assert.deepStrictEqual(r.cikarilan.map((x) => x.ad), ["Sampa"]);
assert.ok(r.cikarilan[0].neden.includes("5 gün önce ziyaret · teklif verildi"));
const ostim = r.bolgeler.find((b) => b.ad === "Ostim");
assert.strictEqual(ostim.musteriler[0].not, "A");
assert.ok(ostim.musteriler[0].neden.startsWith("Hiç ziyaret edilmemiş"));
assert.ok(!r.bolgeler.some((b) => b.ad === "Kazan"), "siparişsiz/ziyaretsiz müşteri önerilmez");
assert.strictEqual(sincan.sonGidis, 5);
console.log("PASS: rota önerileri (tek bölge, 14 gün filtresi, A/B/C, randevu)");
