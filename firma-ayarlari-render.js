/* firma-ayarlari-render.js — TKP.12.12.26-22:03.1855
   Firma Ayarları sayfası (MADDE 6a / 7, 12.12.2026, Abdullah onayı).
   Satıra dokun → alttan değiştirme penceresi → Kaydet: FirmaAyar.kaydet(). */

window.addEventListener("error", function(ev){
  if(typeof hataGoster === "function") hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

(function(){
  var ALANLAR = {
    ad:   { baslik: "FİRMA ADI", aciklama: function(v){ return Dil.en() ? "Wherever <b>" + esc(v) + "</b> appears — message subject, file names, Brand Comparison and product page links — this name is shown." : "Mesaj konusu, dosya adları, Marka Karşılaştırma ve ürün sayfası bağlantılarında <b>" + esc(v) + "</b> yazan yerlerde bu ad görünür."; } },
    web:  { baslik: "ÜRÜN WEB SAYFASI", aciklama: function(){ return Dil.en() ? "The product's “Web Page” option searches on this site. Example: www.company.com" : "Ürünün “Web Sayfası” seçeneği bu sitede arama yapar. Örnek: www.firma.com"; } },
    kod1: { baslik: "1. KOD ADI", aciklama: function(v){ return Dil.en() ? "Wherever <b>" + esc(v) + "</b> appears in the cart, documents, product tables and search, this name is shown. Saved data does not change." : "Sepet, belgeler, ürün tabloları ve aramada <b>" + esc(v) + "</b> yazan her yerde bu ad görünür. Kayıtlı veriler değişmez."; } },
    kod2: { baslik: "2. KOD ADI", aciklama: function(v){ return Dil.en() ? "Wherever <b>" + esc(v) + "</b> appears in the cart, documents, product tables and search, this name is shown. Saved data does not change." : "Sepet, belgeler, ürün tabloları ve aramada <b>" + esc(v) + "</b> yazan her yerde bu ad görünür. Kayıtlı veriler değişmez."; } },
    fiyatPB: { baslik: "FİYAT LİSTESİ PARA BİRİMİ", pb: true, aciklama: function(){ return Dil.en() ? "Price labels (€ / EURO) in the price list, cart and documents are shown in this currency. Only the label and exchange rate change; saved prices are not converted." : "Fiyat listesi, sepet ve belgelerdeki fiyat etiketleri (€ / EURO) bu para birimiyle görünür. Sadece etiket ve kur değişir; kayıtlı fiyatlar çevrilmez."; } },
    yerelPB: { baslik: "YEREL PARA BİRİMİ", pb: true, aciklama: function(){ return Dil.en() ? "The invoice total and local amounts (₺ / TL) are shown in this currency. The exchange rate is fetched from the price list currency to this one." : "Fatura toplamı ve yerel tutarlar (₺ / TL) bu para birimiyle görünür. Kur, fiyat listesi para biriminden buna göre çekilir."; } },
    dil: { baslik: "UYGULAMA DİLİ", secim: "dil", aciklama: function(){ return Dil.en()
      ? "Menus, buttons, titles and messages are shown in this language. Customer names, product names and saved notes are <b>not translated</b>."
      : "Menüler, düğmeler, başlıklar ve uyarılar bu dilde görünür. Müşteri adları, ürün adları ve kayıtlı notlar <b>çevrilmez</b>."; } },
    belgeDil: { baslik: "BELGE DİLİ (VARSAYILAN)", secim: "dil", aciklama: function(){ return Dil.en()
      ? "Quotations, orders, proformas, samples and their e-mail subject/text are prepared in this language. On the Send screen it can be changed per customer (TR | EN); the choice is remembered for that customer."
      : "Teklif, sipariş, proforma, numune belgeleri ile mail konusu/metni bu dilde hazırlanır. Gönder ekranında müşteri başına değiştirilebilir (TR | EN); seçim o müşteri için hatırlanır."; } },
    logo: { baslik: "LOGO", aciklama: function(){ return Dil.en() ? "Shown at the top of PDF documents. Choose a small, wide image; it is reduced to at most 600×200 pixels." : "PDF belgelerinin üstünde görünür. Küçük ve yatay bir resim seçin; en fazla 600×200 piksele küçültülür."; } }
  };
  var aktif = null, yeniLogo = null, secilenPB = null;
  function pbMetin(kod){ var p = FirmaAyar.PARA_BIRIMLERI[kod]; return kod + " · " + (p ? p.sem : ""); }
  var DIL_BAYRAK = { tr: "🇹🇷", en: "🇬🇧" };
  // Her dil kendi adıyla yazılır; altına o anki arayüz dilinde karşılığı (Türkçe ↔ English).
  function dilAlt(kod){ return Dil.en() ? (kod === "tr" ? "Turkish" : "") : (kod === "en" ? "İngilizce" : ""); }
  function dilListeCiz(){
    var kutu = $("faPbListe"); kutu.innerHTML = "";
    Object.keys(FirmaAyar.DILLER).forEach(function(kod){
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "radio");
      b.className = "fa-pb-secenek" + (kod === secilenPB ? " fa-pb-secenek--secili" : "");
      b.setAttribute("aria-checked", kod === secilenPB ? "true" : "false");
      b.innerHTML = '<span class="fa-pb-sem">' + DIL_BAYRAK[kod] + '</span><span class="fa-pb-ad">' + esc(FirmaAyar.DILLER[kod]) +
        (dilAlt(kod) ? "<small>" + esc(dilAlt(kod)) + "</small>" : "") + '</span><span class="fa-pb-radyo"></span>';
      b.onclick = function(){ secilenPB = kod; dilListeCiz(); };
      kutu.appendChild(b);
    });
  }
  function pbListeCiz(alan){
    var A = FirmaAyar.hepsi(), diger = alan === "fiyatPB" ? A.yerelPB : A.fiyatPB;
    var kutu = $("faPbListe"); kutu.innerHTML = "";
    Object.keys(FirmaAyar.PARA_BIRIMLERI).forEach(function(kod){
      var p = FirmaAyar.PARA_BIRIMLERI[kod];
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "radio");
      b.className = "fa-pb-secenek" + (kod === secilenPB ? " fa-pb-secenek--secili" : "");
      b.setAttribute("aria-checked", kod === secilenPB ? "true" : "false");
      b.disabled = kod === diger;
      b.innerHTML = '<span class="fa-pb-sem">' + esc(p.sem) + '</span><span class="fa-pb-ad">' + esc(kod) + " · " + esc(Dil.t(p.ad)) +
        (kod === diger ? "<small>Diğer para birimi olarak seçili</small>" : "") + '</span><span class="fa-pb-radyo"></span>';
      b.onclick = function(){ secilenPB = kod; pbListeCiz(alan); };
      kutu.appendChild(b);
    });
  }

  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function $(id){ return document.getElementById(id); }

  function satirlariCiz(){
    var A = FirmaAyar.hepsi();
    $("faDeger-ad").textContent = A.ad;
    $("faDeger-web").textContent = FirmaAyar.webKisa();
    $("faDeger-kod1").textContent = A.kod1;
    $("faDeger-kod2").textContent = A.kod2;
    $("faDeger-fiyatPB").textContent = pbMetin(A.fiyatPB);
    $("faDeger-yerelPB").textContent = pbMetin(A.yerelPB);
    $("faDeger-dil").textContent = FirmaAyar.DILLER[A.dil];
    $("faDeger-belgeDil").textContent = FirmaAyar.DILLER[A.belgeDil] + (Dil.en() ? " · quotation, order, proforma, sample, e-mail" : " · teklif, sipariş, proforma, numune, mail");
    $("faDeger-logo").textContent = FirmaAyar.logoOzelMi() ? "Yüklenen logo" : "Varsayılan logo";
    $("faLogoOnizleme").src = FirmaAyar.logo();
  }

  function pencereAc(alan){
    aktif = alan; yeniLogo = null;
    var A = FirmaAyar.hepsi(), tanim = ALANLAR[alan];
    $("faPencereBaslik").textContent = tanim.baslik;
    var logoMu = alan === "logo", pbMu = !!tanim.pb || !!tanim.secim;
    $("faGirdi").hidden = logoMu || pbMu;
    $("faPbListe").hidden = !pbMu;
    if(pbMu){ secilenPB = A[alan]; if(tanim.secim) dilListeCiz(); else pbListeCiz(alan); }
    $("faLogoAlan").hidden = !logoMu;
    if(logoMu){
      $("faLogoBuyuk").src = FirmaAyar.logo();
    }else if(!pbMu){
      $("faGirdi").value = alan === "web" ? FirmaAyar.webKisa() : A[alan];
      $("faGirdi").placeholder = alan === "web" ? FirmaAyar.VARSAYILAN.web.replace(/^https?:\/\//, "") : FirmaAyar.VARSAYILAN[alan];
    }
    $("faAciklama").innerHTML = tanim.aciklama(alan === "web" ? "" : FirmaAyar.VARSAYILAN[alan]);
    $("faPerde").hidden = false;
    if(!logoMu && !pbMu) setTimeout(function(){ $("faGirdi").focus(); }, 50);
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
    }else if(ALANLAR[alan].pb || ALANLAR[alan].secim){
      deger = secilenPB;
    }else{
      deger = $("faGirdi").value.trim();
    }
    var btn = $("faKaydet"); btn.disabled = true;
    var dilDegisti = alan === "dil" && deger !== FirmaAyar.dil();
    FirmaAyar.kaydet(alan, deger).then(function(){
      btn.disabled = false;
      if(dilDegisti){ location.reload(); return; } // yeni dil tüm sayfaya baştan uygulansın
      satirlariCiz(); pencereKapat();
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
