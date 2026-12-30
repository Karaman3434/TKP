/*
  functions/index.js — kartOku bulut fonksiyonu (Firebase Functions 2. nesil, Node.js 22)
  =========================================================================================
  09.12.2026 (Abdullah onayı — "B yolu"): sıfırdan yazıldı. Adres değişmez:
    https://europe-west1-weicon-asist.cloudfunctions.net/kartOku   (ai-config.js)
  Gizli değer: OPENAI_API_KEY (Google Secret Manager; kodda veya depoda YOK).
  Yükleme adımları: functions/README.md
*/
"use strict";

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const { KartOkuHata, kaynakIzinliMi, girdiyiDogrula, yapayZekayaSor } = require("./kart-oku");
const { satisBrifingiVerisiniHazirla } = require("./satis-brifingi");

admin.initializeApp();

const OPENAI_API_KEY = defineSecret("OPENAI_API_KEY");
const KARTOKU_MODEL = defineString("KARTOKU_MODEL", { default: "gpt-4o-mini" });

function corsBasliklari(req, res){
  const kaynak = req.get("Origin") || "";
  if(kaynakIzinliMi(kaynak)){
    res.set("Access-Control-Allow-Origin", kaynak);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.set("Access-Control-Max-Age", "3600");
  }
}

exports.kartOku = onRequest({
  region: "europe-west1",
  secrets: [OPENAI_API_KEY],
  memory: "512MiB",
  timeoutSeconds: 60,
  maxInstances: 5,
  concurrency: 20,
  invoker: "public"          // giriş kontrolü aşağıda Firebase oturum anahtarıyla yapılır
}, async (req, res) => {
  corsBasliklari(req, res);
  if(req.method === "OPTIONS"){ res.status(204).send(""); return; }
  try{
    if(req.method !== "POST") throw new KartOkuHata(405, "Yalnız POST kabul edilir.");
    const m = /^Bearer\s+(.+)$/i.exec(req.get("Authorization") || "");
    if(!m) throw new KartOkuHata(401, "Oturum bulunamadı. Sayfayı yenileyip tekrar deneyin.");
    let kullanici;
    try{ kullanici = await admin.auth().verifyIdToken(m[1]); }
    catch(e){ throw new KartOkuHata(401, "Oturum doğrulanamadı. Sayfayı yenileyip tekrar deneyin."); }

    const girdi = girdiyiDogrula(req.body);
    const sonuc = await yapayZekayaSor(girdi, { anahtar: OPENAI_API_KEY.value(), model: KARTOKU_MODEL.value() });
    logger.info("kartOku tamam", { uid: kullanici.uid, dolanAlan: Object.values(sonuc).filter(Boolean).length });
    res.status(200).json(sonuc);
  }catch(e){
    const durum = e instanceof KartOkuHata ? e.durum : 500;
    if(durum >= 500) logger.error("kartOku hata", { durum, mesaj: e.message });
    res.status(durum).json({ hata: e instanceof KartOkuHata ? e.message : "Sunucuda beklenmeyen bir hata oluştu." });
  }
});


// TKP SATIŞ BRİFİNGİ — yalnız GET, Firebase ID token doğrulaması ve alan bazlı yetki.
// Admin SDK, Realtime Database kurallarını atladığından kullanıcı izinleri bu
// fonksiyonda açıkça tekrar uygulanır. Yalnız gerekli alanlar dışarı verilir.
exports.satisBrifingiVerisi = onRequest({
  region: "europe-west1",
  memory: "512MiB",
  timeoutSeconds: 30,
  maxInstances: 3,
  concurrency: 10,
  invoker: "public"
}, async (req, res) => {
  corsBasliklari(req, res);
  res.set("Cache-Control", "no-store, max-age=0");
  res.set("Pragma", "no-cache");
  if(req.method === "OPTIONS"){ res.status(204).send(""); return; }
  try{
    if(req.method !== "GET"){
      res.status(405).json({ hata: "Yalnız GET kabul edilir." });
      return;
    }
    const m = /^Bearer\\s+(.+)$/i.exec(req.get("Authorization") || "");
    if(!m){
      res.status(401).json({ hata: "Firebase oturumu gerekli." });
      return;
    }

    let kullanici;
    try{
      kullanici = await admin.auth().verifyIdToken(m[1], true);
    }catch(e){
      res.status(401).json({ hata: "Firebase oturumu geçersiz veya süresi dolmuş." });
      return;
    }

    const db = admin.database();
    const izinSnap = await db.ref("kisitliKullanicilar/" + kullanici.uid).once("value");
    const izinKaydi = izinSnap.exists() ? (izinSnap.val() || {}) : null;

    // Yetki kontrolü veri okumadan ÖNCE yapılır.
    const { izinVar, MUSTERI_OKUMA_IZINLERI, ARSIV_OKUMA_IZINLERI } = require("./satis-brifingi");
    if(!izinVar(izinKaydi, MUSTERI_OKUMA_IZINLERI)){
      res.status(403).json({ hata: "Müşteri kayıtlarını okuma yetkiniz bulunmuyor." });
      return;
    }
    if(!izinVar(izinKaydi, ARSIV_OKUMA_IZINLERI)){
      res.status(403).json({ hata: "İşlem geçmişini okuma yetkiniz bulunmuyor." });
      return;
    }

    const [musteriSnap, arsivSnap] = await Promise.all([
      db.ref("musteriler").once("value"),
      db.ref("arsiv").once("value")
    ]);
    const sonuc = satisBrifingiVerisiniHazirla({
      kullaniciIzinKaydi: izinKaydi,
      musteriler: musteriSnap.val(),
      arsiv: arsivSnap.val()
    });
    logger.info("satisBrifingiVerisi tamam", {
      uid: kullanici.uid,
      musteriSayisi: sonuc.customers.length,
      siparisSayisi: sonuc.archive.siparis.length,
      teklifSayisi: sonuc.archive.teklif.length,
      numuneSayisi: sonuc.archive.numune.length
    });
    res.status(200).json(sonuc);
  }catch(e){
    const durum = Number(e && e.status) || 500;
    if(durum >= 500) logger.error("satisBrifingiVerisi hata", { durum, mesaj: e.message });
    res.status(durum).json({ hata: durum === 500 ? "Satış brifingi verisi okunamadı." : e.message });
  }
});
