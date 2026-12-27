/*
  reports-render.js — TKP.27.12.26-23:01.1928
  =================
  Aylık Sipariş & Prim Özeti tablosunu çizer: "Son 12 Ay" ya da seçilen yıl
  (06.12.2026 yıl seçici; yıllar kendiliğinden oluşur). Bir aya
  dokununca artık aynı sayfada açılmıyor — ay-detay.html'e yönlendirir
  (bkz. ay-detay-render.js). "Bu Ay/Geçen Ay Toplam" kartları ve Son
  İşlemler listesi de artık bu sayfada yok (son-islemler.html'de).
*/

function fmt(n){
  return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
}

function ayinaGit(ayVerisi){
  try{
    localStorage.setItem("weiconv2_goruntulenen_ay", JSON.stringify(ayVerisi));
    window.location.href = "ay-detay.html";
  }catch(e){ hataGoster("Ay detayına gidilemedi: " + e.message); }
}

// YIL SEÇİMİ (06.12.2026, yıl geçişi): "Son 12 Ay" ya da bir yıl (Ocak–Aralık).
// Yıllar kendiliğinden oluşur (yil-secici.js). Seçim oturumda hatırlanır —
// ay detayından Geri ile dönünce aynı yıl açık kalır.
var IST_SECIM_ANAHTARI = "weiconv2_istatistik_yil";
function istSecimOku(){
  try{
    var v = sessionStorage.getItem(IST_SECIM_ANAHTARI);
    if(v && /^\d{4}$/.test(v)) return parseInt(v, 10);
  }catch(e){}
  return "son12";
}
function istSecimYaz(secim){
  try{ sessionStorage.setItem(IST_SECIM_ANAHTARI, String(secim)); }catch(e){}
}

// 22.12.2026 (Abdullah onayı): HEDEF % — ay satışı (EURO) ÷ aylık hedef (Ayarlar → localStorage "weicon_hedef",
// ana sayfa hedef barıyla aynı kaynak). Program tek bir güncel hedef saklar; tüm aylar bu hedefe göre hesaplanır.
// Renk: %100+ yeşil, %50–99 turuncu, %50 altı kırmızı. Hedef girilmemişse "—".
function aylikHedef(){
  var h = parseFloat(localStorage.getItem("weicon_hedef"));
  return (isFinite(h) && h > 0) ? h : 0;
}
function hedefYuzdeHucre(satis, hedef, id){
  var idAttr = id ? " id='" + id + "'" : "";
  if(!hedef) return "<td class='aylik-ozet-hedef-hucre'" + idAttr + ">—</td>";
  var y = Math.round((satis || 0) / hedef * 100);
  var sinif = y >= 100 ? "iyi" : (y >= 50 ? "orta" : "dusuk");
  return "<td class='aylik-ozet-hedef-hucre aylik-ozet-hedef-hucre--" + sinif + "'" + idAttr + "><small>%</small>" + y + "</td>";
}

function istatistikleriCiz(){
  try{
    var secim = istSecimOku();
    var yillar = YilSecici.yillar(ReportsData.kayitliYillar());
    if(secim !== "son12" && yillar.indexOf(secim) === -1) secim = "son12";
    YilSecici.ciz(document.getElementById("istYilSecici"), {
      secenekler: [{id:"son12", etiket:"Son 12 Ay"}],
      yillar: yillar,
      secili: secim,
      degisti: function(y){ istSecimYaz(y); istatistikleriCiz(); }
    });
    var buYil = new Date().getFullYear();
    var baslikEki = secim === "son12" ? "Son 12 Ay" : (secim === buYil ? secim + " · Ocak'tan bugüne" : String(secim));
    document.getElementById("istAylikBaslik").textContent = "📅 Aylık Sipariş & Prim Özeti (" + baslikEki + ")";
    document.getElementById("istAylikToplamEtiket").textContent = "TOPLAM"; // dönem başlıkta yazıyor (dar ekranda kesilmesin)
    var ozet = secim === "son12" ? ReportsData.aylikPrimOzeti12() : ReportsData.yilinAylari(secim);
    var genelToplamTl = 0;
    var genelToplam=0, genelPrim=0, genelPrimTl=0;
    var hedef = aylikHedef();
    document.getElementById("istAylikListe").innerHTML = ozet.aylar.map(function(a, i){
      genelToplam += a.toplam; genelToplamTl += a.toplamTl; genelPrim += a.prim; genelPrimTl += a.primTl;
      var mevcutMi = a.yil === String(buYil) && a.ayAd === ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"][new Date().getMonth()];
      var mevcutAySinifi = (mevcutMi && i===0) ? " aylik-ozet-satir--mevcut-ay" : "";
      return "<tr class='" + mevcutAySinifi.trim() + "'>"
        + "<td class='aylik-ozet-ay-hucre'>" + a.ayAd + " " + a.yil + "</td>"
        + hedefYuzdeHucre(a.toplam, hedef)
        + "<td>" + fmt(a.toplam) + "</td>"
        + "<td class='aylik-ozet-satirtl-hucre'>" + fmt(a.toplamTl) + "</td>"
        + "<td class='aylik-ozet-prim-hucre'>" + fmt(a.prim) + "</td>"
        + "<td class='aylik-ozet-primtl-hucre'>" + fmt(a.primTl) + "</td>"
        + "</tr>";
    }).join("");
    if(!ozet.aylar.length){
      document.getElementById("istAylikListe").innerHTML = "<tr><td colspan='6' class='aylik-ozet-bos'>Bu yıl için henüz ay yok.</td></tr>";
    }
    document.getElementById("istAylikGenelToplam").textContent = fmt(genelToplam);
    document.getElementById("istAylikGenelToplamTl").textContent = fmt(genelToplamTl);
    document.getElementById("istAylikGenelPrim").textContent = fmt(genelPrim);
    document.getElementById("istAylikGenelPrimTl").textContent = fmt(genelPrimTl);
    var hedefTopEl = document.getElementById("istAylikHedefToplam");
    if(hedefTopEl){
      var ayAdedi = ozet.aylar.length;
      hedefTopEl.innerHTML = (hedef && ayAdedi) ? "<small>%</small>" + Math.round(genelToplam / (hedef * ayAdedi) * 100) : "—";
    }
    var kurNotuEl = document.getElementById("istAylikKurNotu");
    if(ozet.kur){
      kurNotuEl.className = "aylik-ozet-kur-notu";
      kurNotuEl.textContent = ("Her kayıt kendi işlem gününün kuruyla hesaplanır; kuru eksik olan eski kayıtlarda yedek olarak bugünün kuru (1 " + PB_FY() + " = ") + fmt(ozet.kur) + (" " + PB_YS() + ") kullanılır.");
    } else {
      kurNotuEl.className = "aylik-ozet-kur-notu aylik-ozet-kur-notu--hata";
      kurNotuEl.textContent = "⚠️ Güncel kur bulunamadı, TL Prim hesaplanamadı";
    }

    document.getElementById("istAylikListe").querySelectorAll("tr").forEach(function(tr, i){
      if(ozet.aylar[i]) tr.onclick = function(){ ayinaGit(ozet.aylar[i]); };
    });
    bolgeOzetiCiz(secim, baslikEki);
  }catch(e){ hataGoster("İstatistikler çizilemedi: " + e.message); }
}

// ============================================================
// BÖLGE ÖZETİ (27.12.2026, Abdullah: "temas listelerinde ve raporlarda bölgeyi göster")
// Kaynak: bolgeZiyaretleri/{YYYY-MM-DD}.bolgeler (gidilen gün) + müşteri temas kayıtlarındaki "bolge" alanı.
// Dönem üstteki seçimle aynı: Son 12 Ay (bu ay dahil 12 ay) ya da seçili yıl. Hesap programdaki kayıtlardan; tahmin yok.
// ============================================================
var istBolgeGunleri = null;   // {YYYY-MM-DD: [bölge,...]} — Firebase'den bir kez dinlenir
function istBolgeKatla(s){ return String(s || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim(); }
function bolgeOzetiCiz(secim, baslikEki){
  try{
    var bas, son, bugun = new Date();
    if(secim === "son12"){ bas = new Date(bugun.getFullYear(), bugun.getMonth() - 11, 1); son = new Date(bugun.getFullYear(), bugun.getMonth() + 1, 1); }
    else { bas = new Date(secim, 0, 1); son = new Date(secim + 1, 0, 1); }
    document.getElementById("istBolgeBaslik").textContent = "📍 Bölge Özeti (" + baslikEki + ")";
    var s = {};   // katlanmış ad → {ad, gun, ziyaret, diger, musteri:{}}
    function al(ad){ var k = istBolgeKatla(ad); if(!s[k]) s[k] = {ad: String(ad).trim(), gun: 0, ziyaret: 0, diger: 0, musteri: {}}; return s[k]; }
    function anah(d){ return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    var basA = anah(bas), sonA = anah(son);
    if(istBolgeGunleri) Object.keys(istBolgeGunleri).forEach(function(g){
      if(g < basA || g >= sonA) return;
      var gor = {};
      (istBolgeGunleri[g] || []).forEach(function(ad){ var k = istBolgeKatla(ad); if(!ad || gor[k]) return; gor[k] = 1; al(ad).gun++; });
    });
    if(typeof CustomerData !== "undefined" && CustomerData.tumZiyaretTemaslar) CustomerData.tumZiyaretTemaslar().forEach(function(z){
      if(!z.bolge || !z.ts || z.ts < bas.getTime() || z.ts >= son.getTime() || z.odemeNotu) return;
      var b = al(z.bolge);
      if((z.tur || "ziyaret") === "ziyaret") b.ziyaret++; else b.diger++;
      b.musteri[z.musteriId || z.musteri] = 1;
    });
    var l = Object.keys(s).map(function(k){ var b = s[k]; b.mus = Object.keys(b.musteri).length; return b; })
      .sort(function(a, b){ return (b.gun - a.gun) || (b.ziyaret - a.ziyaret) || (b.diger - a.diger) || a.ad.localeCompare(b.ad, "tr"); });
    var esc = function(t){ return String(t).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); };
    var sy = function(n){ return n ? n : "<span class='ist-bolge-sifir'>–</span>"; };
    var gov = document.getElementById("istBolgeListe"), top = document.getElementById("istBolgeToplam");
    if(!l.length){
      gov.innerHTML = "<tr><td colspan='5' class='aylik-ozet-bos'>Bu dönemde bölge kaydı yok.</td></tr>";
      top.innerHTML = ""; return;
    }
    gov.innerHTML = l.map(function(b){
      return "<tr><td class='ist-bolge-ad'>" + esc(b.ad) + "</td><td>" + sy(b.gun) + "</td><td>" + sy(b.ziyaret) + "</td><td>" + sy(b.diger) + "</td><td>" + sy(b.mus) + "</td></tr>";
    }).join("");
    var T = l.reduce(function(t, b){ t.g += b.gun; t.z += b.ziyaret; t.d += b.diger; Object.keys(b.musteri).forEach(function(m){ t.m[m] = 1; }); return t; }, {g: 0, z: 0, d: 0, m: {}});
    top.innerHTML = "<tr class='aylik-ozet-toplam-satir'><td>TOPLAM · " + l.length + " bölge</td><td>" + T.g + "</td><td>" + T.z + "</td><td>" + T.d + "</td><td>" + Object.keys(T.m).length + "</td></tr>";
  }catch(e){ hataGoster("Bölge özeti çizilemedi: " + e.message); }
}
function bolgeGunleriDinle(){
  try{
    if(typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length){ setTimeout(bolgeGunleriDinle, 400); return; }
    firebase.database().ref("bolgeZiyaretleri").on("value", function(snap){
      var v = snap.val() || {}, o = {};
      Object.keys(v).forEach(function(g){
        var b = v[g] && v[g].bolgeler; o[g] = Array.isArray(b) ? b.filter(Boolean) : (b ? Object.values(b).filter(Boolean) : []);
      });
      istBolgeGunleri = o; istatistikleriCiz();
    }, function(){ istBolgeGunleri = {}; });
  }catch(e){}
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  (function(){
    var btn = document.getElementById("btnGeriAkilli");
    // (05.11.2026, Abdullah onayı): Geri = menüdeki Raporlar sekmesi
    // (home.html?menu=raporlar) — eski raporlar.html artık kullanılmıyor.
    // 11.11.2026: Geri ortak Nav'da; Raporlar alt menüsüne dönüş bilgisi data-geri-href ile korunur.
    if(btn) btn.setAttribute("data-geri-href", "home.html?menu=raporlar");
  })();

  ReportsData.arsivDegistiginde(function(){ istatistikleriCiz(); });
  if(typeof CustomerData !== "undefined" && CustomerData.listeDegistiginde) CustomerData.listeDegistiginde(function(){ istatistikleriCiz(); });
  istatistikleriCiz();
  bolgeGunleriDinle();
});
