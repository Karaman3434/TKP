/*
  ortak-yardimci.js — VERSİYON: TKP.05.12.26-21:00.1725
  ==============================================================
  Sayfaların ortak kullandığı küçük yardımcı fonksiyonlar — TEK KAYNAK.

  05.12.2026 (kod temizliği): Bu fonksiyonlar daha önce 35'e yakın
  *-render.js dosyasında birebir kopya olarak duruyordu. Kopyalar
  kaldırıldı; bu dosya, onları kullanan render dosyasından HEMEN ÖNCE
  yüklenir. Davranış aynıdır.
*/

// Ekranın üstünde 8 saniyelik kırmızı hata kutusu gösterir ve HataLog'a yazar.
function hataGoster(mesaj){
  console.error(mesaj);
  if(typeof HataLog !== "undefined") HataLog.kaydet(mesaj);
  var kutu = document.createElement("div");
  kutu.textContent = "⚠️ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 8000);
}

// #gunTarihi öğesine bugünün tarihini yazar: "Cuma, 5 Aralık 2026".
function tarihiGuncelle(){
  try{
    var el = document.getElementById("gunTarihi");
    if(!el) return;
    var gunler = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
    var aylar = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
    var d = new Date();
    el.textContent = gunler[d.getDay()] + ", " + d.getDate() + " " + aylar[d.getMonth()] + " " + d.getFullYear();
  }catch(e){ hataGoster("Tarih güncellenemedi: " + e.message); }
}

// Cari satırı: "KOD - İsim - Şehir" (htmlEsc, sayfanın render dosyasında tanımlı).
function cariSatirHTML(kod, isim, sehir){
  return "<span class='cari-kod'>" + htmlEsc(kod||"—") + "</span>"
    + "<span class='cari-ayrac'> - </span>"
    + "<span class='cari-isim'>" + htmlEsc(isim||"") + "</span>"
    + (sehir ? "<span class='cari-ayrac'> - </span><span class='cari-sehir'>" + htmlEsc(sehir) + "</span>" : "");
}
