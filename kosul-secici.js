/*
  kosul-secici.js — TKP.01.12.26-22:07.1675
  =========================================
  ORTAK "VADE · FATURA · KARGO" SEÇİCİ (tek kaynak — Yeni Müşteri, Cari Kart ve
  BİM/hızlı pencere sekmeli paneli bunu kullanır; İşlem panelindeki
  (islem-popup.js) tasarımla aynıdır).
    • VADE  : 0-120 gün kaydırmalı tambur (seçili sayı büyük, yanında "gün")
    • FATURA: TL / EURO (tek seçim)
    • KARGO : Bize ait / Müşteriye ait (tek seçim)
  Kullanım:
    KosulSecici.html(musteri, {salt:true|false})  → HTML (salt:true = yalnız görüntü)
    var k = KosulSecici.bagla(kapsayici, musteri)  → etkileşimi bağlar
    k.degerler() → {vade, fatura, kargo}  (yalnız kullanıcının DEĞİŞTİRDİĞİ alanlar dolu gelir;
                    dokunulmayan alan için undefined → kayıttaki eski değer aynen korunur)
  Müşteri kaydındaki eski serbest metinler (ör. "A.Ö", "peşin") SİLİNMEZ; en yakın seçim işaretlenir,
  okunamayanlar "Kayıtlı: …" notuyla gösterilir ve kullanıcı dokunmadıkça olduğu gibi kalır.
*/
var KosulSecici = (function(){
  var SAT = 26;
  var FATURA = [{k:"TL", ad:"TL", deger:"TL fatura"}, {k:"EURO", ad:"EURO", deger:"EURO fatura"}];
  var KARGO  = [{k:"BIZ", ad:"Bize ait", deger:"Bize ait"}, {k:"MUSTERI", ad:"Müşteriye ait", deger:"Müşteriye ait"}];
  var YOL = {
    vade:   "<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18M8 3v4M16 3v4'/>",
    fatura: "<path d='M6 2h9l4 4v16H6z'/><path d='M9 11h7M9 15h7M9 7h3'/>",
    kargo:  "<rect x='1' y='7' width='13' height='10'/><path d='M14 10h4l4 3.5V17h-8z'/><circle cx='6' cy='19' r='1.8'/><circle cx='17.5' cy='19' r='1.8'/>"
  };

  function esc(s){ var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function ik(ad){ return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + YOL[ad] + "</svg>"; }

  // islem-popup.js ile aynı okuma kuralları (serbest metin → seçim)
  function vadeParse(v){
    var e = /^(\d{1,3})\s*(?:g[üu]n(?:l[üu]k)?)?\s*(?:vade)?$/i.exec(String(v == null ? "" : v).trim());
    return e ? parseInt(e[1], 10) : null;
  }
  function faturaAnahtar(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/eur|€/.test(v)) return "EURO";
    if(/(^|[^a-zçğıöşü])tl([^a-zçğıöşü]|$)|try|türk/.test(v)) return "TL";
    return null;
  }
  function kargoAnahtar(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/müşteri|musteri|alıcı|alici|ödemeli|odemeli/.test(v)) return "MUSTERI";
    if(/bize|bizden|ücretsiz|ucretsiz|satıcı|gönderici|firma/.test(v)) return "BIZ";
    return null;
  }

  function stilEkle(){
    if(document.getElementById("ksStil")) return;
    var st = document.createElement("style");
    st.id = "ksStil";
    st.textContent =
      ".ks-kosul{display:grid;grid-template-columns:1.05fr 1fr 1fr;gap:8px;margin:2px 0 4px}"
    + ".ks-kosul>div{min-width:0}"
    + ".ks-ket{display:flex;align-items:center;gap:4px;font-size:11px;font-weight:800;color:#073B70;margin-bottom:4px}"
    + ".ks-ket svg{width:14px;height:14px;stroke:#3569b8;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".ks-tambur{position:relative;height:104px;border:1.5px solid #b8c9df;border-radius:10px;overflow:hidden;background:#fff}"
    + ".ks-tband{position:absolute;left:0;right:0;top:39px;height:26px;background:#e6efff;border-top:1.5px solid #3569b8;border-bottom:1.5px solid #3569b8;pointer-events:none}"
    + ".ks-tkay{position:absolute;left:0;right:0;top:0;bottom:0;overflow-y:auto;scroll-snap-type:y mandatory;padding:39px 0;box-sizing:border-box;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain}"
    + ".ks-tkay::-webkit-scrollbar{display:none}"
    + ".ks-tg{height:26px;line-height:26px;text-align:center;scroll-snap-align:center;font-size:16px;font-weight:700;color:#9aa7ba;padding-right:30px;cursor:pointer}"
    + ".ks-tg--on{color:#073B70;font-size:21px;font-weight:800}"
    + ".ks-bos .ks-tg--on{color:#9aa7ba}"
    + ".ks-tgun{position:absolute;right:6px;top:39px;height:26px;display:flex;align-items:center;font-size:12px;font-weight:700;color:#3569b8;pointer-events:none;z-index:2}"
    + ".ks-tambur:after{content:'';position:absolute;left:0;right:0;top:0;bottom:0;background:linear-gradient(#fff 0,rgba(255,255,255,0) 30%,rgba(255,255,255,0) 70%,#fff 100%);pointer-events:none;z-index:1}"
    + ".ks-sec{display:flex;flex-direction:column;gap:6px}"
    + ".ks-sb{height:48px;border:1.5px solid #b8c9df;border-radius:10px;background:#fff;color:#5b6b82;font-family:inherit;font-weight:800;font-size:13px;line-height:1.1;padding:0 4px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".ks-sb--on{background:#073B70;border-color:#073B70;color:#fff}"
    // yalnız görüntü
    + ".ks-salt .ks-tambur{pointer-events:none}"
    + ".ks-salt .ks-sb{pointer-events:none}"
    + ".ks-eski{font-size:11px;font-weight:700;color:#8793a6;margin:0 2px 6px}";
    document.head.appendChild(st);
  }

  function durum(m){
    m = m || {};
    var v = vadeParse(m.vade);
    return {
      vade: v,                                   // null = okunamadı/boş
      vadeEski: (m.vade && v == null) ? String(m.vade) : "",
      fatura: faturaAnahtar(m.fatura),
      faturaEski: (m.fatura && !faturaAnahtar(m.fatura)) ? String(m.fatura) : "",
      kargo: kargoAnahtar(m.kargo),
      kargoEski: (m.kargo && !kargoAnahtar(m.kargo)) ? String(m.kargo) : ""
    };
  }

  function secenekHtml(ad, liste, ilk){
    return liste.map(function(o){
      return "<button type='button' class='ks-sb" + (o.k === ilk ? " ks-sb--on" : "") + "' data-kosul='" + ad + "' data-k='" + o.k + "'>" + esc(o.ad) + "</button>";
    }).join("");
  }

  function html(m, secenek){
    stilEkle();
    secenek = secenek || {};
    var d = durum(m);
    var vadeDeger = d.vade != null ? Math.min(120, d.vade) : 0;
    var g = "";
    for(var i = 0; i <= 120; i++) g += "<div class='ks-tg' data-g='" + i + "'>" + i + "</div>";
    var eskiler = [];
    if(d.vadeEski) eskiler.push("Vade: " + d.vadeEski);
    if(d.faturaEski) eskiler.push("Fatura: " + d.faturaEski);
    if(d.kargoEski) eskiler.push("Kargo: " + d.kargoEski);
    return "<div class='ks-kok" + (secenek.salt ? " ks-salt" : "") + "' data-vade='" + vadeDeger + "'>"
      + "<div class='ks-kosul'>"
      +   "<div><div class='ks-ket'>" + ik("vade") + "VADE</div>"
      +     "<div class='ks-tambur" + (d.vade == null ? " ks-bos" : "") + "'><div class='ks-tband'></div><div class='ks-tkay'>" + g + "</div><div class='ks-tgun'>gün</div></div></div>"
      +   "<div><div class='ks-ket'>" + ik("fatura") + "FATURA</div><div class='ks-sec'>" + secenekHtml("fatura", FATURA, d.fatura) + "</div></div>"
      +   "<div><div class='ks-ket'>" + ik("kargo") + "KARGO</div><div class='ks-sec'>" + secenekHtml("kargo", KARGO, d.kargo) + "</div></div>"
      + "</div>"
      + (eskiler.length ? "<div class='ks-eski'>Kayıtlı: " + esc(eskiler.join(" · ")) + "</div>" : "")
      + "</div>";
  }

  function bagla(kapsayici, m){
    var kok = kapsayici.classList && kapsayici.classList.contains("ks-kok") ? kapsayici : kapsayici.querySelector(".ks-kok");
    var sonuc = {vade: undefined, fatura: undefined, kargo: undefined};
    if(!kok) return {degerler: function(){ return {}; }};
    var d = durum(m);
    var tkay = kok.querySelector(".ks-tkay");
    var tambur = kok.querySelector(".ks-tambur");
    var vadeDeger = parseInt(kok.getAttribute("data-vade"), 10) || 0;
    function boya(i){
      var eski = tkay.querySelector(".ks-tg--on");
      var yeni = tkay.children[i];
      if(eski === yeni) return;
      if(eski) eski.classList.remove("ks-tg--on");
      if(yeni) yeni.classList.add("ks-tg--on");
    }
    // Kapsayıcı henüz görünür değilse (display:none) scrollTop atanamaz; görünür olunca da tekrar dener.
    function konumla(){ tkay.scrollTop = vadeDeger * SAT; }
    konumla(); boya(vadeDeger);
    if(window.requestAnimationFrame) requestAnimationFrame(function(){ if(!sonuc.vadeDokunuldu) konumla(); });
    setTimeout(function(){ if(!sonuc.vadeDokunuldu) konumla(); }, 60);
    if(kok.classList.contains("ks-salt")) return {degerler: function(){ return {}; }};

    function dokunuldu(){ sonuc.vadeDokunuldu = true; }
    ["touchstart", "mousedown", "wheel", "keydown"].forEach(function(ev){
      tkay.addEventListener(ev, dokunuldu, {passive:true});
    });
    var raf = 0;
    tkay.addEventListener("scroll", function(){
      if(raf) return;
      raf = requestAnimationFrame(function(){
        raf = 0;
        var i = Math.max(0, Math.min(120, Math.round(tkay.scrollTop / SAT)));
        vadeDeger = i; boya(i);
        if(sonuc.vadeDokunuldu){ sonuc.vade = String(i); tambur.classList.remove("ks-bos"); }
      });
    });
    tkay.addEventListener("click", function(ev){
      var gEl = ev.target.closest ? ev.target.closest(".ks-tg") : null;
      if(!gEl) return;
      dokunuldu();
      var gi = parseInt(gEl.getAttribute("data-g"), 10);
      vadeDeger = gi; sonuc.vade = String(gi); tambur.classList.remove("ks-bos");
      try{ tkay.scrollTo({top: gi * SAT, behavior: "smooth"}); }catch(e){ tkay.scrollTop = gi * SAT; }
    });
    kok.querySelectorAll(".ks-sb").forEach(function(b){
      b.addEventListener("click", function(){
        var alan = this.getAttribute("data-kosul"), k = this.getAttribute("data-k");
        var liste = alan === "fatura" ? FATURA : KARGO;
        var o = liste.filter(function(x){ return x.k === k; })[0];
        if(!o) return;
        sonuc[alan] = o.deger;
        kok.querySelectorAll(".ks-sb[data-kosul='" + alan + "']").forEach(function(x){ x.classList.toggle("ks-sb--on", x === b); });
      });
    });
    return {
      degerler: function(){
        var o = {};
        if(sonuc.vade !== undefined) o.vade = sonuc.vade;
        if(sonuc.fatura !== undefined) o.fatura = sonuc.fatura;
        if(sonuc.kargo !== undefined) o.kargo = sonuc.kargo;
        return o;
      },
      yenidenKonumla: konumla
    };
  }

  return { html: html, bagla: bagla, stilEkle: stilEkle, vadeParse: vadeParse, faturaAnahtar: faturaAnahtar, kargoAnahtar: kargoAnahtar };
})();
