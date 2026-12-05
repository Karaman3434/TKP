/*
  menu-render.js — VERSİYON: WG.271026.2238.1145
  ==============
  Menü artık sadece liste + 1 doğrudan aksiyon (Çıkış Yap). Ayarlar/
  Şablonlar/Veri kendi sayfalarında. "🔐 Uygulama PIN Değiştir" artık
  buradan DEĞİL, "Cihazlar ve Kullanıcılar" sayfasından yönetiliyor
  (25.10.2026, Abdullah'ın isteğiyle — bkz. cihaz-kullanici-render.js'teki
  ckUygulamaPinDegistirTiklandi).
*/

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  document.getElementById("btnCikis").onclick = function(){
    if(!confirm("Çıkış yapmak istediğinize emin misiniz?")) return;
    firebase.auth().signOut().then(function(){
      window.location.href = "login.html";
    });
  };

  window.addEventListener("istakipAuthHazir", function(ev){
    var el = document.getElementById("kullaniciBilgi");
    if(el && ev.detail && ev.detail.user) el.textContent = ev.detail.user.email;
  });
});
