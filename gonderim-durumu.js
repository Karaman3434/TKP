/* gonderim-durumu.js — TKP.10.12.26-08:54.1806
   GÖNDERİM DURUMU (10.12.2026, Abdullah onayı — "mk3" taslağı): Mail/WhatsApp ile gönderilmemiş bir kayıt için
   kullanıcının SEÇTİĞİ durum. Program kendiliğinden rozet koymaz (müşteri merkeze kendisi mail atmış olabilir).
   Arşiv kaydında alan: gonderimDurumu = "musteri" | "zincir" | "bekliyor" (yoksa rozet yok).
   Kayıtta `kanal` varsa (gerçekten gönderilmiş) rozet yerine kanal gösterilir — bkz. islem-liste.js yeniRotaHTML.
   Kullananlar: islem-liste.js (rozet); Kaydet'e basınca sorulur — cart-render.js (Sepet Kaydet) ve send-render.js (Gönder sayfası Kaydet).
   10.12.2026 (Abdullah'ın isteği): İşlem Ayrıntı'daki "Gönderim durumu" satırı kaldırıldı; "Gönderilmedi" adı "Beklemede" oldu.
   Pencere görünümü islem-pencere.js / islem-pencere-style.css (tek kaynak). */
var GonderimDurumu = (function(){
  var SECENEK = {
    musteri:  {baslik:"Müşteri kendi onayladı", alt:"Müşteri merkeze doğrudan mail attı", rozet:"MÜŞTERİ ONAYLADI", ik:"tik", sinif:"mus"},
    zincir:   {baslik:"Zincir mail ile onay", alt:"Onay mevcut mail zincirinde verildi", rozet:"ZİNCİR MAİL ONAYI", ik:"temas", sinif:"zin"},
    bekliyor: {baslik:"Beklemede", alt:"Sonra gönderilecek — hatırlatma rozeti", rozet:"BEKLEMEDE", ik:"bekleyen", sinif:"gnd"}
  };
  var SIRA = ["musteri", "zincir", "bekliyor"];
  function ik(ad){ return (typeof IkonSvg !== "undefined") ? IkonSvg.svg(ad) : ""; }
  function bilgi(d){ return SECENEK[d] || null; }
  // Liste rozeti (ROTA satırı). Gönderilmiş (kanal var) ya da durum seçilmemiş kayıtta boş.
  function rozetHtml(k){
    if(!k || k.kanal) return "";
    var s = SECENEK[k.gonderimDurumu];
    if(!s) return "";
    return "<span class='sr-rh sr-rh--gd sr-rh--gd-" + s.sinif + "'><i class='sr-gd-ik' aria-hidden='true'>" + ik(s.ik) + "</i>" + s.rozet + "</span>";
  }
  // Seçim penceresi. o: {secili, serit:{ust,alt}, sec:function(durum), vazgec:function()}
  function sec(o){
    o = o || {};
    if(typeof IslemPencere === "undefined"){ if(typeof o.vazgec === "function") o.vazgec(); return; }
    var eski = document.getElementById("gdZemin");
    if(eski) eski.remove();
    var z = document.createElement("div");
    z.className = "acilir-menu-zemin gd-zemin";
    z.id = "gdZemin";
    var p = document.createElement("div");
    p.className = "acilir-menu";
    p.id = "gdAcilir";
    p.innerHTML = SIRA.map(function(d){
      var s = SECENEK[d];
      return "<button type='button' class='acilir-menu-oge acilir-menu-oge--gd-" + s.sinif + (o.secili === d ? " gd-secili" : "") + "' data-gd='" + d + "'>"
        + IslemPencere.satirHtml(s.ik, s.baslik, s.alt) + "</button>";
    }).join("") + "<div class='ip-ipucu'>" + (o.ipucu || "Mail/WhatsApp göndermeden kaydediyorsun — nedenini seç. Listelerde rozet olarak görünür.") + "</div>";
    z.appendChild(p);
    // Açık bir işlem penceresi varsa (ör. Belge Önizleme › İşlem Ayrıntı) AYNI katmanda, onun hemen ardına
    // eklenir ki üstünde açılsın ve alttakini tamamen örtsün (İlerlet seçimiyle aynı davranış).
    var acik = [].slice.call(document.querySelectorAll(".ip-zemin")).filter(function(e){ return !e.hidden && e !== z && getComputedStyle(e).display !== "none"; }).pop();
    if(acik && acik.parentNode){
      acik.parentNode.insertBefore(z, acik.nextSibling);
      var zAlt = parseInt(getComputedStyle(acik).zIndex, 10);
      if(zAlt >= 1000) z.style.setProperty("z-index", String(zAlt + 10), "important");
    }
    else document.body.appendChild(z);
    var bitti = false;
    function kapat(){ if(z.parentNode) z.remove(); }
    function vazgec(){ if(bitti) return; bitti = true; kapat(); if(typeof o.vazgec === "function") o.vazgec(); }
    z.addEventListener("click", function(ev){ if(ev.target === z) vazgec(); });
    p.querySelectorAll("[data-gd]").forEach(function(b){
      b.onclick = function(){
        if(bitti) return; bitti = true;
        var d = this.getAttribute("data-gd");
        kapat();
        if(typeof o.sec === "function") o.sec(d);
      };
    });
    IslemPencere.hazirla(p, {baslik:o.baslik || "Neden göndermeden?", ikon:"tik", serit:o.serit || null, kapat:vazgec});
    var altP = acik ? acik.querySelector(".ip-pencere") : null;
    if(altP) p.style.minHeight = altP.offsetHeight + "px";
  }
  return { SECENEK: SECENEK, bilgi: bilgi, rozetHtml: rozetHtml, sec: sec };
})();
