/*
  ust-bar-davranis.js — TKP.08.12.26-18:51.1790 (YENİDEN YAZILDI, 11.11.2026; B2 üst bar 05.12.2026)
  ===========================================================================
  GERİ (‹) ve KAPAT (✕) için TEK, ORTAK davranış — TÜM sayfalarda aynı (Abdullah'ın
  11.11.2026 isteği + 3 onay: Kapat boşken Ana Sayfa / sistem Geri = ‹ / Geri geldiğin yol).

  KURALLAR
  • GERİ (‹) = BİR ADIM geri.
      1) Açık bir katman (popup, pencere, açılır liste, menü…) varsa EN ÜSTTEKİNİ kapatır.
      2) Katman yoksa, geldiğin yolda bir ÖNCEKİ sayfaya döner (yol = bu dosyanın tuttuğu
         sayfa yığını, sessionStorage "weiconv2_nav_yigin"). Yığında önceki sayfa yoksa
         Ana Sayfa. Geri düğmesinin kendi href'i AYNI dosyayı gösteriyorsa (ör.
         home.html?menu=raporlar) o href kullanılır — "menü sekmesine dön" bilgisini korur.
  • KAPAT (✕) = açık TÜM katmanları tek dokunuşta kapatır (sayfada kalır). Açık katman
      yoksa ANA SAYFA'ya gider. Sepet'in "işlemi iptal et" kuralı (data-ozel-kapat)
      katmanlar kapandıktan SONRA çalışır.
  • TELEFONUN GERİ TUŞU / kenardan kaydırma = ‹ ile AYNI (ilk dokunuştan sonra kurulan
      bir geçmiş nöbetçisi + popstate ile). Ana Sayfa'da açık katman yoksa uygulamadan
      normal çıkar.

  KATMAN KAYDI: her pencere/popup kendi kapatıcısını Nav.kapaticiEkle(fn) ile bildirir;
  fn "en üstteki açık katmanı kapat, kapattıysa true" döner. EN SON eklenen EN ÖNCE denenir
  (üstte olan). Hiçbir özel kapatıcısı olmayan standart zemin pencereleri
  ([id$=Overlay]) için en altta GENEL bir kapatıcı vardır.
  Nav.ayrilirken(fn): sayfadan Geri/Kapat ile ÇIKARKEN çalışacak temizlik.

  GERİ = ROTAYI AYNEN GERİ İZLER (03.12.2026, Abdullah): sayfadan başka sayfaya geçerken o sayfada AÇIK olan
  pencere/durum (ör. Ana Sayfa'da arama → seçilen müşterinin "Müşteri İşlemleri" penceresi) sayfa terk edilirken
  kaydedilir; Geri ile o sayfaya dönüldüğünde AYNI pencere yeniden açılır. Sonra Geri bir adım daha geri gider
  (pencere kapanır → menü kapanır → önceki sayfa…). Kapat (✕) bu kayıtları siler, Ana Sayfa'ya temiz döner.
  Kullanım (sayfa kodu): Nav.durumYakala("ad", function(){ return açıksa {…} : null; });
                          Nav.durumYukle("ad", function(durum){ …pencereyi yeniden aç… });
  İZOLE: try/catch içinde; hata sayfanın geri kalanını bozmaz. Yetki/erişim kontrollerine
  dokunmaz (sadece gezinme).
*/
(function(){
  var ANAHTAR = "weiconv2_nav_yigin";
  var kapaticilar = [];
  var ayrilirkenler = [];

  function dosya(h){ return ((h || "").split("#")[0].split("?")[0].split("/").pop()) || "index.html"; }
  function yiginOku(){ try{ return JSON.parse(sessionStorage.getItem(ANAHTAR) || "[]"); }catch(e){ return []; } }
  function yiginYaz(y){ try{ sessionStorage.setItem(ANAHTAR, JSON.stringify(y)); }catch(e){} }

  // Bu sayfayı yığına işle: aynı dosya zaten yığındaysa o noktadan kes (geri gelinmiş demektir),
  // Ana Sayfa yığını sıfırlar.
  function sayfayiKaydet(){
    try{
      var f = dosya(window.location.pathname);
      var h = (f === "home.html") ? "home.html" : (f + (window.location.search || ""));
      var y = (f === "home.html") ? [] : yiginOku();
      for(var i = 0; i < y.length; i++){ if(dosya(y[i]) === f){ y = y.slice(0, i); break; } }
      if(f !== "home.html" && y.length === 0) y.push("home.html");   // yığın boşsa taban: Ana Sayfa
      y.push(h);
      yiginYaz(y);
    }catch(e){}
  }

  function geriHedefi(statikHref){
    var y = yiginOku();
    var onceki = y.length >= 2 ? y[y.length - 2] : null;
    if(!onceki) return "home.html";
    if(statikHref && dosya(statikHref) === dosya(onceki)) return statikHref;
    return onceki;
  }

  function kapaticiEkle(fn){ if(typeof fn === "function") kapaticilar.push(fn); }
  function ayrilirkenEkle(fn){ if(typeof fn === "function") ayrilirkenler.push(fn); }

  // En üstteki açık katmanı kapatır; kapattıysa true.
  function ustKapat(){
    for(var i = kapaticilar.length - 1; i >= 0; i--){
      try{ if(kapaticilar[i]() === true) return true; }catch(e){}
    }
    return false;
  }
  function hepsiniKapat(){
    var n = 0;
    while(n < 25 && ustKapat()) n++;
    return n > 0;
  }
  function ayrilirkenCalistir(){
    ayrilirkenler.forEach(function(fn){ try{ fn(); }catch(e){} });
  }
  function git(href){ ayrilirkenCalistir(); window.location.href = href; }

  // ---- AÇIK PENCERE DURUMU: terk ederken kaydet, Geri ile dönünce yeniden aç (03.12.2026) ----
  var DURUM_ANAHTAR = "weiconv2_nav_durum";   // { "<dosya>": { "<ad>": durum } }
  var GERI_ANAHTAR  = "weiconv2_nav_geri";    // "1": son geçiş Geri ile yapıldı
  var yakalayicilar = {}, yukleyiciler = {};
  function durumOku(){ try{ var v = JSON.parse(sessionStorage.getItem(DURUM_ANAHTAR) || "{}"); return (v && typeof v === "object") ? v : {}; }catch(e){ return {}; } }
  function durumYaz(v){ try{ sessionStorage.setItem(DURUM_ANAHTAR, JSON.stringify(v)); }catch(e){} }
  function durumYakala(ad, fn){ if(ad && typeof fn === "function") yakalayicilar[ad] = fn; }
  function durumYukle(ad, fn){ if(ad && typeof fn === "function") yukleyiciler[ad] = fn; }
  function geriIsaretle(){ try{ sessionStorage.setItem(GERI_ANAHTAR, "1"); }catch(e){} }
  function sayfaDurumunuKaydet(){
    try{
      var f = dosya(window.location.pathname);
      var d = {}, var_ = false;
      Object.keys(yakalayicilar).forEach(function(ad){
        try{ var v = yakalayicilar[ad](); if(v){ d[ad] = v; var_ = true; } }catch(e){}
      });
      var tum = durumOku();
      if(var_) tum[f] = d; else delete tum[f];
      durumYaz(tum);
    }catch(e){}
  }
  function sayfaDurumunuYukle(){
    try{
      var geriMi = sessionStorage.getItem(GERI_ANAHTAR) === "1";
      try{ sessionStorage.removeItem(GERI_ANAHTAR); }catch(e){}
      var f = dosya(window.location.pathname);
      var tum = durumOku();
      var d = tum[f];
      delete tum[f];
      if(f === "home.html" && !geriMi) tum = {};   // Ana Sayfa'ya Geri dışında gelindi (Kapat / menü): kayıtların hepsi geçersiz
      durumYaz(tum);
      if(!geriMi || !d) return;
      var yukle = function(){
        setTimeout(function(){
          Object.keys(d).forEach(function(ad){
            try{ if(yukleyiciler[ad]) yukleyiciler[ad](d[ad]); }catch(e){}
          });
        }, 80);
      };
      if(document.readyState === "complete") yukle(); else window.addEventListener("load", yukle);
    }catch(e){}
  }
  window.addEventListener("pagehide", sayfaDurumunuKaydet);

  function geri(statikHref){
    if(ustKapat()) return;
    geriIsaretle();
    git(geriHedefi(statikHref));
  }
  function kapat(){
    if(hepsiniKapat()) return;
    git("home.html");
  }

  // ---- GENEL KATMAN KAPATICISI (en düşük öncelik) ----
  // Standart zemin pencereleri: <div id="...Overlay" hidden>. Kapatmak = gizlemek
  // ("dışarı dokun / vazgeç" ile aynı; kaydetme/silme/iptal YAPMAZ).
  function genelKapatici(){
    var adaylar = document.querySelectorAll('[id$="Overlay"]');
    var secilen = null, secilenZ = -1;
    for(var i = 0; i < adaylar.length; i++){
      var o = adaylar[i];
      if(o.id === "asDrawerOverlay" || o.hidden) continue;
      if(o.hasAttribute("data-nav-sayfa")) continue;   // sayfanın KENDİSİ olan katman (11.11.2026): gizlenmez; ✕ → Ana Sayfa, ‹ → geldiğin sayfa
      var cs = window.getComputedStyle(o);
      if(cs.display === "none" || cs.visibility === "hidden") continue;
      var z = parseInt(cs.zIndex, 10); if(isNaN(z)) z = 0;
      if(z >= secilenZ){ secilen = o; secilenZ = z; }   // eşitse DOM'da sonra gelen üsttedir
    }
    if(!secilen) return false;
    secilen.hidden = true;
    return true;
  }
  kapaticilar.push(genelKapatici);

  // ---- ÜST BAR TUŞLARI (yakalama aşaması: sayfaların kendi eski Geri/Kapat dinleyicilerinden ÖNCE) ----
  function tusBagla(){
    document.addEventListener("click", function(ev){
      try{
        var t = ev.target && ev.target.closest ? ev.target : null;
        if(!t) return;
        var g = t.closest(".ub-bar .ub-btn--geri");
        if(g){
          if(g.disabled) return;
          ev.preventDefault(); ev.stopImmediatePropagation();
          geri(g.getAttribute("href") || g.getAttribute("data-geri-href"));
          return;
        }
        var k = t.closest(".ub-bar .ub-btn--kapat");
        if(k){
          if(k.disabled) return;
          // Sayfa kendi Kapat işini tanımlıyorsa (cart: işlemi iptal et) önce katmanlar kapanır,
          // katman yoksa sayfanın kendi davranışı çalışır.
          if(k.getAttribute("data-ozel-kapat") === "1"){
            if(hepsiniKapat()){ ev.preventDefault(); ev.stopImmediatePropagation(); }
            return;
          }
          ev.preventDefault(); ev.stopImmediatePropagation();
          kapat();
        }
      }catch(e){}
    }, true);
    // Kapat düğmeleri HTML'de "disabled" geliyor — genel davranış bağlıysa açılır.
    document.querySelectorAll(".ub-bar .ub-btn--kapat").forEach(function(b){
      if(b.getAttribute("data-ozel-kapat") === "1") return;
      b.disabled = false;
    });
  }

  // ---- TELEFONUN GERİ TUŞU / KAYDIRMA ----
  // Chrome, kullanıcı etkileşimi olmadan eklenen geçmiş girdilerini atlar; bu yüzden nöbetçi
  // ilk dokunuştan sonra eklenir. Geri basılınca nöbetçi tüketilir → popstate → ‹ ile aynı iş.
  var nobetciVar = false;
  function nobetciKoy(){
    try{
      if(nobetciVar) return;
      if(!(window.history.state && window.history.state.navNobetci)){
        window.history.pushState({navNobetci: 1}, "");
      }
      nobetciVar = true;
    }catch(e){}
  }
  function sistemGeriBagla(){
    var bir = function(){
      nobetciKoy();
      ["pointerdown","touchstart","click","keydown"].forEach(function(o){ document.removeEventListener(o, bir, true); });
    };
    ["pointerdown","touchstart","click","keydown"].forEach(function(o){ document.addEventListener(o, bir, true); });
    window.addEventListener("popstate", function(){
      try{
        if(!nobetciVar) return;
        nobetciVar = false;
        if(ustKapat()){ nobetciKoy(); return; }
        var f = dosya(window.location.pathname);
        var y = yiginOku();
        if(f === "home.html" || y.length < 2){
          if(f === "home.html"){ window.history.back(); return; }   // Ana Sayfa: normal çıkış
          geriIsaretle();
          git("home.html"); return;
        }
        geriIsaretle();
        git(geriHedefi(null));
      }catch(e){}
    });
    window.addEventListener("pageshow", function(ev){
      if(ev.persisted) nobetciVar = !!(window.history.state && window.history.state.navNobetci);
    });
  }

  window.Nav = {
    kapaticiEkle: kapaticiEkle,
    ayrilirken: ayrilirkenEkle,
    ustKapat: ustKapat,
    hepsiniKapat: hepsiniKapat,
    geri: geri,
    kapat: kapat,
    git: git,
    geriHedefi: geriHedefi,
    durumYakala: durumYakala,
    durumYukle: durumYukle
  };

  sayfayiKaydet();
  sayfaDurumunuYukle();
  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", function(){ tusBagla(); sistemGeriBagla(); });
  } else { tusBagla(); sistemGeriBagla(); }
})();


/* ROTA — ORTAK UYGULAMA STANDARDI (14.11.2026)
   Bu ortak üst-bar dosyasını kullanan tüm ekranlarda, ayrıca sayfa bazlı
   rota kodu eklenmemiş olsa bile ROTA şeridini otomatik hazırlar.
   Sayfa bazlı rota-takip.js bulunan ekranların mevcut özel rotası korunur.
   Yalnızca gezinme görünümüdür; veri ve işlem akışına müdahale etmez. */
(function(){
  try{
    var rotaScriptVar = Array.prototype.some.call(document.scripts,function(s){
      return /(?:^|\/)rota-takip\.js(?:\?|$)/i.test(s.getAttribute("src") || "");
    });
    if(rotaScriptVar) return;

    var ANAHTAR = "weiconv2_rota_yigin";
    function oku(){
      try{
        var a = JSON.parse(sessionStorage.getItem(ANAHTAR) || "[]");
        return Array.isArray(a) ? a.filter(function(x){return x && x.href && x.etiket;}) : [];
      }catch(e){return [];}
    }
    function yaz(a){try{sessionStorage.setItem(ANAHTAR,JSON.stringify(a));}catch(e){}}
    function metinEtiketi(s){
      s=String(s||"").trim();
      var m=s.match(/^\S+\s+(.+)$/);
      if(m && !/[A-Za-zÇĞİIÖŞÜçğıiöşü]/.test(s.split(/\s+/)[0])) s=m[1].trim();
      if(s==="Müşteri Bul") s="Müşteri Ara";
      return s;
    }
    function ciz(el,yigin){
      if(!el || !yigin.length) return;
      el.classList.add("rota-panel");
      el.setAttribute("aria-label","Bulunduğunuz sayfa ve gezinme rotası");
      el.replaceChildren();
      var bas=document.createElement("span");
      bas.className="rota-panel-baslangic"; bas.textContent="•••"; bas.setAttribute("aria-hidden","true"); el.appendChild(bas);
      yigin.forEach(function(d,i){
        if(i){
          var sep=document.createElement("span"); sep.className="rota-panel-ayrac"; sep.setAttribute("aria-hidden","true"); el.appendChild(sep);
        }
        var label=metinEtiketi(d.etiket), uzak=yigin.length-1-i, fs=15*Math.pow(.8,uzak);
        var a=document.createElement(i===yigin.length-1?"span":"a");
        a.className="rota-panel-durak"+(i===yigin.length-1?" rota-panel-durak--aktif":"");
        if(i===yigin.length-1) a.setAttribute("aria-current","page"); else a.href=d.href;
        a.textContent=label; a.style.setProperty("font-size",fs.toFixed(1)+"px","important"); el.appendChild(a);
      });
      el.scrollLeft=el.scrollWidth;
    }
    function stil(){
      if(document.getElementById("rotaOrtakStil")) return;
      var s=document.createElement("style"); s.id="rotaOrtakStil";
      s.textContent=[
        ".ub-bar .ub-sayfa-etiket.rota-panel{order:5!important;flex:0 0 100%!important;width:100%!important;min-width:0!important;height:auto!important;min-height:30px!important;margin:0!important;padding:1mm!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:1mm!important;box-sizing:border-box!important;background:#e0730f!important;border:0!important;border-radius:0!important;overflow-x:auto!important;overflow-y:hidden!important;white-space:nowrap!important;-webkit-overflow-scrolling:touch!important;scrollbar-width:none!important;text-align:left!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel::-webkit-scrollbar{display:none!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel>.rota-panel-baslangic{display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;line-height:1!important;padding:0!important;margin:0 1mm 0 0!important;background:transparent!important;border:0!important;color:#fff!important;font-size:9px!important;font-weight:900!important;letter-spacing:1px!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel>.rota-panel-ayrac{display:inline-block!important;flex:0 0 1px!important;width:1px!important;height:13px!important;min-height:13px!important;margin:0 1mm!important;background:rgba(255,255,255,.9)!important;border:0!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel>.rota-panel-durak{display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;width:auto!important;max-width:none!important;min-width:0!important;height:auto!important;min-height:0!important;line-height:1.2!important;padding:0!important;margin:0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#fff!important;text-decoration:none!important;font-size:12px!important;font-weight:700!important;white-space:nowrap!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel>.rota-panel-durak--aktif{font-size:15px!important;font-weight:900!important;}",
        ".ub-bar .ub-sayfa-etiket.rota-panel>.rota-panel-durak:focus-visible{outline:2px solid #fff!important;outline-offset:2px!important;}"
      ].join("");
      document.head.appendChild(s);
    }
    function baslat(){
      var bar=document.querySelector(".ub-bar"); if(!bar) return;
      stil();
      var panel=bar.querySelector(".ub-sayfa-etiket");
      if(!panel){
        panel=document.createElement("div"); panel.className="ub-sayfa-etiket";
        var grup=bar.querySelector(".ub-grup");
        if(grup && grup.parentNode===bar) grup.insertAdjacentElement("afterend",panel); else bar.appendChild(panel);
      }
      var dosya=(location.pathname.split("/").pop()||"index.html");
      var ana=dosya==="home.html" || dosya==="index.html";
      var y=ana?[]:oku();
      if(!ana){
        var idx=-1;
        for(var i=0;i<y.length;i++){if(y[i].href.split("?")[0]===dosya){idx=i;break;}}
        if(idx>=0) y=y.slice(0,idx);
        if(!y.length) y.push({href:"home.html",etiket:"Ana Sayfa"});
      }
      var mevcut=panel.textContent.trim();
      var baslik=metinEtiketi(mevcut) || document.title.replace(/^İş Takip\s*[—-]\s*/i,"").trim() || dosya.replace(".html","");
      y.push({href:dosya,etiket:ana?"Ana Sayfa":baslik});
      yaz(y); ciz(panel,y);
    }
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",baslat,{once:true});
    else baslat();
  }catch(e){}
})();


/* İŞLEM ÇUBUĞU — ONAYLI ORTAK YERLEŞİM (15.11.2026)
   Mevcut buton DOM düğümleri taşınır; click listener'ları, ID'ler ve
   sayfa işlevleri korunur. Eylem butonları sonradan oluştuğunda da yakalanır. */
(function(){
  try{
    function sira(btn){
      // 17.11.2026 — Abdullah onayı: Menü tüm ortak üst barlarda ilk sırada.
      // Diğer tuşların mevcut kendi aralarındaki sırası ve işlevleri korunur.
      if(btn.classList.contains("ub-btn--menu")) return 0;
      if(btn.classList.contains("ub-btn--geri")) return 1;
      if(btn.classList.contains("ub-btn--bekle")) return 2;
      if(btn.classList.contains("ub-btn--kapat")) return 3;
      if(btn.classList.contains("ub-btn--bilgi")) return 4;
      if(btn.classList.contains("ub-btn--kaydet")) return 5;
      if(btn.classList.contains("ub-btn--gonder")) return 6;
      return 99;
    }
    function etiket(btn){
      if(btn.classList.contains("ub-btn--geri")) return "Geri";
      if(btn.classList.contains("ub-btn--bekle")) return "Beklet";
      if(btn.classList.contains("ub-btn--kapat")) return "Kapat";
      if(btn.classList.contains("ub-btn--menu")) return "Menü";
      if(btn.classList.contains("ub-btn--bilgi")) return "Bilgi";
      if(btn.classList.contains("ub-btn--kaydet")) return "Kaydet";
      if(btn.classList.contains("ub-btn--gonder")) return "Gönder";
      return "";
    }
    function sarmala(btn){
      if(!btn || btn.parentElement.classList.contains("ub-tus-kutu")) return;
      var host=btn.parentElement;
      var kutu=document.createElement("div");
      kutu.className="ub-tus-kutu"+(btn.classList.contains("ub-btn--menu")?" ub-tus-kutu--menu":"");
      host.insertBefore(kutu,btn);
      kutu.appendChild(btn);
      var yazi=document.createElement("span");
      yazi.className="ub-btn-etiket";
      yazi.setAttribute("aria-hidden","true");
      yazi.textContent=etiket(btn);
      kutu.appendChild(yazi);
    }
    function duzenle(bar){
      var grup=bar.querySelector(".ub-grup");
      if(!grup) return;
      var eylem=bar.querySelector(".ub-eylem");
      if(eylem && eylem.parentElement!==grup) grup.appendChild(eylem);
      Array.prototype.slice.call(grup.querySelectorAll(":scope > .ub-btn")).forEach(sarmala);
      if(eylem){
        // Eylem kapsayıcısı korunur: send-render.js bu kapsayıcı içindeki
        // Kaydet/BİM düğümlerini kullanır. display:contents sayesinde üç
        // eylem düğmesi yine aynı flex satırında yer alır.
        Array.prototype.slice.call(eylem.querySelectorAll(":scope > .ub-btn")).forEach(sarmala);
        eylem.hidden=false;
        eylem.style.setProperty("display","contents","important");
        Array.prototype.slice.call(eylem.querySelectorAll(".ub-btn")).forEach(function(b){b.hidden=false;});
      }
      var kutular=Array.prototype.slice.call(grup.querySelectorAll(":scope > .ub-tus-kutu"));
      var sirali=kutular.slice().sort(function(a,b){return sira(a.querySelector(".ub-btn"))-sira(b.querySelector(".ub-btn"));});
      var siraDegisti=sirali.some(function(k,i){return kutular[i]!==k;});
      if(siraDegisti){
        sirali.forEach(function(k){grup.insertBefore(k,eylem||null);});
      }
      if(eylem && (eylem.parentElement!==grup || grup.lastElementChild!==eylem)) grup.appendChild(eylem);
    }
    function baslat(){
      var bar=document.querySelector(".ub-bar");
      if(!bar) return;
      var link=document.createElement("link");
      link.rel="stylesheet";
      link.href="ust-islem-cubugu.css?v=TKP.03.12.26-15:25.1695";
      document.head.appendChild(link);
      if((window.location.pathname.split("/").pop() || "index.html") !== "home.html"){
        // 05.12.2026 — B2 kompakt üst bar (Ana Sayfa hariç)
        var b2=document.createElement("link");
        b2.rel="stylesheet";
        b2.href="ust-bar-b2.css?v=TKP.09.12.26-11:35.1800";
        document.head.appendChild(b2);
      }
      if((window.location.pathname.split("/").pop() || "index.html") !== "home.html"){
        var eylemScript=document.createElement("script");
        eylemScript.src="ust-bar-eylem.js?v=TKP.09.12.26-11:35.1800";
        document.body.appendChild(eylemScript);
      }
      duzenle(bar);
      var gozlem=new MutationObserver(function(){duzenle(bar);});
      gozlem.observe(bar,{childList:true,subtree:true});
    }
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",baslat,{once:true});
    else baslat();
  }catch(e){}
})();


/* ÜST BAR B2 — TURUNCU ROTA KUTUSU (05.12.2026, Abdullah onayı)
   Menü · Geri · [rota kutusu] · Beklet · Kapat. Kutuda üstte geçilen duraklar,
   altta bu sayfanın adı. Dokununca "GELDİĞİN YOL" listesi açılır; önceki
   duraklar bağlantıdır. Bilgi kaynağı mevcut rota şeridi (rota-takip.js ya da
   yukarıdaki ortak ROTA kodu); şerit yoksa oturumdaki rota yığını. Eski şerit
   ust-bar-b2.css ile gizlenir. Ana Sayfa'da çalışmaz. */
(function(){
  try{
    var dosya=(location.pathname.split("/").pop()||"index.html");
    if(dosya==="home.html" || dosya==="index.html") return;
    var ANAHTAR="weiconv2_rota_yigin";

    function temizEtiket(s){
      s=String(s||"").trim();
      var m=s.match(/^(\S+)\s+(.+)$/);
      if(m && !/[A-Za-zÇĞİIÖŞÜçğıiöşü0-9]/.test(m[1])) s=m[2].trim();
      s=s.replace(/^[‹«<\s]+|[›»>\s]+$/g,"");
      if(s==="Müşteri Bul") s="Müşteri Ara";
      return s;
    }
    function sayfaAdi(){
      return temizEtiket(document.title.replace(/^İş Takip\s*[—-]\s*/i,"")) || dosya.replace(/\.html$/,"");
    }
    function duraklar(){
      var panel=document.querySelector(".ub-bar .rota-panel") || document.querySelector(".rota-panel");
      if(panel){
        var ogeler=panel.querySelectorAll(".rota-panel-durak");
        if(ogeler.length){
          return Array.prototype.map.call(ogeler,function(o){
            return {etiket:temizEtiket(o.textContent), href:o.tagName==="A" ? o.getAttribute("href") : ""};
          });
        }
      }
      var y=[];
      try{
        var a=JSON.parse(sessionStorage.getItem(ANAHTAR)||"[]");
        if(Array.isArray(a)) y=a.filter(function(x){return x && x.href && x.etiket;});
      }catch(e){}
      var idx=-1;
      for(var i=0;i<y.length;i++){ if(String(y[i].href).split("?")[0]===dosya){ idx=i; break; } }
      if(idx>=0) y=y.slice(0,idx+1);
      else { if(!y.length) y.push({href:"home.html",etiket:"Ana Sayfa"}); y.push({href:dosya,etiket:sayfaAdi()}); }
      return y.map(function(d,i){
        return {etiket:temizEtiket(d.etiket), href:i===y.length-1 ? "" : d.href};
      });
    }
    function svgOk(){
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    }

    var kutu, hap, yolEl, adEl, liste, sonImza="";
    function listeKapat(){
      if(!liste || liste.hidden) return;
      liste.hidden=true; hap.setAttribute("aria-expanded","false");
    }
    function listeAc(){
      liste.hidden=false; hap.setAttribute("aria-expanded","true");
    }
    function olustur(grup){
      kutu=document.createElement("div");
      kutu.className="ub-b2-hap-kutu";
      hap=document.createElement("button");
      hap.type="button";
      hap.className="ub-b2-hap";
      hap.setAttribute("aria-haspopup","true");
      hap.setAttribute("aria-expanded","false");
      var metin=document.createElement("span"); metin.className="ub-b2-hap-metin";
      yolEl=document.createElement("span"); yolEl.className="ub-b2-hap-yol";
      adEl=document.createElement("span"); adEl.className="ub-b2-hap-ad";
      metin.appendChild(yolEl); metin.appendChild(adEl);
      var ok=document.createElement("span"); ok.className="ub-b2-hap-ok"; ok.innerHTML=svgOk();
      hap.appendChild(metin); hap.appendChild(ok);
      kutu.appendChild(hap);
      liste=document.createElement("div");
      liste.className="ub-b2-rota-liste";
      liste.id="ubB2RotaListe";
      liste.hidden=true;
      hap.setAttribute("aria-controls",liste.id);
      grup.appendChild(kutu);
      grup.appendChild(liste);
      hap.addEventListener("click",function(e){
        e.stopPropagation();
        if(liste.hidden) listeAc(); else listeKapat();
      });
      document.addEventListener("click",function(e){
        if(liste.hidden) return;
        if(!liste.contains(e.target) && !kutu.contains(e.target)) listeKapat();
      });
      document.addEventListener("keydown",function(e){ if(e.key==="Escape") listeKapat(); });
    }
    function ciz(){
      var d=duraklar();
      var imza=JSON.stringify(d);
      if(imza===sonImza) return;
      sonImza=imza;
      var son=d[d.length-1];
      var onceki=d.slice(0,-1).map(function(x){return x.etiket;});
      // Üst satırda en yakın iki durak; daha eskiler "…" ile kısaltılır (tamamı listede).
      var kisa=onceki.length>2 ? ["…"].concat(onceki.slice(-2)) : onceki;
      yolEl.textContent=kisa.length ? kisa.join(" › ")+" ›" : "";
      adEl.textContent=son ? son.etiket : sayfaAdi();
      hap.setAttribute("aria-label","Bulunduğunuz sayfa: "+adEl.textContent+(onceki.length?". Geldiğiniz yol: "+onceki.join(", "):"")+". Yolu göstermek için dokunun.");
      liste.replaceChildren();
      var bas=document.createElement("div"); bas.className="ub-b2-rota-baslik"; bas.textContent="GELDİĞİN YOL";
      liste.appendChild(bas);
      d.forEach(function(x,i){
        var aktif=i===d.length-1;
        var satir=document.createElement(aktif || !x.href ? "div" : "a");
        satir.className="ub-b2-rota-durak"+(aktif?" ub-b2-rota-durak--aktif":"");
        if(aktif) satir.setAttribute("aria-current","page");
        else if(x.href) satir.href=x.href;
        var no=document.createElement("span"); no.className="ub-b2-rota-no"; no.textContent=String(i+1);
        var ad=document.createElement("span"); ad.className="ub-b2-rota-ad"; ad.textContent=x.etiket;
        var git=document.createElement("span"); git.className="ub-b2-rota-git"; git.textContent=aktif ? "BURADASIN" : (x.href ? "git ›" : "");
        satir.appendChild(no); satir.appendChild(ad); satir.appendChild(git);
        liste.appendChild(satir);
      });
    }
    function baslat(){
      var bar=document.querySelector(".ub-bar");
      var grup=bar && bar.querySelector(".ub-grup");
      if(!grup || bar.querySelector(".ub-logo")) return;
      olustur(grup);
      ciz();
      var bekleyen=0;
      var gozlem=new MutationObserver(function(){
        if(bekleyen) return;
        bekleyen=setTimeout(function(){ bekleyen=0; ciz(); },50);
      });
      gozlem.observe(document.body,{childList:true,subtree:true,characterData:true});
      window.addEventListener("pageshow",function(){ sonImza=""; ciz(); listeKapat(); });
    }
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",baslat,{once:true});
    else baslat();
  }catch(e){}
})();
