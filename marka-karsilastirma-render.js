/* marka-karsilastirma-render.js — TKP.12.12.26-20:14.1850 */
/*
  marka-karsilastirma-render.js
  ==============================
  "Marka Karşılaştırma" sayfasının TEK görevi: sabit JSON dosyasını
  (marka-karsilastirma-23102026.json) yükleyip arama kutusuna yazılan
  rakip marka/model/ürün kodunu, tablodaki TÜM marka hücreleriyle
  karşılaştırmak ve eşleşen WEICON ürününü göstermek.

  VERİ KAYNAĞI: tek seferlik statik JSON (23.10.2026, Abdullah'ın elindeki
  Excel karşılaştırma tablosundan aktarıldı — bkz. Abdullah'ın isteğiyle
  "şimdilik tek seferlik aktarım yeterli" kararı). Firebase KULLANILMIYOR —
  bu veri sık değişmeyecek, product-data.js'teki "yedek katalog JSON"
  deseniyle AYNI şekilde sadece fetch() ile okunuyor.

  VERİ YAPISI (bkz. parse betiği): { markalar: [...13 marka adı...],
  veri: [ { weicon: "Plastik-Stahl A", karsilikYok: false,
            markalar: { "Loctite": "Hysol 3472*", ... } }, ... ] }
  "karsilikYok:true" olan satırlar, Excel'deki "NICHT VERFÜGBAR" bölümünden
  gelir — bu satırlarda "weicon" alanı GERÇEK bir WEICON ürün adı DEĞİL,
  rakip ürünün genel özelliğinin açıklamasıdır (bkz. mkSonucKartiHtml).
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

var MK_VERI_DOSYASI = "marka-karsilastirma-23102026.json";
var mkVeri = { markalar: [], veri: [] };
var mkYuklendi = false;
var mkYuklemeHatasi = false;

// DİKKAT: Burada BİLEREK normal toLowerCase() kullanılıyor, projenin diğer
// yerlerindeki toLocaleLowerCase("tr-TR") DEĞİL. Bu tablonun verisi
// tamamen rakip marka/model kodlarından (Almanca/İngilizce) oluşuyor;
// tr-TR kuralı büyük "I"yı noktasız "ı"ya çevirdiği için (örn. "OMNIPLUS"
// -> "omnıplus"), veride geçen küçük harfli "i" (örn. "omniPLUS") ile
// eşleşmeyi KAÇIRIYORDU. Test sırasında bulunup düzeltildi (23.10.2026).
function mkNormallestir(s){
  return String(s==null?"":s).trim().toLowerCase();
}

function mkVeriYukle(){
  fetch(MK_VERI_DOSYASI, { cache: "no-cache" })
    .then(function(r){ if(!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function(data){
      mkVeri = (data && Array.isArray(data.veri)) ? data : { markalar: [], veri: [] };
      mkYuklendi = true;
      mkSonuclariCiz();
    })
    .catch(function(e){
      mkYuklemeHatasi = true;
      hataGoster("Karşılaştırma verisi yüklenemedi: " + e.message);
      mkSonuclariCiz();
    });
}

// Sorguyu bir satırın TÜM marka hücreleriyle karşılaştırır — hangi
// marka(lar) eşleşti, bir listede döner (bir satırda birden fazla marka
// aynı sorguyla eşleşebilir, nadir ama mümkün).
function mkSatirEslesmeleri(satir, qNormal){
  var eslesmeler = [];
  Object.keys(satir.markalar).forEach(function(marka){
    if(mkNormallestir(satir.markalar[marka]).indexOf(qNormal) >= 0){
      eslesmeler.push({ marka: marka, metin: satir.markalar[marka] });
    }
  });
  return eslesmeler;
}

function mkAra(sorgu){
  var q = mkNormallestir(sorgu);
  if(!q) return [];
  var sonuclar = [];
  mkVeri.veri.forEach(function(satir){
    var eslesmeler = mkSatirEslesmeleri(satir, q);
    if(eslesmeler.length) sonuclar.push({ satir: satir, eslesmeler: eslesmeler });
  });
  return sonuclar;
}

function mkSonucKartiHtml(sonuc){
  var satir = sonuc.satir;
  var eslesmeYazisi = sonuc.eslesmeler.map(function(e){
    return "✓ Eşleşme: " + htmlEsc(e.marka) + " → \"" + htmlEsc(e.metin) + "\"";
  }).join("<br>");

  if(satir.karsilikYok){
    return '<div class="mk-karsilikyok-karti">'
      + '<div class="mk-karsilikyok-uyari">⚠️ Doğrudan ' + htmlEsc((typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON')) + ' karşılığı yok</div>'
      + '<div class="mk-karsilikyok-aciklama">' + eslesmeYazisi.replace(/✓ Eşleşme: /g, "Eşleşme: ") + ' (' + htmlEsc(satir.weicon) + ')</div>'
      + '</div>';
  }

  var digerMarkalar = Object.keys(satir.markalar).map(function(marka){
    return '<div class="mk-marka-satir"><span class="mk-marka-adi">' + htmlEsc(marka) + '</span><span class="mk-marka-kod">' + htmlEsc(satir.markalar[marka]) + '</span></div>';
  }).join("");

  return '<div class="mk-sonuc-karti">'
    + '<div class="mk-weicon-etiket">' + htmlEsc((typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON')).toLocaleUpperCase('tr-TR') + ' KARŞILIĞI</div>'
    + (mkIzin("sepetWebAc")
        ? '<button type="button" class="mk-weicon-adi mk-web-ac" data-ara="' + htmlEsc(satir.weicon) + '" title="' + htmlEsc((typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON')) + ' sayfasında aç">' + htmlEsc(satir.weicon) + ' <span class="mk-web-ok" aria-hidden="true">↗</span></button>'
        : '<div class="mk-weicon-adi">' + htmlEsc(satir.weicon) + '</div>')
    + '<div class="mk-eslesen-satir">' + eslesmeYazisi + '</div>'
    + mkBoylarHtml(satir.weicon)
    + '<div class="mk-marka-listesi">' + digerMarkalar + '</div>'
    + '</div>';
}

// ===== EKLENDİ (06.12.2026, Abdullah isteği): WEICON ürününün fiyat listesindeki
// boyları — her satırda solda katalog sayfa etiketi (📖 s.N, Ürün Bul'daki tasarım),
// dokununca WEICON sayfası açılan ürün adı, liste fiyatı ve HESAPLA. HESAPLA ürünü
// Sepet sayfasına taşır; orada Hesapla penceresi o ürünün liste fiyatıyla açılır,
// GÖNDER → WhatsApp/Mail PNG ürün bilgisi tablosu mevcut akışla gönderilir.
var mkBoyListesi = []; // son çizimdeki boylar (data-i ile erişilir)

function mkIzin(anahtar){
  try{ return (typeof izinVarMi !== "function") || izinVarMi(anahtar); }catch(e){ return true; }
}
function mkTumUrunler(){
  if(typeof ProductData === "undefined" || typeof ProductData.ara !== "function") return [];
  return ProductData.ara("").map(function(s){ return ProductData.urunBilgisi(s.item); })
    .filter(function(b){ return b && b.ad && !b.ekstra; });
}
function mkKatalogHazir(){
  return mkIzin("sepetKatalogAc") && typeof KatalogData !== "undefined" && typeof KatalogGoruntuleyici !== "undefined" && KatalogData.hazirMi();
}
function mkBoylarHtml(weiconAdi){
  if(typeof MkUrunEslestir === "undefined") return "";
  var tum = mkTumUrunler();
  if(!tum.length) return '<div class="mk-boy-bos">Fiyat listesi yükleniyor…</div>';
  var boylar = MkUrunEslestir.bul(weiconAdi, tum);
  if(!boylar.length) return '<div class="mk-boy-bos">Bu ürün fiyat listesinde bulunamadı.</div>';
  var katalog = mkKatalogHazir(), hesapla = mkIzin("sepetHesaplaAc");
  // 07.12.2026: boya dokununca seçenek penceresi açılır — Web, Katalog veya TDS'den biri açıksa dokunulabilir
  var web = mkIzin("sepetWebAc") || mkIzin("sepetKatalogAc") || mkIzin("sepetTdsAc");
  return '<div class="mk-boy-baslik">FİYAT LİSTESİ · ' + boylar.length + ' ürün</div><div class="mk-boy-listesi">'
    + boylar.map(function(b){
        var i = mkBoyListesi.push(b) - 1;
        var kat = "";
        if(katalog){
          var e = null;
          try{ e = KatalogData.eslestir({ad:b.ad, berta:b.berta, abas:b.abas}); }catch(err){ e = null; }
          if(e && e.sayfalar && e.sayfalar.length){
            kat = '<button type="button" class="kat-ac-btn mk-kat-btn' + (e.yontem === "ABAS" ? "" : " kat-ac-btn--isim") + '" data-i="' + i + '" title="Katalog sayfasını aç" aria-label="Katalog sayfa ' + e.sayfalar[0] + ' — aç">📖 s.' + e.sayfalar[0] + '</button>';
          }
        }
        if(!kat) kat = '<span class="mk-kat-yok" title="Katalogda bulunamadı">—</span>';
        return '<div class="mk-boy-satir">'
          + '<div class="mk-boy-sol">' + kat + '</div>'
          + '<div class="mk-boy-orta' + (web ? ' mk-boy-web' : '') + '" data-i="' + i + '"' + (web ? ' role="button" tabindex="0" title="Web / Katalog / TDS seçenekleri"' : '') + '>'
          +   '<div class="mk-boy-kod">' + htmlEsc(b.abas ? "A " + b.abas : (b.berta ? "B " + b.berta : "")) + '</div>'
          +   '<div class="mk-boy-adi">' + htmlEsc(b.ad) + '</div>'
          + '</div>'
          + '<div class="mk-boy-sag"><span class="mk-boy-fiyat">' + (b.fiyat || 0).toFixed(2) + (' ' + PB_FS() + '</span>')
          + (hesapla && (b.abas || b.berta) ? '<button type="button" class="btn-hesapla-ac mk-hesapla" data-i="' + i + '" aria-label="Seç ve Hesapla">SEÇ VE<br>HESAPLA</button>' : '')
          + '</div></div>';
      }).join("")
    + '</div>';
}
function mkWebAc(arama){
  window.open((typeof FirmaAyar!=='undefined'?FirmaAyar.webAra(arama):'https://www.weicon.com.tr/search?search='+encodeURIComponent(arama)), "_blank");
}
function mkListeTiklandi(ev){
  try{
    var el = ev.target.closest(".mk-kat-btn, .mk-hesapla, .mk-boy-web, .mk-web-ac");
    if(!el) return;
    if(el.classList.contains("mk-web-ac")){
      // Sitede Türkçe adlar/ABAS kodu arandığı için, eşleşen ilk boyun kodu kullanılır (yoksa ad)
      var ad = el.getAttribute("data-ara"), ilk = (typeof MkUrunEslestir !== "undefined") ? MkUrunEslestir.bul(ad, mkTumUrunler())[0] : null;
      mkWebAc(ilk ? (ilk.abas || ilk.berta || ilk.ad) : ad); return;
    }
    var b = mkBoyListesi[parseInt(el.getAttribute("data-i"), 10)];
    if(!b) return;
    if(el.classList.contains("mk-kat-btn")){ KatalogGoruntuleyici.ac({ad:b.ad, berta:b.berta, abas:b.abas}); return; }
    // 07.12.2026 (Abdullah onayı): boya dokununca Web / Katalog / TDS seçenek penceresi (urun-secenek.js)
    if(el.classList.contains("mk-boy-web")){
      if(typeof UrunSecenek !== "undefined" && UrunSecenek.ac(b)) return;
      if(mkIzin("sepetWebAc")) mkWebAc(b.abas || b.berta || b.ad); return;
    }
    if(el.classList.contains("mk-hesapla")){
      // Sepet sayfasının mevcut "?ac=hesapla&kod=" girişi (urun-arama.js) Hesapla penceresini açar
      window.location.href = "cart.html?ac=hesapla&kod=" + encodeURIComponent(b.abas || b.berta);
    }
  }catch(e){ hataGoster("İşlem yapılamadı: " + e.message); }
}

function mkSonuclariCiz(){
  try{
    var kutu = document.getElementById("searchInput");
    var liste = document.getElementById("mkSonucListesi");
    var bosDurum = document.getElementById("mkBosDurum");
    var bosSonuc = document.getElementById("mkBosSonuc");
    var sayacEl = document.getElementById("mkSonucSayisi");
    if(!kutu || !liste) return;

    var q = kutu.value;

    if(mkYuklemeHatasi){
      liste.innerHTML = "";
      bosDurum.hidden = true;
      bosSonuc.hidden = true;
      return;
    }

    if(!mkYuklendi){
      liste.innerHTML = "";
      bosDurum.hidden = true;
      bosSonuc.hidden = true;
      return;
    }

    if(q.trim().length === 0){
      liste.innerHTML = "";
      sayacEl.hidden = true;
      bosSonuc.hidden = true;
      bosDurum.hidden = false;
      return;
    }
    bosDurum.hidden = true;

    var sonuclar = mkAra(q);
    if(sonuclar.length === 0){
      liste.innerHTML = "";
      sayacEl.hidden = true;
      bosSonuc.hidden = false;
      return;
    }
    bosSonuc.hidden = true;
    sayacEl.hidden = false;
    sayacEl.textContent = sonuclar.length + " sonuç bulundu";
    mkBoyListesi = [];
    liste.innerHTML = sonuclar.map(mkSonucKartiHtml).join("");
  }catch(e){ hataGoster("Karşılaştırma sonuçları çizilemedi: " + e.message); }
}

document.addEventListener("DOMContentLoaded", function(){
  try{
    tarihiGuncelle();
    mkVeriYukle();
    document.getElementById("searchInput").addEventListener("input", mkSonuclariCiz);
    document.getElementById("mkSonucListesi").addEventListener("click", mkListeTiklandi);
    document.getElementById("mkSonucListesi").addEventListener("keydown", function(e){ if(e.key === "Enter" && e.target.classList.contains("mk-boy-web")) mkListeTiklandi(e); });
    // Fiyat listesi / katalog dizini sonradan yüklenince boylar yeniden çizilir
    var cizZamanlayici = null;
    var yenidenCiz = function(){ clearTimeout(cizZamanlayici); cizZamanlayici = setTimeout(mkSonuclariCiz, 150); };
    if(typeof ProductData !== "undefined") ProductData.katalogDegistiginde(yenidenCiz);
    if(typeof KatalogData !== "undefined" && KatalogData.hazirOlunca) KatalogData.hazirOlunca(yenidenCiz);
  }catch(e){ hataGoster("Sayfa başlatılamadı: " + e.message); }
});
