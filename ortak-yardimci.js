/*
  ortak-yardimci.js — VERSİYON: TKP.26.12.26-19:55.1911
  ==============================================================
  Sayfaların ortak kullandığı küçük yardımcı fonksiyonlar — TEK KAYNAK.

  05.12.2026 (kod temizliği): Bu fonksiyonlar daha önce 35'e yakın
  *-render.js dosyasında birebir kopya olarak duruyordu. Kopyalar
  kaldırıldı; bu dosya, onları kullanan render dosyasından HEMEN ÖNCE
  yüklenir. Davranış aynıdır.
*/

// Ekranın üstünde 8 saniyelik kırmızı hata kutusu gösterir ve HataLog'a yazar.
function hataGoster(mesaj){
  // 26.12.2026 (Abdullah onayı): tarayıcının ayrıntısını gizlediği başka site kodu hatası ("Script error.", satır 0)
  // hiçbir bilgi taşımaz — Hata Kayıtları'na yazılmaz, kırmızı kutu gösterilmez; yalnız konsola düşer.
  if(/^HATA: Script error\.? \(:0\)$/.test(String(mesaj))){ try{ console.warn(mesaj); }catch(e){} return; }
  // 06.12.2026 (izin denetimi): veritabanı yazma reddi kullanıcıya anlaşılır söylensin.
  if(/permission[_ ]denied/i.test(String(mesaj)) && window.ISTAKIP_IZINLER){
    mesaj = String(mesaj) + " — Bu hesabın bu işlem için yetkisi yok. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Kayıt Yetkileri bölümünden açabilir.";
  }
  console.error(mesaj);
  if(typeof HataLog !== "undefined") HataLog.kaydet(mesaj);
  var kutu = document.createElement("div");
  kutu.textContent = "⚠️ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 8000);
}

// 08.12.2026: KULLANICI UYARISI — hataGoster ile aynı kırmızı kutu, ama Hata Kayıtları'na YAZILMAZ
// (ör. "önce müşteri seçin" gibi yönlendirmeler hata değildir; listeyi doldurmasın).
function uyariGoster(mesaj){
  var kutu = document.createElement("div");
  kutu.textContent = "⚠️ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 5000);
}

// EKLENDİ (06.12.2026, izin denetimi): kısıtlı hesapta bir KAYIT YETKİSİ (islemKaydet /
// musteriKaydet) kapalıysa uyarı gösterip true döner — çağıran işlemi başlatmaz.
// Yönetici (kısıtsız) hesapta ve izinler henüz çözülmemişken her zaman false.
function kayitYetkisiYok(anahtar, isAdi){
  try{
    if(typeof sayfaIzniVarMi !== "function" || sayfaIzniVarMi(anahtar)) return false;
    hataGoster((isAdi || "Bu işlem") + " için yetkiniz yok. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Kayıt Yetkileri bölümünden açabilir.");
    return true;
  }catch(e){ return false; }
}

// GÖNDERİM KANALI İZNİ (07.12.2026, Abdullah isteği): yönetici panelindeki "📨 Gönderim Kanalları"
// kutuları. kanal: "whatsapp" | "mail". Tanımsız = açık (izinVarMi). uyar true ise kapalıyken uyarı gösterir.
function kanalIzniVarMi(kanal, uyar){
  try{
    var anahtar = kanal === "whatsapp" ? "whatsappGonder" : "mailGonder";
    var ad = kanal === "whatsapp" ? "WhatsApp" : "Mail";
    // 24.12.2026 (2. tur): gönderim KAYDA BAĞLI DEĞİL — yalnız kanalın kendi izni.
    if(typeof izinVarMi !== "function" || izinVarMi(anahtar)) return true;
    if(uyar) hataGoster(ad + " ile gönderim bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Önizleme ve Gönderim bölümünden açabilir.");
    return false;
  }catch(e){ return true; }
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

// 07.12.2026: WhatsApp (wa.me) için telefon doğrulama. Kartta "444 555 666 777 888" gibi geçersiz/örnek numara
// varsa WhatsApp "geçerli bir telefon numarası değil" hatası veriyordu. Geçerli değilse "" döner → çağıran
// numarasız açar (WhatsApp kişi seçtirir). TR: 05xx…/5xx…/905xx… ve sabit hat 90[2-4]…; yabancı: + veya 00 ile 8–15 hane.
function whatsappNumarasi(ham){
  var r = String(ham || "").trim();
  r = r.split(/\s+[\/,;]\s+|\s+veya\s+/i)[0].trim();   // 10.12.2026: "0462 228 13 00 / 0462 228 58 58" → ilk numara
  if(!r) return "";
  var yabanci = /^(\+|00)/.test(r);
  var d = r.replace(/[^0-9]/g, "");
  if(/^00/.test(r)) d = d.slice(2);
  if(d.length === 10 && d.charAt(0) !== "0") d = "90" + d;
  else if(d.length === 11 && d.charAt(0) === "0") d = "9" + d;
  if(/^90[2-5]\d{9}$/.test(d)) return d;
  if(yabanci && d.indexOf("90") !== 0 && d.length >= 8 && d.length <= 15 && !/^(\d)\1+$/.test(d)) return d;
  return "";
}
