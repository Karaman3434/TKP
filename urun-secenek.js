/*
  urun-secenek.js — TKP.07.12.26-22:30.1778
  ======================================
  🧩 ÜRÜN SEÇENEK PENCERESİ (07.12.2026, Abdullah onayı — "B tamam, her yerde olsun")

  Ürün listesinde ürüne (ad/kod hücresine) dokununca küçük bir pencere açılır:
    🌐 Web Sayfası  — WEICON sitesinde ürün araması (eskiden dokununca doğrudan açılıyordu)
    📖 Katalog      — yüklenen PDF katalogda ürünün sayfası (eskiden satırdaki "📖 s.N" etiketi)
    📄 TDS          — WEICON İndirme Merkezi › Teknik Veri Belgeleri (Türkçe); ürün adı panoya kopyalanır
    🤖 AI Asistan   — AI Ürün Asistanı (yalnız AiUrunPanel yüklüyse)
  Böylece listede ürün satırı sade kalır (yalnız fiyat + HESAPLA).

  Kullanım: UrunSecenek.ac({ad, berta, abas, ekstra, aiSatir})
    aiSatir: AI paneli için satır elemanı (yoksa AI seçeneği gösterilmez).

  İZİNLER (Yönetici paneli › 🛒 Sayfası İçin İnce Ayar — varsayılan açık):
    sepetWebAc (Web) · sepetKatalogAc (Katalog) · sepetTdsAc (TDS) · sepetAiAc (AI)
  Kapalı seçenek pencerede hiç görünmez. Hiç seçenek yoksa pencere açılmaz.
  Ekstra (kullanıcının eklediği) ürünlerin WEICON karşılığı olmadığından pencere açılmaz.
*/
var UrunSecenek = (function(){
  // WEICON İndirme Merkezi — Teknik Veri Belgesi + Türkçe filtresi (Abdullah'ın verdiği adres)
  var TDS_ADRES = "https://www.weicon.com.tr/download-center?filterTypes=technicalDataSheet&filterLanguages=e719361010384f7989a939cac708cbc3";

  function izin(k){ try{ return typeof izinVarMi !== "function" || izinVarMi(k) !== false; }catch(e){ return true; } }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  // TDS belgeleri ürün adıyla (boy/renk/dil kodu olmadan) listelenir:
  //   "WEICON Flex 310 M Klasik beyaz TR/GB 310 ml" → "Flex 310 M Klasik"
  //   "Flex 310 beyaz 300 ml DE/GB/TR" → "Flex 310"
  var RENKLER = /^(beyaz|siyah|gri|açık|acik|koyu|şeffaf|seffaf|transparan|renksiz|kırmızı|kirmizi|mavi|sarı|sari|yeşil|yesil|turuncu|kahverengi|kahve|bej|gümüş|gumus|alüminyum|aluminyum|bronz|bakır|bakir|altın|altin|krem|antrasit|lacivert|mor|pembe)$/i;
  function tdsAramaAdi(ad){
    var s = String(ad || "").replace(/\bweicon\b/ig, " ").replace(/\s+/g, " ").trim();
    var m = /\s\d+(?:[.,]\d+)?\s*(?:ml|ML|l|L|lt|LT|g|gr|GR|kg|KG|mm|cm|adet|ad|pcs|oz)(?![A-Za-zÇĞİÖŞÜçğıöşü])/.exec(s);   // "310 M" (ürün adı) boy sayılmaz
    if(m && m.index > 2) s = s.slice(0, m.index).trim();
    var kelimeler = s.split(" ").filter(function(k){
      if(/^[A-Z]{2}(\/[A-Z]{2})+$/.test(k)) return false;   // TR/GB, DE/GB/TR dil kodları
      if(RENKLER.test(k)) return false;                      // renkler
      return true;
    });
    s = kelimeler.join(" ").trim();
    return s || String(ad || "").trim();
  }

  function kopyala(metin){
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(metin).catch(function(){ eskiKopyala(metin); }); return; }
    }catch(e){}
    eskiKopyala(metin);
  }
  function eskiKopyala(metin){
    try{
      var t = document.createElement("textarea"); t.value = metin; t.setAttribute("readonly", "");
      t.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }catch(e){}
  }
  function bildir(metin){
    var k = document.createElement("div");
    k.textContent = metin;
    k.style.cssText = "position:fixed;bottom:16px;left:8px;right:8px;background:#0d2f63;color:#fff;padding:11px;border-radius:10px;font-size:14px;font-weight:800;text-align:center;z-index:100070;box-shadow:0 4px 14px rgba(0,0,0,.3);";
    document.body.appendChild(k);
    setTimeout(function(){ k.remove(); }, 2600);
  }

  function katalogHazir(){ return (typeof KatalogData !== "undefined") && (typeof KatalogGoruntuleyici !== "undefined") && KatalogData.hazirMi && KatalogData.hazirMi(); }
  function katalogEslesme(u){
    if(!katalogHazir()) return null;
    try{ var e = KatalogData.eslestir({ad:u.ad, berta:u.berta, abas:u.abas}); return (e && e.sayfalar && e.sayfalar.length) ? e : null; }catch(err){ return null; }
  }

  var CSS = ""
    + "#usDim{position:fixed;inset:0;z-index:100060;background:rgba(20,30,45,.55);display:flex;align-items:flex-start;justify-content:center;padding:96px 12px 8px;box-sizing:border-box;}"
    + "#usPop{width:100%;max-width:440px;background:#fff;border-radius:18px;padding:10px;box-sizing:border-box;box-shadow:0 14px 40px rgba(0,0,0,.42);font-family:inherit;}"
    + ".us-bas{display:flex;align-items:center;gap:8px;background:#0d2f63;color:#fff;border-radius:12px;padding:9px 10px 9px 12px;}"
    + ".us-bas-yazi{flex:1;min-width:0;}"
    + ".us-kod{font-size:11.5px;font-weight:800;color:#bcd3ff;}"
    + ".us-ad{font-size:15px;font-weight:900;line-height:1.2;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}"
    + ".us-x{flex:0 0 auto;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:17px;font-weight:900;cursor:pointer;}"
    + ".us-g{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:9px;}"
    + ".us-b{border:2px solid #cfdcf3;border-radius:12px;padding:9px 10px;font-weight:900;font-size:15px;color:#0d2f63;background:#f6f9fd;display:flex;align-items:center;gap:9px;text-align:left;min-height:56px;cursor:pointer;font-family:inherit;}"
    + ".us-b:active{background:#e3ecfa;}"
    + ".us-b i{font-style:normal;font-size:22px;line-height:1;}"
    + ".us-b small{display:block;font-size:11px;color:#6b7686;font-weight:700;margin-top:2px;}"
    + ".us-b:disabled{opacity:.5;cursor:default;}"
    + ".us-g .us-b:last-child:nth-child(odd){grid-column:1/-1;}";
  function stilEkle(){
    if(document.getElementById("usStil")) return;
    var s = document.createElement("style"); s.id = "usStil"; s.textContent = CSS;
    document.head.appendChild(s);
  }

  var acik = null; // {dim, u}

  function kapat(){
    if(!acik) return false;
    try{ acik.dim.remove(); }catch(e){}
    acik = null;
    return true;
  }

  function secenekler(u){
    var l = [];
    if(izin("sepetWebAc")) l.push({k:"web", ikon:"🌐", ad:"Web Sayfası", alt:"weicon.com.tr"});
    if(izin("sepetKatalogAc")){
      var e = katalogEslesme(u);
      if(e) l.push({k:"katalog", ikon:"📖", ad:"Katalog", alt:"sayfa " + e.sayfalar[0]});
      else if(!katalogHazir() && typeof mcKatalogYukle === "function") l.push({k:"katalog", ikon:"📖", ad:"Katalog", alt:"aranıyor…", bekle:true});
    }
    if(izin("sepetTdsAc")) l.push({k:"tds", ikon:"📄", ad:"TDS", alt:"teknik veri belgesi"});
    if(u.aiSatir && izin("sepetAiAc") && typeof AiUrunPanel !== "undefined") l.push({k:"ai", ikon:"🤖", ad:"AI Asistan", alt:"ürün hakkında sor"});
    return l;
  }

  function uygula(k, u){
    if(k === "web"){
      window.open("https://www.weicon.com.tr/search?search=" + encodeURIComponent(u.abas || u.berta || u.ad), "_blank");
    } else if(k === "katalog"){
      if(typeof KatalogGoruntuleyici !== "undefined") KatalogGoruntuleyici.ac({ad:u.ad, berta:u.berta, abas:u.abas});
    } else if(k === "tds"){
      var aramaAdi = tdsAramaAdi(u.ad);
      kopyala(aramaAdi);
      window.open(TDS_ADRES + "&search=" + encodeURIComponent(aramaAdi), "_blank");
      bildir("📋 \"" + aramaAdi + "\" kopyalandı — gerekirse arama kutusuna yapıştırın");
    } else if(k === "ai"){
      if(typeof AiUrunPanel !== "undefined") AiUrunPanel.ac(u.aiSatir, u);
    }
  }

  function tuslarHtml(l){
    return l.map(function(s){
      return "<button type='button' class='us-b' data-k='" + s.k + "'" + (s.bekle ? " disabled" : "") + "><i aria-hidden='true'>" + s.ikon + "</i><span>" + esc(s.ad) + "<small>" + esc(s.alt) + "</small></span></button>";
    }).join("");
  }

  function ac(u){
    try{
      if(!u || u.ekstra) return false;
      var l = secenekler(u);
      if(!l.length) return false;
      kapat();
      stilEkle();
      try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(e){}
      var dim = document.createElement("div");
      dim.id = "usDim";
      var kod = [u.berta ? "B " + u.berta : "", u.abas ? "A " + u.abas : ""].filter(Boolean).join(" · ");
      dim.innerHTML = "<div id='usPop' role='dialog' aria-modal='true' aria-label='Ürün seçenekleri'>"
        + "<div class='us-bas'><div class='us-bas-yazi'>" + (kod ? "<div class='us-kod'>" + esc(kod) + "</div>" : "") + "<div class='us-ad'>" + esc(u.ad) + "</div></div>"
        + "<button type='button' class='us-x' aria-label='Kapat'>✕</button></div>"
        + "<div class='us-g'>" + tuslarHtml(l) + "</div></div>";
      document.body.appendChild(dim);
      acik = {dim: dim, u: u};
      dim.addEventListener("click", function(e){
        if(e.target === dim || e.target.closest(".us-x")){ kapat(); return; }
        var b = e.target.closest(".us-b");
        if(!b || b.disabled) return;
        var k = b.getAttribute("data-k");
        kapat();
        uygula(k, u);
      });
      // Katalog henüz yüklenmediyse arka planda yükle; hazır olunca (pencere hâlâ açıksa) tuşları yenile
      if(l.some(function(s){ return s.bekle; })){
        mcKatalogYukle().then(function(){ return (typeof KatalogData !== "undefined") ? KatalogData.ilkYukleme : null; }).then(function(){
          if(!acik || acik.dim !== dim) return;
          var g = dim.querySelector(".us-g");
          if(g) g.innerHTML = tuslarHtml(secenekler(u));
        });
      }
      return true;
    }catch(e){
      if(typeof hataGoster === "function") hataGoster("Ürün penceresi açılamadı: " + e.message);
      return false;
    }
  }

  // Ortak Geri/Kapat (ust-bar-davranis.js): açık pencereyi en üst katman olarak kapatır
  var navBagli = false;
  function navBagla(){
    try{ if(!navBagli && window.Nav && typeof Nav.kapaticiEkle === "function"){ Nav.kapaticiEkle(kapat); navBagli = true; } }catch(e){}
  }
  navBagla();
  document.addEventListener("DOMContentLoaded", navBagla);

  return {ac: ac, kapat: kapat, tdsAramaAdi: tdsAramaAdi};
})();
