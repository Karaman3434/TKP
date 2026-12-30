"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../satis-brifingi");

test("kısıtsız hesap müşteri ve arşiv verisini okuyabilir", () => {
  assert.equal(S.izinVar(null, S.MUSTERI_OKUMA_IZINLERI), true);
  assert.equal(S.izinVar(null, S.ARSIV_OKUMA_IZINLERI), true);
});

test("kısıtlı hesapta müşteri ve arşiv izinleri ayrı ayrı zorunludur", () => {
  assert.equal(S.izinVar({ izinler: { musteriBul: true } }, S.MUSTERI_OKUMA_IZINLERI), true);
  assert.equal(S.izinVar({ izinler: { musteriBul: true } }, S.ARSIV_OKUMA_IZINLERI), false);
  assert.equal(S.izinVar({ izinler: { ziyaret: true } }, S.ARSIV_OKUMA_IZINLERI), true);
});

test("müşteri ve belge kayıtları yalnızca brifing alanlarına daraltılır", () => {
  const veri = S.satisBrifingiVerisiniHazirla({
    kullaniciIzinKaydi: null,
    musteriler: [{
      id: "M060001", ad: "Örnek A.Ş.", sehir: "Etimesgut", il: "Ankara",
      telefon: "05550000000", eposta: "x@example.com",
      ziyaretGecmisi: [{ ts: 1000, not: "Teklif görüşüldü", tur: "telefon", bolge: "Ankara", gizliAlan: "x" }]
    }],
    arsiv: {
      teklif: [{ ts: 2000, tarih: "30 Ara 2026", kod: "F.TEK.301226.1000",
        musteri: "Örnek A.Ş.", musteriId: "M060001",
        urunler: [{ ad: "WEICON A", berta: "A1", abas: "B1", adet: 2, toplamEuro: 100, maliyet: 55 }] }]
    }
  });

  assert.equal(veri.readOnly, true);
  assert.equal(veri.customers[0].ad, "Örnek A.Ş.");
  assert.equal("telefon" in veri.customers[0], false);
  assert.equal(veri.customers[0].ziyaretGecmisi[0].not, "Teklif görüşüldü");
  assert.equal("gizliAlan" in veri.customers[0].ziyaretGecmisi[0], false);
  assert.equal(veri.archive.teklif[0].tip, "teklif");
  assert.equal(veri.archive.teklif[0].urunler[0].toplamEuro, 100);
  assert.equal("maliyet" in veri.archive.teklif[0].urunler[0], false);
  assert.deepEqual(veri.archive.siparis, []);
});

test("müşteri veya arşiv okuma izni yoksa erişim reddedilir", () => {
  assert.throws(
    () => S.satisBrifingiVerisiniHazirla({
      kullaniciIzinKaydi: { izinler: { ziyaret: true } },
      musteriler: [], arsiv: {}
    }),
    (e) => e.status === 403 && /müşteri/.test(e.message)
  );
  assert.throws(
    () => S.satisBrifingiVerisiniHazirla({
      kullaniciIzinKaydi: { izinler: { musteriBul: true } },
      musteriler: [], arsiv: {}
    }),
    (e) => e.status === 403 && /işlem geçmişi/.test(e.message)
  );
});

test("Firebase dizi veya nesne biçimindeki listeleri destekler", () => {
  assert.deepEqual(S.diziyeCevir({ a: { ad: "A" }, b: null, c: { ad: "B" } }), [{ ad: "A" }, { ad: "B" }]);
});
