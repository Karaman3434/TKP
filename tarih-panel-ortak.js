/*
  tarih-panel-ortak.js — TKP.04.12.26-18:16.1717
  04.12.2026 (Abdullah onayı): mavi tarih+saat paneli için TEK doldurma noktası.
  Sayfada .tp-panel varsa içindeki .tp-gun-sayi / .tp-gun-adi / .tp-ay-saat alanlarını şimdiki zamanla doldurur
  (örn. "04" · "CUMA" · "ARALIK 2026 - 17:57") ve her 15 sn'de bir yeniler. Veri/hesaba dokunmaz.
*/
var TarihPanel = (function(){
  var GUNLER = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
  var AYLAR = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
  function iki(n){ return String(n).padStart(2, "0"); }
  function yaz(d){
    d = d || new Date();
    var sayi = iki(d.getDate());
    var gun = GUNLER[d.getDay()].toLocaleUpperCase("tr-TR");
    var ayYilSaat = AYLAR[d.getMonth()].toLocaleUpperCase("tr-TR") + " " + d.getFullYear() + " - " + iki(d.getHours()) + ":" + iki(d.getMinutes());
    Array.prototype.forEach.call(document.querySelectorAll(".tp-panel"), function(p){
      var a = p.querySelector(".tp-gun-sayi"), b = p.querySelector(".tp-gun-adi"), c = p.querySelector(".tp-ay-saat");
      if(a && a.textContent !== sayi) a.textContent = sayi;
      if(b && b.textContent !== gun) b.textContent = gun;
      if(c && c.textContent !== ayYilSaat) c.textContent = ayYilSaat;
    });
  }
  function baslat(){
    try{ yaz(); }catch(e){}
    setInterval(function(){ try{ yaz(); }catch(e){} }, 15000);
    document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible"){ try{ yaz(); }catch(e){} } });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat); else baslat();
  return { guncelle: yaz };
})();
