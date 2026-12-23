/*
  odenebilir-komisyon-render.js — VERSİYON: TKP.23.12.26-13:22.1889
  ================================================================
  04.11.2026 (Abdullah onayı — mockup üzerinden) YENİDEN TASARIM:
  1) FOTOĞRAF YÜKLEME / OCR KALDIRILDI (Tesseract, sıkıştırma, 1./2. Fotoğraf).
  2) AY BAŞI + AY SONU: her biri tarih + tutar. Ay Başı, bir önceki ayın
     Ay Sonu'ndan otomatik devreder (komisyon-donem-data.js) ve kilitli gelir;
     ilk ay (devir yok) elle yazılır. Ay Sonu elle yazılır.
  3) KAYDET TUŞU YOK: kutudan çıkınca (blur) ve sayfadan çıkarken /
     arka plana giderken otomatik kaydedilir.
  4) ÖDENEBİLİR KOMİSYON = Ay Sonu tutarı − Ay Başı tutarı (tarihi yeni olan −
     eski olan). Brüt Prim hesabı maas-ortak-hesap.js'te DEĞİŞMEDEN kalır:
     "birinci" = Ay Başı, "ikinci" = Ay Sonu (aylar:{1:tutar}) — Maaş Hesaplama
     ve Net Maaş sayfaları aynı sonucu otomatik alır.
  5) Ekstra Kayıp Prim (elle) korunur; Brüt Prim'e eklenir.
  6) Ay kapanınca (Maaş Hesaplama'dan) bu sayfa o ayı kilitler (‹ ile salt
     okunur görülür), yeni aya geçer; yeni Ay Başı = kapanan Ay Sonu.
  7) 20.12.2026 (Abdullah onayı — mockup): "Komisyon Bilgileri" tablosu (AY BAŞI / AY SONU
     sütunları; Tarih · Ödenebilir Komisyon · Komisyon satırları) + "Komisyon Kontrolü":
     merkez ofis (Ay Sonu − Ay Başı) komisyonu ↔ programın aynı tarihler arası satış primi. Komisyon
     HESAPLAMAYA GİRMEZ (yalnız doğruluk kontrolü); brüt/net hesabı DEĞİŞMEDİ.
  8) 20.12.2026 (Abdullah onayı — mockup) AY BAŞI KAÇIŞ PLANI: kilitli (devreden) Ay Başı
     "✎ Ay başını düzelt" + onay penceresiyle açılıp elle düzeltilir; otomatik değer
     kayıtta saklanır, "↺ Otomatik değere dön" ile geri alınır; ikisi Güvenlik Günlüğü'ne.
*/

var AY_ADLARI = ["","Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

/* 14.11.2026: öğe sayfada yoksa (HTML ile JS farklı sürümde kalmışsa) sayfa çökmesin —
   boş, ekranda görünmeyen bir yedek öğe döner ve eksik id konsola yazılır. */
var __eksikIdler = {};
function el(id){
  var e = document.getElementById(id);
  if(e) return e;
  if(!__eksikIdler[id]){ __eksikIdler[id] = 1; try{ console.warn("odenebilir-komisyon: HTML'de öğe yok → " + id); }catch(_){} }
  return document.createElement("div");
}

function fmtTL(n){
  return (n||0).toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2});
}
function fmtTL_BN(n){ return fmtTL(n) + " TL"; }
function fmtIsaretli(n){ return (n>=0 ? "+" : "−") + fmtTL(Math.abs(n)) + " TL"; }
function fmtOranSadece_BN(brut, net){
  if(!brut) return "%0,00 kesinti";
  var oran = (brut-net)/brut*100;
  return "%" + oran.toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2}) + " kesinti";
}
function htmlEsc_BN(t){
  return String(t == null ? "" : t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

// "2.500,00" / "2500,5" / "2500.50" / "2500" / "-1.200,00 TL" → sayı (geçersizse NaN).
function tutarParse(metin){
  var t = String(metin||"").trim().replace(/\s/g,"").replace(/TL$/i,"");
  if(!t) return NaN;
  var eksi = false;
  if(t.charAt(0) === "-" || t.charAt(0) === "−"){ eksi = true; t = t.slice(1); }
  if(t.indexOf(",") !== -1) t = t.replace(/\./g,"").replace(",",".");
  else if(/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g,"");
  if(!/^\d+(\.\d+)?$/.test(t)) return NaN;
  var n = parseFloat(t);
  return eksi ? -n : n;
}
var ekstraTutarParse_BN = tutarParse;

// "gg.aa.yyyy" → "yyyy-aa-gg" (geçersizse null)
function tarihParse(metin){
  var m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(metin||"").trim());
  if(!m) return null;
  var g = parseInt(m[1],10), a = parseInt(m[2],10), y = parseInt(m[3],10);
  if(a<1 || a>12 || g<1 || y<2000 || y>2100) return null;
  var d = new Date(y, a-1, g);
  if(d.getFullYear() !== y || d.getMonth() !== a-1 || d.getDate() !== g) return null;
  return y + "-" + ("0"+a).slice(-2) + "-" + ("0"+g).slice(-2);
}
function tarihGoster(iso){
  if(!iso) return "";
  var p = String(iso).split("-");
  if(p.length !== 3) return "";
  return p[2] + "." + p[1] + "." + p[0];
}

/* ---------------------------------------------------------------------
   DURUM
   --------------------------------------------------------------------- */
var okGezinmeOfset = 0;      // 0 = açık (canlı) dönem; 1+ = kapalı dönem (salt okunur)
var okSenkronBitti = false;  // açık dönem Firebase ile eşitlenmeden kayıt yapılmaz
var okArsivVeri = null;
var okArsivAnahtar = null;
var okBasiKilitAcik = false; // 20.12.2026: "✎ Ay başını düzelt" onayıyla devir kilidi bu oturumda açıldı mı

function okAcikDonem(){
  try{ return MaasKayitData.acikDonem(); }catch(e){ return null; }
}
/* 04.12.2026 (Abdullah onayı): ÖNCEKİ AYDAN DEVREDEN Ay Başı'nın tarihi her zaman yeni ayın 1'i görünür
   (gerçek okuma tarihi notta: "17.11.2026 okuması"). Eski devir kayıtları (tarih = önceki ayın okuma günü)
   Firebase'de DEĞİŞMEDEN kalır; yalnız ekranda/denetimde 1'i kullanılır. Prim hesabı tarihe bakmaz. */
function devirKaydiniHazirla(kayit, anahtar){
  if(!kayit || !kayit.devir || !anahtar) return kayit;
  var k = {};
  for(var a in kayit){ if(Object.prototype.hasOwnProperty.call(kayit, a)) k[a] = kayit[a]; }
  var birinci = anahtar + "-01";
  if(!k.kaynakTarih && k.tarih && k.tarih !== birinci) k.kaynakTarih = k.tarih;
  k.tarih = birinci;
  return k;
}
function okGecerliDonem(){
  try{
    var acik = okAcikDonem();
    var d = KomisyonDonemData.gecerliDonem();
    if(!acik || !d) return null;
    var anahtar = KomisyonDonemData.donemAnahtariUret(acik.ay, acik.yil);
    if(d.donemAnahtari !== anahtar) return null;
    if(!(d.birinci && d.birinci.devir)) return d;
    var kopya = {};
    for(var a in d){ if(Object.prototype.hasOwnProperty.call(d, a)) kopya[a] = d[a]; }
    kopya.birinci = devirKaydiniHazirla(d.birinci, anahtar);
    return kopya;
  }catch(e){ return null; }
}

/* ---------------------------------------------------------------------
   GİRİŞ KUTULARI
   --------------------------------------------------------------------- */
var GIRISLER = {
  birinci: {tarih: "okBasiTarih", tutar: "okBasiTutar"},
  ikinci:  {tarih: "okSonuTarih", tutar: "okSonuTutar"}
};

function girisYaz(inp, deger){
  if(document.activeElement === inp) return; // kullanıcı yazarken ezme
  inp.value = deger;
}

function girisleriDoldur(basi, sonu, kilitliBasi, kilitliSonu){
  var kutular = [
    {slot:"birinci", kayit:basi, kilit:kilitliBasi},
    {slot:"ikinci",  kayit:sonu, kilit:kilitliSonu}
  ];
  kutular.forEach(function(k){
    var t = el(GIRISLER[k.slot].tarih), u = el(GIRISLER[k.slot].tutar);
    t.readOnly = !!k.kilit; u.readOnly = !!k.kilit;
    // 20.12.2026: kilit görünümü sütun başlığında (AY BAŞI / AY SONU) — kutular tablo hücresi oldu.
    el(k.slot === "birinci" ? "okBasiBas" : "okSonuBas").classList.toggle("okb-bas--kilit", !!k.kilit);
    // Kullanıcının yazdığı ama henüz kaydedilmemiş / hatalı değeri EZME.
    var hatali = t.classList.contains("ok-giris--hata") || u.classList.contains("ok-giris--hata");
    var kirli = t.dataset.kirli === "1" || u.dataset.kirli === "1";
    if(hatali) return;
    if(k.kayit){
      girisYaz(t, k.kayit.tarih ? tarihGoster(k.kayit.tarih) : "");
      girisYaz(u, fmtTL_BN(KomisyonDonemData.kayitTutar(k.kayit)));
      if(document.activeElement !== t && document.activeElement !== u){ t.dataset.kirli = "0"; u.dataset.kirli = "0"; }
    } else if(!kirli || k.kilit){
      girisYaz(t, ""); girisYaz(u, "");
    }
  });
}

function tarihMaskele(inp){
  var r = inp.value.replace(/\D/g,"").slice(0,8);
  var s = r;
  if(r.length > 4) s = r.slice(0,2) + "." + r.slice(2,4) + "." + r.slice(4);
  else if(r.length > 2) s = r.slice(0,2) + "." + r.slice(2);
  inp.value = s;
}

// Ay Başı / Ay Sonu → otomatik kaydet (blur, sayfadan çıkış). Eksik/geçersizse
// kaydetmez; tarih+tutar ikisi de geçerliyse ve değiştiyse yazar.
function otomatikTarih(slot, d, mevcut){
  var p = String(d.donemAnahtari || "").split("-"), y = parseInt(p[0],10), a = parseInt(p[1],10);
  if(!y || !a) return null;
  var iki = function(n){ return ("0"+n).slice(-2); };
  var iso = function(t){ return t.getFullYear() + "-" + iki(t.getMonth()+1) + "-" + iki(t.getDate()); };
  if(slot === "birinci") return (mevcut && mevcut.tarih) || (y + "-" + iki(a) + "-01");
  var bugun = new Date(), ilk = new Date(y, a-1, 1), son = new Date(y, a, 0);
  var t = bugun > son ? son : (bugun < ilk ? ilk : bugun);
  return iso(t);
}
function slotKaydetDene(slot){
  try{
    if(okGezinmeOfset !== 0 || !okSenkronBitti) return;
    var d = okGecerliDonem();
    if(!d) return;
    var tI = el(GIRISLER[slot].tarih), uI = el(GIRISLER[slot].tutar);
    if(tI.readOnly) return;
    var mevcut = d[slot] || null;
    var tutar = tutarParse(uI.value);
    var bos = !uI.value.trim();
    // 23.12.2026 (Abdullah onayı): tarih elle girilmez. Tutar değişmediyse eski tarih korunur;
    // değiştiyse Başlangıç = kendi tarihi / dönemin 1'i, Güncelleme = bugün (dönem ayının içinde kalacak şekilde).
    var tarih = (mevcut && mevcut.tarih && !isNaN(tutar) && Math.abs(KomisyonDonemData.kayitTutar(mevcut) - tutar) < 0.005)
      ? mevcut.tarih : otomatikTarih(slot, d, mevcut);
    tI.value = tarih ? tarihGoster(tarih) : "";
    var notEl = el(slot === "ikinci" ? "okSonuNot" : "okBasiNot");
    tI.classList.toggle("ok-giris--hata", !!tI.value.trim() && !tarih);
    uI.classList.toggle("ok-giris--hata", !!uI.value.trim() && isNaN(tutar));

    if(bos){
      // 20.12.2026: devreden / düzeltilmiş Ay Başı silinmez (kaçış: "↺ Otomatik değere dön").
      if(slot === "birinci" && mevcut && (mevcut.devir || mevcut.otomatik)){ okGorunumDoldur(); return; }
      if(mevcut){
        KomisyonDonemData.slotSil(slot, function(ok, err){ if(!ok) hataGoster("Silinemedi: " + (err && err.message)); });
      }
      return;
    }
    if(!tarih || isNaN(tutar)) return; // henüz tamamlanmadı

    // Ay Sonu tarihi Ay Başı tarihinden önce olamaz (fark yönü bozulur).
    if(slot === "ikinci" && d.birinci && d.birinci.tarih && tarih < d.birinci.tarih){
      notEl.hidden = false; notEl.className = "ok-tutar-kutu-not ok-tutar-kutu-not--hata";
      notEl.textContent = "Tarih, ay başı tarihinden (" + tarihGoster(d.birinci.tarih) + ") önce olamaz.";
      tI.classList.add("ok-giris--hata");
      return;
    }
    if(slot === "birinci" && d.ikinci && d.ikinci.tarih && tarih > d.ikinci.tarih){
      var sNot = el("okBasiNot");
      sNot.hidden = false; sNot.className = "ok-tutar-kutu-not ok-tutar-kutu-not--hata";
      sNot.textContent = "Tarih, ay sonu tarihinden (" + tarihGoster(d.ikinci.tarih) + ") sonra olamaz.";
      tI.classList.add("ok-giris--hata");
      return;
    }
    notEl.hidden = true;

    if(mevcut && mevcut.tarih === tarih && Math.abs(KomisyonDonemData.kayitTutar(mevcut) - tutar) < 0.005) return; // değişmedi
    var kayit = {tarih: tarih, tutar: tutar, aylar: {1: tutar}, kayitZamani: Date.now()};
    // 20.12.2026 (Abdullah onayı — mockup): devreden Ay Başı elle düzeltilirse otomatik değer saklanır.
    var otomatik = null;
    if(slot === "birinci" && mevcut){
      if(mevcut.otomatik) otomatik = mevcut.otomatik;
      else if(mevcut.devir) otomatik = {tarih: mevcut.tarih, kaynakTarih: mevcut.kaynakTarih || null, tutar: KomisyonDonemData.kayitTutar(mevcut)};
    }
    if(otomatik){ kayit.elleDuzeltildi = true; kayit.otomatik = otomatik; }
    var eskiTutar = mevcut ? KomisyonDonemData.kayitTutar(mevcut) : null;
    KomisyonDonemData.slotKaydet(d.donemAnahtari, slot, kayit, function(ok, err){
      if(!ok){ hataGoster("Kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
      if(otomatik){
        okBasiKilitAcik = false;
        gunlukYazDene("ayBasiDuzeltme", "Ödenebilir komisyon ay başı (" + donemAdi(d.donemAnahtari) + "): "
          + fmtTL_BN(eskiTutar) + " → " + fmtTL_BN(tutar) + " · otomatik gelen " + fmtTL_BN(otomatik.tutar));
      }
    });
  }catch(e){ hataGoster("Kaydetme başarısız: " + e.message); }
}
/* ---------------------------------------------------------------------
   AY BAŞI KAÇIŞ PLANI (20.12.2026, Abdullah onayı — mockup)
   Devreden (kilitli) Ay Başı, onay penceresinden sonra elle düzeltilebilir;
   otomatik gelen değer kayıtta "otomatik" alanında saklanır ve
   "↺ Otomatik değere dön" ile geri alınır. Her ikisi Güvenlik Günlüğü'ne yazılır.
   --------------------------------------------------------------------- */
function donemAdi(anahtar){
  var p = String(anahtar || "").split("-");
  return (AY_ADLARI[parseInt(p[1],10)] || "") + " " + (p[0] || "");
}
function gunlukYazDene(tur, detay){
  try{ if(typeof window.istakipGunlukYaz === "function") window.istakipGunlukYaz(tur, detay); }catch(e){}
}
function ayBasiDuzeltPenceresi(){
  var d = okGecerliDonem();
  var basi = d && d.birinci;
  var komBasi = KomisyonDonemData.komisyonOku("birinci");
  if((!basi && komBasi === null) || okGezinmeOfset !== 0) return;
  var acik = okAcikDonem();
  var oncekiAy = acik ? (acik.ay === 1 ? 12 : acik.ay - 1) : 0;
  var ort = document.createElement("div");
  ort.className = "okd-ort";
  ort.innerHTML = "<div class='okd-kart' role='dialog' aria-modal='true'>"
    + "<h3>✎ BAŞLANGICI DÜZELT</h3>"
    + (basi ? "<div class='okd-kutu'><b>" + (basi.devir ? "OTOMATİK GELEN BAŞLANGIÇ" : "GİRİLEN BAŞLANGIÇ") + "</b><span>" + htmlEsc_BN(fmtTL_BN(KomisyonDonemData.kayitTutar(basi))) + "</span>"
      + "<i>" + htmlEsc_BN(basi.devir ? (AY_ADLARI[oncekiAy] || "Önceki ay") + " kapanışı" + (basi.kaynakTarih ? " · " + tarihGoster(basi.kaynakTarih) + " okuması" : "") : "Ödenebilir Komisyon") + "</i></div>" : "")
    + "<p>Kilidi açarsan başlangıç <b>tutarlarını</b> (Ödenebilir Komisyon ve Komisyon) elle değiştirebilirsin. Brüt ve net komisyon yeni değere göre yeniden hesaplanır.</p>"
    + (basi && basi.devir ? "<p>Otomatik gelen değer saklanır; istediğinde <b>↺ Otomatik değere dön</b> ile geri alınır. Değişiklik Güvenlik Günlüğü'ne yazılır.</p>" : "")
    + "<button type='button' class='okd-b' id='okdAc'>Kilidi Aç ve Düzelt</button>"
    + "<button type='button' class='okd-b okd-b--gri' id='okdVazgec'>Vazgeç</button></div>";
  document.body.appendChild(ort);
  var kapat = function(){ try{ ort.remove(); }catch(e){} };
  ort.addEventListener("click", function(ev){ if(ev.target === ort) kapat(); });
  ort.querySelector("#okdVazgec").onclick = kapat;
  ort.querySelector("#okdAc").onclick = function(){
    kapat();
    okBasiKilitAcik = true;
    acikDonemiCiz();
    var u = el("okBasiTutar");
    try{ u.focus(); }catch(e){}
  };
}
function ayBasiOtomatigeDon(){
  try{
    var d = okGecerliDonem();
    var basi = d && d.birinci;
    if(!basi || !basi.otomatik || okGezinmeOfset !== 0) return;
    var o = basi.otomatik;
    if(!confirm("Başlangıç otomatik gelen değere (" + fmtTL_BN(o.tutar) + ") dönsün mü?")) return;
    var kayit = {tarih: o.tarih, tutar: o.tutar, aylar: {1: o.tutar}, devir: true, kayitZamani: Date.now()};
    if(o.kaynakTarih) kayit.kaynakTarih = o.kaynakTarih;
    var eski = KomisyonDonemData.kayitTutar(basi);
    ["okBasiTarih","okBasiTutar"].forEach(function(id){ el(id).classList.remove("ok-giris--hata"); el(id).dataset.kirli = "0"; });
    KomisyonDonemData.slotKaydet(d.donemAnahtari, "birinci", kayit, function(ok, err){
      if(!ok){ hataGoster("Geri alınamadı: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
      okBasiKilitAcik = false;
      gunlukYazDene("ayBasiGeriAlindi", "Ödenebilir komisyon ay başı (" + donemAdi(d.donemAnahtari) + "): "
        + fmtTL_BN(eski) + " → otomatik " + fmtTL_BN(o.tutar));
    });
  }catch(e){ hataGoster("Geri alma başarısız: " + e.message); }
}

function tumunuKaydetDene(){ slotKaydetDene("birinci"); slotKaydetDene("ikinci"); komisyonKaydetDene("birinci"); komisyonKaydetDene("ikinci"); }

/* ---------------------------------------------------------------------
   MERKEZ OFİS KOMİSYONU (20.12.2026, Abdullah onayı — mockup)
   Ay Başı / Ay Sonu "Komisyon" satırı. HESAPLAMAYA GİRMEZ; yalnız
   "Komisyon Kontrolü"nde programın kendi primiyle karşılaştırılır
   (Ay Sonu − Ay Başı komisyonu). Her ay elle girilir (devretmez).
   --------------------------------------------------------------------- */
var KOMISYON_GIRIS = {birinci: "okBasiKomisyon", ikinci: "okSonuKomisyon"};

function komisyonGirisleriDoldur(basi, sonu, kilit, kilitBirinci){
  [["birinci", basi], ["ikinci", sonu]].forEach(function(p){
    var inp = el(KOMISYON_GIRIS[p[0]]);
    inp.readOnly = !!kilit || (p[0] === "birinci" && !!kilitBirinci);   // 23.12.2026: girilmiş BAŞLANGIÇ sabit
    if(inp.classList.contains("ok-giris--hata")) return;
    if(p[1] !== null && p[1] !== undefined){
      girisYaz(inp, fmtTL_BN(p[1]));
      if(document.activeElement !== inp) inp.dataset.kirli = "0";
    } else if(inp.dataset.kirli !== "1" || kilit){
      girisYaz(inp, "");
    }
  });
}

function komisyonKaydetDene(slot){
  try{
    if(okGezinmeOfset !== 0 || !okSenkronBitti) return;
    var d = okGecerliDonem();
    if(!d) return;
    var inp = el(KOMISYON_GIRIS[slot]);
    if(inp.readOnly) return;
    var metin = inp.value.trim();
    var tutar = metin ? tutarParse(metin) : null;
    inp.classList.toggle("ok-giris--hata", !!metin && isNaN(tutar));
    if(metin && isNaN(tutar)) return;
    var mevcut = KomisyonDonemData.komisyonOku(slot);
    if(tutar === null && mevcut === null) return;
    if(tutar !== null && mevcut !== null && Math.abs(mevcut - tutar) < 0.005) return; // değişmedi
    KomisyonDonemData.komisyonKaydet(d.donemAnahtari, slot, tutar, function(ok, err){
      if(!ok) hataGoster("Komisyon kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
    });
  }catch(e){ hataGoster("Komisyon kaydı başarısız: " + e.message); }
}

/* 20.12.2026 (Abdullah): merkez ofis komisyonu = Ay Sonu komisyonu − Ay Başı komisyonu
   (Ay Başı boşsa 0 sayılır); Ay Sonu yoksa null. */
function merkezKomisyonu(basi, sonu){
  if(sonu === null || sonu === undefined) return null;
  return Math.round((sonu - (basi || 0)) * 100) / 100;
}

/* Komisyon Kontrolü: merkez ofis (Ay Sonu − Ay Başı komisyonu) ↔ program (aynı ayın 1'inden
   Ay Sonu tarihine kadar yapılan satışların primi — Ana Sayfa "ay primi" ile aynı hesap).
   ay/yil: dönem; sonuTarihIso: Ay Sonu okuma tarihi (yoksa bugün / ay sonu); merkez: sayı ya da null. */
/* 23.12.2026 (Abdullah onayı): son giriş / son kontrol / son sipariş zamanları (gg.aa.yyyy · ss:dd). */
function okZamanMetni(ms, saatli){
  if(!(ms > 0)) return "";
  var d = new Date(ms), iki = function(n){ return ("0"+n).slice(-2); };
  var t = iki(d.getDate()) + "." + iki(d.getMonth()+1) + "." + d.getFullYear();
  return saatli === false ? t : t + " · " + iki(d.getHours()) + ":" + iki(d.getMinutes());
}
// Girilen rakamların altındaki yeşil satır: Ödenebilir Komisyon → kaydın kayitZamani; Komisyon → komisyonZaman/{slot}.
// kaynak: undefined = açık dönem (KomisyonDonemData), nesne = arşiv kaydı, null = kayıt yok.
function girisZamanlariniYaz(basi, sonu, kaynak){
  try{
    var yaz = function(id, ms){ var e = el(id); if(e) e.textContent = okZamanMetni(ms); };
    yaz("okBasiTutarZaman", basi && basi.kayitZamani);
    yaz("okSonuTutarZaman", sonu && sonu.kayitZamani);
    var kz = function(slot){
      if(kaynak === null || KomisyonDonemData.komisyonOku(slot, kaynak) === null) return 0;
      return KomisyonDonemData.komisyonZamanOku ? KomisyonDonemData.komisyonZamanOku(slot, kaynak) : 0;
    };
    yaz("okBasiKomisyonZaman", kz("birinci"));
    yaz("okSonuKomisyonZaman", kz("ikinci"));
  }catch(e){}
}
function kontrolCiz(ay, yil, sonuTarihIso, merkez, kaynak){
  try{
    var ayGunSayisi = new Date(yil, ay, 0).getDate();
    var sonGun = ayGunSayisi;
    var p = sonuTarihIso ? String(sonuTarihIso).split("-") : null;
    if(p && parseInt(p[0],10) === yil && parseInt(p[1],10) === ay){
      sonGun = parseInt(p[2],10);
    } else {
      var bugun = new Date();
      if(bugun.getFullYear() === yil && bugun.getMonth()+1 === ay) sonGun = bugun.getDate();
    }
    var iki = function(n){ return ("0"+n).slice(-2); };
    el("okKontrolAlt").textContent = AY_ADLARI[ay] + " primi · 01." + iki(ay) + "." + yil + " – " + iki(sonGun) + "." + iki(ay) + "." + yil;

    var program = null;
    if(typeof IsTakipData !== "undefined" && IsTakipData.hazirMi() && typeof IsTakipData.aralikPrimi === "function"){
      program = IsTakipData.aralikPrimi(ay, yil, sonGun);
    }
    el("okKontrolProgram").textContent = program === null ? "—" : fmtTL_BN(program);
    el("okKontrolMerkez").textContent = merkez === null ? "—" : fmtTL_BN(merkez);
    // 23.12.2026: PROGRAM altında prim kazandıran son siparişin tarihi · saati (silinirse bir önceki).
    var son = (program !== null && typeof IsTakipData.aralikSonPrimliSiparis === "function") ? IsTakipData.aralikSonPrimliSiparis(ay, yil, sonGun) : null;
    el("okKontrolProgramZaman").textContent = !son ? "—" : (son.ts ? okZamanMetni(son.ts) : iki(son.gun) + "." + iki(son.ay) + "." + son.yil);
    // MERKEZ OFİS altında son kontrol: komisyon rakamının en son kaydedildiği gün (yoksa Ay Sonu okuma tarihi).
    var mz = 0;
    if(kaynak !== null && typeof KomisyonDonemData !== "undefined" && KomisyonDonemData.komisyonZamanOku){
      mz = Math.max(KomisyonDonemData.komisyonZamanOku("birinci", kaynak), KomisyonDonemData.komisyonZamanOku("ikinci", kaynak));
    }
    el("okKontrolMerkezZaman").textContent = merkez === null ? "—" : (mz > 0 ? okZamanMetni(mz, false) : (sonuTarihIso ? tarihGoster(sonuTarihIso) : "—"));

    var kutu = el("okKontrolFark"), deger = el("okKontrolFarkDeger"), metin = el("okKontrolFarkMetin");
    kutu.classList.remove("okk-fark--var", "okk-fark--esit");
    el("okKontrolFarkBaslik").textContent = "FARK";
    if(merkez === null){
      deger.textContent = "—"; metin.textContent = "Güncelleme komisyonunu yazınca karşılaştırılır";
      return;
    }
    if(program === null){
      deger.textContent = "—"; metin.textContent = "Programın satış verisi yükleniyor";
      return;
    }
    var fark = Math.round((merkez - program) * 100) / 100;
    if(Math.abs(fark) < 0.01){
      kutu.classList.add("okk-fark--esit");
      deger.textContent = "✓ 0,00 TL"; metin.textContent = "İki sistem birbirini tutuyor";
    } else {
      kutu.classList.add("okk-fark--var");
      deger.textContent = fmtTL_BN(Math.abs(fark));
      // 20.12.2026 (Abdullah): "fazla / az" ifadesiyle etiket + kontrol uyarısı (turuncu zemin).
      el("okKontrolFarkBaslik").textContent = fark > 0 ? "FARK · MERKEZ OFİS FAZLA" : "FARK · MERKEZ OFİS AZ";
      metin.textContent = "Merkez ofis primi programdan " + fmtTL_BN(Math.abs(fark)) + (fark > 0 ? " fazla" : " az") + "\nKontrol edin";
    }
  }catch(e){ hataGoster("Komisyon kontrolü gösterilemedi: " + e.message); }
}

/* 23.12.2026 (Abdullah): BİM / Bilgi penceresi. İçerik (okBasiNot, Düzelt, Otomatiğe dön) mevcut kodla dolar;
   burada yalnız aç/kapa, "!" rozeti ve "düzeltme yok" yazısı. */
function bilgiDurumGuncelle(){
  try{
    var not = el("okBasiNot"), d = el("okBasiDuzeltBtn"), g = el("okBasiGeriBtn");
    var dikkat = (!not.hidden && /--hata|--duzelt/.test(not.className)) || !g.hidden;
    el("okBilgiRozet").hidden = !dikkat;
    el("okBilgiBos").hidden = !(not.hidden && d.hidden && g.hidden);
  }catch(e){}
}
function bilgiPenceresi(ac){
  var o = el("okBilgiPop"); if(!o) return;
  if(!ac){ o.hidden = true; return; }
  bilgiDurumGuncelle();
  var ust = document.querySelector(".app-ust-sabit");
  var alt = ust ? Math.max(0, ust.getBoundingClientRect().bottom) : 0;
  o.querySelector(".okb-pop").style.top = (alt + 6) + "px";
  o.hidden = false;
}
function girisOlaylariniBagla(){
  ["birinci","ikinci"].forEach(function(slot){
    var tI = el(GIRISLER[slot].tarih), uI = el(GIRISLER[slot].tutar);
    if(!tI || !uI) return;   /* 14.11.2026: öğe yoksa bu slotu atla, sayfa çökmesin */
    tI.addEventListener("input", function(){ tarihMaskele(tI); tI.classList.remove("ok-giris--hata"); tI.dataset.kirli = "1"; });
    uI.addEventListener("input", function(){ uI.classList.remove("ok-giris--hata"); uI.dataset.kirli = "1"; });
    uI.addEventListener("focus", function(){
      if(uI.readOnly) return;
      uI.value = uI.value.replace(/\s*TL$/i, "");
      try{ uI.select(); }catch(e){}
    });
    uI.addEventListener("blur", function(){
      var n = tutarParse(uI.value);
      if(!isNaN(n)) uI.value = fmtTL_BN(n);
      slotKaydetDene(slot);
      okGorunumDoldur();
    });
    tI.addEventListener("blur", function(){
      var iso = tarihParse(tI.value);
      if(iso) tI.value = tarihGoster(iso);
      slotKaydetDene(slot);
      okGorunumDoldur();
    });
    [tI, uI].forEach(function(inp){
      inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter"){ ev.preventDefault(); inp.blur(); } });
    });
  });
  ["birinci","ikinci"].forEach(function(slot){
    var inp = el(KOMISYON_GIRIS[slot]);
    inp.addEventListener("input", function(){ inp.classList.remove("ok-giris--hata"); inp.dataset.kirli = "1"; });
    inp.addEventListener("focus", function(){
      if(inp.readOnly) return;
      inp.value = inp.value.replace(/\s*TL$/i, "");
      try{ inp.select(); }catch(e){}
    });
    inp.addEventListener("blur", function(){
      var n = tutarParse(inp.value);
      if(!isNaN(n)) inp.value = fmtTL_BN(n);
      komisyonKaydetDene(slot);
      okGorunumDoldur();
    });
    inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter"){ ev.preventDefault(); inp.blur(); } });
  });
  // Sayfadan çıkış / uygulama arka plana → bekleyen yazıyı kaydet
  window.addEventListener("pagehide", tumunuKaydetDene);
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "hidden") tumunuKaydetDene(); });
}

/* ---------------------------------------------------------------------
   EKSTRA KAYIP PRİM
   --------------------------------------------------------------------- */
function ekstraEkleTiklandi(){
  try{
    var acik = MaasKayitData.acikDonem();
    var aciklamaEl = el("bnEkstraAciklama");
    var tutarEl = el("bnEkstraTutar");
    var tutar = tutarParse(tutarEl.value);
    if(!(tutar > 0)){ alert("Geçerli bir tutar yaz (örn. 2.500,00)."); tutarEl.focus(); return; }
    var btn = el("btnBnEkstraEkle");
    btn.disabled = true;
    KomisyonDonemData.ekstraEkle(KomisyonDonemData.donemAnahtariUret(acik.ay, acik.yil), aciklamaEl.value, tutar, function(ok, err){
      btn.disabled = false;
      if(!ok){ hataGoster("Ekstra kayıp prim eklenemedi: " + (err && err.message)); return; }
      aciklamaEl.value = ""; tutarEl.value = "";
    });
  }catch(e){ hataGoster("Ekstra kayıp prim eklenemedi: " + e.message); }
}

function ekstraSatirlariniCiz(liste, silinebilir){
  var tablo = el("bnFarkTablo");
  var govde = el("bnFarkTabloGovde");
  if(!liste.length){ tablo.hidden = true; govde.innerHTML = ""; return; }
  var html = "";
  liste.forEach(function(x){
    html += "<tr><td class='ok-ekstra-ac-td'><span class='ok-ekstra-rozet'>EKSTRA</span>" + htmlEsc_BN(x.aciklama || "Kayıp prim") + "</td>"
      + "<td class='ok-ekstra-tutar-td'>+" + fmtTL_BN(x.tutar)
      + (silinebilir ? "<button type='button' class='ok-ekstra-sil' data-id='" + htmlEsc_BN(x.id) + "' aria-label='Sil'>🗑</button>" : "")
      + "</td></tr>";
  });
  govde.innerHTML = html;
  tablo.hidden = false;
  govde.querySelectorAll(".ok-ekstra-sil").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      if(!confirm("Bu ekstra kayıp prim satırı silinsin mi?")) return;
      KomisyonDonemData.ekstraSil(id, function(ok, err){
        if(!ok) hataGoster("Ekstra kayıp prim silinemedi: " + (err && err.message));
      });
    };
  });
}

/* ---------------------------------------------------------------------
   ÖDENEBİLİR KOMİSYON KUTUSU + BRÜT → NET PRİM
   --------------------------------------------------------------------- */
/* 04.12.2026 (Abdullah onayı): iki panel — Ödenebilir Komisyon (BRÜT = ay farkı + ekstra prim) ve
   NET Ödenebilir Komisyon (brüt tutardan kesinti düşülmüş). Eski "Brüt Prim → Net Prim" tablosu kalktı.
   basi/sonu: Ay Başı / Ay Sonu kaydı (ya da null); ekstra: ekstra prim toplamı;
   brut/net: sayı ya da null (— gösterilir). */
function komisyonKutulariniYaz(basi, sonu, bosMetin, ekstra, brut, net){
  var kutu = el("okFarkKutu"), degerEl = el("okFarkDeger"), ekEl = el("okFarkEk"), altEl = el("okFarkAlt");
  ekstra = ekstra > 0 ? ekstra : 0;
  var fark = (basi && sonu) ? KomisyonDonemData.kayitTutar(sonu) - KomisyonDonemData.kayitTutar(basi) : null;

  degerEl.textContent = brut == null ? "—" : fmtIsaretli(brut);
  kutu.classList.toggle("ok-fark-kutu--eksi", fark != null && fark < 0 && !(ekstra > 0));

  var ek = "";
  if(brut != null && ekstra > 0){
    ek = (fark != null && fark < 0)
      ? "Ay farkı " + fmtIsaretli(fark) + " (0 sayıldı) + " + fmtTL_BN(ekstra) + " ekstra prim"
      : fmtTL_BN(Math.max(0, brut - ekstra)) + " komisyon + " + fmtTL_BN(ekstra) + " ekstra prim";
  } else if(brut != null && fark != null && fark < 0){
    ek = "Ay farkı " + fmtIsaretli(fark) + " · brüt prime 0 olarak yansır";
  }
  ekEl.textContent = ek; ekEl.hidden = !ek;

  altEl.textContent = (basi && sonu)
    ? "Bu hesaplama " + tarihGoster(basi.tarih) + " ile " + tarihGoster(sonu.tarih) + " arasında yapılmıştır"
    : bosMetin;

  el("okNetDeger").textContent = (brut == null || net == null) ? "—" : fmtIsaretli(net);
  el("okNetAlt").textContent = (brut == null || net == null) ? "—" : fmtOranSadece_BN(brut, net) + " düşüldü";
}

/* ---------------------------------------------------------------------
   AÇIK (CANLI) DÖNEM
   --------------------------------------------------------------------- */
function acikDonemiCiz(){
  try{
    var acik = okAcikDonem();
    if(!acik || typeof MaasOrtakHesap === "undefined") return;
    var d = okGecerliDonem();
    var basi = d && d.birinci || null;
    var sonu = d && d.ikinci || null;

    // Ay Başı kilidi: sadece önceki aydan DEVREDEN kayıt kilitli.
    var devir = !!(basi && basi.devir);
    var duzeltilmis = !!(basi && !basi.devir && basi.otomatik);
    // 23.12.2026 (Abdullah onayı): BAŞLANGIÇ'a girilmiş (ya da devreden) değer sabittir; "✎ Başlangıcı düzelt" ile açılır.
    var komBasi = KomisyonDonemData.komisyonOku("birinci");
    var basiKilit = !!basi && !okBasiKilitAcik, komKilit = komBasi !== null && !okBasiKilitAcik;
    girisleriDoldur(basi, sonu, basiKilit, false);
    komisyonGirisleriDoldur(komBasi, KomisyonDonemData.komisyonOku("ikinci"), false, komKilit);
    kontrolCiz(acik.ay, acik.yil, sonu && sonu.tarih, merkezKomisyonu(KomisyonDonemData.komisyonOku("birinci"), KomisyonDonemData.komisyonOku("ikinci")));
    girisZamanlariniYaz(basi, sonu);
    var kilitIk = el("okBasiKilit");
    kilitIk.textContent = (basiKilit || komKilit) ? "🔒" : "✎";
    kilitIk.hidden = !(basiKilit || komKilit || duzeltilmis || okBasiKilitAcik);
    el("okBasiDuzeltBtn").hidden = !(basiKilit || komKilit);
    el("okBasiGeriBtn").hidden = !duzeltilmis;
    var basiNot = el("okBasiNot");
    if(duzeltilmis && !basiNot.classList.contains("ok-tutar-kutu-not--hata")){
      basiNot.hidden = false; basiNot.className = "ok-tutar-kutu-not ok-tutar-kutu-not--duzelt";
      basiNot.textContent = "✎ Başlangıç elle düzeltildi · otomatik gelen: " + fmtTL_BN(basi.otomatik.tutar);
    } else if(devir){
      var oncekiAy = acik.ay === 1 ? 12 : acik.ay - 1;
      basiNot.hidden = false; basiNot.className = "ok-tutar-kutu-not";
      basiNot.textContent = "Başlangıç, " + AY_ADLARI[oncekiAy] + " ayı kapanışından otomatik geldi"
        + (basi.kaynakTarih ? " (" + tarihGoster(basi.kaynakTarih) + " okuması)" : "");
    } else if(!basiNot.classList.contains("ok-tutar-kutu-not--hata")){
      basiNot.hidden = true;
    }
    if(!devir && basiNot.classList.contains("ok-tutar-kutu-not--hata") && basi && sonu && basi.tarih <= sonu.tarih) basiNot.hidden = true;
    var sonuNot = el("okSonuNot");
    if(sonuNot.classList.contains("ok-tutar-kutu-not--hata") && sonu && basi && sonu.tarih >= basi.tarih) sonuNot.hidden = true;

    el("bnEkstraForm").hidden = false;
    var ekstraListe = KomisyonDonemData.ekstraListe();
    ekstraSatirlariniCiz(ekstraListe, true);

    var bosMetin = basi ? "Güncelleme tutarını yazınca hesaplanır" : "Başlangıç ve güncelleme tutarını yazınca hesaplanır";
    var h = MaasOrtakHesap.hesapla(acik.ay, acik.yil);
    if(!h.komisyonTamMi && !ekstraListe.length){
      komisyonKutulariniYaz(basi, sonu, bosMetin, 0, null, null);
    } else {
      komisyonKutulariniYaz(basi, sonu, bosMetin, h.ekstraPrim, h.brutPrim, h.sonuc.netPrim);
    }
  }catch(e){ hataGoster("Ödenebilir komisyon gösterilemedi: " + e.message); }
}

/* ---------------------------------------------------------------------
   KAPALI DÖNEM (salt okunur)
   --------------------------------------------------------------------- */
function kapaliDonemiCiz(k){
  var anahtar = k.yil + "-" + ("0"+k.ay).slice(-2);
  okArsivAnahtar = anahtar;
  okArsivVeri = null;
  el("bnEkstraForm").hidden = true;
  el("okBasiKilit").hidden = false;
  el("okBasiKilit").textContent = "🔒";
  el("okBasiDuzeltBtn").hidden = true;
  el("okBasiGeriBtn").hidden = true;
  el("okBasiNot").hidden = true;
  var sNot = el("okSonuNot");
  sNot.hidden = false; sNot.className = "ok-tutar-kutu-not";
  sNot.textContent = "🔒 Kapalı dönem (salt okunur)";
  girisleriDoldur(null, null, true, true);
  komisyonGirisleriDoldur(null, null, true);
  girisZamanlariniYaz(null, null, null);
  kontrolCiz(k.ay, k.yil, null, null, null);
  ekstraSatirlariniCiz([], false);
  komisyonKutulariniYaz(null, null, "Bu dönemin başlangıç/güncelleme kaydı arşivde yok", 0, k.brutPrim || 0, k.netPrim || 0);

  KomisyonDonemData.arsivOku(anahtar, function(a){
    if(okArsivAnahtar !== anahtar || okGezinmeOfset === 0) return;
    okArsivVeri = a;
    if(!a) return;
    var basi = devirKaydiniHazirla(a.birinci || null, anahtar), sonu = a.ikinci || null;
    girisleriDoldur(basi, sonu, true, true);
    komisyonGirisleriDoldur(KomisyonDonemData.komisyonOku("birinci", a), KomisyonDonemData.komisyonOku("ikinci", a), true);
    girisZamanlariniYaz(basi, sonu, a);
    kontrolCiz(k.ay, k.yil, sonu && sonu.tarih, merkezKomisyonu(KomisyonDonemData.komisyonOku("birinci", a), KomisyonDonemData.komisyonOku("ikinci", a)), a);
    var ekstra = a.ekstraPrimler ? Object.keys(a.ekstraPrimler).map(function(id){
      var x = a.ekstraPrimler[id];
      return {id: id, aciklama: x.aciklama || "", tutar: parseFloat(x.tutar) || 0, zaman: x.zaman || 0};
    }).sort(function(p,q){ return p.zaman - q.zaman; }) : [];
    ekstraSatirlariniCiz(ekstra, false);
    var ekstraTop = ekstra.reduce(function(t, x){ return t + x.tutar; }, 0);
    komisyonKutulariniYaz(basi, sonu, "Bu dönemin başlangıç/güncelleme kaydı arşivde yok", ekstraTop, k.brutPrim || 0, k.netPrim || 0);
  });
}

/* ---------------------------------------------------------------------
   DÖNEM GEZİNME + ÜST ETİKET
   --------------------------------------------------------------------- */
function ustEtiketYaz(ay, yil, kilitli){
  el("okUstEtiketMetin").textContent = "Ödenebilir Komisyon · " + AY_ADLARI[ay] + " " + yil + (kilitli ? " 🔒" : "");
}

function okGorunumDoldur(){
  if(okGezinmeOfset === 0) acikDonemiCiz();
}

function okGorunumCiz(){
  if(typeof MaasKayitData === "undefined") return;
  var kayitlar = MaasKayitData.tumKayitlar();
  if(okGezinmeOfset > kayitlar.length) okGezinmeOfset = kayitlar.length;
  if(okGezinmeOfset < 0) okGezinmeOfset = 0;

  el("okDonemOncekiBtn").hidden = (okGezinmeOfset >= kayitlar.length);
  el("okDonemSonrakiBtn").hidden = (okGezinmeOfset === 0);

  if(okGezinmeOfset === 0){
    okArsivAnahtar = null; okArsivVeri = null;
    try{ var a0 = MaasKayitData.acikDonem(); ustEtiketYaz(a0.ay, a0.yil, false); }catch(e){}
    ["okBasiNot","okSonuNot"].forEach(function(id){ el(id).hidden = true; el(id).className = "ok-tutar-kutu-not"; });
    el("okBasiKilit").hidden = true;
    donemKontrolVeCiz();
  } else {
    var k = kayitlar[okGezinmeOfset - 1];
    ustEtiketYaz(k.ay, k.yil, true);
    kapaliDonemiCiz(k);
  }
}

// Bir önceki ay kapatıldıysa (Maaş Hesaplama'dan) dönemi yeni aya geçirir
// (Ay Sonu → yeni Ay Başı devri komisyon-donem-data.js'te yapılır).
function donemKontrolVeCiz(){
  try{
    if(typeof MaasKayitData === "undefined" || typeof KomisyonDonemData === "undefined") return;
    var acik = MaasKayitData.acikDonem();
    KomisyonDonemData.acikDonemleSenkronizeEt(acik.ay, acik.yil, function(){
      okSenkronBitti = true;
      // 23.12.2026 (Abdullah onayı): BAŞLANGIÇ boşsa önceki ayın son girdisi otomatik gelir.
      try{ if(KomisyonDonemData.bosBaslangiciDoldur) KomisyonDonemData.bosBaslangiciDoldur(); }catch(e){}
      if(okGezinmeOfset === 0) acikDonemiCiz();
    });
  }catch(e){ hataGoster("Dönem kontrolü başarısız: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  var btnMenuEl = el("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  /* 14.11.2026: bir öğe sayfada yoksa (eski/önbellekteki HTML) tüm sayfa çökmesin diye boş-güvenli bağlama */
  function tikla(id, fn){ var e = el(id); if(e) e.onclick = fn; else try{ console.warn("odenebilir-komisyon: öğe yok → " + id); }catch(_){} }
  tikla("btnBnEkstraEkle", ekstraEkleTiklandi);
  girisOlaylariniBagla();

  tikla("btnOkBilgi", function(){ bilgiPenceresi(el("okBilgiPop").hidden); });
  tikla("okBilgiKapat", function(){ bilgiPenceresi(false); });
  (function(){ var o = el("okBilgiPop"); if(o) o.addEventListener("click", function(ev){
    if(ev.target === o || ev.target.closest(".okd-btn")) setTimeout(function(){ bilgiPenceresi(false); }, 0);
  }); })();
  // Durum her çizimde değişebilir: not/tuşların "hidden"ını izleyip rozeti güncelle.
  try{ var bg = new MutationObserver(bilgiDurumGuncelle);
    ["okBasiNot","okBasiDuzeltBtn","okBasiGeriBtn"].forEach(function(id){ bg.observe(el(id), {attributes:true, attributeFilter:["hidden","class"]}); }); }catch(e){}
  bilgiDurumGuncelle();
  tikla("okBasiDuzeltBtn", ayBasiDuzeltPenceresi);
  tikla("okBasiGeriBtn", ayBasiOtomatigeDon);
  tikla("okDonemOncekiBtn", function(){ okGezinmeOfset++; okGorunumCiz(); });
  tikla("okDonemSonrakiBtn", function(){ okGezinmeOfset--; okGorunumCiz(); });
  yatayKaydirmaBagla(el("okUstEtiket"), function(){ okGezinmeOfset++; okGorunumCiz(); }, function(){ okGezinmeOfset--; okGorunumCiz(); });

  try{ KomisyonDonemData.degistiginde(function(){ if(okGezinmeOfset===0) acikDonemiCiz(); }); }catch(e){}
  try{ MaasKayitData.degistiginde(function(){ okGorunumCiz(); }); }catch(e){}
  // 20.12.2026: programın satış verisi (arsiv) gelince Komisyon Kontrolü yeniden çizilir.
  try{ IsTakipData.veriDegistiginde(function(){ okGorunumCiz(); }); }catch(e){}
  okGorunumCiz();
});
