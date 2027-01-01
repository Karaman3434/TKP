/*
  functions/gunun-ozeti.js — GÜNÜN ÖZETİ (asistan ajandası) — Firebase'den bağımsız, test edilebilir mantık
  =========================================================================================================
  30.12.2026 (Abdullah onayı): her gün 08:00'de (Europe/Istanbul) program kayıtları SALT OKUNUR okunur,
  kural tabanlı TESPİTLER çıkarılır (uydurma yok: her tespit kayıtlardaki bir sayıya/tarihe dayanır),
  OpenAI bu tespitleri samimi, kısa Türkçe notlara çevirir. OpenAI yanıt vermezse aynı tespitler
  hazır şablon cümlelerle yazılır — özet HER GÜN istisnasız oluşur.

  Okunan yollar: musteriler (ziyaretGecmisi = temaslar), arsiv/{siparis,teklif,proforma,numune}, potansiyelMusteriler, bolgeler,
                 ayarlar/hedef, gunlukOzet (önceki günler), gunlukOzetIsaret (dünkü işaretler).
  Yazılan yol:   YALNIZ gunlukOzet/{YYYY-MM-DD}.
  Yapay zekâya giden: firma adı, ilçe/il, tarih, tutar, iskonto, temas notu metni. Telefon/e-posta/adres/imza GİTMEZ.
*/
"use strict";

const GUN = 86400000;
const TZ = "Europe/Istanbul";
const BOLUMLER = ["once", "hatirlatma", "bugun", "teklif", "sessiz", "plan", "potansiyel", "hedef", "dun"];

// ---------------------------------------------------------------- tarih yardımcıları (İstanbul saati)
function istParca(ms){
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const p = {}; f.formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
  return p;
}
function gunAnahtari(ms){ const p = istParca(ms); return p.year + "-" + p.month + "-" + p.day; }
function anahtardanMs(a){ return Date.parse(a + "T00:00:00+03:00"); }
function gunFarki(eskiMs, simdiMs){ return Math.round((anahtardanMs(gunAnahtari(simdiMs)) - anahtardanMs(gunAnahtari(eskiMs))) / GUN); }
const GUN_ADLARI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
function trTarih(a){ const [y, m, d] = a.split("-"); return d + "." + m + "." + y + " " + GUN_ADLARI[new Date(anahtardanMs(a) + 3 * 3600000).getUTCDay()]; }
function kisaTarih(ms){ const a = gunAnahtari(ms).split("-"); return a[2] + "." + a[1]; }
function euro(n){ return (Math.round(n * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " €"; }
function diziyeCevir(v){ return v ? (Array.isArray(v) ? v.filter(Boolean) : Object.values(v).filter(Boolean)) : []; }
// 01.01.2027: resmî/dini tatiller ve arifeler (yarım gün = 0,5) Ana Sayfa ile aynı tablodan düşülür.
const ResmiTatil = require("./resmi-tatiller");
function kalanIsGunu(simdiMs){
  const p = istParca(simdiMs);
  return ResmiTatil.calismaGunuKaldi(new Date(Number(p.year), Number(p.month) - 1, Number(p.day), 12));
}
function gunSayisiYaz(n){ return String(n).replace(".", ","); }
const TIP_AD = { siparis: "sipariş", teklif: "teklif", proforma: "proforma", numune: "numune" };
function kayitToplam(k){ return diziyeCevir(k.urunler).reduce((t, u) => t + (Number(u.toplamEuro) || 0), 0); }
function gecerliKayit(k){ return k && k.ts && !["kacan", "iptal", "iade"].includes(k.durum); }

// ---------------------------------------------------------------- TESPİTLER (kural tabanlı)
// Her tespit: {anahtar, bolum, dikkat, musteriler:[{id,ad}], veri:{...}, sablon:"hazır cümle", oneri:"hazır öneri"}
function tespitleriCikar(girdi, simdiMs){
  const musteriler = diziyeCevir(girdi.musteriler);
  const arsiv = girdi.arsiv || {};
  const siparisler = diziyeCevir(arsiv.siparis).filter(gecerliKayit);
  const teklifler = diziyeCevir(arsiv.teklif).filter(gecerliKayit).concat(diziyeCevir(arsiv.proforma).filter(gecerliKayit));
  const tumKayit = ["siparis", "teklif", "proforma", "numune"].flatMap((t) => diziyeCevir(arsiv[t]).map((k) => Object.assign({ _tip: t }, k)));
  const bugun = gunAnahtari(simdiMs);
  const dun = gunAnahtari(simdiMs - GUN);
  const t = [];
  const mId = (m) => m.id || m.ad;
  const mKisa = (m) => ({ id: m.id || "", ad: m.ad || "" });
  const bul = (k) => musteriler.find((m) => (k.musteriId && m.id === k.musteriId) || (!k.musteriId && m.ad === k.musteri));
  const temaslar = (m) => diziyeCevir(m.ziyaretGecmisi).filter((z) => z && z.ts && !z.odemeNotu);

  // 1) Sipariş alışkanlığı: ortalama aralık, son sipariş
  const sipMus = {};
  siparisler.forEach((k) => { const m = bul(k); if(!m) return; (sipMus[mId(m)] = sipMus[mId(m)] || { m, ts: [] }).ts.push(k.ts); });
  Object.values(sipMus).forEach(({ m, ts }) => {
    const gunler = Array.from(new Set(ts.map(gunAnahtari))).sort();
    if(gunler.length < 3) return;
    const ms = gunler.map(anahtardanMs);
    const araliklar = []; for(let i = 1; i < ms.length; i++) araliklar.push((ms[i] - ms[i - 1]) / GUN);
    const son = araliklar.slice(-6); const ort = Math.round(son.reduce((a, b) => a + b, 0) / son.length);
    if(ort < 5) return;
    const gecen = gunFarki(ms[ms.length - 1], simdiMs);
    const veri = { firma: m.ad, ortalamaGun: ort, sonSiparisGunOnce: gecen, sonSiparis: kisaTarih(ms[ms.length - 1]) };
    if(gecen >= Math.max(45, ort * 2)){
      t.push({ anahtar: "sessiz:" + mId(m), bolum: "sessiz", dikkat: true, musteriler: [mKisa(m)], veri,
        sablon: m.ad + " normalde " + ort + " günde bir sipariş verirdi, " + gecen + " gündür sipariş yok.", oneri: "Rakibe kaymış olabilir, bir arayın." });
    }else if(gecen >= Math.round(ort * 0.8) && gecen <= Math.round(ort * 1.5)){
      t.push({ anahtar: "siparisZamani:" + mId(m), bolum: "bugun", dikkat: false, musteriler: [mKisa(m)], veri,
        sablon: m.ad + " ortalama " + ort + " günde bir sipariş veriyor, son siparişi " + gecen + " gün önce.", oneri: "Yeni sipariş zamanı yaklaştı, arayıp ihtiyacını sorun." });
    }
  });

  // 2) Açık teklifler: 5–30 gün önce verilmiş, sonrasında aynı müşteriden sipariş yok
  teklifler.forEach((k) => {
    const gecen = gunFarki(k.ts, simdiMs);
    if(gecen < 5 || gecen > 30) return;
    const m = bul(k); if(!m) return;
    if(siparisler.some((s) => s.ts > k.ts && bul(s) === m)) return;
    const sonra = temaslar(m).filter((z) => z.ts > k.ts).sort((a, b) => b.ts - a.ts);
    const veri = { firma: m.ad, teklifTarihi: kisaTarih(k.ts), gunOnce: gecen, tutar: euro(kayitToplam(k)), sonrakiTemasSayisi: sonra.length,
      sonTemasNotu: sonra[0] ? String(sonra[0].not || "").slice(0, 160) : "", sonTemasGunOnce: sonra[0] ? gunFarki(sonra[0].ts, simdiMs) : null };
    const sablon = sonra.length
      ? m.ad + " — " + gecen + " gün önce " + veri.tutar + " teklif verildi; son temas " + veri.sonTemasGunOnce + " gün önce" + (veri.sonTemasNotu ? " (\"" + veri.sonTemasNotu + "\")" : "") + "."
      : m.ad + " — " + gecen + " gün önce " + veri.tutar + " teklif verildi, sonrasında temas kaydı yok.";
    t.push({ anahtar: "teklif:" + (k.kod || k.ts), bolum: "teklif", dikkat: !sonra.length && gecen >= 7, musteriler: [mKisa(m)], veri, sablon,
      oneri: sonra.length ? "Sonucu sorup Temas'a not edin." : "Teklifi sordunuz mu? Cevabı Temas'a yazın, ben takip ederim." });
  });

  // 3) Mail ile gönderilen işlemler: 3–14 gün, sonrasında temas yok → "cevap geldi mi?"
  tumKayit.filter(gecerliKayit).forEach((k) => {
    if(String(k.kanal || "").toLowerCase() !== "mail") return;
    const gecen = gunFarki(k.ts, simdiMs); if(gecen < 3 || gecen > 14) return;
    const m = bul(k); if(!m) return;
    if(temaslar(m).some((z) => z.ts > k.ts)) return;
    if(k._tip === "teklif" || k._tip === "proforma") return;   // teklif zaten 2. maddede
    t.push({ anahtar: "mail:" + (k.kod || k.ts), bolum: "once", dikkat: true, musteriler: [mKisa(m)],
      veri: { firma: m.ad, tur: TIP_AD[k._tip], tarih: kisaTarih(k.ts), gunOnce: gecen },
      sablon: m.ad + " — " + kisaTarih(k.ts) + " tarihinde " + TIP_AD[k._tip] + " maili gönderdiniz, sonrasında temas kaydı yok.", oneri: "Cevap geldi mi? Geldiyse Temas'a not edin." });
  });

  // 4) Bekleyen (stok bekleyen) siparişler
  diziyeCevir(arsiv.siparis).forEach((k) => {
    if(!k || k.durum !== "beklemede") return;
    const m = bul(k); if(!m) return;
    const gecen = gunFarki(k.ts, simdiMs); if(gecen < 2) return;
    t.push({ anahtar: "bekleyen:" + (k.kod || k.ts), bolum: "once", dikkat: gecen >= 7, musteriler: [mKisa(m)],
      veri: { firma: m.ad, tarih: kisaTarih(k.ts), gunOnce: gecen, termin: k.termin || "" },
      sablon: m.ad + " — " + kisaTarih(k.ts) + " siparişi " + gecen + " gündür beklemede" + (k.termin ? " (termin " + k.termin + ")" : "") + ".", oneri: "Sipariş gönderildi mi, bir kontrol edin." });
  });

  // 5) Dünkü kayıtlarda iskonto sapması (aynı müşterinin aynı ürünündeki önceki iskontolara göre)
  tumKayit.filter((k) => gecerliKayit(k) && gunAnahtari(k.ts) === dun).forEach((k) => {
    const m = bul(k); if(!m) return;
    diziyeCevir(k.urunler).forEach((u) => {
      const once = tumKayit.filter((x) => gecerliKayit(x) && x.ts < k.ts && bul(x) === m)
        .flatMap((x) => diziyeCevir(x.urunler)).filter((y) => (y.berta || y.abas) && y.berta === u.berta && y.abas === u.abas).map((y) => Number(y.iskonto) || 0);
      if(once.length < 2) return;
      const sirali = once.slice().sort((a, b) => a - b); const orta = sirali[Math.floor(sirali.length / 2)];
      const isk = Number(u.iskonto) || 0;
      if(Math.abs(isk - orta) < 12) return;
      t.push({ anahtar: "iskonto:" + (k.kod || k.ts) + ":" + (u.berta || u.abas), bolum: "once", dikkat: true, musteriler: [mKisa(m)],
        veri: { firma: m.ad, urun: u.ad || "", girilen: isk, alisilan: orta, kayitTuru: TIP_AD[k._tip] },
        sablon: "Dün " + m.ad + " " + TIP_AD[k._tip] + " kaydında " + (u.ad || "üründe") + " iskontosu %" + isk + " girilmiş, bu müşteride genelde %" + orta + ".",
        oneri: "Yanlışlık olabilir, kaydı açıp kontrol edin." });
    });
  });

  // 6) Temas: bugünün hatırlatma/randevuları, geciken hatırlatmalar, dün notsuz ziyaretler
  musteriler.forEach((m) => temaslar(m).forEach((z) => {
    if(z.hatirlatmaTarihi && !z.odeme){
      if(z.hatirlatmaTarihi === bugun){
        t.push({ anahtar: "hatirlatma:" + mId(m) + ":" + z.ts, bolum: "hatirlatma", dikkat: !!z.randevu, musteriler: [mKisa(m)],
          veri: { firma: m.ad, saat: z.hatirlatmaSaat || "", randevu: !!z.randevu, not: String(z.not || "").slice(0, 200) },
          sablon: (z.randevu ? "Bugün " + (z.hatirlatmaSaat ? z.hatirlatmaSaat + " " : "") + m.ad + " randevunuz var." : "Bugün " + m.ad + " için hatırlatmanız var" + (z.hatirlatmaSaat ? " (" + z.hatirlatmaSaat + ")" : "") + ".") + (z.not ? " Notunuz: \"" + String(z.not).slice(0, 140) + "\"" : ""),
          oneri: "" });
      }else if(z.hatirlatmaTarihi > bugun){
        const kalan = -gunFarki(anahtardanMs(z.hatirlatmaTarihi), simdiMs);
        if(kalan >= 1 && kalan <= 7){
          t.push({ anahtar: "yaklasan:" + mId(m) + ":" + z.ts, bolum: "plan", dikkat: false, musteriler: [mKisa(m)],
            veri: { firma: m.ad, tarih: z.hatirlatmaTarihi, saat: z.hatirlatmaSaat || "", randevu: !!z.randevu, gunSonra: kalan },
            sablon: m.ad + " için " + trTarih(z.hatirlatmaTarihi) + (z.hatirlatmaSaat ? " " + z.hatirlatmaSaat : "") + " " + (z.randevu ? "randevunuz" : "hatırlatmanız") + " var.", oneri: "" });
        }
      }else{
        const gec = gunFarki(anahtardanMs(z.hatirlatmaTarihi), simdiMs);
        if(gec >= 1 && gec <= 7 && !temaslar(m).some((y) => y.ts > anahtardanMs(z.hatirlatmaTarihi))){
          t.push({ anahtar: "gecikenHatirlatma:" + mId(m) + ":" + z.ts, bolum: "once", dikkat: true, musteriler: [mKisa(m)],
            veri: { firma: m.ad, tarih: z.hatirlatmaTarihi, gunGecti: gec, not: String(z.not || "").slice(0, 160) },
            sablon: m.ad + " için " + trTarih(z.hatirlatmaTarihi) + " hatırlatmanız vardı, sonrasında temas yok.", oneri: "Unutulmuş olabilir, bugün ilgilenin." });
        }
      }
    }
    if(gunAnahtari(z.ts) === dun && (z.tur || "ziyaret") === "ziyaret" && !String(z.not || "").trim()){
      t.push({ anahtar: "notsuz:" + mId(m) + ":" + z.ts, bolum: "dun", dikkat: false, musteriler: [mKisa(m)], veri: { firma: m.ad },
        sablon: "Dün " + m.ad + " ziyaretine not düşülmemiş.", oneri: "Konuşulanları Temas'a ekleyin." });
    }
  }));

  // 7) Uzun süredir ziyaret edilmeyen, sipariş geçmişi olan müşteriler (en çok 5)
  const ziyaretsiz = [];
  musteriler.forEach((m) => {
    if(!sipMus[mId(m)]) return;
    const z = temaslar(m).filter((x) => (x.tur || "ziyaret") === "ziyaret").sort((a, b) => b.ts - a.ts)[0];
    const gun = z ? gunFarki(z.ts, simdiMs) : null;
    if(gun === null || gun >= 45) ziyaretsiz.push({ m, gun });
  });
  ziyaretsiz.sort((a, b) => (b.gun === null ? 9999 : b.gun) - (a.gun === null ? 9999 : a.gun)).slice(0, 5).forEach(({ m, gun }) => {
    t.push({ anahtar: "ziyaretsiz:" + mId(m), bolum: "sessiz", dikkat: false, musteriler: [mKisa(m)], veri: { firma: m.ad, gunOnce: gun, yer: [m.sehir, m.il].filter(Boolean).join(" - ") },
      sablon: m.ad + (gun === null ? " hiç ziyaret edilmemiş." : " " + gun + " gündür ziyaret edilmedi."), oneri: "Rotanıza ekleyin." });
  });

  // 8) Bölge dengesi (bu ay ziyaretler — temas bölgesi, yoksa müşteri ilçesi)
  const ayBas = anahtardanMs(bugun.slice(0, 8) + "01");
  const bolgeSay = {};
  musteriler.forEach((m) => temaslar(m).forEach((z) => {
    if(z.ts < ayBas || (z.tur || "ziyaret") !== "ziyaret") return;
    const b = (z.bolge || m.sehir || m.il || "").toString().trim(); if(!b) return;
    bolgeSay[b] = (bolgeSay[b] || 0) + 1;
  }));
  const bolgeler = Object.entries(bolgeSay).sort((a, b) => b[1] - a[1]);
  if(bolgeler.length && bolgeler[0][1] >= 5){
    const az = ziyaretsiz.map((x) => (x.m.sehir || x.m.il || "")).filter(Boolean).filter((b) => !bolgeSay[b]);
    t.push({ anahtar: "bolge:" + bugun.slice(0, 7), bolum: "plan", dikkat: false, musteriler: [],
      veri: { buAyZiyaretler: Object.fromEntries(bolgeler.slice(0, 6)), ihmalEdilenYerler: Array.from(new Set(az)).slice(0, 4) },
      sablon: "Bu ay en çok " + bolgeler[0][0] + " (" + bolgeler[0][1] + " ziyaret) gittiniz" + (az.length ? "; " + Array.from(new Set(az)).slice(0, 3).join(", ") + " tarafına hiç gitmediniz." : "."),
      oneri: az.length ? "Önümüzdeki günlerde o tarafa bir tur planlayın." : "" });
  }

  // 8b) POTANSİYEL MÜŞTERİLER (30.12.2026, Abdullah onayı): 7+ gündür iletişim kurulmayan her firma DİKKAT; genel durum satırı.
  //     Yön önerisi yalnız notta bilinen bir yer adı (bölge listesi, müşteri ilçe/il) geçiyorsa yazılır.
  const potansiyel = Object.values(girdi.potansiyel || {}).filter((p) => p && p.ts && p.metin);
  if(potansiyel.length){
    const katla = (x) => String(x || "").toLocaleLowerCase("tr-TR").trim();
    const yerler = Array.from(new Set(diziyeCevir(girdi.bolgeler && girdi.bolgeler.liste).map((b) => b && b.ad)
      .concat(musteriler.flatMap((m) => [m.sehir, m.il])).map((x) => String(x || "").trim()).filter((x) => x.length >= 3)));
    const ayir = (metin) => {
      const m = String(metin).trim(); const i = m.search(/\s[—–\-:]\s|,|:/);
      if(i > 0) return { firma: m.slice(0, i).trim(), not: m.slice(i).replace(/^[\s—–\-:,]+/, "").trim() };
      const p = m.split(/\s+/); return { firma: p.slice(0, 2).join(" "), not: p.slice(2).join(" ") };
    };
    const yerBul = (metin) => { const k = katla(metin); return yerler.find((y) => k.includes(katla(y))) || ""; };
    const bekleyen = potansiyel.filter((p) => !p.temas);
    bekleyen.filter((p) => gunFarki(p.ts, simdiMs) >= 7).sort((a, b) => a.ts - b.ts).slice(0, 5).forEach((p) => {
      const { firma, not } = ayir(p.metin); const gun = gunFarki(p.ts, simdiMs); const yer = yerBul(p.metin);
      t.push({ anahtar: "potansiyel:" + p.ts, bolum: "potansiyel", dikkat: true, musteriler: [], vurgu: [firma], link: "potansiyel",
        veri: { firma, gunBekliyor: gun, not: not.slice(0, 160), yer },
        sablon: firma + " " + gun + " gündür listenizde bekliyor, iletişim kurulmadı" + (not ? " (not: “" + not.slice(0, 120) + "”)" : "") + ".",
        oneri: yer ? yer + " tarafına gittiğinizde uğrayın." : "Arayıp tanışın." });
    });
    const haftaBas = simdiMs - 7 * GUN;
    const yeni = bekleyen.filter((p) => p.ts >= haftaBas).sort((a, b) => b.ts - a.ts).map((p) => ayir(p.metin).firma);
    const ayAnah = bugun.slice(0, 7);
    const oldu = potansiyel.filter((p) => p.temas && p.sonuc === "musteri" && p.temasTs && gunAnahtari(p.temasTs).slice(0, 7) === ayAnah).map((p) => ayir(p.metin).firma);
    if(bekleyen.length || oldu.length){
      t.push({ anahtar: "potansiyelOzet:" + bugun, bolum: "potansiyel", dikkat: false, musteriler: [], vurgu: yeni.slice(0, 4).concat(oldu.slice(0, 4)), link: "potansiyel",
        veri: { bekleyen: bekleyen.length, buHaftaYeni: yeni.slice(0, 4), buAyMusteriOlan: oldu.slice(0, 4) },
        sablon: "Listenizde " + bekleyen.length + " firma iletişim bekliyor" + (yeni.length ? ", bu hafta " + yeni.length + " yeni kayıt eklediniz: " + yeni.slice(0, 4).join(", ") : "") + "."
          + (oldu.length ? " Bu ay " + oldu.length + " potansiyel firma müşteri oldu: " + oldu.slice(0, 4).join(", ") + "." : ""),
        oneri: bekleyen.length >= 2 ? "Bu hafta en az ikisini arayın." : (bekleyen.length ? "Bu hafta arayın." : "") });
    }
  }

  // 9) Hedef: bu ay satış, kalan, kalan iş günü; ≤5 iş günü kala geçen ay/yıl bu dönemde sipariş verenler
  const hedef = Number(girdi.hedef) || 0;
  const ayAnahtar = bugun.slice(0, 7);
  const buAy = siparisler.filter((k) => gunAnahtari(k.ts).slice(0, 7) === ayAnahtar).reduce((s, k) => s + kayitToplam(k), 0);
  if(hedef > 0){
    const kalan = Math.max(0, hedef - buAy); const ig = kalanIsGunu(simdiMs);
    const veri = { hedef: euro(hedef), gerceklesen: euro(buAy), kalan: euro(kalan), yuzde: Math.round(buAy / hedef * 100), kalanIsGunu: ig };
    let oneri = kalan > 0 ? "Günlük ortalama " + euro(kalan / Math.max(1, ig)) + " gerekiyor." : "Hedef tamam, tebrikler!";
    if(kalan > 0 && ig <= 5){
      const gun = Number(bugun.slice(8, 10));
      const donem = (y, a) => siparisler.filter((k) => { const g = gunAnahtari(k.ts); return g.slice(0, 7) === y + "-" + String(a).padStart(2, "0") && Number(g.slice(8, 10)) >= gun; });
      const y = Number(bugun.slice(0, 4)), a = Number(bugun.slice(5, 7));
      const gecenAy = donem(a === 1 ? y - 1 : y, a === 1 ? 12 : a - 1), gecenYil = donem(y - 1, a);
      const grupla = (l) => { const o = {}; l.forEach((k) => { const m = bul(k); if(!m) return; (o[mId(m)] = o[mId(m)] || { m, top: 0 }).top += kayitToplam(k); }); return Object.values(o).sort((p, q) => q.top - p.top).slice(0, 4); };
      const ga = grupla(gecenAy), gy = grupla(gecenYil);
      veri.gecenAyBuDonem = ga.map((x) => ({ firma: x.m.ad, tutar: euro(x.top) }));
      veri.gecenYilBuDonem = gy.map((x) => ({ firma: x.m.ad, tutar: euro(x.top) }));
      const adlar = ga.concat(gy).map((x) => x.m);
      if(adlar.length) oneri = "Geçen ay/yıl bu günlerde sipariş verenler: " + ga.concat(gy).map((x) => x.m.ad + " (" + euro(x.top) + ")").join(", ") + ". Arasanız farkı kapatabilirsiniz.";
      t.push({ anahtar: "hedef:" + bugun, bolum: "hedef", dikkat: true, musteriler: adlar.map(mKisa), veri,
        sablon: "Ayın bitmesine " + gunSayisiYaz(ig) + " iş günü kaldı: " + veri.gerceklesen + " / " + veri.hedef + ", kalan " + veri.kalan + ".", oneri });
    }else{
      t.push({ anahtar: "hedef:" + bugun, bolum: "hedef", dikkat: false, musteriler: [], veri,
        sablon: "Bu ay " + veri.gerceklesen + " / " + veri.hedef + " (%" + veri.yuzde + "), kalan " + veri.kalan + ", " + ig + " iş günü.", oneri });
    }
  }

  // 10) Dünün özeti
  const dunK = tumKayit.filter((k) => gecerliKayit(k) && gunAnahtari(k.ts) === dun);
  const dunTemas = musteriler.reduce((s, m) => s + temaslar(m).filter((z) => gunAnahtari(z.ts) === dun).length, 0);
  if(dunK.length || dunTemas){
    const say = (tip) => dunK.filter((k) => k._tip === tip).length;
    const sipTop = dunK.filter((k) => k._tip === "siparis").reduce((s, k) => s + kayitToplam(k), 0);
    t.push({ anahtar: "dun:" + dun, bolum: "dun", dikkat: false, musteriler: [],
      veri: { temas: dunTemas, siparis: say("siparis"), siparisTutar: euro(sipTop), teklif: say("teklif") + say("proforma"), numune: say("numune") },
      sablon: "Dün " + dunTemas + " temas, " + say("siparis") + " sipariş (" + euro(sipTop) + "), " + (say("teklif") + say("proforma")) + " teklif girdiniz.", oneri: "" });
  }

  // 11) Dünkü işaretler: bakılmayanlar + "yarına at" / "ileri tarih" ile bugüne gelenler
  const dunOzet = girdi.oncekiOzetler && girdi.oncekiOzetler[dun];
  const dunIsaret = (girdi.isaretler && girdi.isaretler[dun]) || {};
  if(dunOzet && Array.isArray(dunOzet.maddeler)){
    const bakilmayan = dunOzet.maddeler.filter((md) => md && md.id && !dunIsaret[md.id] && md.bolum !== "dun" && md.bolum !== "hedef");
    if(bakilmayan.length){
      const adlar = Array.from(new Set(bakilmayan.flatMap((md) => (md.musteriler || []).map((x) => x.ad)))).slice(0, 6);
      t.push({ anahtar: "bakilmayan:" + dun, bolum: "once", dikkat: true, musteriler: bakilmayan.flatMap((md) => md.musteriler || []).slice(0, 6), bkz: dun,
        veri: { sayi: bakilmayan.length, firmalar: adlar },
        sablon: "Dün " + bakilmayan.length + " konuya bakmadınız, geri bildirim yok" + (adlar.length ? ": " + adlar.join(", ") : "") + ".", oneri: "Bugün bakıp işaretleyin." });
    }
  }
  Object.entries(girdi.isaretler || {}).forEach(([gunA, liste]) => {
    const oz = girdi.oncekiOzetler && girdi.oncekiOzetler[gunA]; if(!oz || !Array.isArray(oz.maddeler)) return;
    Object.entries(liste || {}).forEach(([id, i]) => {
      if(!i) return;
      const tasin = (i.d === "yarin" && gunA === dun) || (i.d === "ileri" && i.t === bugun);
      if(!tasin) return;
      const md = oz.maddeler.find((x) => x && x.id === id); if(!md) return;
      t.push({ anahtar: "tasinan:" + gunA + ":" + id, bolum: "once", dikkat: false, musteriler: md.musteriler || [], bkz: gunA,
        veri: { ozgunMetin: md.metin, ozgunOneri: md.oneri, ertelendigiGun: gunA },
        sablon: (i.d === "yarin" ? "Dün yarına attınız: " : "Bugüne ertelemiştiniz: ") + md.metin, oneri: md.oneri || "" });
    });
  });

  // bkz: aynı anahtar önceki günlerde de yazıldıysa ilk yazıldığı gün + kaç kez
  Object.keys(girdi.oncekiOzetler || {}).sort().forEach((gunA) => {
    const oz = girdi.oncekiOzetler[gunA]; if(!oz || !Array.isArray(oz.maddeler)) return;
    oz.maddeler.forEach((md) => {
      const x = t.find((y) => y.anahtar === md.anahtar); if(!x) return;
      x.oncekiSayi = (x.oncekiSayi || 0) + 1; if(!x.bkz) x.bkz = gunA;
    });
  });
  return t;
}

// ---------------------------------------------------------------- YAPAY ZEKÂ
const YONERGE = [
  "Sen WEİCON Kimya Türkiye'nin Ankara ve Karadeniz satış temsilcisi Abdullah Bey'in kişisel satış asistanısın.",
  "Sana programdaki kayıtlardan çıkarılmış TESPİTLER (JSON) verilecek. Her tespit için bir ajanda notu yaz.",
  "Kurallar:",
  "- Yalnız tespitteki bilgileri kullan; tespitte olmayan hiçbir firma, sayı, tarih, ürün UYDURMA.",
  "- Samimi, kısa, saygılı Türkçe; 'siz' diye hitap et. Her not en çok 2 kısa cümle (metin) + en çok 1 kısa öneri cümlesi (oneri).",
  "- metin: durumu ve gerekçesini söyle (ör. kaç günde bir sipariş verdiği, kaç gün geçtiği).",
  "- oneri: ne yapması gerektiğini söyle (ara, uğra, Temas'a not et, kontrol et...). Gerek yoksa boş bırak.",
  "- Firma adlarını tespitteki yazımla aynen yaz.",
  "- oncekiSayi varsa 'size daha önce N kez hatırlattım' gibi ekleyebilirsin.",
  "- Tespitlerin SIRASINI ve SAYISINI koru; her tespit için tam bir not dön.",
  "Yanıt yalnız JSON: {\"notlar\":[{\"i\":<tespit sırası>,\"metin\":\"...\",\"oneri\":\"...\"}]}"
].join("\n");

async function yapayZekaNotlari(tespitler, { anahtar, model, fetchFn }){
  if(!anahtar || !tespitler.length) return null;
  const f = fetchFn || fetch;
  const girdi = tespitler.map((x, i) => ({ i, bolum: x.bolum, dikkat: x.dikkat, veri: x.veri, oncekiSayi: x.oncekiSayi || 0, ornek: x.sablon }));
  const yanit = await f("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + anahtar },
    body: JSON.stringify({ model: model || "gpt-4o-mini", temperature: 0.4, response_format: { type: "json_object" },
      messages: [{ role: "system", content: YONERGE }, { role: "user", content: JSON.stringify({ bugun: "Abdullah Bey'in bugünkü tespitleri", tespitler: girdi }) }] })
  });
  if(!yanit.ok) throw new Error("OpenAI " + yanit.status);
  const j = await yanit.json();
  const icerik = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  const p = JSON.parse(icerik || "{}");
  return Array.isArray(p.notlar) ? p.notlar : null;
}

function temizMetin(s, azami){ return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, azami); }

// Tespit + (varsa) yapay zekâ notu → kaydedilecek madde listesi
function maddeleriOlustur(tespitler, notlar){
  const sira = (b) => { const i = BOLUMLER.indexOf(b); return i === -1 ? 99 : i; };
  const maddeler = tespitler.map((x, i) => {
    const n = notlar && notlar.find((y) => y && Number(y.i) === i);
    let metin = n && temizMetin(n.metin, 400);
    // yapay zekâ firma adını değiştirdiyse ya da boş döndüyse şablona düş
    if(!metin || x.musteriler.some((m) => m.ad && !metin.includes(m.ad) && !x.sablon.includes("…")) || (x.vurgu || []).some((v) => v && !metin.includes(v))) metin = null;
    return {
      id: "", anahtar: x.anahtar, bolum: x.bolum, dikkat: !!x.dikkat,
      metin: metin || x.sablon, oneri: metin ? temizMetin(n.oneri, 240) : x.oneri,
      musteriler: x.musteriler.filter((m) => m.ad).slice(0, 8), bkz: x.bkz || null, oncekiSayi: x.oncekiSayi || 0,
      vurgu: (x.vurgu || []).filter(Boolean).slice(0, 8), link: x.link || null,
      kaynak: metin ? "yz" : "kural"
    };
  });
  maddeler.sort((a, b) => sira(a.bolum) - sira(b.bolum) || (b.dikkat - a.dikkat));
  // 31.12.2026 (Abdullah onayı): kimlik sıra numarasından değil maddenin anahtarından üretilir;
  // özet yeniden hazırlanınca işaretler (okundu / yarına at …) başka maddeye kaymaz.
  const kullanilan = {};
  maddeler.forEach((m) => {
    let id = maddeKimligi(m.anahtar);
    if(kullanilan[id]){ kullanilan[id]++; id += "_" + kullanilan[id]; } else kullanilan[id] = 1;
    m.id = id;
  });
  return maddeler;
}

// Anahtardan kısa, veritabanı anahtarına uygun kimlik (FNV-1a 32 bit, 36 tabanı): "k" + harf/rakam
function maddeKimligi(anahtar){
  let h = 0x811c9dc5;
  const s = String(anahtar || "");
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return "k" + h.toString(36);
}

async function ozetHazirla(girdi, simdiMs, ai){
  const tespitler = tespitleriCikar(girdi, simdiMs);
  let notlar = null, yzHata = null;
  try{ notlar = await yapayZekaNotlari(tespitler, ai || {}); }catch(e){ yzHata = String(e && e.message || e).slice(0, 120); }
  const maddeler = maddeleriOlustur(tespitler, notlar);
  return {
    tarih: gunAnahtari(simdiMs), olusturma: simdiMs, maddeler,
    sayac: { dikkat: maddeler.filter((m) => m.dikkat).length, oneri: maddeler.filter((m) => !m.dikkat).length, toplam: maddeler.length },
    kaynak: notlar ? "openai" : "kural", yzHata: yzHata || null
  };
}

module.exports = { tespitleriCikar, maddeleriOlustur, maddeKimligi, ozetHazirla, yapayZekaNotlari, gunAnahtari, anahtardanMs, kalanIsGunu, trTarih, BOLUMLER };
