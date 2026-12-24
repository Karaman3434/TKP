// urun-grup.js — TKP.24.12.26-12:13.1902
/* ÜRÜN GRUBU FİLTRESİ (08.12.2026, Abdullah onayı — "B seçeneği", grup paneli)
   Ürünler 11 gruba ayrılır. Sıra: 1) KATALOG — ürünün WEICON 2026 kataloğunda geçtiği bölüm
   (katalog-indeks.json'dan bir kez çıkarıldı; kuralla aynı çıkmayanlar OZEL listesinde),
   2) BERTA KODU ön eki (100–109 epoksi, 110–119 sprey, 120–129 Contact VA, 130–139 silikon/Flex,
   150–158 bidon sıvı, 260–269 macun/gres, 300–309 WEICONLOCK, 500–559 kablo aletleri…),
   3) ÜRÜN ADI (karıştırma ucu, tabanca, spatula, kapak → Aksesuar; RK / Easy-Mix PU → PU & Akrilik).
   Yeni yüklenen ürünler de kurala göre kendiliğinden gruba düşer.
   Aynı panel iki yerde: menüdeki ürün arama (menu-cekmece.js) ve Ürün Bul / Sepet Hesap
   (urun-arama.js). Seçilen grup ikisinde de ortaktır (localStorage). */
(function(){
  if(window.UrunGrup) return;
  var GRUPLAR = [
    {id:"epx", ad:"Epoksi & Plastik Metal",      ikon:"🧪", renk:"#1d4e8f"},
    {id:"pua", ad:"PU & Yapısal Akrilik",        ikon:"⚗️", renk:"#5b4bc4"},
    {id:"ana", ad:"Anaerobik · WEICONLOCK",      ikon:"🔩", renk:"#c0392b"},
    {id:"siy", ad:"Siyanoakrilat · Contact",     ikon:"💧", renk:"#0e7c86"},
    {id:"ela", ad:"Silikon & Elastik Mastik",    ikon:"🧴", renk:"#2e7d32"},
    {id:"mon", ad:"Montaj & Kontakt Yap. · Bant",ikon:"🧱", renk:"#8d6e63"},
    {id:"spr", ad:"Teknik Spreyler",             ikon:"🧯", renk:"#ef6c00"},
    {id:"siv", ad:"Teknik Sıvılar · Bidon",      ikon:"🛢️", renk:"#6d4c41"},
    {id:"mac", ad:"Montaj Macunu & Gres",        ikon:"⚙️", renk:"#455a64"},
    {id:"alt", ad:"Kablo Soyma Aletleri",        ikon:"✂️", renk:"#d81b60"},
    {id:"aks", ad:"Aksesuar & Diğer",            ikon:"🧰", renk:"#607d8b"}
  ];
  var GRUP_ID = {}; GRUPLAR.forEach(function(g){ GRUP_ID[g.id] = g; });
  // ABAS → grup: katalog bölümü kuraldan farklı olan ürünler (katalog esas alınır).
  var OZEL = {"10000128":"aks","10000398":"aks","10000441":"ela","10001258":"siy","10005236":"epx","10020751":"ela","10022280":"aks","10023115":"pua","10023341":"pua","10023568":"aks","10025241":"aks","10026167":"aks","10026171":"aks","10027692":"ela","10029793":"pua","10030395":"epx","10032350":"pua","10033067":"pua","10044969":"aks","10045486":"aks","10051358":"aks","10057191":"pua","10057514":"pua","10059295":"pua","10061187":"pua","10061213":"pua","10063091":"siy","10102860":"epx"};
  var ANAHTAR = "tkp_urun_grubu";

  var katla = trKatla; // Türkçe uyumlu arama anahtarı → ortak-araclar.js (Madde 7c)
  function kural(berta, ad){
    var a = katla(ad);
    var m = /^\s*(\d{3})/.exec(String(berta==null ? "" : berta));
    var p = m ? parseInt(m[1], 10) : -1;
    if(/kapak|bos sise|karistirma (ucu|agizlik|nozul|cubugu)|dozaj|tabanca|spatula|fircasi|fiber kumas|enjeksiyon/.test(a)) return "aks";
    if(/^(easy-mix )?rk[ -]?\d/.test(a) || a.indexOf("yapisal")>=0 || a.indexOf("uretan")>=0 || a.indexOf("urehan")>=0 || /easy-mix (pu|pe-pp)/.test(a)) return "pua";
    if((p>=100 && p<=109) || (p>=170 && p<=171)) return "epx";
    if((p>=110 && p<=119) || (p>=270 && p<=279)) return "spr";
    if(p>=120 && p<=129) return "siy";
    if(p>=130 && p<=139) return "ela";
    if((p>=140 && p<=141) || (p>=160 && p<=166)) return "mon";
    if(p>=150 && p<=158) return "siv";
    if(p>=260 && p<=269) return "mac";
    if(p>=300 && p<=309) return "ana";
    if(p>=500 && p<=559) return "alt";
    return "aks";
  }
  var onbellek = (typeof WeakMap !== "undefined") ? new WeakMap() : null;
  function grupBul(item){
    if(!item) return "aks";
    if(onbellek && onbellek.has(item)) return onbellek.get(item);
    var abas = String(item.abas!=null ? item.abas : (item.ABAS!=null ? item.ABAS : "")).trim();
    var berta = item.berta!=null ? item.berta : item.BERTA;
    var ad = item.urun || item.URUN || item.name || item.NAME || item.ad || "";
    var g = OZEL[abas] || kural(berta, ad);
    if(onbellek) onbellek.set(item, g);
    return g;
  }

  var secili = null;
  try{ secili = localStorage.getItem(ANAHTAR) || null; }catch(e){}
  if(secili && !GRUP_ID[secili]) secili = null;
  var dinleyiciler = [];
  function sec(id){
    secili = (id && GRUP_ID[id]) ? id : null;
    try{ if(secili) localStorage.setItem(ANAHTAR, secili); else localStorage.removeItem(ANAHTAR); }catch(e){}
    kutular.forEach(function(k){ k.ciz(); });
    dinleyiciler.forEach(function(fn){ try{ fn(secili); }catch(e){} });
  }
  function suz(sonuclar){
    if(!secili) return sonuclar;
    return sonuclar.filter(function(s){ return grupBul(s.item) === secili; });
  }
  function sayilar(){
    var c = {}, top = 0;
    if(typeof ProductData === "undefined" || !ProductData.ara) return null;
    ProductData.ara("").forEach(function(s){ var g = grupBul(s.item); c[g] = (c[g]||0) + 1; top++; });
    c._tumu = top;
    return top ? c : null;
  }
  function esc(s){ return String(s==null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

  var CSS = ""
    + ".ug-kap{margin:8px 0!important;}" /* 08.12.2026: üst-alt boşluk eşit 8px */
    + ".ug-kap[hidden]{display:none!important;}"
    + ".ug-dugme{width:100%;height:46px;box-sizing:border-box;border-radius:10px;background:#fff3e0;border:2px solid #ef6c00;display:flex;align-items:center;gap:6px;padding:0 12px;font-family:inherit;font-weight:900;font-size:15px;line-height:1;color:#b34700;cursor:pointer;-webkit-tap-highlight-color:transparent;text-align:left;}"
    + ".ug-dugme b{color:#1b2a3a;font-weight:900;}"
    + ".ug-dugme i{margin-left:auto;font-style:normal;transition:transform .15s;}"
    + ".ug-dugme i.okk{transition:none;}.ug-kap.ug-acik .ug-dugme i.okk{transform:none;background-color:#c8202a;border-color:#c8202a;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffffff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 15l7-7 7 7'/%3E%3C/svg%3E\");}"
    + ".ug-serit{width:100%;min-height:46px;box-sizing:border-box;border-radius:10px;border:0;display:flex;align-items:center;gap:7px;padding:0 6px 0 12px;font-family:inherit;font-weight:900;font-size:15px;line-height:1.15;color:#fff;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;}"
    + ".ug-serit span.ug-ad{flex:1;min-width:0;}"
    + ".ug-serit small{font-size:13px;opacity:.85;font-weight:800;}"
    + ".ug-kaldir{flex:0 0 auto;margin-left:auto;background:rgba(255,255,255,.25);border:0;border-radius:15px;color:#fff;font-family:inherit;font-weight:900;font-size:13px;line-height:1;padding:8px 11px;cursor:pointer;}"
    + ".ug-izgara{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;}"
    + ".ug-izgara[hidden]{display:none!important;}"
    + ".ug-kutu{min-height:54px;box-sizing:border-box;border-radius:11px;display:flex;align-items:center;gap:6px;padding:4px 8px;background:#fff;color:#1b2a3a;border:2px solid var(--ug-r);font-family:inherit;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;}"
    + ".ug-kutu .ug-ik{font-size:20px;line-height:1;flex:0 0 auto;}"
    + ".ug-kutu .ug-ad{flex:1;min-width:0;font-family:inherit;font-weight:800;font-size:13px;line-height:1.15;}"
    + ".ug-kutu .ug-say{flex:0 0 auto;font-family:inherit;font-weight:800;font-size:11px;line-height:1;color:var(--ug-r);}"
    + ".ug-kutu.ug-sec{background:var(--ug-r);color:#fff;box-shadow:0 0 0 3px #ffd54f;}"
    + ".ug-kutu.ug-sec .ug-say{color:#fff;}"
    + ".ug-kap .ug-serit,.ug-kap .ug-serit span,.ug-kap .ug-serit small,.ug-kap .ug-kaldir,.ug-kap .ug-kutu.ug-sec,.ug-kap .ug-kutu.ug-sec span{color:#fff!important;}"
    + ".ug-kap .ug-kutu:not(.ug-sec) .ug-ad{color:#1b2a3a!important;}.ug-kap .ug-dugme{color:#b34700!important;}.ug-kap .ug-dugme b{color:#1b2a3a!important;}"
    + ".ug-kap .ug-kutu,.ug-kap .ug-dugme{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;text-align:left!important;margin:0!important;width:100%!important;height:auto!important;max-width:none!important;letter-spacing:0!important;text-transform:none!important;}"
    + ".ug-kap .ug-dugme{height:46px!important;padding:0 12px!important;}.ug-kap .ug-kutu{min-height:54px!important;padding:4px 8px!important;box-shadow:none;}"
    + ".ug-kap .ug-kutu.ug-sec{box-shadow:0 0 0 3px #ffd54f!important;}"
    + ".ug-kap .ug-kaldir{display:inline-flex!important;width:auto!important;height:auto!important;margin:0 0 0 auto!important;padding:8px 11px!important;min-height:0!important;}"
    + "@media (max-width:370px){.ug-kap .ug-kutu{padding:4px 6px!important;}}"
    + ".ug-kutu:active,.ug-dugme:active,.ug-serit:active{transform:translateY(1px);}"
    + "@media (max-width:370px){.ug-kutu .ug-ad{font-size:12px;}.ug-kutu{padding:4px 6px;gap:5px;}.ug-kutu .ug-ik{font-size:18px;}}"
    + "@media (min-width:700px){.ug-izgara{grid-template-columns:1fr 1fr 1fr;}.ug-kutu .ug-ad{font-size:15px;}.ug-dugme,.ug-serit{font-size:17px;}}";
  function cssEkle(){
    if(document.getElementById("ugStil")) return;
    var s = document.createElement("style"); s.id = "ugStil"; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  var kutular = [];
  // kap: boş bir <div>. o.acilinca(): ızgara açılırken (ör. menüde sonuç penceresini kapatmak için).
  // o.veriGerek(cb): sayılar için ürün verisi yüklü değilse yükler.
  function kutuKur(kap, o){
    if(!kap) return null;
    o = o || {};
    cssEkle();
    kap.classList.add("ug-kap");
    var acik = false;
    var k = {
      ciz: function(){
        var say = sayilar();
        var g = secili ? GRUP_ID[secili] : null;
        var ust = g
          ? "<div class='ug-serit' role='button' tabindex='0' data-ug-ac style='background:" + g.renk + "'><span aria-hidden='true'>" + g.ikon + "</span><span class='ug-ad'>" + esc(g.ad) + (say ? " <small>" + (say[g.id]||0) + "</small>" : "") + "</span><button type='button' class='ug-kaldir' data-ug-kaldir aria-label='Grup filtresini kaldır'>✕ Kaldır</button></div>"
          : "<button type='button' class='ug-dugme' data-ug-ac aria-expanded='" + acik + "'><span aria-hidden='true'>🗂️</span>ÜRÜN GRUBU: <b>Tümü</b><i class='okk okk--k" + (acik ? " okk--acik" : "") + "' aria-hidden='true'></i></button>";
        var izgara = "<div class='ug-izgara'" + (acik ? "" : " hidden") + ">";
        GRUPLAR.forEach(function(x){
          izgara += "<button type='button' class='ug-kutu" + (x.id === secili ? " ug-sec" : "") + "' data-ug='" + x.id + "' style='--ug-r:" + x.renk + "'><span class='ug-ik' aria-hidden='true'>" + x.ikon + "</span><span class='ug-ad'>" + esc(x.ad) + "</span>" + (say ? "<span class='ug-say'>" + (say[x.id]||0) + "</span>" : "") + "</button>";
        });
        izgara += "<button type='button' class='ug-kutu" + (secili ? "" : " ug-sec") + "' data-ug='' style='--ug-r:#1452c8'><span class='ug-ik' aria-hidden='true'>↺</span><span class='ug-ad'>Tümü</span>" + (say ? "<span class='ug-say'>" + say._tumu + "</span>" : "") + "</button></div>";
        kap.innerHTML = ust + izgara;
        kap.classList.toggle("ug-acik", acik);
      },
      kapat: function(){ if(acik){ acik = false; k.ciz(); } }
    };
    kap.addEventListener("click", function(ev){
      var t = ev.target;
      if(t.closest("[data-ug-kaldir]")){ ev.preventDefault(); acik = false; sec(null); return; }
      var kutu = t.closest("[data-ug]");
      if(kutu){ ev.preventDefault(); acik = false; sec(kutu.getAttribute("data-ug")); return; }
      if(t.closest("[data-ug-ac]")){
        ev.preventDefault();
        acik = !acik;
        if(acik && typeof o.acilinca === "function") o.acilinca();
        if(acik && !sayilar() && typeof o.veriGerek === "function") o.veriGerek(function(){ if(acik) k.ciz(); });
        k.ciz();
      }
    });
    kutular.push(k);
    k.ciz();
    return k;
  }

  window.UrunGrup = {
    GRUPLAR: GRUPLAR,
    grupBul: grupBul,
    secili: function(){ return secili; },
    sec: sec,
    suz: suz,
    degistiginde: function(fn){ dinleyiciler.push(fn); },
    kutuKur: kutuKur,
    yenile: function(){ kutular.forEach(function(k){ k.ciz(); }); }
  };
})();
