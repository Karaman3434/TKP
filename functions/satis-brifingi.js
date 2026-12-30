"use strict";

/*
 * TKP SATIŞ BRİFİNGİ — salt-okunur veri projeksiyonu.
 * Bu modül Firebase Admin SDK kullanmaz; yalnızca kendisine verilen
 * snapshot değerlerini izin kontrolü ve alan daraltmasıyla işler.
 * Veritabanına yazma, güncelleme veya silme fonksiyonu içermez.
 */

const MUSTERI_OKUMA_IZINLERI = [
  "musteriBul", "sepet", "urunBul", "islemGecmisi", "musteriKaydet"
];
const ARSIV_OKUMA_IZINLERI = [
  "raporlar", "satisListesi", "hareketler", "islemGecmisi",
  "urunBul", "ziyaret", "islemKaydet"
];

function izinVar(kisitliKayit, anahtarlar) {
  // TKP kuralı: kisitliKullanicilar/{uid} kaydı yoksa hesap kısıtsızdır.
  if (kisitliKayit == null) return true;
  const izinler = kisitliKayit.izinler || {};
  return anahtarlar.some((anahtar) => izinler[anahtar] === true);
}

function diziyeCevir(deger) {
  if (Array.isArray(deger)) return deger.filter((x) => x && typeof x === "object");
  if (deger && typeof deger === "object") return Object.values(deger).filter((x) => x && typeof x === "object");
  return [];
}

function alanlariSec(kayit, alanlar) {
  const sonuc = {};
  for (const alan of alanlar) {
    const deger = kayit[alan];
    if (deger !== undefined && deger !== null) sonuc[alan] = deger;
  }
  return sonuc;
}

function musteriyiDaralt(musteri) {
  const temaslar = diziyeCevir(musteri.ziyaretGecmisi).map((temas) =>
    alanlariSec(temas, [
      "ts", "not", "tur", "bolge", "hatirlatmaTarihi",
      "odeme", "faturaTs", "faturaKod", "odemeNotu", "guncelTs"
    ])
  );
  return {
    ...alanlariSec(musteri, ["id", "ad", "sehir", "il", "sonZiyaret"]),
    ziyaretGecmisi: temaslar
  };
}

function urunuDaralt(urun) {
  return alanlariSec(urun, [
    "ad", "berta", "abas", "adet", "iskonto",
    "listeFiyat", "iskBirim", "toplamEuro"
  ]);
}

function belgeyiDaralt(belge, tip) {
  return {
    ...alanlariSec(belge, [
      "ts", "tarih", "kod", "musteri", "musteriId",
      "sehir", "durum", "kur"
    ]),
    tip,
    urunler: diziyeCevir(belge.urunler).map(urunuDaralt)
  };
}

function satisBrifingiVerisiniHazirla({ kullaniciIzinKaydi, musteriler, arsiv }) {
  if (!izinVar(kullaniciIzinKaydi, MUSTERI_OKUMA_IZINLERI)) {
    const hata = new Error("Bu hesapta müşteri kayıtlarını okuma yetkisi bulunmuyor.");
    hata.status = 403;
    throw hata;
  }
  if (!izinVar(kullaniciIzinKaydi, ARSIV_OKUMA_IZINLERI)) {
    const hata = new Error("Bu hesapta işlem geçmişini okuma yetkisi bulunmuyor.");
    hata.status = 403;
    throw hata;
  }

  const musteriListesi = diziyeCevir(musteriler).map(musteriyiDaralt);
  const kaynakArsiv = arsiv && typeof arsiv === "object" ? arsiv : {};
  const arsivListesi = {};
  for (const tip of ["numune", "teklif", "proforma", "siparis"]) {
    arsivListesi[tip] = diziyeCevir(kaynakArsiv[tip]).map((belge) => belgeyiDaralt(belge, tip));
  }

  return {
    schemaVersion: 1,
    readOnly: true,
    customers: musteriListesi,
    archive: arsivListesi
  };
}

module.exports = {
  MUSTERI_OKUMA_IZINLERI,
  ARSIV_OKUMA_IZINLERI,
  izinVar,
  diziyeCevir,
  musteriyiDaralt,
  belgeyiDaralt,
  satisBrifingiVerisiniHazirla
};
