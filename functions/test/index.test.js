"use strict";
// index.js uçtan uca: CORS, OPTIONS, oturum kontrolü, başarılı okuma, hata gövdesi. Ağ kullanmaz.
const test = require("node:test");
const assert = require("node:assert");
process.env.OPENAI_API_KEY = "test-anahtar";
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || "weicon-asist";
const admin = require("firebase-admin");
const { kartOku } = require("../index");
Object.defineProperty(admin, "auth", { configurable: true, value: () => ({ verifyIdToken: async (t) => { if(t === "iyi") return { uid: "u1" }; throw new Error("geçersiz"); } }) });

const PNG1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
function cagir({ method = "POST", origin = "https://karaman3434.github.io", token, body }){
  const bas = { origin, authorization: token ? "Bearer " + token : undefined };
  const req = { method, body, headers: bas, get: (h) => bas[h.toLowerCase()] };
  return new Promise((coz) => {
    const res = { basliklar: {}, durum: 200,
      set(k, v){ this.basliklar[k] = v; return this; }, status(d){ this.durum = d; return this; },
      json(g){ coz({ durum: this.durum, basliklar: this.basliklar, govde: g }); }, send(g){ coz({ durum: this.durum, basliklar: this.basliklar, govde: g }); } };
    kartOku(req, res);
  });
}

test("OPTIONS izinli kaynak → 204 + CORS", async () => {
  const r = await cagir({ method: "OPTIONS" });
  assert.strictEqual(r.durum, 204);
  assert.strictEqual(r.basliklar["Access-Control-Allow-Origin"], "https://karaman3434.github.io");
});
test("izinsiz kaynağa CORS başlığı verilmez", async () => {
  const r = await cagir({ method: "OPTIONS", origin: "https://kotu.example" });
  assert.strictEqual(r.basliklar["Access-Control-Allow-Origin"], undefined);
});
test("oturumsuz → 401 Türkçe hata", async () => {
  const r = await cagir({ body: { resim: PNG1 } });
  assert.strictEqual(r.durum, 401); assert.match(r.govde.hata, /Oturum/);
  assert.strictEqual((await cagir({ token: "kotu", body: { resim: PNG1 } })).durum, 401);
});
test("geçerli oturum + resim → alanlar", async () => {
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ firmaAdi: "Deneme Ltd. Şti.", il: "Ordu", sehir: "Altınordu", acikAdres: "", teslimatAdresi: "", telefon: "4522223344", eposta: "", yetkiliIsim: "", yetkiliGorev: "", vergiDairesi: "", vergiNo: "" }) } }] }) });
  const r = await cagir({ token: "iyi", body: { resim: PNG1, mimeType: "image/png" } });
  assert.strictEqual(r.durum, 200);
  assert.strictEqual(r.govde.firmaAdi, "Deneme Ltd. Şti.");
  assert.strictEqual(r.govde.telefon, "0452 222 33 44");
  assert.strictEqual(r.basliklar["Access-Control-Allow-Origin"], "https://karaman3434.github.io");
});
test("GET → 405, bozuk resim → 400", async () => {
  assert.strictEqual((await cagir({ method: "GET", token: "iyi" })).durum, 405);
  assert.strictEqual((await cagir({ token: "iyi", body: { resim: "<<>>" } })).durum, 400);
});
