/*
  gonder-secim.js — TKP.10.12.26-08:42.1806
  ======================================
  📤 TEK GÖNDER PENCERESİ (07.12.2026, Abdullah onayı — "gonder-akis" taslağı onaylandı)

  Gönder'e basınca tek pencere açılır:
    (müşterisiz gönderimde) İŞLEM TÜRÜ: Sipariş / Fiyat Teklifi / Proforma / Numune
    1 · NE GÖNDERİLSİN?  🖼️ PNG Tablo · 📄 PDF · 📝 Metin
    2 · NE YAPILSIN?     💬 WhatsApp · ✉️ Mail · 📋 Kopyala
  08.12.2026 (Abdullah onayı — "Öneri A"): Kopyala artık belge türü DEĞİL, WhatsApp/Mail'in yanında
  üçüncü yol. PNG + Kopyala → tablo GÖRSELİ panoya; Metin + Kopyala → yazı panoya; PDF + Kopyala kapalı
  (telefonlar PDF dosyasını panoya alamıyor). Tuşa basınca sistem ilerler.
  Ne olacağı sayfaya aittir: GonderSecim.ac({..., uygula: function(secim){ secim.tip, secim.belge, secim.kanal, secim.kopyala }}).
  secim.kopyala === true ise secim.kanal null'dır. Görseli panoya almak için: GonderSecim.gorseliPanoya(blobSozu).

  İZİNLER (Yönetici paneli › Cihazlar ve Kullanıcılar › İzinler — kişiye göre, varsayılan açık):
    📨 Gönderim Kanalları       : whatsappGonder, mailGonder
    📦 Gönderilecek Belge Türleri: pngGonder, pdfGonder, metinGonder, kopyalaGonder
  Kapalı seçenek pencerede hiç görünmez.

  09.12.2026 (Abdullah onayı — "yeni rota" taslağı): Sepet'te tuş önce ÖNİZLEME, belge önizlemesi açılınca
  GÖNDER olur; Gönder penceresi artık SADECE "nereden" sorar → GonderSecim.ac({sadeceKanal:true, ...}):
  belge her zaman PNG tablo, PDF/Metin/Kopyala görünmez; yalnız WhatsApp / Mail. Müşterisizde işlem türü
  yine sorulur (tipSec) ama tipVarsayilan ile hazır seçili gelir (Fiyat Teklifi); değişince tipDegisti(tip).

  09.12.2026 (Abdullah onayı — "işlem türü Önizleme'de" taslağı): işlem türü artık rotanın başında değil,
  ÖNİZLEME tuşuna basınca sorulur → GonderSecim.turSec({tipler, varsayilan, sonKullanilan, sec(tip)}).
  Kare tuşlara (2×2) dokununca pencere kapanır ve sec(tip) çağrılır (ayrı onay tuşu yok).
  Gönder penceresi müşterili ve müşterisiz her iki durumda da yalnız WhatsApp / Mail sorar.
*/
var GonderSecim = (function(){
  var BELGELER = [
    {k:"png",     izin:"pngGonder",     ikon:"🖼️", ad:"PNG Tablo", alt:"ürün tablosu görseli"},
    {k:"pdf",     izin:"pdfGonder",     ikon:"📄", ad:"PDF",       alt:"A4 belge"},
    {k:"metin",   izin:"metinGonder",   ikon:"📝", ad:"Metin",     alt:"düz yazı mesajı"}
  ];
  var TIPLER = [["siparis","SİPARİŞ"],["teklif","FİYAT TEKLİFİ"],["proforma","PROFORMA"],["numune","NUMUNE"]];
  var SON_BELGE = "weiconv2_gonder_son_belge";

  function izin(k){ try{ return typeof izinVarMi !== "function" || izinVarMi(k); }catch(e){ return true; } }
  function kanalIzin(k){ try{ return typeof kanalIzniVarMi !== "function" || kanalIzniVarMi(k); }catch(e){ return true; } }
  function uyar(m){ if(typeof hataGoster === "function") hataGoster(m); else alert(m); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  // Kullanıcının görebileceği seçenekler (belge türü izni + en az bir yol: WhatsApp / Mail / Kopyala;
  // PDF kopyalanamaz → PDF için WhatsApp ya da Mail gerekir). Kopyala izni: kopyalaGonder (eski ad korunur).
  function secenekler(){
    var wa = kanalIzin("whatsapp"), mail = kanalIzin("mail"), kp = izin("kopyalaGonder");
    var belgeler = BELGELER.filter(function(b){ return izin(b.izin) && (wa || mail || (kp && b.k !== "pdf")); });
    return {belgeler: belgeler, wa: wa, mail: mail, kp: kp};
  }
  function herhangiVarMi(){ return secenekler().belgeler.length > 0; }

  var CSS = ""
    + "#gsDim{position:fixed;inset:0;z-index:100040;background:rgba(20,30,45,.55);display:flex;align-items:flex-start;justify-content:center;padding:64px 8px 8px;box-sizing:border-box;}"
    + "#gsPop{width:100%;max-width:520px;background:#fff;border-radius:18px;padding:10px;box-sizing:border-box;box-shadow:0 14px 40px rgba(0,0,0,.42);font-family:inherit;}"
    + ".gs-bas{display:flex;align-items:center;justify-content:space-between;background:#0d2f63;color:#fff;border-radius:12px;padding:9px 12px;font-weight:900;font-size:16px;}"
    + ".gs-bas-ad{display:inline-flex;align-items:center;gap:7px;}.gs-bas-ik{display:inline-block;width:20px;height:20px;font-style:normal;}"
    + ".gs-x{width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:17px;font-weight:900;cursor:pointer;}"
    + ".gs-adim{font-size:12px;font-weight:900;color:#5a6676;margin:11px 4px 6px;letter-spacing:.3px;}"
    + ".gs-adim span{font-weight:700;}"
    + ".gs-tip{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}"
    + ".gs-g{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    + ".gs-b{border:2px solid #cfdcf3;border-radius:12px;padding:9px 8px;font-weight:900;font-size:14px;color:#0d2f63;background:#f6f9fd;display:flex;align-items:center;gap:7px;cursor:pointer;font-family:inherit;text-align:left;min-height:52px;}"
    + ".gs-b small{display:block;font-size:10.5px;color:#6b7686;font-weight:700;}"
    + ".gs-b.sec{border-color:#0d2f63;background:#0d2f63;color:#fff;}.gs-b.sec small{color:#cfe0ff;}"
    + ".gs-tip .gs-b{font-size:12px;padding:7px 4px;justify-content:center;text-align:center;min-height:46px;}"
    + ".gs-g{grid-template-columns:repeat(var(--gs-n,3),1fr);}"
    + ".gs-g .gs-b{padding:9px 6px;}"
    + ".gs-k{display:grid;grid-template-columns:repeat(var(--gs-n,3),1fr);gap:7px;}"
    + ".gs-k button{height:52px;border:0;border-radius:12px;color:#fff;font-weight:900;font-size:16px;cursor:pointer;font-family:inherit;}"
    + ".gs-k button{padding:0 4px;white-space:nowrap;}"
    + "@media (max-width:400px){.gs-k button{font-size:14.5px;}.gs-g .gs-b{font-size:13.5px;gap:5px;}}"
    + "@media (max-width:370px){.gs-k button{font-size:13.5px;}}"
    + ".gs-k button:disabled{opacity:.38;cursor:default;}"
    + ".gs-k button:only-child{grid-column:1/-1;}"
    + ".gs-not{font-size:11.5px;color:#5a6676;margin:8px 4px 2px;line-height:1.35;}"
    + ".gs-tur{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;}"
    + ".gs-tur .gs-b{position:relative;flex-direction:column;justify-content:center;text-align:center;gap:4px;min-height:84px;font-size:16px;border-radius:14px;}"
    + ".gs-tur .gs-b em{font-style:normal;font-size:26px;line-height:1;}"
    + ".gs-tur .gs-b:only-child{grid-column:1/-1;}"
    + ".gs-rozet{position:absolute;top:-9px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:9.5px;font-weight:900;background:#f2b33d;color:#3a2700;border-radius:8px;padding:1px 6px;letter-spacing:.2px;}"
    + "@media (min-width:600px){.gs-tur{grid-template-columns:repeat(4,1fr);}}";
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
    var sade = !!o.sadeceKanal;
    if(sade){
      if(!s.belgeler.some(function(b){ return b.k === "png"; })){ uyar("PNG tablo gönderimi bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler bölümünden açabilir."); return; }
      if(!s.wa && !s.mail){ uyar("WhatsApp ve Mail gönderimi bu kullanıcı için kapalı."); return; }
      s = {belgeler: s.belgeler.filter(function(b){ return b.k === "png"; }), wa: s.wa, mail: s.mail, kp: false};
    }
    var tip = o.tipSec ? (o.tipVarsayilan || "") : (o.tip || "");
    var belge = sade ? "png" : "";
    if(!sade) try{ var son = localStorage.getItem(SON_BELGE); if(s.belgeler.some(function(b){ return b.k === son; })) belge = son; }catch(e){}
    if(!belge && s.belgeler.length === 1) belge = s.belgeler[0].k;
    var yolSayisi = (s.wa ? 1 : 0) + (s.mail ? 1 : 0) + (s.kp ? 1 : 0);

    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='Gönder'>"
      + "<div class='gs-bas'><span class='gs-bas-ad'><i class='gs-bas-ik' aria-hidden='true'>" + ((typeof IkonSvg !== "undefined") ? IkonSvg.svg("gonder") : "") + "</i>GÖNDER</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + (o.tipSec ? "<div class='gs-adim'>" + (sade ? "1 · " : "") + "İŞLEM TÜRÜ</div><div class='gs-tip'>"
          + TIPLER.map(function(t){ return "<button type='button' class='gs-b' data-gs-tip='" + t[0] + "'>" + t[1] + "</button>"; }).join("") + "</div>" : "")
      + (sade ? "" : "<div class='gs-adim'>" + (o.tipSec ? "1 · " : "") + "NE GÖNDERİLSİN?</div><div class='gs-g' style='--gs-n:" + Math.max(1, s.belgeler.length) + "'>"
      +   s.belgeler.map(function(b){ return "<button type='button' class='gs-b' data-gs-belge='" + b.k + "'>" + b.ikon + "<span>" + esc(b.ad) + "<small>" + esc(b.alt) + "</small></span></button>"; }).join("")
      + "</div>")
      + (yolSayisi ? "<div class='gs-adim'>" + (o.tipSec ? "2 · " : "") + (sade ? "NEREDEN GÖNDERİLSİN?" : "NE YAPILSIN?") + "</div><div class='gs-k' style='--gs-n:" + yolSayisi + "'>"
          + (s.wa ? "<button type='button' data-gs-kanal='whatsapp' style='background:#168a49'>💬 WhatsApp</button>" : "")
          + (s.mail ? "<button type='button' data-gs-kanal='mail' style='background:#1769aa'>✉️ Mail</button>" : "")
          + (s.kp ? "<button type='button' data-gs-kanal='kopyala' style='background:#5b4bc4'>📋 Kopyala</button>" : "")
          + "</div>" : "")
      + "<div class='gs-not' id='gsNot'></div>"
      + "</div>";
    document.body.appendChild(dim);

    function ciz(){
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-tip") === tip); });
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-belge") === belge); });
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){
        b.disabled = !belge || (b.getAttribute("data-gs-kanal") === "kopyala" && belge === "pdf");
      });
      var not = dim.querySelector("#gsNot");
      not.textContent = (o.tipSec && !tip) ? "Önce işlem türünü seç."
        : sade ? (o.tipSec ? "İşlem türünü istersen değiştir. " : "") + "Ürün tablosu PNG görseli olarak gönderilir."
        : !belge ? "Ne gönderileceğini seç, sonra WhatsApp, Mail" + (s.kp ? " veya Kopyala" : "") + "'ya dokun."
        : belge === "pdf" ? "PDF, telefonun paylaş ekranıyla gönderilir (orada WhatsApp / Mail'i seç)." + (s.kp ? " PDF panoya kopyalanamaz." : "")
        : belge === "png" ? "Görsel, paylaş ekranıyla gönderilir." + (s.kp ? " 📋 Kopyala: tablonun görseli panoya kopyalanır, istediğin yere yapıştır." : "")
        : "Metin önce görünür; düzeltip gönderebilirsin." + (s.kp ? " 📋 Kopyala: yazı panoya kopyalanır." : "");
    }
    function uygula(kanal){
      if(o.tipSec && !tip){ uyar("Önce işlem türünü seç."); return; }
      if(!belge){ uyar("Ne gönderileceğini seç."); return; }
      var kopya = kanal === "kopyala";
      if(kopya && belge === "pdf"){ uyar("PDF panoya kopyalanamaz — WhatsApp veya Mail ile gönder."); return; }
      if(!sade) try{ localStorage.setItem(SON_BELGE, belge); }catch(e){}
      var secim = {tip: tip || o.tip || "", belge: belge, kanal: kopya ? null : (kanal || null), kopyala: kopya};
      kapat();
      if(typeof o.uygula === "function") o.uygula(secim);
    }
    ciz();
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){
      b.onclick = function(){
        tip = b.getAttribute("data-gs-tip"); ciz();
        if(typeof o.tipDegisti === "function"){ try{ o.tipDegisti(tip); }catch(e){} }
      };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){
      b.onclick = function(){ belge = b.getAttribute("data-gs-belge"); ciz(); };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){
      b.onclick = function(){ uygula(b.getAttribute("data-gs-kanal")); };
    });
  }

  // İŞLEM TÜRÜ PENCERESİ (Önizleme'ye basınca). o: {tipler:[...] (yoksa dördü), varsayilan, sonKullanilan,
  // baslik, sec: function(tip)}. Kapatılırsa (✕ / dışarı dokunma) sec çağrılmaz.
  var TUR_IKON = {siparis:"📦", teklif:"💬", proforma:"🧾", numune:"🧪"};
  function turSec(o){
    o = o || {};
    var izinli = TIPLER.filter(function(t){ return !o.tipler || o.tipler.indexOf(t[0]) !== -1; });
    if(!izinli.length) return;
    kapat(); stilEkle();
    if(!kapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kapat); kapaticiEklendi = true; }
    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='İşlem türü'>"
      + "<div class='gs-bas'><span>" + esc(o.baslik || "👁 ÖNİZLEME") + "</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + "<div class='gs-adim'>BU İŞLEM NE OLARAK HAZIRLANSIN?</div>"
      + "<div class='gs-tur'>" + izinli.map(function(t){
          return "<button type='button' class='gs-b" + (t[0] === o.varsayilan ? " sec" : "") + "' data-gs-tur='" + t[0] + "'>"
            + (t[0] === o.sonKullanilan ? "<span class='gs-rozet'>SON KULLANILAN</span>" : "")
            + "<em>" + TUR_IKON[t[0]] + "</em>" + t[1] + "</button>";
        }).join("") + "</div>"
      + "<div class='gs-not'>Bir türe dokununca önizleme o türle açılır. Değiştirmek için Geri ile Sepet'e dönüp Önizleme'ye yeniden bas.</div>"
      + "</div>";
    document.body.appendChild(dim);
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tur]"), function(b){
      b.onclick = function(){
        var tip = b.getAttribute("data-gs-tur");
        kapat();
        if(typeof o.sec === "function") o.sec(tip);
      };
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

  // 08.12.2026: PNG tablo görselini panoya kopyalar. blobSozu: görselin Blob'unu veren Promise.
  // iPhone/iPad Safari panoya yazmayı yalnız dokunuşun içinde kabul eder; görsel ise sonradan hazırlanır →
  // ClipboardItem'a Blob yerine Promise verilir ve write() dokunuş anında çağrılır (Android Chrome da destekler).
  // Promise kabul etmeyen eski tarayıcıda görsel hazır olunca yeniden denenir.
  function gorseliPanoya(blobSozu, bitti){
    if(!navigator.clipboard || !navigator.clipboard.write || typeof window.ClipboardItem === "undefined"){
      uyar("Bu cihaz görseli panoya kopyalamayı desteklemiyor — WhatsApp veya Mail ile gönderebilirsin.");
      blobSozu.catch(function(){});
      return;
    }
    if(typeof bilgiGoster === "function") bilgiGoster("⏳ Tablo görseli hazırlanıyor…");
    var yaz;
    try{ yaz = navigator.clipboard.write([new ClipboardItem({"image/png": blobSozu})]); }
    catch(e){ yaz = Promise.reject(e); }
    yaz.catch(function(){
      return blobSozu.then(function(blob){ return navigator.clipboard.write([new ClipboardItem({"image/png": blob})]); });
    }).then(function(){
      if(typeof bilgiGoster === "function") bilgiGoster("✓ Tablo görseli kopyalandı — WhatsApp / Mail'e yapıştırabilirsin");
      if(bitti) bitti(true);
    }).catch(function(err){
      uyar("Görsel kopyalanamadı: " + (err && err.message ? err.message : "izin verilmedi") + ". WhatsApp veya Mail ile gönderebilirsin.");
      if(bitti) bitti(false);
    });
  }

  return {ac: ac, turSec: turSec, kapat: kapat, herhangiVarMi: herhangiVarMi, dosyaPaylas: dosyaPaylas, gorseliPanoya: gorseliPanoya, BELGELER: BELGELER};
})();
if(typeof module !== "undefined") module.exports = GonderSecim;
