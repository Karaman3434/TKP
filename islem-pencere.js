/* islem-pencere.js — TKP.03.12.26-TKP.03.12.26-00:47.1680
   YATAY (kenardan kenara) İŞLEM PENCERELERİ — TEK KAYNAK (03.12.2026, Abdullah onayı — mockup 4/8-9):
   Belge Önizleme'de "İ/BİM" menüsü, İşlem Ayrıntı (Bilgi Güncelle / İlerlet / Kaydı sil), İlerlet aşama seçimi,
   Bekleyenden Çıkar ve Gönder (Mail Önizleme) İ menüsü bu dosyayla AYNI görünüm ve konumu kullanır.
   Açılış/kapanış, buton kimlikleri ve iş mantığı eski dosyalarda DEĞİŞMEDİ; burası yalnızca görünüm:
   lacivert başlık (ikon + ad + ✕), lacivert bilgi kartı, renkli büyük satırlar.
   Kullanım: IslemPencere.hazirla(panelEl, {baslik, ikon, serit:{ust,alt}, kapat:fn}); IslemPencere.konumla(panelEl);
   IslemPencere.satirHtml(ikonAdi, baslik, alt); [data-ip-ik] içeren statik satırlar IslemPencere.satirlariDoldur() ile tamamlanır. */
var IslemPencere = (function(){
  function ik(ad){ return (typeof IkonSvg !== "undefined") ? IkonSvg.svg(ad) : ""; }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function satirHtml(ikonAdi, baslik, alt){
    return "<span class='ip-ik' aria-hidden='true'>" + ik(ikonAdi) + "</span>"
      + "<span class='ip-met'><strong>" + esc(baslik) + "</strong>" + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</span>"
      + "<span class='ip-ok' aria-hidden='true'>" + ik("sag") + "</span>";
  }
  // Statik HTML'deki [data-ip-ik] düğmelerinin içini (ikon + başlık + alt + ok) doldurur; başlık = data-ip-baslik
  function satirlariDoldur(kok){
    (kok || document).querySelectorAll("[data-ip-ik]").forEach(function(b){
      if(b.getAttribute("data-ip-hazir")) return;
      b.innerHTML = satirHtml(b.getAttribute("data-ip-ik"), b.getAttribute("data-ip-baslik") || "", b.getAttribute("data-ip-alt") || "");
      b.setAttribute("data-ip-hazir", "1");
    });
  }
  function ustSinir(){
    var e = document.querySelector(".app-ust-sabit .ub-grup") || document.querySelector(".ub-grup") || document.querySelector(".ub-bar");
    return e ? Math.round(e.getBoundingClientRect().bottom) + 4 : 70;
  }
  function konumla(panel){
    if(!panel) return;
    var ust = ustSinir();
    panel.style.setProperty("top", ust + "px", "important");
    panel.style.setProperty("max-height", "calc(100dvh - " + ust + "px - 6px)", "important");
  }
  function hazirla(panel, o){
    if(!panel) return;
    o = o || {};
    panel.classList.add("ip-pencere");
    if(panel.parentNode && panel.parentNode.classList) panel.parentNode.classList.add("ip-zemin");
    var bas = panel.querySelector(":scope > .ip-bas");
    if(!bas){
      bas = document.createElement("div");
      bas.className = "ip-bas";
      bas.innerHTML = "<span class='ip-bas-ik'></span><span class='ip-bas-ad'></span><button type='button' class='ip-x' aria-label='Kapat'>" + ik("kapat") + "</button>";
      panel.insertBefore(bas, panel.firstChild);
    }
    bas.querySelector(".ip-bas-ik").innerHTML = ik(o.ikon || "belge");
    bas.querySelector(".ip-bas-ad").textContent = o.baslik || "";
    bas.querySelector(".ip-x").onclick = function(ev){ ev.stopPropagation(); if(typeof o.kapat === "function") o.kapat(); };
    var serit = panel.querySelector(":scope > .ip-serit");
    if(o.serit && (o.serit.ust || o.serit.alt)){
      if(!serit){ serit = document.createElement("div"); serit.className = "ip-serit"; bas.parentNode.insertBefore(serit, bas.nextSibling); }
      serit.innerHTML = "<div class='ip-serit-ust'>" + esc(o.serit.ust || "") + "</div>" + (o.serit.alt ? "<div class='ip-serit-alt'>" + esc(o.serit.alt) + "</div>" : "");
      serit.hidden = false;
    } else if(serit){ serit.hidden = true; }
    satirlariDoldur(panel);
    konumla(panel);
  }
  return { hazirla: hazirla, konumla: konumla, satirHtml: satirHtml, satirlariDoldur: satirlariDoldur };
})();
