/*
  yil-secici.js — TKP.06.12.26-11:00.1730
  ==============================================================
  YIL GEÇİŞİ — TEK KAYNAK (06.12.2026, Abdullah isteği: "yıl atlasa da
  sorun yaşamayayım").

  Program 2026 başında kuruldu. Yıl listeleri ELLE yazılmaz: her yıl kendi
  kendine eklenir. Liste = programın ilk yılı (2026) ile bugünün yılı
  arasındaki her yıl + verilerde geçen başka yıllar; en yeni yıl başta.
  Yeni yıla girildiği gün, yeni yıl seçeneklerde kendiliğinden belirir.

  YilSecici.yillar([ekYillar])    → [2027, 2026] gibi (sayı, yeniden eskiye)
  YilSecici.ciz(el, {             → el içine yıl çipleri çizer
      secenekler: [{id:"son12", etiket:"Son 12 Ay"}],   // yılların önüne ek çipler (isteğe bağlı)
      yillar: [...],                                     // verilmezse YilSecici.yillar()
      secili: "son12" | 2026,
      degisti: function(secim){ ... }                    // secim: ek çipin id'si ya da yıl (sayı)
  })
*/
var YilSecici = (function(){
  var ILK_YIL = 2026; // programın kurulduğu yıl

  function yillar(ekYillar){
    var buYil = new Date().getFullYear();
    var set = {};
    for(var y = Math.min(ILK_YIL, buYil); y <= buYil; y++) set[y] = true;
    (ekYillar || []).forEach(function(y){
      y = parseInt(y, 10);
      if(y >= 2000 && y <= buYil + 1) set[y] = true;
    });
    return Object.keys(set).map(Number).sort(function(a, b){ return b - a; });
  }

  function stilEkle(){
    if(document.getElementById("yilSeciciStil")) return;
    var s = document.createElement("style");
    s.id = "yilSeciciStil";
    s.textContent =
      ".yil-secici{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;}" +
      ".yil-secici-cip{appearance:none;border:1.5px solid #c9d6e8;background:#fff;color:#0B315F;border-radius:999px;" +
        "padding:6px 14px;font:inherit;font-size:13.5px;font-weight:800;line-height:1.1;cursor:pointer;}" +
      ".yil-secici-cip--secili{background:linear-gradient(#2f7de6,#0b4fb8);border-color:#0b4fb8;color:#fff;" +
        "box-shadow:0 2px 0 rgba(0,0,0,.18);}" +
      ".yil-secici-cip:focus-visible{outline:3px solid #f4c542;outline-offset:2px;}";
    document.head.appendChild(s);
  }

  function ciz(el, o){
    if(!el) return;
    o = o || {};
    stilEkle();
    var liste = (o.secenekler || []).map(function(s){ return {id: String(s.id), etiket: s.etiket}; })
      .concat((o.yillar || yillar()).map(function(y){ return {id: String(y), etiket: String(y)}; }));
    el.classList.add("yil-secici");
    el.setAttribute("role", "group");
    if(!el.getAttribute("aria-label")) el.setAttribute("aria-label", "Yıl seçimi");
    el.innerHTML = liste.map(function(s){
      var secili = String(o.secili) === s.id;
      return "<button type='button' class='yil-secici-cip" + (secili ? " yil-secici-cip--secili" : "") +
        "' data-yil='" + s.id + "' aria-pressed='" + secili + "'>" + s.etiket + "</button>";
    }).join("");
    el.onclick = function(ev){
      var b = ev.target.closest(".yil-secici-cip");
      if(!b) return;
      var id = b.getAttribute("data-yil");
      var secim = /^\d{4}$/.test(id) ? parseInt(id, 10) : id;
      if(typeof o.degisti === "function") o.degisti(secim);
    };
  }

  return {yillar: yillar, ciz: ciz, ILK_YIL: ILK_YIL};
})();
