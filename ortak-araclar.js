/* ortak-araclar.js — TKP.26.12.26-19:55.1911
   Madde 7c (12.12.2026): Birden çok dosyada BİREBİR kopya duran küçük araçlar
   tek yerde toplandı. Davranış aynıdır. Her sayfada <head> içinde, firma-ayar.js'in
   hemen ardından yüklenir (kullanan dosyalardan önce).
   (Hata kutusu gösteren ortak-yardimci.js'den ayrı tutuldu: o dosyayı yüklemeyen
   sayfaların davranışı değişmesin diye.) */

// Türkçe/İngilizce uyumlu arama anahtarı — "celik" = "ÇELİK", "sisli" = "ŞİŞLİ".
// Büyük/küçük harf ve ı/i, ş/s, ğ/g, ü/u, ö/o, ç/c farkı yok sayılır.
// (customer-data.js, product-data.js, urun-grup.js)
function trKatla(s){
  return String(s==null ? "" : s).toLocaleLowerCase("tr-TR")
    .replace(/ı/g,"i").replace(/̇/g,"").replace(/ş/g,"s").replace(/ğ/g,"g")
    .replace(/ü/g,"u").replace(/ö/g,"o").replace(/ç/g,"c");
}

// Dönem şeridinde parmakla yatay kaydırma: sağa kaydırma → onceki(), sola → sonraki().
// Dikey kaydırma ve 40px'ten kısa hareketler yok sayılır.
// (avans-takibi, maas-hesaplama, odenebilir-komisyon)
function yatayKaydirmaBagla(bar, onceki, sonraki){
  if(!bar) return;
  var baslangicX = null, baslangicY = null;
  bar.addEventListener("touchstart", function(ev){
    var t = ev.touches[0];
    baslangicX = t.clientX; baslangicY = t.clientY;
  }, {passive:true});
  bar.addEventListener("touchend", function(ev){
    if(baslangicX == null) return;
    var t = ev.changedTouches[0];
    var dx = t.clientX - baslangicX, dy = t.clientY - baslangicY;
    baslangicX = null; baslangicY = null;
    if(Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)*1.5) return; // yatay kaydırma değilse yoksay
    if(dx > 0) onceki(); else sonraki();
  }, {passive:true});
}

// Müşteri koşulu serbest metin okuma kuralları (islem-popup.js ile aynı).
// (kosul-secici.js, musteri-pencere.js)
var KosulOkuma = {
  vadeParse: function(v){
    var e = /^(\d{1,3})\s*(?:g[üu]n(?:l[üu]k)?)?\s*(?:vade)?$/i.exec(String(v == null ? "" : v).trim());
    return e ? parseInt(e[1], 10) : null;
  },
  faturaAnahtar: function(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/eur|€/.test(v)) return "EURO";
    if(/(^|[^a-zçğıöşü])tl([^a-zçğıöşü]|$)|try|türk/.test(v)) return "TL";
    return null;
  },
  kargoAnahtar: function(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/müşteri|musteri|alıcı|alici|ödemeli|odemeli/.test(v)) return "MUSTERI";
    if(/bize|bizden|ücretsiz|ucretsiz|satıcı|gönderici|firma/.test(v)) return "BIZ";
    return null;
  }
};

// Excel (SheetJS) hücresine stil verir; hücre yoksa boş olarak oluşturur.
function excelHucreAyarla(ws, r, c, style){
  var adr = XLSX.utils.encode_cell({r:r, c:c});
  if(!ws[adr]) ws[adr] = {t:"s", v:""};
  ws[adr].s = style;
}
// Programdaki tabloyla aynı Excel görünümü: ilk satır bej başlık, son satır kırmızı TOPLAM.
// (avans-toplam, yillik-km-odeme)
function excelBaslikToplamBicimle(ws, sutunSayisi, toplamSatir){
  var KENAR_INCE = { style:"thin", color:{rgb:"333333"} };
  var KENAR_ORTA = { style:"medium", color:{rgb:"505050"} };
  for(var hc=0; hc<sutunSayisi; hc++){
    excelHucreAyarla(ws, 0, hc, {
      fill: {patternType:"solid", fgColor:{rgb:"FAEEDA"}, bgColor:{rgb:"FAEEDA"}},
      font: {bold:true, color:{rgb:"003A70"}},
      alignment: {horizontal:"center", vertical:"center"},
      border: {top:KENAR_ORTA, bottom:KENAR_ORTA, left:KENAR_INCE, right:KENAR_INCE}
    });
  }
  for(var tc=0; tc<sutunSayisi; tc++){
    excelHucreAyarla(ws, toplamSatir, tc, {
      font: {bold:true, sz:12, color:{rgb:"FF0000"}},
      alignment: {horizontal:"center"},
      border: {top:KENAR_ORTA, bottom:KENAR_ORTA}
    });
  }
}

// html2canvas yalnız görsel gerçekten istendiğinde bir kez indirilir; aynı oturumda
// tekrar istenirse ağ isteği yapılmaz. (cart-render.js, send-render.js)
var h2cYukleniyor = false, h2cBekleyenler = [];
function html2canvasYukle(hazirOlunca){
  if(typeof html2canvas !== "undefined"){ hazirOlunca(); return; }
  h2cBekleyenler.push(hazirOlunca);
  if(h2cYukleniyor) return;
  h2cYukleniyor = true;
  var s = document.createElement("script");
  s.crossOrigin = "anonymous";   // 26.12.2026: hata olursa tarayıcı gerçek mesajı ve satırı göstersin ("Script error" değil)
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
  s.onload = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  s.onerror = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  document.head.appendChild(s);
}

// WhatsApp/paylaşım görseli boşluk ayarları (cart-render.js, send-render.js).
// 06.12.2026 (Abdullah: "alt ve üst boşluk aynı ölçü"): WhatsApp görselinde görünen boşluk üstte ve altta TAM hedef px olsun.
// İçerideki ilk/son panelin kendi kenar payı (ör. GENEL TOPLAM kutusunun 1mm alt margin'i) ölçülüp padding'den düşülür.
function gorselBoslukEsitle(el, hedef){
  try{
    el.style.setProperty("padding-top", hedef + "px", "important");
    el.style.setProperty("padding-bottom", hedef + "px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var fazlaUst = (ust - A.top) - hedef, fazlaAlt = (A.bottom - alt) - hedef;
    if(fazlaUst > 0.5) el.style.setProperty("padding-top", Math.max(0, hedef - fazlaUst) + "px", "important");
    if(fazlaAlt > 0.5) el.style.setProperty("padding-bottom", Math.max(0, hedef - fazlaAlt) + "px", "important");
  }catch(e){}
}
// Klonda içeriği verilen tuval yüksekliği içinde dikey ortalar (üst ve alt boşluk birebir eşit).
function gorselDikeyOrtala(el, tuvalY){
  try{
    el.style.setProperty("padding-top", "0px", "important");
    el.style.setProperty("padding-bottom", "0px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var icerik = alt - ust, ustFazla = ust - A.top, altFazla = A.bottom - alt;
    var bosluk = Math.max(0, (tuvalY - icerik) / 2);
    el.style.setProperty("padding-top", Math.max(0, bosluk - ustFazla) + "px", "important");
    el.style.setProperty("padding-bottom", Math.max(0, bosluk - altFazla) + "px", "important");
  }catch(e){}
}
