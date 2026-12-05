// customer-hub-render.js — TKP.08.11.26-09:20.1499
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
  MusteriSeridi.uygula("hubMusteriSeridi", secili);

  document.getElementById("hubCariBtn").onclick = function(){ window.location.href = "customer-cari-kart.html"; };
  document.getElementById("hubIslemlerBtn").onclick = function(){ window.location.href = "home.html?musteriKart=" + encodeURIComponent(secili.id || ""); };

  CustomerData.listeDegistiginde(function(){
    var taze = CustomerData.musteriBul(secili.ad);
    if(taze){ MusteriSeridi.uygula("hubMusteriSeridi", taze); }
  });
});
