/*
  calc-render.js — TKP.30.12.26-10:54.1983
  ====================================
  04.10.2026 (Abdullah'ın isteğiyle, İKİNCİ büyük değişiklik) — bu sayfanın
  KENDİ hesaplama kopyası (eski hesaplaVeGoster/kur seçimi/geçmiş alım
  ipucu/bedelsiz-özel fiyat/sepete ekle mantığı, ~230 satır) tamamen
  kaldırıldı. Artık TEK görevi: arama kutusu + sonuç listesi + "işlemi
  iptal et" onayı. Hesaplamanın kendisi cart.html ile PAYLAŞILAN
  hesapla-popup.js'in #hpOverlay popup'ında yapılıyor (bkz. calc.html).

  Bu sayfada müşteri/CustomerData/ReportsData/MusteriSeridi YOK — hiç
  yüklenmiyor bile (bkz. calc.html script listesi) — "hesapla" izni olan
  bir çalışan bu sayfada müşteriyle ilgili hiçbir şey göremez.
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function aramaSonuclariniCiz(){
  try{
    var q = document.getElementById("searchInput").value;
    var liste = document.getElementById("sonucListesi");
    var alan = document.getElementById("aramaSonucAlani");
    var bos = document.getElementById("bosMesaj");

    if(q.trim().length === 0){
      liste.innerHTML = "";
      alan.hidden = true;
      bos.hidden = true;
      return;
    }

    var sonuclar = ProductData.ara(q).slice(0, 15);
    if(sonuclar.length === 0){
      liste.innerHTML = "";
      alan.hidden = true;
      bos.hidden = false;
      return;
    }
    bos.hidden = true;
    alan.hidden = false;

    // Ürün hücresine dokununca WEICON sayfası açılır — cart.html'in Ürün
    // Bul'uyla BİREBİR AYNI davranış (bkz. urun-arama.js uaSonuclariCiz).
    // ESKİ / YENİ LİSTE (30.12.2026, Abdullah onayı) — urun-arama.js ile aynı eski fiyat sütunu.
    var lkVar = !!(ProductData.karsilastirmaVarMi && ProductData.karsilastirmaVarMi());
    var islemTh = alan.querySelector("th.col-islem");
    if(islemTh){
      islemTh.classList.toggle("lk-th", lkVar);
      islemTh.classList.toggle("lk-th--sec", lkVar);
      islemTh.innerHTML = lkVar ? ProductData.listeBaslikHtml("İŞLEM") : "İŞLEM";
    }
    liste.innerHTML = sonuclar.map(function(s){
      var idx = s.idx;
      var bilgi = ProductData.urunBilgisi(s.item);
      return "<tr>"
        + "<td class='product-cell product-cell--tikla' data-idx='" + idx + "' title='dokununca Web / Katalog / TDS seçenekleri açılır'>"
        + "<div class='tablo-kod'><span class='kod-blok kod-blok--b'><span class='kod-harf'>B</span> " + htmlEsc(bilgi.berta||"-") + "</span><span class='kod-ayrac' aria-hidden='true'></span><span class='kod-blok kod-blok--a'><span class='kod-harf'>A</span> " + htmlEsc(bilgi.abas||"-") + "</span></div>"
        + "<div class='urun-adi'>" + htmlEsc(bilgi.ad) + "</div>"
        + "</td>"
        + "<td class='urun-islem-hucre'><div class='urun-islem-grup" + (lkVar ? " lk-grup" : "") + "'>"
        + (lkVar ? ProductData.listeEskiFiyatHtml(bilgi) : "")
        + "<span class='urun-fiyat-yazi'>" + bilgi.fiyat.toFixed(2) + (" " + PB_FS() + "</span>")
        + "<button class='btn-add' data-idx='" + idx + "'>SEÇ</button>"
        + "</div></td>"
        + "</tr>";
    }).join("");

    liste.querySelectorAll(".product-cell--tikla").forEach(function(td, i){
      td.onclick = function(){
        var bilgi = ProductData.urunBilgisi(sonuclar[i].item);
        // 07.12.2026 (Abdullah onayı): Web / Katalog / TDS seçenek penceresi (urun-secenek.js)
        if(typeof UrunSecenek !== "undefined" && UrunSecenek.ac(bilgi)) return;
        var aramaKodu = bilgi.abas || bilgi.berta || bilgi.ad;
        window.open((typeof FirmaAyar!=='undefined'?FirmaAyar.webAra(aramaKodu):'https://www.weicon.com.tr/search?search='+encodeURIComponent(aramaKodu)), "_blank");
      };
    });
    liste.querySelectorAll(".btn-add").forEach(function(btn, i){
      btn.onclick = function(){
        var bilgi = ProductData.urunBilgisi(sonuclar[i].item);
        HesaplaPopup.ac({ad:bilgi.ad, berta:bilgi.berta, abas:bilgi.abas, fiyat:bilgi.fiyat}, null);
        document.getElementById("searchInput").value = "";
        liste.innerHTML = "";
        alan.hidden = true;
      };
    });
  }catch(e){ hataGoster("Arama sonuçları çizilemedi: " + e.message); }
}

function herSeyiSifirlaVeGit(hedefUrl){
  try{ localStorage.setItem("weiconv2_sepet", "[]"); }catch(e){}
  try{ localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now())); }catch(e){}
  try{ localStorage.removeItem("weiconv2_sepet_kur_override"); }catch(e){}
  window.location.href = hedefUrl;
}
var iptalOnayHedefUrl = null;
function iptalOnayGoster(hedefUrl){
  iptalOnayHedefUrl = hedefUrl;
  document.getElementById("iptalOnayOverlay").hidden = false;
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  document.getElementById("searchInput").addEventListener("input", aramaSonuclariniCiz);

  // "Listeye Ekle" tamamlanınca (04.10.2026): bu sayfa bağımsız/müşterisiz
  // bir hızlı hesaplama aracı olduğu için, eklenen ürünü görüp devam etmek
  // isteyip istemediği sorulur — evetse paylaşılan sepete (cart.html)
  // gidilir (eskiden calc-render.js'in kendi sepeteEkleyiTamamla'sı bunu
  // yapıyordu, artık ortak hesapla-popup.js tamamlayıp bu kancayı çağırıyor).
  HesaplaPopup.onEklendi(function(){
    if(confirm("✓ Listeye eklendi. Sepete gidip devam etmek ister misin?")){
      window.location.href = "cart.html";
    }
  });

  // Sepet sızıntısı düzeltmesi (22.09.2026'dan beri korunan davranış):
  // Hesaplama sayfasından Geri, Ana Sayfa veya Kapat ile ayrılınca sepet
  // SESSİZCE (sormadan) sıfırlanır — bir sonraki kullanımda eski ürünler
  // "hayalet" olarak kalmasın diye.
  function sepetiSessizceTemizle(){
    try{ localStorage.setItem("weiconv2_sepet", "[]"); }catch(e){}
    try{ localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now())); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_kur_override"); }catch(e){}
  }
  var geriLink = document.querySelector(".nav-btn--geri");
  if(geriLink) geriLink.addEventListener("click", sepetiSessizceTemizle);
  var anaLink = document.querySelector(".nav-btn--ana");
  if(anaLink) anaLink.addEventListener("click", sepetiSessizceTemizle);

  document.getElementById("btnIptalOnayEvet").onclick = function(){
    var hedef = iptalOnayHedefUrl || "home.html";
    document.getElementById("iptalOnayOverlay").hidden = true;
    herSeyiSifirlaVeGit(hedef);
  };
  document.getElementById("btnIptalOnayVazgec").onclick = function(){
    document.getElementById("iptalOnayOverlay").hidden = true;
    iptalOnayHedefUrl = null;
  };
});
