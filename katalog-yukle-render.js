/*
  katalog-yukle-render.js — VERSİYON: TKP.03.12.26-19:50.1700 — "Katalog (PDF) Yükle" ekranı (03.12.2026, Abdullah onayı)
  ===================================================================================
  Seçilen PDF'i KatalogData.yukle() ile bu cihazın IndexedDB'sine kaydeder ve
  ABAS kod indeksini çıkarır. Firebase'e / sunucuya HİÇBİR ŞEY yazılmaz;
  "urunler" kataloğuna dokunulmaz. Bu sayfa auth.js'te izin listesinde OLMADIĞI
  için kısıtlı çalışanlar giremez (urun-yukle.html ile aynı yöntem).
*/
function katSonuc(basari, mesaj){
  var k = document.getElementById("sonucKutu");
  k.hidden = false;
  k.style.background = basari ? "#eafaf0" : "#fdeaea";
  k.style.color = basari ? "#0e6b34" : "#c0392b";
  k.textContent = (basari ? "✓ " : "⚠️ ") + mesaj;
}

function katBoyutYazi(b){ return b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB"; }

function katMevcutYaz(){
  var kutu = document.getElementById("katMevcut");
  var btnSil = document.getElementById("btnKatSil");
  var o = KatalogData.ozet();
  if(!o){
    kutu.textContent = "Katalog bulunamadı: ne site dosyaları (katalog klasörü) ne de bu cihazda yüklü bir PDF var. Site durumu: " + (KatalogData.siteDurumu() || "kontrol ediliyor…");
    btnSil.hidden = true;
    return;
  }
  var t = new Date(o.tarih || Date.now());
  var tarih = ("0" + t.getDate()).slice(-2) + "." + ("0" + (t.getMonth() + 1)).slice(-2) + "." + t.getFullYear();
  var cihaz = KatalogData.kaynak() === "cihaz";
  kutu.innerHTML = "<b>Kullanılan katalog:</b> " + (o.ad || "katalog.pdf").replace(/</g, "&lt;")
    + "<br>" + o.sayfa + " sayfa · " + o.kodSayisi + " ürün kodu · " + katBoyutYazi(o.boyut || 0) + " · hazırlanma: " + tarih
    + "<br><b>Kaynak:</b> " + (cihaz ? "bu cihaza yüklenen PDF" : "site dosyaları (katalog klasörü)");
  btnSil.hidden = !cihaz;
}

function katDosyaSecildi(dosya, bitti){
  if(!dosya){ if(bitti) bitti(); return; }
  var _b = bitti;
  bitti = function(){ if(_b){ try{ _b(); }catch(e){} } };
  document.getElementById("sonucKutu").hidden = true;
  if(!/\.pdf$/i.test(dosya.name) && dosya.type !== "application/pdf"){ katSonuc(false, "Bu bir PDF dosyası değil."); bitti(); return; }
  var btn = document.getElementById("btnPdfSec");
  var ilk = document.getElementById("katIlerleme"), yazi = document.getElementById("katIlerlemeYazi"), cubuk = document.getElementById("katIlerlemeCubuk");
  btn.disabled = true;
  ilk.hidden = false; cubuk.style.width = "0";
  yazi.textContent = "⏳ " + (dosya.name || "Dosya") + " (" + katBoyutYazi(dosya.size || 0) + ") okunuyor…";
  KatalogData.yukle(dosya, function(p, toplam){
    cubuk.style.width = Math.round(p / toplam * 100) + "%";
    yazi.textContent = "⏳ Sayfa " + p + " / " + toplam + " okunuyor…";
  }).then(function(ix){
    ilk.hidden = true; btn.disabled = false;
    katMevcutYaz();
    var ozet = ix.meta.sayfa + " sayfa okundu, " + ix.meta.kodSayisi + " ürün kodu bulundu.";
    // Ürün listesiyle eşleşme sayısı (yedek fiyat listesi JSON'u üzerinden)
    fetch("urunler-21092026.json").then(function(r){ return r.json(); }).then(function(liste){
      var abas = 0, isim = 0;
      liste.forEach(function(u){
        var e = KatalogData.eslestir({abas: u.abas, berta: u.berta, ad: u.urun});
        if(e){ if(e.yontem === "ABAS") abas++; else isim++; }
      });
      return " Ürün listesinde " + (abas + isim) + " / " + liste.length + " ürün katalogla eşleşti (" + abas + " kodla, " + isim + " isimle).";
    }).catch(function(){ return ""; }).then(function(ek){
      katSonuc(true, ozet + ek + " Katalog bu cihaza kaydedildi ve artık bu cihazda kullanılıyor.");
    });
  }).catch(function(err){
    ilk.hidden = true; btn.disabled = false;
    katSonuc(false, (err && err.message) ? err.message : "Katalog yüklenemedi.");
  }).then(bitti, bitti);
}

document.addEventListener("DOMContentLoaded", function(){
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  document.getElementById("btnPdfSec").onclick = function(){ document.getElementById("pdfDosyaInput").click(); };
  document.getElementById("pdfDosyaInput").onchange = function(e){ katDosyaSecildi(e.target.files[0], function(){ e.target.value = ""; }); };
  document.getElementById("btnKatSil").onclick = function(){
    if(!confirm("Bu cihazdaki katalog silinsin mi? (Ürün listesi etkilenmez)")) return;
    KatalogData.sil().then(function(){ katMevcutYaz(); katSonuc(true, "Cihazdaki kopya silindi."); });
  };
  KatalogData.indeksiYukle().then(katMevcutYaz);
  document.documentElement.style.visibility = "visible";
});
