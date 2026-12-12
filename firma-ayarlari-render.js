/* firma-ayarlari-render.js — TKP.12.12.26-19:57.1849
   Firma Ayarları sayfası (MADDE 6a / 7, 12.12.2026, Abdullah onayı).
   Satıra dokun → alttan değiştirme penceresi → Kaydet: FirmaAyar.kaydet(). */

window.addEventListener("error", function(ev){
  if(typeof hataGoster === "function") hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

(function(){
  var ALANLAR = {
    ad:   { baslik: "FİRMA ADI", aciklama: function(v){ return "Mesaj konusu, dosya adları, Marka Karşılaştırma ve ürün sayfası bağlantılarında <b>" + esc(v) + "</b> yazan yerlerde bu ad görünür."; } },
    web:  { baslik: "ÜRÜN WEB SAYFASI", aciklama: function(){ return "Ürünün “Web Sayfası” seçeneği bu sitede arama yapar. Örnek: www.firma.com"; } },
    kod1: { baslik: "1. KOD ADI", aciklama: function(v){ return "Sepet, belgeler, ürün tabloları ve aramada <b>" + esc(v) + "</b> yazan her yerde bu ad görünür. Kayıtlı veriler değişmez."; } },
    kod2: { baslik: "2. KOD ADI", aciklama: function(v){ return "Sepet, belgeler, ürün tabloları ve aramada <b>" + esc(v) + "</b> yazan her yerde bu ad görünür. Kayıtlı veriler değişmez."; } },
    logo: { baslik: "LOGO", aciklama: function(){ return "PDF belgelerinin üstünde görünür. Küçük ve yatay bir resim seçin; en fazla 600×200 piksele küçültülür."; } }
  };
  var aktif = null, yeniLogo = null;

  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function $(id){ return document.getElementById(id); }

  function satirlariCiz(){
    var A = FirmaAyar.hepsi();
    $("faDeger-ad").textContent = A.ad;
    $("faDeger-web").textContent = FirmaAyar.webKisa();
    $("faDeger-kod1").textContent = A.kod1;
    $("faDeger-kod2").textContent = A.kod2;
    $("faDeger-logo").textContent = FirmaAyar.logoOzelMi() ? "Yüklenen logo" : "Varsayılan logo";
    $("faLogoOnizleme").src = FirmaAyar.logo();
  }

  function pencereAc(alan){
    aktif = alan; yeniLogo = null;
    var A = FirmaAyar.hepsi(), tanim = ALANLAR[alan];
    $("faPencereBaslik").textContent = tanim.baslik;
    var logoMu = alan === "logo";
    $("faGirdi").hidden = logoMu;
    $("faLogoAlan").hidden = !logoMu;
    if(logoMu){
      $("faLogoBuyuk").src = FirmaAyar.logo();
    }else{
      $("faGirdi").value = alan === "web" ? FirmaAyar.webKisa() : A[alan];
      $("faGirdi").placeholder = alan === "web" ? FirmaAyar.VARSAYILAN.web.replace(/^https?:\/\//, "") : FirmaAyar.VARSAYILAN[alan];
    }
    $("faAciklama").innerHTML = tanim.aciklama(alan === "web" ? "" : FirmaAyar.VARSAYILAN[alan]);
    $("faPerde").hidden = false;
    if(!logoMu) setTimeout(function(){ $("faGirdi").focus(); }, 50);
  }
  function pencereKapat(){ $("faPerde").hidden = true; aktif = null; yeniLogo = null; }

  // Seçilen resmi en fazla 600×200 PNG'ye küçültür (Firebase'e küçük veri gider).
  function logoKucult(dosya){
    return new Promise(function(resolve, reject){
      var okuyucu = new FileReader();
      okuyucu.onerror = function(){ reject(new Error("Dosya okunamadı")); };
      okuyucu.onload = function(){
        var img = new Image();
        img.onerror = function(){ reject(new Error("Bu dosya resim olarak açılamadı")); };
        img.onload = function(){
          var oran = Math.min(1, 600 / img.width, 200 / img.height);
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * oran));
          c.height = Math.max(1, Math.round(img.height * oran));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/png"));
        };
        img.src = okuyucu.result;
      };
      okuyucu.readAsDataURL(dosya);
    });
  }

  function kaydet(){
    if(!aktif) return;
    var alan = aktif, deger;
    if(alan === "logo"){
      if(yeniLogo === null){ pencereKapat(); return; }
      deger = yeniLogo; // "" = varsayılana dön
    }else{
      deger = $("faGirdi").value.trim();
    }
    var btn = $("faKaydet"); btn.disabled = true;
    FirmaAyar.kaydet(alan, deger).then(function(){
      btn.disabled = false; satirlariCiz(); pencereKapat();
    }).catch(function(e){
      btn.disabled = false;
      if(typeof hataGoster === "function") hataGoster("Kaydedilemedi: " + (e && e.message || e));
    });
  }

  document.addEventListener("DOMContentLoaded", function(){
    satirlariCiz();
    document.querySelectorAll(".fa-sayfa .ym-satir[data-alan]").forEach(function(b){
      b.onclick = function(){ pencereAc(b.getAttribute("data-alan")); };
    });
    $("faVazgec").onclick = pencereKapat;
    $("faKaydet").onclick = kaydet;
    $("faPerde").onclick = function(ev){ if(ev.target === this) pencereKapat(); };
    $("faGirdi").onkeydown = function(ev){ if(ev.key === "Enter") kaydet(); };
    $("faLogoDosya").onchange = function(){
      var f = this.files && this.files[0]; this.value = "";
      if(!f) return;
      logoKucult(f).then(function(veri){
        yeniLogo = veri; $("faLogoBuyuk").src = veri;
      }).catch(function(e){ if(typeof hataGoster === "function") hataGoster(e.message); });
    };
    $("faLogoSifirla").onclick = function(){ yeniLogo = ""; $("faLogoBuyuk").src = "is-takip-logo.png"; };
    FirmaAyar.degisince(satirlariCiz);
  });
})();
