/* mesaj-sablonlari-render.js — TKP.12.12.26-22:23.1856 */
// HAREKET BAZLI METİNLER (07.10.2026, Abdullah'ın isteğiyle) — artık TEK
// ortak mail/WhatsApp metni yok, üstteki seçiciyle (cart.html'deki hareket
// seçimiyle birebir aynı .tip-btn'ler) seçilen hareketin KENDİ metni
// gösterilir/düzenlenir/kaydedilir (bkz. mesaj-data.js — MesajData.oku/
// kaydet artık ikinci parametre olarak "tip" alıyor).
var KUTULAR = {
  mail:     {alan: "sablonMailMetni",     btn: "btnMailKaydet",     durum: "mailDurum"},
  whatsapp: {alan: "sablonWhatsappMetni", btn: "btnWhatsappKaydet", durum: "whatsappDurum"}
};
var HAREKET_BASLIK = {numune:"🎁 NUMUNE metinleri", teklif:"💰 FİYAT TEKLİFİ metinleri", proforma:"🧾 PROFORMA FATURA metinleri", siparis:"📦 SİPARİŞ metinleri"};
var secilenTip = "siparis";
// Her hareket için ayrı "kullanıcı düzenledi" bayrağı — bir hareketteki
// yarım kalan düzenleme, başka hareket seçilip geri dönülünce ezilmesin.
var kullaniciDuzenledi = {};
MesajData.TIPLER.forEach(function(t){ kullaniciDuzenledi[t] = {mail:false, whatsapp:false}; });

function seciciyiCiz(){
  var grup = document.getElementById("mesajTipSecim");
  if(!grup) return;
  Array.prototype.forEach.call(grup.querySelectorAll(".tip-btn"), function(btn){
    btn.classList.toggle("tip-btn--secili", btn.getAttribute("data-tip") === secilenTip);
  });
  var baslikEl = document.getElementById("mesajHareketBaslik");
  if(baslikEl) baslikEl.textContent = HAREKET_BASLIK[secilenTip] || "";
}

function metinleriDoldur(){
  Object.keys(KUTULAR).forEach(function(k){
    var el = document.getElementById(KUTULAR[k].alan);
    if(el && !kullaniciDuzenledi[secilenTip][k]) el.value = MesajData.oku(k, secilenTip);
    var durum = document.getElementById(KUTULAR[k].durum);
    if(durum) durum.textContent = "";
  });
}

function metniKaydet(kanal){
  try{
    var k = KUTULAR[kanal];
    var durum = document.getElementById(k.durum);
    durum.style.color = "#556170";
    durum.textContent = "Kaydediliyor…";
    MesajData.kaydet(kanal, secilenTip, document.getElementById(k.alan).value, function(fbTamam){
      kullaniciDuzenledi[secilenTip][kanal] = false;
      if(fbTamam){
        durum.style.color = "#16803c";
        durum.textContent = "✓ Kaydedildi — tüm cihazlarda geçerli";
      } else {
        durum.style.color = "#b7601f";
        durum.textContent = "✓ Bu cihazda kaydedildi — diğer cihazlara ulaşmadı, internet gelince tekrar Kaydet'e bas";
      }
    });
  }catch(e){ hataGoster("Metin kaydedilemedi: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  seciciyiCiz();
  metinleriDoldur();
  var grup = document.getElementById("mesajTipSecim");
  if(grup){
    Array.prototype.forEach.call(grup.querySelectorAll(".tip-btn"), function(btn){
      btn.onclick = function(){
        secilenTip = this.getAttribute("data-tip");
        seciciyiCiz();
        metinleriDoldur();
      };
    });
  }
  Object.keys(KUTULAR).forEach(function(k){
    document.getElementById(KUTULAR[k].alan).addEventListener("input", function(){
      kullaniciDuzenledi[secilenTip][k] = true;
      document.getElementById(KUTULAR[k].durum).textContent = "";
    });
    document.getElementById(KUTULAR[k].btn).onclick = function(){ metniKaydet(k); };
  });
  // Başka cihazda yapılan son kayıt varsa getir (yazmaya başlanmamış kutulara)
  MesajData.tazele(metinleriDoldur);
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
});
