/*
  urun-secenek.js — TKP.12.12.26-19:57.1849
  ======================================
  🧩 ÜRÜN SEÇENEK PENCERESİ (07.12.2026, Abdullah onayı — "B tamam, her yerde olsun")

  Ürün listesinde ürüne (ad/kod hücresine) dokununca küçük bir pencere açılır:
    🌐 Web Sayfası  — WEICON sitesinde ürün araması (eskiden dokununca doğrudan açılıyordu)
    📖 Katalog      — yüklenen PDF katalogda ürünün sayfası (eskiden satırdaki "📖 s.N" etiketi)
    📄 TDS          — ürünün Türkçe TDS PDF'i doğrudan açılır (tds-listesi.json ile eşleşirse);
                      eşleşme yoksa WEICON İndirme Merkezi araması açılır, ürün adı panoya kopyalanır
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

  // ─── TDS PDF eşleştirme (07.12.2026, Abdullah onayı) ──────────────────────
  // tds-listesi.json: Weicon Türkçe TDS belgeleri [ad, PDF no] — ayda bir GitHub görevi
  // (.github/workflows/tds-topla.yml) günceller. Ürün adı belge adıyla eşleşirse TDS tuşu
  // PDF'i doğrudan açar; emin eşleşme yoksa eskisi gibi Weicon arama sayfası açılır.
  // Kural: kodlar ("AN 302-40", "WR", "HB 300") birebir aynı olmalı; belgenin ayırt edici
  // her kelimesi üründe geçmeli; ürünün fazladan kelimeleri yalnız ambalaj/renk olabilir.
  var TDS_LISTE_ADRES = "tds-listesi.json?v=TKP.08.12.26-00:16.1779";
  var TDS_GENEL = /^(weicon|weiconlock|teknik|bilgi|formu|tds|tr|siyanoakrilat|yapistirici|yapistiricisi|epoksi|ms|polimer|poliuretan|yapisal|akrilik|civata|sabitleyici|ve|disli|boru|flans|sizdirmazlik|malzemesi|hidrolik|pnomatik|green|line|icin|sivilar|yaglar|allround|sprey|spreyi|kontakt|contact|seramik|dakikalik)$/;
  var GURULTU = /^(weicon|weiconlock)$/;
  // Üründe fazladan olabilecek (belgeyi değiştirmeyen) kelimeler: ambalaj, renk, kısaltma
  var EKLER = /^(sprey|spreyi|sivi|set|seti|kartus|kartu|presspack|pen|system|firca|fircali|kutu|el|puskurt|yap|yapistirici|yapistiricisi|beyaz|siyah|siy|gri|seffaf|sef|transparan|kirmizi|sari|yesil|mavi|renksiz|kristal|recine|recinesi|tup)$/;
  // Aynı anlama gelen yazımlar (ürün listesi ↔ Weicon belge adı)
  var ESANLAM = {cubuklari:"cubugu", jole:"jel", gel:"jel", activator:"aktivator", siyirici:"soyucu", siyiric:"soyucu", stripper:"soyucu",
    coklu:"multi", pneuma:"pnoma", black:"siyah"};
  function katla(s){
    return String(s||"").replace(/İ/g,"i").replace(/I/g,"ı").toLowerCase()
      .replace(/[çÇ]/g,"c").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/ö/g,"o").replace(/ş/g,"s").replace(/ü/g,"u")
      .replace(/[âà]/g,"a").replace(/²/g,"2");
  }
  // Ad → {kod: [kod parçaları (sayı/büyük harf: "AN","302","40","WR")], kel: [kelimeler]}
  function parcala(ham, urunMu){
    var s = String(ham||"").replace(/\([^)]*\)/g," ").replace(/[®™„“”"’'()]/g," ").replace(/_/g," ");
    s = s.replace(/([A-Za-zÇĞİÖŞÜçğıöşü])(?=\d)/g,"$1 ").replace(/(\d)(?=[A-Za-zÇĞİÖŞÜçğıöşü])/g,"$1 ");   // "HB300" → "HB 300", "310M" → "310 M"
    s = s.replace(/\bTR TDS\b/,"").replace(/Teknik Bi.*$/,"").replace(/\bTeknik Sıvılar\b|\bYağlar\b/g,"");
    if(urunMu){
      var m = /\s\d+(?:[.,]\d+)?\s*(?:ml|ML|Ml|l|L|lt|LT|g|gr|GR|kg|KG|Kg|mm|cm|adet|ad|pcs|oz)(?![A-Za-zÇĞİÖŞÜçğıöşü])/.exec(s);
      if(m && m.index > 2) s = s.slice(0, m.index);
      s = s.replace(/\b[A-Z]{2}(\/[A-Z]{2})+\b/g," ");
      s = s.replace(/plastik[\s-]*(metal|çelik|celik|stahl)/gi," ");
    }
    var kod = [], kel = [];
    s.split(/[\s\-.,+\/&:;]+/).forEach(function(t){
      if(!t) return;
      var k = katla(t);
      k = ESANLAM[k] || k;
      if(!k) return;
      var buyuk = t.length <= 5 && t === t.toLocaleUpperCase("tr") && /[A-ZÇĞİÖŞÜ]/.test(t);
      if(/\d/.test(k) || buyuk) kod.push(k);
      else kel.push(k);
    });
    return {kod: kod, kel: kel};
  }
  // v: üründeki kelime, w: belgedeki kelime. Ürün kısaltılmış olabilir ("temizl" → "temizleyici");
  // belge kelimesi ürünün başıysa en az 5 harf olmalı ("macun" → "macunu"; "sok" ≠ "sokucu")
  function onekEs(v, w){
    if(v === w) return true;
    if(v.length >= 3 && w.indexOf(v) === 0) return true;
    if(w.length >= 5 && v.indexOf(w) === 0) return true;
    return false;
  }
  function kumeEsit(a, b){ var x = a.slice().sort().join("|"), y = b.slice().sort().join("|"); return x === y; }
  function tdsBul(liste, urunAd){
    var p = parcala(urunAd, true);
    var pk = p.kel.filter(function(w){ return !GURULTU.test(w); });
    var pkod = p.kod.filter(function(w){ return !GURULTU.test(w); });
    var en = null, enSkor = -1, esit = false, enAnahtar = "";
    liste.forEach(function(d){
      var q = d._p || (d._p = parcala(d[0], false));
      var dkod = q.kod.filter(function(w){ return !TDS_GENEL.test(w); });
      // Belgede sayı yoksa üründeki yalın sayılar ambalaj boyudur ("AL-F 25000", "Konveyör Tamir Seti 550", "400 K" kartuş)
      var pkodB = dkod.some(function(w){ return /\d/.test(w); }) ? pkod : pkod.filter(function(w){ return !/^\d+$/.test(w) && w !== "k"; });
      if(!kumeEsit(dkod, pkodB)) return;
      var dk = q.kel.filter(function(w){ return !TDS_GENEL.test(w); });
      // belgenin ayırt edici her kelimesi üründe olmalı
      if(!dk.every(function(w){ return pk.some(function(v){ return onekEs(v, w); }); })) return;
      var es = pk.filter(function(v){ return q.kel.some(function(w){ return onekEs(v, w); }); }).length;
      if(dk.length === 0 && dkod.length === 0) return;
      // ürünün belgede geçmeyen kelimeleri yalnız ambalaj/renk/kısaltma olabilir
      if(!pk.every(function(v){ return EKLER.test(v) || TDS_GENEL.test(v) || q.kel.some(function(w){ return onekEs(v, w); }); })) return;
      var skor = es * 10 + dk.length * 10 + dkod.length * 5 - (q.kel.length - es);
      var anahtar = dk.concat(dkod).sort().join(" ");
      if(skor > enSkor){ en = d; enSkor = skor; esit = false; enAnahtar = anahtar; }
      else if(skor === enSkor && en && enAnahtar !== anahtar) esit = true;
    });
    return (en && !esit) ? en : null;
  }

  var tds = {liste: null, sablon: "", soz: null};
  function tdsYukle(){
    if(tds.soz) return tds.soz;
    tds.soz = fetch(TDS_LISTE_ADRES, {cache: "no-cache"})
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(v){ if(v && v.belgeler && v.pdf){ tds.liste = v.belgeler; tds.sablon = v.pdf; } })
      .catch(function(){ tds.soz = null; });
    return tds.soz;
  }
  // {ad, url} ya da null (liste yüklenmediyse undefined)
  function tdsBelgesi(u){
    if(!tds.liste) return undefined;
    var d = tdsBul(tds.liste, u.ad);
    return d ? {ad: d[0].replace(/\s*Teknik Bilgi Formu\s*$/, "").replace(/^TR_TDS_/, "").replace(/_/g, " "), url: tds.sablon.replace("{id}", d[1])} : null;
  }

  // ─── ÜRÜN RESİMLERİ (09.12.2026, Abdullah onayı) ─────────────────────────
  // resimler/indeks.json: ABAS → {ad, b (Berta), k: katalog resmi, ks: katalog sayfası, t: TDS resmi, ti: TDS no}.
  // Resimler resimler/katalog/ ve resimler/tds/ klasörlerinde "ABAS_BERTA_ürün-adı.webp" adıyla durur;
  // katalog PDF'inden ve TDS PDF'lerinden önceden çıkarıldı (bkz. .github/workflows/tds-resim.yml).
  // Gece çalışan iş (web-resim.yml) indeksi güncelleyebildiği için sürüm damgası yerine her açılışta tazelik sorulur
  var RESIM_INDEKS_ADRES = "resimler/indeks.json";
  var resim = {ind: null, berta: null, soz: null};
  function resimYukle(){
    if(resim.soz) return resim.soz;
    resim.soz = fetch(RESIM_INDEKS_ADRES, {cache: "no-cache"})
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(v){
        resim.ind = (v && v.urunler) || {};
        resim.berta = {};
        Object.keys(resim.ind).forEach(function(a){ var b = resim.ind[a].b; if(b) resim.berta[String(b).trim()] = resim.ind[a]; });
      })
      .catch(function(){ resim.soz = null; resim.ind = {}; resim.berta = {}; });
    return resim.soz;
  }
  // {k, ks, t} ya da null; indeks henüz yüklenmediyse undefined
  function urunResmi(u){
    if(!resim.ind) return undefined;
    return resim.ind[String(u.abas || "").trim()] || (u.berta ? resim.berta[String(u.berta).trim()] : null) || null;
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
    + ".us-g .us-b:last-child:nth-child(odd){grid-column:1/-1;}"
    // 09.12.2026 (Abdullah onayı): RESİM PENCERESİ — katalog + TDS resmi yan yana, etiketler resmin üzerinde
    + ".us-res{position:relative;margin-top:9px;border-radius:12px;overflow:hidden;background:#f2f5fa;border:1.5px solid #d6e0ef;}"
    + ".us-res-g{display:grid;grid-template-columns:1fr;gap:2px;background:#d6e0ef;}"
    + ".us-r{position:relative;height:250px;background:#fff;display:flex;align-items:center;justify-content:center;padding:10px 8px 62px;box-sizing:border-box;cursor:pointer;border:0;font-family:inherit;}"
    + ".us-r img{max-width:100%;max-height:100%;object-fit:contain;display:block;}"
    + ".us-r-yok{font-size:13px;font-weight:800;color:#97a1b2;text-align:center;line-height:1.4;}"
    + ".us-r-yuk{width:28px;height:28px;border:3px solid #cfdcf3;border-top-color:#1452c8;border-radius:50%;animation:usDon .8s linear infinite;}"
    + "@keyframes usDon{to{transform:rotate(360deg);}}"
    + ".us-et{position:absolute;left:0;right:0;bottom:0;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:8px;background:linear-gradient(rgba(255,255,255,0),rgba(255,255,255,.92) 35%);}"
    + ".us-e{border:0;border-radius:20px;padding:9px 13px;font-family:inherit;font-size:14px;font-weight:900;color:#fff;display:flex;align-items:center;gap:5px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);}"
    + ".us-e i{font-style:normal;font-size:16px;line-height:1;}"
    + ".us-e-y{display:flex;flex-direction:column;align-items:flex-start;line-height:1.05;}.us-e-y small{font-size:11px;font-weight:800;opacity:.9;margin-top:1px;}"
    + ".us-e--web{background:#0e7c86;}.us-e--katalog{background:#1d7a3a;}.us-e--tds{background:#1452c8;}.us-e--ai{background:#5b4bc4;}"
    + ".us-e:disabled{opacity:.55;cursor:default;}"
    + ".us-e:active{transform:translateY(1px);}"
    + "@media (max-width:370px){.us-r{height:220px;}.us-e{padding:8px 10px;font-size:13px;}}"
    + "@media (min-width:700px){.us-r{height:320px;}}";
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
    if(izin("sepetWebAc")) l.push({k:"web", ikon:"🌐", ad:"Web Sayfası", alt:(typeof FirmaAyar!=='undefined'?FirmaAyar.webKisa().replace(/^www\./,''):'weicon.com.tr')});
    if(izin("sepetKatalogAc")){
      var e = katalogEslesme(u);
      if(e) l.push({k:"katalog", ikon:"📖", ad:"Katalog", alt:"sayfa " + e.sayfalar[0], sayfa:e.sayfalar[0]});
      else if(!katalogHazir() && typeof mcKatalogYukle === "function") l.push({k:"katalog", ikon:"📖", ad:"Katalog", alt:"aranıyor…", bekle:true});
    }
    if(izin("sepetTdsAc")){
      var b = tdsBelgesi(u);
      l.push({k:"tds", ikon:"📄", ad:"TDS", alt: b ? "PDF açılır" : (b === null ? "Weicon'da ara" : "teknik veri belgesi")});
    }
    if(u.aiSatir && izin("sepetAiAc") && typeof AiUrunPanel !== "undefined") l.push({k:"ai", ikon:"🤖", ad:"AI Asistan", alt:"ürün hakkında sor"});
    return l;
  }

  // Eşleşme yoksa: Weicon indirme merkezinde ürün adıyla arama (ad panoya kopyalanır)
  function tdsAramaAdresi(u){ return TDS_ADRES + "&search=" + encodeURIComponent(tdsAramaAdi(u.ad)); }
  function tdsAramaBildir(u){
    var aramaAdi = tdsAramaAdi(u.ad);
    kopyala(aramaAdi);
    bildir("📋 \"" + aramaAdi + "\" kopyalandı — gerekirse arama kutusuna yapıştırın");
  }

  function uygula(k, u){
    if(k === "web"){
      window.open((typeof FirmaAyar!=='undefined'?FirmaAyar.webAra(u.abas || u.berta || u.ad):'https://www.weicon.com.tr/search?search='+encodeURIComponent(u.abas || u.berta || u.ad)), "_blank");
    } else if(k === "katalog"){
      if(typeof KatalogGoruntuleyici !== "undefined") KatalogGoruntuleyici.ac({ad:u.ad, berta:u.berta, abas:u.abas});
    } else if(k === "tds"){
      var b = tdsBelgesi(u);
      if(b){ window.open(b.url, "_blank"); bildir("📄 " + b.ad + " açılıyor"); return; }
      if(b === undefined && izin("sepetTdsAc")){
        // Liste henüz gelmediyse: pencereyi dokunuş anında aç (açılır pencere engeline takılmasın), adresi sonra ver
        var w = null;
        try{ w = window.open("about:blank", "_blank"); }catch(e){}
        tdsYukle().then(function(){
          var b2 = tdsBelgesi(u);
          var adres = b2 ? b2.url : tdsAramaAdresi(u);
          if(w && !w.closed){ try{ w.location.href = adres; }catch(e){ window.open(adres, "_blank"); } }
          else window.open(adres, "_blank");
          if(b2) bildir("📄 " + b2.ad + " açılıyor"); else tdsAramaBildir(u);
        });
        return;
      }
      window.open(tdsAramaAdresi(u), "_blank");
      tdsAramaBildir(u);
    } else if(k === "ai"){
      if(typeof AiUrunPanel !== "undefined") AiUrunPanel.ac(u.aiSatir, u);
    }
  }

  function etiketlerHtml(l){
    return l.map(function(s){
      var ad = {web:"WEB", katalog:"KATALOG", tds:"TDS", ai:"AI"}[s.k] || s.ad;
      return "<button type='button' class='us-e us-e--" + s.k + "' data-k='" + s.k + "'" + (s.bekle ? " disabled" : "") + " title='" + esc(s.ad + " — " + s.alt) + "'><i aria-hidden='true'>" + s.ikon + "</i>"
        + (s.sayfa ? "<span class='us-e-y'>" + ad + "<small>S-" + esc(s.sayfa) + "</small></span>" : ad) + "</button>";
    }).join("");
  }
  // Resim alanı: TEK resim — ürünü en iyi anlatan seçilir (Abdullah isteği, 09.12.2026):
  //  1) WEB: weicon.com.tr'nin resmi ürün fotoğrafı (ürün numarası birebir doğrulanmış)
  //  2) KATALOG: katalogdan kesilen ürün/ambalaj resmi (elle ayıklanmış)
  //  3) TDS: teknik bilgi formunun ilk sayfasındaki ürün fotoğrafı
  // Resme dokununca resmin geldiği sistem açılır; WEB · KATALOG · TDS etiketleri resmin üzerindedir.
  function enIyiResim(r){
    if(!r) return null;
    // 10.12.2026 (Abdullah: "kesinlikle farklı ürün resmi kullanılmamalı"): katalogdan kesilen resimlerin bir kısmı
    // başka ürünü (ör. 10057191 Karıştırma ucu → 1K Primer G), TDS resimleri ise ürün ailesini/başka ambalajı gösteriyordu.
    // Artık YALNIZ ürün numarasıyla birebir doğrulanmış WEB resmi gösterilir; yoksa "resim yok" (katalog/TDS tuşları durur).
    if(r.w) return {yol:r.w, k:"web", et:"Web sayfasını aç"};
    return null;
  }
  function resimlerHtml(u){
    var r = urunResmi(u);
    if(r === undefined) return "<div class='us-res-g'><div class='us-r'><div class='us-r-yuk' aria-label='Resim yükleniyor'></div></div></div>";
    var e = enIyiResim(r);
    if(!e) return "<div class='us-res-g'><div class='us-r' style='height:150px;cursor:default'><div class='us-r-yok'>📷<br>Doğrulanmış ürün resmi yok</div></div></div>";
    return "<div class='us-res-g'><button type='button' class='us-r' data-k='" + e.k + "' aria-label='" + e.et + "'><img src='resimler/" + esc(e.yol) + "' alt='' loading='eager'></button></div>";
  }
  // Web resmi olmayan ürün açılınca Firebase'e istek bırakılır; gece çalışan iş (web-resim.yml)
  // resmi weicon.com.tr'den ürün numarasıyla bulup resimler/web/ klasörüne ekler.
  var istenen = {};
  function resimIste(u, r){
    try{
      var a = String(u.abas || "").trim();
      if(!a || !/^[0-9A-Za-z-]{4,20}$/.test(a) || istenen[a] || (r && r.w)) return;
      if(typeof firebase === "undefined" || !firebase.database) return;
      istenen[a] = 1;
      firebase.database().ref("resimIstek/" + a).update({z: Date.now(), b: String(u.berta || "").slice(0, 30), ad: String(u.ad || "").slice(0, 160)}).catch(function(){});
    }catch(e){}
  }
  function resimAlaniCiz(dim, u){
    var alan = dim.querySelector(".us-res");
    if(!alan) return;
    var r = urunResmi(u);
    if(r !== undefined) resimIste(u, r);
    alan.innerHTML = resimlerHtml(u) + "<div class='us-et'>" + etiketlerHtml(secenekler(u)) + "</div>";
    // resim dosyası açılamazsa (silinmiş/eksik) o kart "resim yok"a döner
    alan.querySelectorAll(".us-r img").forEach(function(img){
      img.onerror = function(){ var k = img.closest(".us-r"); if(k) k.innerHTML = "<div class='us-r-yok'>📷<br>Resim açılamadı</div>"; };
    });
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
      dim.innerHTML = "<div id='usPop' role='dialog' aria-modal='true' aria-label='Ürün resmi ve seçenekleri'>"
        + "<div class='us-bas'><div class='us-bas-yazi'>" + (kod ? "<div class='us-kod'>" + esc(kod) + "</div>" : "") + "<div class='us-ad'>" + esc(u.ad) + "</div></div>"
        + "<button type='button' class='us-x' aria-label='Kapat'>✕</button></div>"
        + "<div class='us-res'></div></div>";
      document.body.appendChild(dim);
      acik = {dim: dim, u: u};
      resimAlaniCiz(dim, u);
      dim.addEventListener("click", function(e){
        if(e.target === dim || e.target.closest(".us-x")){ kapat(); return; }
        var b = e.target.closest("[data-k]");
        if(!b || b.disabled) return;
        var k = b.getAttribute("data-k");
        // Resme dokunmak da etiket gibi çalışır; o seçenek kapalıysa (izin yok / henüz yükleniyor) bir şey yapmaz.
        if(!secenekler(u).some(function(s){ return s.k === k && !s.bekle; })) return;
        kapat();
        uygula(k, u);
      });
      function yenile(){ if(acik && acik.dim === dim) resimAlaniCiz(dim, u); }
      if(!resim.ind) resimYukle().then(yenile);
      // Katalog henüz yüklenmediyse arka planda yükle; hazır olunca (pencere hâlâ açıksa) etiketleri yenile
      if(l.some(function(s){ return s.bekle; }) && typeof mcKatalogYukle === "function"){
        mcKatalogYukle().then(function(){ return (typeof KatalogData !== "undefined") ? KatalogData.ilkYukleme : null; }).then(yenile);
      }
      // TDS listesi ilk açılışta arka planda gelir
      if(!tds.liste && izin("sepetTdsAc")) tdsYukle().then(yenile);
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

  // Doğrulanmış (web) ürün resmi: Promise → {url} ya da null. Hesapla penceresi de bunu kullanır.
  function resimBul(u){
    return Promise.resolve(resimYukle()).then(function(){ var e = enIyiResim(urunResmi(u)); return e ? {url: "resimler/" + e.yol} : null; });
  }
  return {ac: ac, kapat: kapat, resimBul: resimBul, tdsAramaAdi: tdsAramaAdi, tdsBul: tdsBul, tdsYukle: tdsYukle, tdsBelgesi: tdsBelgesi};
})();
