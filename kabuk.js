/* kabuk.js — TKP.12.12.26-11:10.1838
   MADDE 4 / 7 — YENİ KABUK: alt 5 sekme + sayfa işlem tuşlarını (Bilgi/Kaydet/Önizleme) alta taşır.
   Tuşların kendisi TAŞINIR (kopyalanmaz) → tıklama, yetki ve disabled mantığı sayfanın kendi kodunda kalır.
   Ana Sayfa (.as-sayfa) kendi tasarımını kullanır; orada yalnız alt sekmeler eklenir.
   İZOLE: hata sayfanın geri kalanını bozmaz. */
(function(){
  if(window.__tkKabuk) return; window.__tkKabuk = true;
  var P = {
    ev:'<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    kisi:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.5 3.5 5.2"/>',
    sepet:'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.3 11.2h11.4l2-8H6.3"/>',
    liste:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  function ik(a){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[a] + '</svg>'; }
  var SEKMELER = [
    {ad:"Ana Sayfa",  ik:"ev",    href:"home.html",         eslesme:/^(home|index)\.html$/},
    {ad:"Müşteriler", ik:"kisi",  href:"customer.html",     eslesme:/^customer[\w-]*\.html$/},
    {ad:"Sepet",      ik:"sepet", href:"cart.html",         eslesme:/^(cart|send)\.html$/},
    {ad:"İşlemler",   ik:"liste", href:"son-islemler.html", eslesme:/^(son-islemler|satis-listesi|gecmis|kacan-satislar|ay-detay|vade-takip|hareketler|bakiye-urunler|belge-onizleme)\.html$/},
    {ad:"Menü",       ik:"menu",  href:"#menu",             eslesme:null}
  ];
  function dosya(){ return (location.pathname.split("/").pop() || "index.html"); }
  function sepetSayisi(){
    try{ var s = JSON.parse(localStorage.getItem("weiconv2_sepet") || "[]"); return Array.isArray(s) ? s.length : 0; }catch(e){ return 0; }
  }
  function altSekmeKur(){
    if(document.querySelector(".tk-alt-sekmeler")) return;
    var f = dosya(), nav = document.createElement("nav");
    nav.className = "tk-alt-sekmeler"; nav.setAttribute("aria-label", "Ana bölümler");
    nav.innerHTML = SEKMELER.map(function(s){
      var on = s.eslesme && s.eslesme.test(f);
      return '<a href="' + s.href + '" class="' + (on ? "tk-on" : "") + '"' + (on ? ' aria-current="page"' : "") + ' data-sekme="' + s.ik + '">'
        + ik(s.ik) + s.ad + (s.ik === "sepet" ? '<span class="tk-rozet" hidden></span>' : "") + '</a>';
    }).join("");
    document.body.appendChild(nav);
    nav.querySelector('[data-sekme="menu"]').addEventListener("click", function(e){
      e.preventDefault();
      var m = document.getElementById("btnAsMenuAc"); if(m) m.click();
    });
    function rozet(){ var r = nav.querySelector(".tk-rozet"), n = sepetSayisi(); r.textContent = n; r.hidden = !(n > 0); }
    rozet(); window.addEventListener("storage", rozet); setInterval(rozet, 3000);
  }
  function eylemTasi(){
    var bar = document.querySelector(".ub-bar"); if(!bar || document.body.querySelector(".as-sayfa")) return;
    var alt = document.querySelector(".tk-eylem-alt");
    if(!alt){ alt = document.createElement("div"); alt.className = "tk-eylem-alt"; document.body.appendChild(alt); }
    bar.querySelectorAll(".ub-tus-kutu").forEach(function(k){
      if(k.querySelector(":scope > .ub-btn--bilgi, :scope > .ub-btn--kaydet, :scope > .ub-btn--gonder")) alt.appendChild(k);
    });
    // Sıra: Bilgi · Kaydet · Önizleme/Gönder
    ["bilgi","kaydet","gonder"].forEach(function(t){ var k = alt.querySelector(".ub-tus-kutu:has(> .ub-btn--" + t + ")"); if(k) alt.appendChild(k); });
    var gorunen = Array.prototype.some.call(alt.querySelectorAll(".ub-btn"), function(b){ return !b.disabled && !b.hidden; });
    alt.style.display = gorunen ? "" : "none";
    document.body.classList.toggle("tk-kabuk--eylem", gorunen);
  }
  function kur(){
    try{
      document.body.classList.add("tk-kabuk");
      altSekmeKur(); eylemTasi();
      var bar = document.querySelector(".ub-bar");
      if(bar && window.MutationObserver){
        new MutationObserver(function(){ eylemTasi(); }).observe(bar, {childList:true, subtree:true});
      }
      var alt = document.querySelector(".tk-eylem-alt");
      if(alt && window.MutationObserver){
        new MutationObserver(function(){ eylemTasi(); }).observe(alt, {subtree:true, attributes:true, attributeFilter:["disabled","hidden"]});
      }
    }catch(e){}
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
})();
