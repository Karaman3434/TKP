"use strict";
// gunun-ozeti.js: kural tabanlı tespitler + yapay zekâ yedeği. Ağ kullanmaz.
const test = require("node:test");
const assert = require("node:assert");
const G = require("../gunun-ozeti");

const SIMDI = Date.parse("2026-12-31T08:00:00+03:00");
const gun = (n, saat = 10) => Date.parse("2026-12-31T" + String(saat).padStart(2, "0") + ":00:00+03:00") - n * 86400000;
const urun = (top, isk = 30, berta = "B1") => ({ ad: "Ürün", berta, abas: "A1", iskonto: isk, toplamEuro: top });

function veri(){
  return {
    hedef: 34000,
    musteriler: [
      { id: "M-1", ad: "Akın Hidrolik", sehir: "Sincan", il: "Ankara", ziyaretGecmisi: [{ ts: gun(20), tur: "ziyaret", not: "stok sayımı var" }] },
      { id: "M-2", ad: "Kara Makina", sehir: "Saray", ziyaretGecmisi: [{ ts: gun(1), tur: "ziyaret", not: "" },
        { ts: gun(3), tur: "telefon", not: "ara", hatirlatmaTarihi: "2026-12-31", hatirlatmaSaat: "14:30", randevu: true },
        { ts: gun(2), tur: "telefon", not: "", hatirlatmaTarihi: "2027-01-05", hatirlatmaSaat: "10:00", randevu: true }] },
      { id: "M-3", ad: "Öz Vagon", sehir: "Temelli", ziyaretGecmisi: [] }
    ],
    arsiv: {
      siparis: [
        { ts: gun(84), musteriId: "M-1", musteri: "Akın Hidrolik", urunler: [urun(500)] },
        { ts: gun(63), musteriId: "M-1", musteri: "Akın Hidrolik", urunler: [urun(400)] },
        { ts: gun(42), musteriId: "M-1", musteri: "Akın Hidrolik", urunler: [urun(450)] },
        { ts: gun(21), musteriId: "M-1", musteri: "Akın Hidrolik", urunler: [urun(600)] },
        { ts: gun(1), musteriId: "M-1", musteri: "Akın Hidrolik", kod: "S-9", urunler: [urun(300, 60)] },
        { ts: gun(10), musteriId: "M-2", musteri: "Kara Makina", kod: "S-8", durum: "beklemede", urunler: [urun(1000)] }
      ],
      teklif: [{ ts: gun(9), musteriId: "M-3", musteri: "Öz Vagon", kod: "T-1", urunler: [urun(2500)] }]
    },
    bolgeler: { liste: [{ ad: "Temelli" }] },
    potansiyel: {
      a: { ts: gun(10), metin: "Polat Kalıp — Temelli, kalıp tamiri yapıyorlar", temas: false },
      b: { ts: gun(2), metin: "Öz Vagon büyük tesis", temas: false },
      c: { ts: gun(20), metin: "Atlas Kauçuk, Ostim", temas: true, temasTs: gun(3), sonuc: "musteri" }
    },
    isaretler: { "2026-12-30": { m0: { d: "ok" }, m1: { d: "yarin" } } },
    oncekiOzetler: { "2026-12-30": { maddeler: [
      { id: "m0", anahtar: "x", bolum: "once", metin: "a", musteriler: [] },
      { id: "m1", anahtar: "y", bolum: "teklif", metin: "Dünkü konu", oneri: "Ara", musteriler: [{ id: "M-3", ad: "Öz Vagon" }] },
      { id: "m2", anahtar: "teklif:T-1", bolum: "teklif", metin: "bakılmadı", musteriler: [{ id: "M-2", ad: "Kara Makina" }] }
    ] } }
  };
}

test("tarih: İstanbul gün anahtarı ve kalan iş günü", () => {
  assert.strictEqual(G.gunAnahtari(SIMDI), "2026-12-31");
  assert.strictEqual(G.kalanIsGunu(SIMDI), 1);
  assert.strictEqual(G.trTarih("2026-12-31"), "31.12.2026 Perşembe");
});

test("tespitler: sipariş zamanı, teklif, bekleyen, iskonto, randevu, notsuz ziyaret, hedef, bakılmayan, taşınan, bkz", () => {
  const t = G.tespitleriCikar(veri(), SIMDI);
  const bul = (o) => t.find((x) => x.anahtar.startsWith(o));
  assert.ok(bul("teklif:T-1"), "açık teklif");
  assert.strictEqual(bul("teklif:T-1").dikkat, true);
  assert.strictEqual(bul("teklif:T-1").bkz, "2026-12-30");
  assert.ok(bul("bekleyen:S-8").sablon.includes("beklemede"));
  assert.ok(bul("iskonto:S-9").sablon.includes("%60"));
  assert.ok(bul("hatirlatma:M-2").sablon.includes("14:30"));
  assert.ok(bul("notsuz:M-2"));
  assert.ok(bul("yaklasan:M-2").sablon.includes("05.01.2027 Salı 10:00 randevunuz"));
  assert.ok(bul("hedef:").sablon.includes("iş günü"));
  assert.strictEqual(bul("bakilmayan:").veri.sayi, 1);
  assert.ok(bul("tasinan:2026-12-30:m1").sablon.includes("Dünkü konu"));
  assert.ok(bul("dun:"));
  const p1 = bul("potansiyel:");
  assert.strictEqual(p1.dikkat, true);
  assert.ok(p1.sablon.startsWith("Polat Kalıp 10 gündür"));
  assert.strictEqual(p1.oneri, "Temelli tarafına gittiğinizde uğrayın.");
  const p2 = bul("potansiyelOzet:");
  assert.ok(p2.sablon.includes("2 firma iletişim bekliyor") && p2.sablon.includes("Öz Vagon") && p2.sablon.includes("müşteri oldu: Atlas Kauçuk"));
  assert.deepStrictEqual(p2.vurgu, ["Öz Vagon", "Atlas Kauçuk"]);
});

test("yapay zekâ yoksa şablonla yazılır; sıra bölümlere göre", async () => {
  const oz = await G.ozetHazirla(veri(), SIMDI, {});
  assert.strictEqual(oz.kaynak, "kural");
  assert.ok(oz.maddeler.length >= 8);
  const sira = oz.maddeler.map((m) => G.BOLUMLER.indexOf(m.bolum));
  assert.deepStrictEqual(sira, sira.slice().sort((a, b) => a - b));
  assert.strictEqual(oz.sayac.toplam, oz.maddeler.length);
  assert.ok(oz.maddeler.every((m) => m.id && m.metin));
});

test("yapay zekâ notu kullanılır; firma adı düşerse şablona dönülür; telefon gönderilmez", async () => {
  let giden = "";
  const fetchFn = async (url, o) => {
    giden = o.body;
    const tes = JSON.parse(JSON.parse(o.body).messages[1].content).tespitler;
    const notlar = tes.map((x) => ({ i: x.i, metin: x.i === 0 ? "isim yok" : "YZ: " + x.ornek, oneri: "öneri" }));
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ notlar }) } }] }) };
  };
  const v = veri(); v.musteriler[0].iletisimler = [{ telefon: "0530 000 00 01", eposta: "a@b.c" }];
  const oz = await G.ozetHazirla(v, SIMDI, { anahtar: "x", fetchFn });
  assert.strictEqual(oz.kaynak, "openai");
  assert.ok(!giden.includes("0530") && !giden.includes("a@b.c"));
  assert.ok(oz.maddeler.some((m) => m.kaynak === "yz" && m.metin.startsWith("YZ: ")));
});

test("OpenAI hata verirse özet yine oluşur", async () => {
  const oz = await G.ozetHazirla(veri(), SIMDI, { anahtar: "x", fetchFn: async () => ({ ok: false, status: 500 }) });
  assert.strictEqual(oz.kaynak, "kural");
  assert.ok(oz.yzHata.includes("500"));
  assert.ok(oz.maddeler.length > 0);
});

test("madde kimliği anahtardan gelir: sıra değişse de aynı kalır (31.12.2026)", () => {
  const t = (a, b) => ({ anahtar: a, bolum: b, dikkat: false, musteriler: [], sablon: a, oneri: "" });
  const bir = G.maddeleriOlustur([t("teklif:T-1", "teklif"), t("mail:S-2", "once"), t("dun:2026-12-30", "dun")], null);
  const iki = G.maddeleriOlustur([t("dun:2026-12-30", "dun"), t("mail:S-2", "once"), t("yeni:X", "once"), t("teklif:T-1", "teklif")], null);
  const kimlik = (l) => Object.fromEntries(l.map((m) => [m.anahtar, m.id]));
  ["teklif:T-1", "mail:S-2", "dun:2026-12-30"].forEach((a) => assert.strictEqual(kimlik(bir)[a], kimlik(iki)[a]));
  assert.ok(bir.every((m) => /^k[0-9a-z]+(_\d+)?$/.test(m.id)));
  const cift = G.maddeleriOlustur([t("x", "once"), t("x", "once")], null);
  assert.notStrictEqual(cift[0].id, cift[1].id);
});

test("kalan iş günü resmî/dini tatilleri düşer; sunucu tatil dosyası kökteki ile aynı (01.01.2027)", () => {
  const ms = (s) => Date.parse(s + "T08:00:00+03:00");
  assert.strictEqual(G.kalanIsGunu(ms("2027-01-01")), 20);     // 1 Ocak tatil; Ocak 2027'de 21 hafta içi gün
  assert.strictEqual(G.kalanIsGunu(ms("2027-03-01")), 19.5);   // 8 Mart arife 0,5 · 9-10 Mart bayram
  assert.strictEqual(G.kalanIsGunu(ms("2026-12-31")), 1);
  const fs = require("fs"), path = require("path");
  const temiz = (f) => fs.readFileSync(f, "utf8").replace(/TKP\.[0-9.:\-]+\.[0-9]{4}/, "").split("// 01.01.2027: sunucu")[0];
  assert.strictEqual(temiz(path.join(__dirname, "..", "resmi-tatiller.js")), temiz(path.join(__dirname, "..", "..", "resmi-tatiller.js")));
});
