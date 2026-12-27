/*
  customer-temas-render.js — TKP.27.12.26-23:01.1928
  customer-temas-render.js
  ========================
  Seçili müşterinin Temas Geçmişi — "➕ Temas Gir" (tür seç: Ziyaret/
  Telefon/Mail/WhatsApp Msj → not yaz → kaydet) ve kronolojik liste.
  Önceden customer-detail.html içinde açılır bir bölümdü, artık ayrı
  sayfa (WG.100926.196).
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

var TUR_META = {
  ziyaret:  {etiket:"ZİYARET",  ikon:"📍", svg:"pin",     renk:"#6a1b9a"},
  telefon:  {etiket:"TELEFON",  ikon:"📞", svg:"telefon", renk:"#1257c7"},
  mail:     {etiket:"MAIL",     ikon:"✉️", svg:"mail",    renk:"#e8820c"},
  whatsapp: {etiket:"WHATSAPP", ikon:"💬", svg:"temas",   renk:"#169a4c"}
};
var GUN_ADLARI = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
function tmIkon(ad){ return (typeof IkonSvg !== "undefined" && IkonSvg.svg) ? IkonSvg.svg(ad) : ""; }
// "bugün / dün / 5 gün önce" — temasın ne kadar eski olduğu tek bakışta
function tmGecen(ts){
  var b = new Date(); b.setHours(0,0,0,0);
  var d = new Date(ts); d.setHours(0,0,0,0);
  var g = Math.round((b - d) / 86400000);
  if(g <= 0) return "bugün";
  if(g === 1) return "dün";
  return g + " gün önce";
}
function tmIkonlariDoldur(kok){
  (kok || document).querySelectorAll("[data-ikon]").forEach(function(el){ if(!el.firstChild) el.innerHTML = tmIkon(el.getAttribute("data-ikon")); });
}

var seciliMusteriAdi = null;
var seciliMusteriId = null;
var secilenTemasTuru = null;
// BÖLGE (27.12.2026, Abdullah): temas notu penceresindeki bölge satırı (bolge.js BolgeTemas)
var temasBolgeSec = null;

var silinecekTs = null;

function ziyaretGecmisiniCiz(musteri){
  try{
    var liste = (musteri.ziyaretGecmisi || []).slice().sort(function(a,b){ return (b.ts||0)-(a.ts||0); });
    var kapsayici = document.getElementById("detayZiyaretListesi");
    var bos = document.getElementById("detayZiyaretBos");

    var baslik = document.getElementById("temasBaslik");
    if(liste.length === 0){
      kapsayici.innerHTML = "";
      bos.hidden = false;
      if(baslik) baslik.hidden = true;
      return;
    }
    bos.hidden = true;
    if(baslik){ baslik.hidden = false; document.getElementById("temasSayi").textContent = liste.length + " kayıt"; }
    // 06.12.2026 (yeni tasarım): solda büyük renkli tür kutusu (işlem listesindeki gibi), sağda tarih + not, çöp kutusu.
    kapsayici.innerHTML = liste.map(function(z){
      var d = new Date(z.ts);
      var tarihStr = ("0"+d.getDate()).slice(-2)+"."+("0"+(d.getMonth()+1)).slice(-2)+"."+d.getFullYear();
      var tur = TUR_META[z.tur] || TUR_META.ziyaret;
      return "<div class='tm-kart'>"
        + "<div class='tm-tur' style='background:" + tur.renk + ";'><span class='tm-tur-ik'>" + tmIkon(tur.svg) + "</span><span class='tm-tur-ad'>" + tur.etiket + "</span></div>"
        + "<div class='tm-govde'>"
        +   "<div class='tm-ust'><span class='tm-tarih'>" + tarihStr + " <i>" + GUN_ADLARI[d.getDay()] + "</i></span><span class='tm-gecen'>" + tmGecen(z.ts) + "</span></div>"
        +   ((z.bolge && typeof BolgeTemas !== "undefined") ? "<div class='tm-bolge'>" + BolgeTemas.etiket(z.bolge) + "</div>" : "")
        +   (z.not ? "<div class='tm-not'>" + htmlEsc(z.not) + "</div>" : "<div class='tm-not tm-not--yok'>Not yazılmamış</div>")
        + "</div>"
        + "<button type='button' class='gecmis-sil-btn tm-sil' data-ts='" + z.ts + "' aria-label='Temas kaydını sil'>" + tmIkon("cop") + "</button>"
        + "</div>";
    }).join("");

    kapsayici.querySelectorAll(".gecmis-sil-btn").forEach(function(btn){
      btn.onclick = function(){
        silinecekTs = parseInt(this.getAttribute("data-ts"), 10);
        var kayit = liste.find(function(z){ return z.ts === silinecekTs; });
        var tur = kayit ? (TUR_META[kayit.tur] || TUR_META.ziyaret) : TUR_META.ziyaret;
        document.getElementById("temasSilOnayMetin").textContent = tur.ikon + " " + tur.etiket + " kaydı kalıcı olarak silinecek.";
        document.getElementById("temasSilOnayOverlay").hidden = false;
      };
    });
  }catch(e){ hataGoster("Temas geçmişi çizilemedi: " + e.message); }
}

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  var secili = CustomerData.seciliyiOku();
  if(!secili){
    hataGoster("Müşteri seçilmemiş, listeye dönülüyor.");
    setTimeout(function(){ window.location.href = "customer.html"; }, 1500);
    return;
  }
  seciliMusteriAdi = secili.ad;
  seciliMusteriId = secili.id || null;
  // 06.12.2026 (yeni tasarım): Cari Kart'taki müşteri kartı
  var kartEl = document.getElementById("temasMusteriKart");
  if(kartEl) kartEl.innerHTML = (typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart)
    ? MusteriSeridi.kart(secili, {})
    : "<div class='tm-musteri-yedek'>" + CustomerData.kodAdHtml(secili.id, secili.ad) + "</div>";
  tmIkonlariDoldur(document.querySelector(".tm-sayfa"));
  // Alttaki "Kapat" tuşu kaldırıldı (06.12.2026) — üst bardaki ✕ açılır (Nav: açık pencere varsa önce onu kapatır, yoksa Ana Sayfa).
  var ustKapatEl = document.getElementById("btnUstKapat");
  if(ustKapatEl) ustKapatEl.disabled = false;
  ziyaretGecmisiniCiz(secili);

  // DÖNÜŞ ROTASI (06.10.2026, Abdullah'ın isteğiyle — "kesin kural"):
  // Geri/Kapat eskiden KOŞULSUZ customer-detail.html'e gidiyordu. Küçük
  // pencereden (Müşteri Bul) "Temas" seçilerek buraya gelindiyse, artık
  // customer.html'e dönüyor. Bayrak yoksa (customer-detail.html'in kendi
  // "Temas" kutucuğundan gelindiyse) davranış DEĞİŞMEDİ.
  try{
    if(localStorage.getItem("weiconv2_musteri_donus_sayfa") === "customer.html"){
      var temasGeriEl = document.querySelector(".ub-btn--geri, .nav-btn--geri");
      if(temasGeriEl){ temasGeriEl.setAttribute("href", "customer.html"); temasGeriEl.removeAttribute("data-popover-geri"); }
    }
  }catch(e){}

  // "➕ Temas Gir": tür seç → not yaz → kaydet.
  document.getElementById("btnTemasGir").onclick = function(){
    if(typeof kayitYetkisiYok === "function" && kayitYetkisiYok("musteriKaydet", "Temas girmek")) return;
    document.getElementById("temasTurOverlay").hidden = false;
  };
  document.getElementById("btnTemasTurVazgec").onclick = function(){
    document.getElementById("temasTurOverlay").hidden = true;
  };
  if(typeof BolgeTemas !== "undefined") temasBolgeSec = BolgeTemas.kur(document.getElementById("temasBolge"));
  document.querySelectorAll(".temas-tur-btn[data-tur]").forEach(function(btn){
    btn.onclick = function(){
      secilenTemasTuru = this.getAttribute("data-tur");
      var tur = TUR_META[secilenTemasTuru] || TUR_META.ziyaret;
      document.getElementById("temasTurOverlay").hidden = true;
      document.getElementById("temasNotBaslik").textContent = tur.ikon + " " + tur.etiket + " Notu";
      document.getElementById("temasNotInput").value = "";
      if(temasBolgeSec) temasBolgeSec.musteri({id: seciliMusteriId, ad: seciliMusteriAdi});
      document.getElementById("temasNotOverlay").hidden = false;
      document.getElementById("temasNotInput").focus();
    };
  });
  document.getElementById("btnTemasNotVazgec").onclick = function(){
    document.getElementById("temasNotOverlay").hidden = true;
  };
  document.getElementById("btnTemasSilVazgec").onclick = function(){
    document.getElementById("temasSilOnayOverlay").hidden = true;
    silinecekTs = null;
  };
  document.getElementById("btnTemasSilOnayla").onclick = function(){
    if(silinecekTs === null) return;
    var btn = this;
    btn.disabled = true;
    CustomerData.ziyaretSil(seciliMusteriAdi, silinecekTs, function(basarili, err){
      btn.disabled = false;
      if(!basarili){
        hataGoster("Silinemedi: " + (err && err.message ? err.message : err));
        return;
      }
      document.getElementById("temasSilOnayOverlay").hidden = true;
      silinecekTs = null;
    }, seciliMusteriId);
  };
  document.getElementById("btnTemasKaydet").onclick = function(){
    var not = document.getElementById("temasNotInput").value.trim();
    var btn = this;
    btn.disabled = true;
    var bolgeK = temasBolgeSec ? temasBolgeSec.deger() : "", turK = secilenTemasTuru;
    CustomerData.ziyaretEkle(seciliMusteriAdi, not, secilenTemasTuru, null, function(basarili, err){
      btn.disabled = false;
      if(!basarili){
        hataGoster("Temas kaydedilemedi: " + (err && err.message ? err.message : err));
        return;
      }
      if(bolgeK && typeof BolgeTemas !== "undefined") BolgeTemas.sonra({id: seciliMusteriId, ad: seciliMusteriAdi}, bolgeK, turK);
      document.getElementById("temasNotOverlay").hidden = true;
    }, seciliMusteriId, bolgeK ? {bolge: bolgeK} : undefined);
  };

  // Firebase'den taze veri gelince listeyi tazele (kalıcı ID'yle bul).
  CustomerData.listeDegistiginde(function(){
    var tazeMusteri = seciliMusteriId ? CustomerData.musteriIdIleBul(seciliMusteriId) : CustomerData.musteriBul(seciliMusteriAdi);
    if(!tazeMusteri) return;
    var kEl = document.getElementById("temasMusteriKart");
    if(kEl && typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart) kEl.innerHTML = MusteriSeridi.kart(tazeMusteri, {});
    ziyaretGecmisiniCiz(tazeMusteri);
  });
});
