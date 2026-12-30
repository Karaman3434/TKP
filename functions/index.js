/*
  functions/index.js — kartOku bulut fonksiyonu (Firebase Functions 2. nesil, Node.js 22)
  =========================================================================================
  09.12.2026 (Abdullah onayı — "B yolu"): sıfırdan yazıldı. Adres değişmez:
    https://europe-west1-weicon-asist.cloudfunctions.net/kartOku   (ai-config.js)
  Gizli değer: OPENAI_API_KEY (Google Secret Manager; kodda veya depoda YOK).
  Yükleme adımları: functions/README.md
  30.12.2026: GÜNÜN ÖZETİ eklendi — gununOzeti (her gün 08:00 İstanbul, zamanlanmış) + gununOzetiHazirla (elle, oturumlu).
  Mantık functions/gunun-ozeti.js; yalnız gunlukOzet/{YYYY-MM-DD} yoluna yazar, başka hiçbir veriye dokunmaz.
*/
"use strict";

const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const { KartOkuHata, kaynakIzinliMi, girdiyiDogrula, yapayZekayaSor } = require("./kart-oku");
const GunOzet = require("./gunun-ozeti");

admin.initializeApp();

const OPENAI_API_KEY = defineSecret("OPENAI_API_KEY");
const KARTOKU_MODEL = defineString("KARTOKU_MODEL", { default: "gpt-4o-mini" });

function corsBasliklari(req, res){
  const kaynak = req.get("Origin") || "";
  if(kaynakIzinliMi(kaynak)){
    res.set("Access-Control-Allow-Origin", kaynak);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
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


// ============================================================ GÜNÜN ÖZETİ
const OZET_MODEL = defineString("OZET_MODEL", { default: "gpt-4o-mini" });

// Salt okunur veri toplama: yalnız özetin ihtiyaç duyduğu yollar (telefon/e-posta/adres yapay zekâya gitmez — gunun-ozeti.js).
async function ozetVerisiOku(db, simdiMs){
  const oku = async (yol) => (await db.ref(yol).once("value")).val();
  const [musteriler, arsiv, hedef, isaretler, potansiyel, bolgeler] = await Promise.all([oku("musteriler"), oku("arsiv"), oku("ayarlar/hedef"), oku("gunlukOzetIsaret"), oku("potansiyelMusteriler"), oku("bolgeler")]);
  const oncekiOzetler = {};
  const bas = GunOzet.gunAnahtari(simdiMs - 30 * 86400000);
  const snap = await db.ref("gunlukOzet").orderByKey().startAt(bas).once("value");
  snap.forEach((c) => { if(c.key !== GunOzet.gunAnahtari(simdiMs)) oncekiOzetler[c.key] = c.val(); });
  return { musteriler, arsiv, hedef, isaretler: isaretler || {}, oncekiOzetler, potansiyel: potansiyel || {}, bolgeler: bolgeler || {} };
}

async function ozetUretVeYaz(neden){
  const db = admin.database();
  const simdi = Date.now();
  const girdi = await ozetVerisiOku(db, simdi);
  const ozet = await GunOzet.ozetHazirla(girdi, simdi, { anahtar: OPENAI_API_KEY.value(), model: OZET_MODEL.value() });
  ozet.neden = neden;
  await db.ref("gunlukOzet/" + ozet.tarih).set(ozet);
  logger.info("gununOzeti yazıldı", { tarih: ozet.tarih, madde: ozet.maddeler.length, kaynak: ozet.kaynak, yzHata: ozet.yzHata });
  return ozet;
}

exports.gununOzeti = onSchedule({
  schedule: "0 8 * * *", timeZone: "Europe/Istanbul", region: "europe-west1",
  secrets: [OPENAI_API_KEY], memory: "512MiB", timeoutSeconds: 300, retryCount: 2
}, async () => { await ozetUretVeYaz("zamanlanmis"); });

// Elle yeniden hazırlama (Günün Özeti sayfasındaki "Yeniden hazırla"; yükleme sonrası ilk deneme).
exports.gununOzetiHazirla = onRequest({
  region: "europe-west1", secrets: [OPENAI_API_KEY], memory: "512MiB", timeoutSeconds: 300,
  maxInstances: 2, invoker: "public"
}, async (req, res) => {
  corsBasliklari(req, res);
  if(req.method === "OPTIONS"){ res.status(204).send(""); return; }
  try{
    if(req.method !== "POST"){ res.status(405).json({ hata: "Yalnız POST kabul edilir." }); return; }
    const m = /^Bearer\s+(.+)$/i.exec(req.get("Authorization") || "");
    if(!m){ res.status(401).json({ hata: "Oturum bulunamadı." }); return; }
    let k;
    try{ k = await admin.auth().verifyIdToken(m[1]); }catch(e){ res.status(401).json({ hata: "Oturum doğrulanamadı." }); return; }
    const kisitli = (await admin.database().ref("kisitliKullanicilar/" + k.uid).once("value")).exists();
    if(kisitli){ res.status(403).json({ hata: "Bu işlem için yetkiniz yok." }); return; }
    const ozet = await ozetUretVeYaz("elle");
    res.status(200).json({ tarih: ozet.tarih, madde: ozet.maddeler.length, kaynak: ozet.kaynak });
  }catch(e){
    logger.error("gununOzetiHazirla hata", { mesaj: e.message });
    res.status(500).json({ hata: "Özet hazırlanamadı." });
  }
});
