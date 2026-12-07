/*
  gonder-secim.js — TKP.07.12.26-15:33.1768
  ======================================
  📤 TEK GÖNDER PENCERESİ (07.12.2026, Abdullah onayı — "gonder-akis" taslağı onaylandı)

  Gönder'e basınca tek pencere açılır:
    (müşterisiz gönderimde) İŞLEM TÜRÜ: Sipariş / Fiyat Teklifi / Proforma / Numune
    1 · NE GÖNDERİLSİN?  🖼️ PNG Tablo · 📄 PDF · 📝 Metin · 📋 Kopyala
    2 · NEREDEN?         💬 WhatsApp · ✉️ Mail
  Kopyala seçilince 2. adım yok (metin panoya kopyalanır). Diğerlerinde kanal tuşuna basınca sistem ilerler.
  Ne olacağı sayfaya aittir: GonderSecim.ac({..., uygula: function(secim){ secim.tip, secim.belge, secim.kanal }}).

  İZİNLER (Yönetici paneli › Cihazlar ve Kullanıcılar › İzinler — kişiye göre, varsayılan açık):
    📨 Gönderim Kanalları       : whatsappGonder, mailGonder
    📦 Gönderilecek Belge Türleri: pngGonder, pdfGonder, metinGonder, kopyalaGonder
  Kapalı seçenek pencerede hiç görünmez.
*/
var GonderSecim = (function(){
  var BELGELER = [
    {k:"png",     izin:"pngGonder",     ikon:"🖼️", ad:"PNG Tablo", alt:"ürün tablosu görseli"},
    {k:"pdf",     izin:"pdfGonder",     ikon:"📄", ad:"PDF",       alt:"A4 belge"},
    {k:"metin",   izin:"metinGonder",   ikon:"📝", ad:"Metin",     alt:"düz yazı mesajı"},
    {k:"kopyala", izin:"kopyalaGonder", ikon:"📋", ad:"Kopyala",   alt:"panoya kopyalar"}
  ];
  var TIPLER = [["siparis","SİPARİŞ"],["teklif","FİYAT TEKLİFİ"],["proforma","PROFORMA"],["numune","NUMUNE"]];
  var SON_BELGE = "weiconv2_gonder_son_belge";

  function izin(k){ try{ return typeof izinVarMi !== "function" || izinVarMi(k); }catch(e){ return true; } }
  function kanalIzin(k){ try{ return typeof kanalIzniVarMi !== "function" || kanalIzniVarMi(k); }catch(e){ return true; } }
  function uyar(m){ if(typeof hataGoster === "function") hataGoster(m); else alert(m); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  // Kullanıcının görebileceği seçenekler (belge türü izni + en az bir kanal; Kopyala kanalsız)
  function secenekler(){
    var wa = kanalIzin("whatsapp"), mail = kanalIzin("mail");
    var belgeler = BELGELER.filter(function(b){ return izin(b.izin) && (b.k === "kopyala" || wa || mail); });
    return {belgeler: belgeler, wa: wa, mail: mail};
  }
  function herhangiVarMi(){ return secenekler().belgeler.length > 0; }

  var CSS = ""
    + "#gsDim{position:fixed;inset:0;z-index:100040;background:rgba(20,30,45,.55);display:flex;align-items:flex-start;justify-content:center;padding:64px 8px 8px;box-sizing:border-box;}"
    + "#gsPop{width:100%;max-width:520px;background:#fff;border-radius:18px;padding:10px;box-sizing:border-box;box-shadow:0 14px 40px rgba(0,0,0,.42);font-family:inherit;}"
    + ".gs-bas{display:flex;align-items:center;justify-content:space-between;background:#0d2f63;color:#fff;border-radius:12px;padding:9px 12px;font-weight:900;font-size:16px;}"
    + ".gs-x{width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:17px;font-weight:900;cursor:pointer;}"
    + ".gs-adim{font-size:12px;font-weight:900;color:#5a6676;margin:11px 4px 6px;letter-spacing:.3px;}"
    + ".gs-adim span{font-weight:700;}"
    + ".gs-tip{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}"
    + ".gs-g{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    + ".gs-b{border:2px solid #cfdcf3;border-radius:12px;padding:9px 8px;font-weight:900;font-size:14px;color:#0d2f63;background:#f6f9fd;display:flex;align-items:center;gap:7px;cursor:pointer;font-family:inherit;text-align:left;min-height:52px;}"
    + ".gs-b small{display:block;font-size:10.5px;color:#6b7686;font-weight:700;}"
    + ".gs-b.sec{border-color:#0d2f63;background:#0d2f63;color:#fff;}.gs-b.sec small{color:#cfe0ff;}"
    + ".gs-tip .gs-b{font-size:12px;padding:7px 4px;justify-content:center;text-align:center;min-height:46px;}"
    + ".gs-k{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    + ".gs-k button{height:52px;border:0;border-radius:12px;color:#fff;font-weight:900;font-size:16px;cursor:pointer;font-family:inherit;}"
    + ".gs-k button:disabled{opacity:.38;cursor:default;}"
    + ".gs-k button:only-child{grid-column:1/-1;}"
    + ".gs-not{font-size:11.5px;color:#5a6676;margin:8px 4px 2px;line-height:1.35;}";
  function stilEkle(){
    if(document.getElementById("gsStil")) return;
    var st = document.createElement("style"); st.id = "gsStil"; st.textContent = CSS; document.head.appendChild(st);
  }
  var kapaticiEklendi = false;
  function kapat(){
    var d = document.getElementById("gsDim");
    if(d){ d.parentNode.removeChild(d); return true; }
    return false;
  }

  // o: {tipSec: bool (müşterisiz: işlem türü sorulur), tip, uygula: function({tip, belge, kanal})}
  function ac(o){
    o = o || {};
    var s = secenekler();
    if(!s.belgeler.length){
      uyar("Gönderim bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Gönderim Kanalları ve Gönderilecek Belge Türleri bölümlerinden açabilir.");
      return;
    }
    kapat(); stilEkle();
    if(!kapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kapat); kapaticiEklendi = true; }
    var tip = o.tipSec ? "" : (o.tip || "");
    var belge = "";
    try{ var son = localStorage.getItem(SON_BELGE); if(s.belgeler.some(function(b){ return b.k === son && b.k !== "kopyala"; })) belge = son; }catch(e){}
    if(!belge && s.belgeler.length === 1 && s.belgeler[0].k !== "kopyala") belge = s.belgeler[0].k;

    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='Gönder'>"
      + "<div class='gs-bas'><span>📤 GÖNDER</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + (o.tipSec ? "<div class='gs-adim'>İŞLEM TÜRÜ</div><div class='gs-tip'>"
          + TIPLER.map(function(t){ return "<button type='button' class='gs-b' data-gs-tip='" + t[0] + "'>" + t[1] + "</button>"; }).join("") + "</div>" : "")
      + "<div class='gs-adim'>" + (o.tipSec ? "1 · " : "") + "NE GÖNDERİLSİN?</div><div class='gs-g'>"
      +   s.belgeler.map(function(b){ return "<button type='button' class='gs-b' data-gs-belge='" + b.k + "'>" + b.ikon + "<span>" + esc(b.ad) + "<small>" + esc(b.alt) + "</small></span></button>"; }).join("")
      + "</div>"
      + ((s.wa || s.mail) ? "<div class='gs-adim'>" + (o.tipSec ? "2 · " : "") + "NEREDEN?</div><div class='gs-k'>"
          + (s.wa ? "<button type='button' data-gs-kanal='whatsapp' style='background:#168a49'>💬 WhatsApp</button>" : "")
          + (s.mail ? "<button type='button' data-gs-kanal='mail' style='background:#1769aa'>✉️ Mail</button>" : "")
          + "</div>" : "")
      + "<div class='gs-not' id='gsNot'></div>"
      + "</div>";
    document.body.appendChild(dim);

    function ciz(){
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-tip") === tip); });
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-belge") === belge); });
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){ b.disabled = !belge || belge === "kopyala"; });
      var not = dim.querySelector("#gsNot");
      not.textContent = (o.tipSec && !tip) ? "Önce işlem türünü seç."
        : !belge ? "Ne gönderileceğini seç, sonra WhatsApp veya Mail'e dokun."
        : (belge === "png" || belge === "pdf") ? "Dosya, telefonun paylaş ekranıyla gönderilir (orada WhatsApp / Mail'i seç)."
        : "Metin önce görünür; düzeltip gönderebilirsin.";
    }
    function uygula(kanal){
      if(o.tipSec && !tip){ uyar("Önce işlem türünü seç."); return; }
      if(!belge){ uyar("Ne gönderileceğini seç."); return; }
      try{ if(belge !== "kopyala") localStorage.setItem(SON_BELGE, belge); }catch(e){}
      var secim = {tip: tip || o.tip || "", belge: belge, kanal: kanal || null};
      kapat();
      if(typeof o.uygula === "function") o.uygula(secim);
    }
    ciz();
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){
      b.onclick = function(){ tip = b.getAttribute("data-gs-tip"); ciz(); };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){
      b.onclick = function(){
        belge = b.getAttribute("data-gs-belge"); ciz();
        if(belge === "kopyala") uygula(null);   // Kopyala: 2. adım yok
      };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){
      b.onclick = function(){ uygula(b.getAttribute("data-gs-kanal")); };
    });
  }

  // Dosyayı (PNG/PDF) paylaş ekranıyla gönderir; paylaşım yoksa indirir.
  function dosyaPaylas(blob, ad, tur, baslik, metin, bitti){
    try{
      var dosya = new File([blob], ad, {type: tur});
      if(navigator.canShare && navigator.canShare({files:[dosya]})){
        var veri = {files:[dosya]};
        if(baslik) veri.title = baslik;
        if(metin) veri.text = metin;
        navigator.share(veri).then(function(){ if(bitti) bitti(true); }).catch(function(err){
          if(err && err.name !== "AbortError") uyar("Paylaşım penceresi kapatıldı.");
        });
        return;
      }
    }catch(e){}
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = ad; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
    if(typeof bilgiGoster === "function") bilgiGoster("Bu cihazda doğrudan paylaşım yok — dosya indirildi, elle ekleyebilirsin.");
    if(bitti) bitti(false);
  }

  return {ac: ac, kapat: kapat, herhangiVarMi: herhangiVarMi, dosyaPaylas: dosyaPaylas, BELGELER: BELGELER};
})();
if(typeof module !== "undefined") module.exports = GonderSecim;
