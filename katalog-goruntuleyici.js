/*
  katalog-goruntuleyici.js — VERSİYON: TKP.12.12.26-19:57.1849 — Katalog sayfa görüntüleyici
  ======================================================
  EKLENDİ (03.12.2026, Abdullah onayı — "katalog tuşuna basınca programın
  içinde eşleşen ürünün sayfası açılsın"). Tam ekran katman: PDF.js ile
  sayfayı canvas'a çizer (yakınlaştırınca net kalır), ürünün koordinatını
  kırmızı kutuyla işaretler. KatalogData (katalog-data.js) gerekir.
  Kullanım: KatalogGoruntuleyici.ac({ad, abas, berta})
*/
var KatalogGoruntuleyici = (function(){
  var kok = null, kaydir, sayfaEl, canvas, isaret, durumEl, adEl, altEl, ipucuEl, btnOnce, btnSonra, btnEksi, btnArti;
  var urun = null, eslesme = null, sayfaNo = 1, zoom = 1, pdfHazir = false, cizimNo = 0, cizimGorevi = null;
  var ZOOM_MIN = 1, ZOOM_MAX = 5;
  var MAKS_PIKSEL = 14000000;

  function kur(){
    if(kok) return;
    kok = document.createElement("div");
    kok.id = "katOverlay";
    kok.setAttribute("role", "dialog");
    kok.setAttribute("aria-label", "Katalog sayfası");
    kok.innerHTML =
      "<div class='kat-ust'>"
      + "<div class='kat-baslik'><div class='kat-ad'></div><div class='kat-alt'></div></div>"
      + "<button type='button' class='kat-btn kat-eksi' aria-label='Uzaklaştır'>−</button>"
      + "<button type='button' class='kat-btn kat-arti' aria-label='Yakınlaştır'>+</button>"
      + "<button type='button' class='kat-btn kat-btn--kapat' aria-label='Kapat'>✕</button>"
      + "</div>"
      + "<div class='kat-kaydir'><div class='kat-sayfa'><canvas></canvas><div class='kat-isaret'></div></div><div class='kat-durum'></div></div>"
      + "<div class='kat-alt-bar'>"
      + "<button type='button' class='kat-btn kat-btn--sayfa kat-once' aria-label='Önceki sayfa'>‹</button>"
      + "<div class='kat-ipucu'></div>"
      + "<button type='button' class='kat-btn kat-btn--sayfa kat-sonra' aria-label='Sonraki sayfa'>›</button>"
      + "</div>";
    document.body.appendChild(kok);
    kaydir = kok.querySelector(".kat-kaydir");
    sayfaEl = kok.querySelector(".kat-sayfa");
    canvas = kok.querySelector("canvas");
    isaret = kok.querySelector(".kat-isaret");
    durumEl = kok.querySelector(".kat-durum");
    adEl = kok.querySelector(".kat-ad");
    altEl = kok.querySelector(".kat-alt");
    ipucuEl = kok.querySelector(".kat-ipucu");
    btnOnce = kok.querySelector(".kat-once");
    btnSonra = kok.querySelector(".kat-sonra");
    btnEksi = kok.querySelector(".kat-eksi");
    btnArti = kok.querySelector(".kat-arti");
    kok.querySelector(".kat-btn--kapat").onclick = kapat;
    btnOnce.onclick = function(){ git(sayfaNo - 1); };
    btnSonra.onclick = function(){ git(sayfaNo + 1); };
    btnEksi.onclick = function(){ yakinlastir(zoom / 1.35); };
    btnArti.onclick = function(){ yakinlastir(zoom * 1.35); };
    window.addEventListener("resize", function(){ if(kok.classList.contains("kat-acik")) yerlestir(true); });
    window.addEventListener("keydown", function(e){
      if(!kok.classList.contains("kat-acik")) return;
      if(e.key === "Escape") kapat();
      else if(e.key === "ArrowLeft") git(sayfaNo - 1);
      else if(e.key === "ArrowRight") git(sayfaNo + 1);
    });
    // iki parmakla yakınlaştırma (parmaklar kalkınca uygulanır) + çift dokunma
    var baslangicMesafe = 0, sonDokunma = 0;
    function mesafe(t){ var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
    var pinchOran = 1;
    kaydir.addEventListener("touchstart", function(e){
      if(e.touches.length === 2){ baslangicMesafe = mesafe(e.touches); pinchOran = 1; }
    }, {passive: true});
    kaydir.addEventListener("touchmove", function(e){
      if(e.touches.length === 2 && baslangicMesafe){ pinchOran = mesafe(e.touches) / baslangicMesafe; }
    }, {passive: true});
    kaydir.addEventListener("touchend", function(e){
      if(baslangicMesafe && e.touches.length < 2){
        var o = pinchOran; baslangicMesafe = 0; pinchOran = 1;
        if(Math.abs(o - 1) > 0.08) yakinlastir(zoom * o);
        return;
      }
      if(e.touches.length === 0 && e.changedTouches.length === 1){
        var simdi = Date.now();
        if(simdi - sonDokunma < 300){ yakinlastir(zoom > 1.5 ? 1 : 2.5); sonDokunma = 0; }
        else sonDokunma = simdi;
      }
    }, {passive: true});
  }

  function sayfaGenislik(){ return Math.max(200, kaydir.clientWidth); }

  // Sayfa kutusunun CSS boyutunu zoom'a göre ayarla (kaydırma konumunu korur)
  function yerlestir(koru){
    var bs = KatalogData.sayfaBoyut();
    var w = sayfaGenislik() * zoom;
    var h = w * bs[1] / bs[0];
    sayfaEl.style.width = w + "px";
    sayfaEl.style.height = h + "px";
    isaretiKonumla();
    btnEksi.disabled = zoom <= ZOOM_MIN + 0.01;
    btnArti.disabled = zoom >= ZOOM_MAX - 0.01;
    ciz();
  }

  function isaretiKonumla(){
    var bs = KatalogData.sayfaBoyut();
    var k = (eslesme && eslesme.yontem === "ABAS" && urun) ? KatalogData.kodKonum(urun.abas, sayfaNo) : null;
    if(!k){ isaret.style.display = "none"; return null; }
    var pad = {sol: 6, ust: 16, sag: 8, alt: 6};
    var x = Math.max(0, k[1] - pad.sol), y = Math.max(0, k[2] - pad.ust);
    var w = k[3] + pad.sol + pad.sag, hh = k[4] + pad.ust + pad.alt;
    isaret.style.left = (x / bs[0] * 100) + "%";
    isaret.style.top = (y / bs[1] * 100) + "%";
    isaret.style.width = (w / bs[0] * 100) + "%";
    isaret.style.height = (hh / bs[1] * 100) + "%";
    isaret.style.display = "block";
    return {x: x, y: y, w: w, h: hh};
  }

  function ciz(){
    if(!pdfHazir) return;
    var no = ++cizimNo;
    var p = sayfaNo;
    KatalogData.sayfaBelgesi(p).then(function(r){ return r.doc.getPage(r.yerel); }).then(function(page){
      if(no !== cizimNo) return;
      var vp1 = page.getViewport({scale: 1});
      var cssW = sayfaGenislik() * zoom;
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var olcek = (cssW / vp1.width) * dpr;
      var vp = page.getViewport({scale: olcek});
      var px = vp.width * vp.height;
      if(px > MAKS_PIKSEL){ olcek = olcek * Math.sqrt(MAKS_PIKSEL / px); vp = page.getViewport({scale: olcek}); }
      // yeni tuvale çiz, bitince değiştir (titreme olmasın)
      var yeni = document.createElement("canvas");
      yeni.width = Math.floor(vp.width); yeni.height = Math.floor(vp.height);
      if(cizimGorevi){ try{ cizimGorevi.cancel(); }catch(e){} }
      cizimGorevi = page.render({canvasContext: yeni.getContext("2d"), viewport: vp});
      return cizimGorevi.promise.then(function(){
        if(no !== cizimNo) return;
        sayfaEl.replaceChild(yeni, canvas);
        canvas = yeni;
        durumEl.textContent = "";
      });
    }).catch(function(err){
      if(err && err.name === "RenderingCancelledException") return;
      if(no === cizimNo) durumEl.textContent = "Sayfa açılamadı: " + (err && err.message ? err.message : err) + " — internet bağlantısını kontrol edin.";
    });
  }

  function basligiGuncelle(){
    var toplam = KatalogData.sayfaSayisi();
    var meta = KatalogData.ozet() || {};
    var yil = (String(meta.ad || "").match(/20\d\d/) || [""])[0];
    adEl.textContent = urun ? (urun.ad || "") : "";
    altEl.textContent = "KATALOG" + (yil ? " " + yil : "") + " · Sayfa " + sayfaNo + " / " + toplam + (urun && urun.abas ? " · " + (typeof FirmaAyar!=='undefined'?FirmaAyar.kod2():'ABAS') + " " + urun.abas : "");
    btnOnce.disabled = sayfaNo <= 1;
    btnSonra.disabled = sayfaNo >= toplam;
    var vurgu = isaret.style.display === "block";
    var cok = eslesme && eslesme.sayfalar.length > 1 ? " · ürün " + eslesme.sayfalar.join(", ") + ". sayfalarda" : "";
    ipucuEl.textContent = (vurgu ? "Ürünün bulunduğu yer işaretli · kaydırarak gez" : (eslesme && eslesme.yontem === "İSİM" ? "İsimle eşleşti · sayfayı kaydırarak gez" : "Kaydırarak gez")) + cok;
  }

  function git(n, ilkAcilis){
    var toplam = KatalogData.sayfaSayisi();
    if(n < 1 || n > toplam) return;
    sayfaNo = n;
    if(!ilkAcilis) zoom = 1;
    var kutu = isaretiKonumla();
    yerlestir();
    basligiGuncelle();
    // işaret varsa ona kaydır (dikey ortala), yoksa sayfa başı
    var bs = KatalogData.sayfaBoyut();
    var h = sayfaGenislik() * zoom * bs[1] / bs[0];
    if(kutu){
      var oran = h / bs[1];
      kaydir.scrollTop = Math.max(0, (kutu.y + kutu.h / 2) * oran - kaydir.clientHeight / 2);
      kaydir.scrollLeft = Math.max(0, (kutu.x + kutu.w / 2) * oran - kaydir.clientWidth / 2);
    } else { kaydir.scrollTop = 0; kaydir.scrollLeft = 0; }
  }

  function yakinlastir(yeniZoom){
    yeniZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, yeniZoom));
    if(Math.abs(yeniZoom - zoom) < 0.01) return;
    // ekran ortasındaki noktayı koru
    var eskiW = sayfaEl.offsetWidth, eskiH = sayfaEl.offsetHeight;
    var cx = (kaydir.scrollLeft + kaydir.clientWidth / 2) / eskiW;
    var cy = (kaydir.scrollTop + kaydir.clientHeight / 2) / eskiH;
    zoom = yeniZoom;
    yerlestir();
    kaydir.scrollLeft = cx * sayfaEl.offsetWidth - kaydir.clientWidth / 2;
    kaydir.scrollTop = cy * sayfaEl.offsetHeight - kaydir.clientHeight / 2;
  }

  function ac(bilgi){
    if(!KatalogData.hazirMi()) return;
    var e = KatalogData.eslestir(bilgi);
    if(!e) return;
    kur();
    urun = {ad: bilgi.ad, abas: bilgi.abas, berta: bilgi.berta};
    eslesme = e;
    kok.classList.add("kat-acik");
    document.documentElement.style.overflow = "hidden";
    durumEl.textContent = "Katalog açılıyor…";
    pdfHazir = true;
    var kutu0 = (e.yontem === "ABAS") ? KatalogData.kodKonum(bilgi.abas, e.sayfalar[0]) : null;
    zoom = kutu0 ? 2.2 : 1;
    sayfaNo = e.sayfalar[0];
    git(sayfaNo, true);
  }

  function kapat(){
    if(!kok) return;
    kok.classList.remove("kat-acik");
    document.documentElement.style.overflow = "";
    cizimNo++;
    if(cizimGorevi){ try{ cizimGorevi.cancel(); }catch(e){} cizimGorevi = null; }
  }

  return {ac: ac, kapat: kapat};
})();
