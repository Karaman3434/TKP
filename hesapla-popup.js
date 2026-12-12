/*
  hesapla-popup.js — TKP.12.12.26-20:14.1850
  =======================================
  GÜNCELLENDİ (02.11.2026, Abdullah onayı — mockup onaylandı: "Ok tmm
  kodlayalım"): cart.html'de alttaki "Kapat" ve "SEPETE EKLE" butonları
  kalktı; SEPETE EKLE ürün adı satırına, sepetteki ürün sayısını gösteren
  kırmızı sayaçla (#hpSepetSayac) taşındı. Bu dosya calc.html ile ORTAK
  olduğu için hepsi opt-in/korumalı: (1) #hpBtnKapat yoksa (cart.html)
  bağlanmaz — calc.html'de eskisi gibi çalışır; (2) buton etiketi
  .hp-btn-etiket span'ı varsa SADECE onu yazar (sayaç silinmesin), yoksa
  eskisi gibi tüm metni; (3) #hpSepetSayac yoksa sayaç hiç çalışmaz;
  (4) popup dışına dokununca kapanma SADECE #hpOverlay'de
  data-disari-dokun-kapat varsa (cart.html) açık.
  Birleşik Sayfa (cart.html) için Hızlı Hesapla'nın POPUP hâli — 02.10.2026,
  Abdullah'ın isteğiyle: "ürünün üzerine tıkladığımda popup gibi hesaplama
  sayfası açılır... birebir herşeyiyle hesapla sayfası olacak". Hesaplama
  mantığı (CartData.hesapla), alanlar, turuncu/toplam kutuları, kur seçimi,
  geçmiş alım ipucu ve bedelsiz/özel fiyat akışı calc-render.js'ten BİREBİR
  taşındı — tek fark: sayfa değiştirmek yerine #hpOverlay'i açıp kapatıyor,
  "Listeye Ekle" sonrası cart-render.js'teki sayfayiCiz()'i çağırıp aynı
  sayfada kalıyor (navigasyon YOK).

  04.10.2026 (Abdullah'ın isteğiyle, İKİNCİ büyük değişiklik) — artık BU
  DOSYA tek/ortak hesaplama bileşeni: calc.html (bağımsız, müşterisiz Hızlı
  Hesapla, "hesapla" izni) da AYNI #hpOverlay popup'ını ve BU dosyayı
  kullanıyor — calc-render.js'teki eski ayrı hesaplama kopyası tamamen
  kaldırıldı. İki sayfa hâlâ AYRI dosya/izin (calc.html="hesapla",
  cart.html="sepet") — sadece hesaplama ARACI ortak, sayfa/izin sınırı
  değişmedi. calc.html'de müşteri bağlamı HİÇBİR ZAMAN yok (o sayfa her
  zaman CustomerData seçimini temizleyerek açılıyor) — bu yüzden
  gecmisAlimIpucunuGuncelle() calc.html'de her zaman gizli kalır.

  "onEklendi" kancası (04.10.2026): "Listeye Ekle" tamamlandıktan sonra
  sayfaya özel bir davranış gerekebilir — cart.html bunu KULLANMIYOR
  (sayfayiCiz() zaten popup'ı kapatıp aynı sayfada tabloyu tazeliyor);
  calc.html kendi küçük betiğinde HesaplaPopup.onEklendi(fn) ile "sepete
  gidip devam etmek ister misin?" sorusunu bağlıyor.

  NOT: hataGoster / tarihiGuncelle / htmlEsc burada tanımlanmaz — hem
  cart-render.js hem de calc-render.js kendi sayfalarında bunları global
  olarak sağlıyor. sayfayiCiz() sadece cart-render.js'te tanımlı (typeof
  kontrolüyle çağrılıyor, calc.html'de no-op).
*/

var HesaplaPopup = (function(){

  // DÜZELTME (12.10.2026) — geçmiş alım ipucu artık sipariş dışında teklif/
  // proforma/numune de gösterebildiği için, hangi tür olduğunu kısaca
  // belirtmek için (TIP_ETIKET_BELGE ile aynı sözcükler, kısaltılmış).
  var TIP_ETIKET_KISA = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)

  var seciliUrunBilgi = null;   // {ad, berta, abas, fiyat(=listeFiyat)}
  var duzenlenenIdx = null;     // null = yeni ürün, dolu = sepetteki idx düzenleniyor
  var kurOverride = null;       // sadece bu hesaplama için geçici kur
  var gecmisAlimKayitlari = null;
  var bekleyenListeyeEkleIskonto100 = false;
  var onEklendiCallback = null; // calc.html gibi sayfaların "Listeye Ekle" sonrası kanca bağlaması için

  function onEklendi(fn){
    onEklendiCallback = (typeof fn === "function") ? fn : null;
  }

  function dipFiyatiOner(){
    var liste = parseFloat(document.getElementById("hpListeFiyat").value)||0;
    document.getElementById("hpDipFiyat").value = CartData.dipFiyatOner(liste);
  }

  function kurDegeriniGoster(){
    var kur = (kurOverride!=null) ? kurOverride : (typeof aktifKuruOku==="function" ? aktifKuruOku() : CartData.kurOku());
    document.getElementById("hpKurDeger").textContent = CartData.fmt(kur) + (kurOverride!=null ? " ✏️" : "");
    // 08.11.2026: cart.html'de kur satırı sayfanın en üstüne taşındı — ipucu
    // yazısı pencere açıkken "değiştirmek için", kapalıyken "günün kurları için".
    var mini = document.getElementById("hpKurPopupDeger");
    if(mini) mini.textContent = CartData.fmt(kur) + (kurOverride!=null ? " ✏️" : "");
    var ipucu = document.getElementById("hpKurIpucu");
    if(ipucu) ipucu.textContent = hpPencereAcikMi() ? "— değiştirmek için dokun" : "— günün kurları için dokun";
  }

  // 08.11.2026 (Abdullah onayı): kutu içi yazılar %25 büyüdü, kutu boyu SABİT.
  // Çok büyük tutarlar (örn. 1.081.513,44 TL) taşmasın diye: yazı kutuya
  // sığmıyorsa 0.5px adımlarla küçültülür (taban 12px); sığıyorsa CSS'teki
  // büyük boyut aynen kalır. Pencere görünür değilken ölçülemez → atlanır.
  function degerleriSigdir(){
    try{
      if(!hpPencereAcikMi()) return;
      // 04.12.2026: CSS'teki boyutlar !important olduğundan satır içi boyut da !important yazılır
      // (yoksa küçültme hiç uygulanmaz ve "EURO / TL" kesilirdi).
      function boyutYaz(el, px, birimler, oran){
        el.style.setProperty("font-size", px + "px", "important");
        if(oran) for(var j=0;j<birimler.length;j++) birimler[j].style.fontSize = (px*oran) + "px";
      }
      function sigdir(id){
        var el = document.getElementById(id);
        if(!el) return null;
        var birimler = el.querySelectorAll(".hc-turuncu-birim");
        el.style.removeProperty("font-size");
        for(var i=0;i<birimler.length;i++) birimler[i].style.fontSize = "";
        var boyut = parseFloat(getComputedStyle(el).fontSize) || 20;
        var birimBoyut = birimler.length ? parseFloat(getComputedStyle(birimler[0]).fontSize) : 0;
        var oran = birimBoyut && boyut ? (birimBoyut / boyut) : 0;
        var guvenlik = 60;
        while(el.scrollWidth > el.clientWidth + 0.5 && boyut > 12 && guvenlik-- > 0){
          boyut -= 0.5;
          boyutYaz(el, boyut, birimler, oran);
        }
        return {el:el, boyut:boyut, birimler:birimler, oran:oran};
      }
      ["hpIskontoluFiyat","hpTlBirimFiyat","hpPrimTL","hpPrimYuzde"].forEach(sigdir);
      // Liste / Adet / Toplam / Fatura rakamları HER ZAMAN aynı boyda kalsın: en dar olana göre ortak boy
      var sepetMi = !!document.querySelector(".hesapla-kutu--sepet");
      var grup = (sepetMi ? ["hpListeFiyat","hpAdet","hpToplamEuro","hpFaturaToplam"] : ["hpToplamEuro","hpFaturaToplam"]).map(sigdir).filter(Boolean);
      if(sepetMi && grup.length){
        var ortak = Math.min.apply(null, grup.map(function(g){ return g.boyut; }));
        grup.forEach(function(g){
          if(g.boyut !== ortak || g.el.style.getPropertyValue("font-size")) boyutYaz(g.el, ortak, g.birimler, g.oran);
        });
      }
    }catch(e){}
  }

  function hpPencereAcikMi(){
    var ov = document.getElementById("hpOverlay");
    return !!(ov && !ov.hidden);
  }

  function gecmisAlimIpucunuGuncelle(bilgi){
    var kutu = document.getElementById("hpGecmisAlimIpucu");
    gecmisAlimKayitlari = null;
    try{
      if(typeof CustomerData === "undefined" || typeof ReportsData === "undefined"){ kutu.hidden = true; return; }
      var musteri = CustomerData.seciliyiOku();
      if(!musteri){ kutu.hidden = true; return; }
      var kayitlar = ReportsData.musteriUrunGecmisiKodaGore(musteri.ad, musteri.id, bilgi.berta, bilgi.abas);
      if(!kayitlar.length){ kutu.hidden = true; return; }
      gecmisAlimKayitlari = kayitlar;
      var son = kayitlar[0];
      // DÜZELTME (12.10.2026) — artık sipariş dışında teklif/proforma/numune
      // kayıtları da gelebildiği için, ipucunda hangi tür olduğu da
      // gösteriliyor (sipariş değilse "kesinleşmiş satış" ile karıştırılmasın).
      var sonTipEtiket = TIP_ETIKET_KISA[son.tip] || "";
      kutu.innerHTML = "🕓 Bu müşteriye en son: <b>" + (son.tarih||"-") + (sonTipEtiket ? " (" + sonTipEtiket + ")" : "") + " · %" + CartData.fmt(son.iskonto) + " isk. · " + CartData.fmt(son.netFiyat) + (" " + PB_FK() + " net · ") + CartData.fmt(son.adet) + " adet</b>"
        + (kayitlar.length > 1 ? " — diğer kayıtlar için dokun" : "");
      kutu.hidden = false;
      otomatikKucultSatira(kutu);
    }catch(e){ kutu.hidden = true; }
  }

  // OTOMATİK KÜÇÜLTME (12.10.2026, Abdullah onayı — mockup üzerinden):
  // geçmiş alım ipucu metni %20 büyütüldü ama TEK SATIRDA kalması
  // gerekiyor (taşmasın/2. satıra düşmesin) — metin kutuya sığmazsa
  // yazı kademeli küçülüyor (aynı teknik send-render.js'te kullanılıyor).
  function otomatikKucultSatira(el){
    try{
      var boyut = 13.2;
      el.style.fontSize = boyut + "px";
      while(el.scrollWidth > el.clientWidth + 1 && boyut > 9){
        boyut -= 0.2;
        el.style.fontSize = boyut + "px";
      }
    }catch(e){}
  }

  function hesaplaVeGoster(){
    try{
      var listeFiyat = parseFloat(document.getElementById("hpListeFiyat").value)||0;
      var urun = {
        listeFiyat: listeFiyat,
        dipFiyat: parseFloat(document.getElementById("hpDipFiyat").value)||0,
        iskonto: parseFloat(document.getElementById("hpIskonto").value)||0,
        adet: parseFloat(document.getElementById("hpAdet").value)||1
      };
      var kur = (kurOverride!=null) ? kurOverride : (typeof aktifKuruOku==="function" ? aktifKuruOku() : CartData.kurOku());
      var kdv = CartData.kdvOku();
      var h = CartData.hesapla(urun, kur, kdv);

      document.getElementById("hpIskontoluFiyat").innerHTML = CartData.fmt(h.iskontoluFiyat) + ("<span class='hc-turuncu-birim'>" + PB_FY() + "</span>");
      document.getElementById("hpTlBirimFiyat").innerHTML = CartData.fmt(h.tlBirimFiyat) + ("<span class='hc-turuncu-birim'> " + PB_YY() + "</span>");
      document.getElementById("hpToplamEuro").textContent = CartData.fmt(h.toplamEuro) + (" " + PB_FY());
      document.getElementById("hpFaturaToplam").textContent = CartData.fmt(h.faturaToplam) + (" " + PB_YY());
      var kur2 = kur||0;
      var primTL = h.mudurPrim*kur2;
      var primKutu = document.getElementById("hpPrimTL");
      // 08.11.2026 (Abdullah onayı): cart.html'de prim paneli ORAN / TUTAR diye
      // iki ayrı, ortalı kutu (#hpPrimYuzde + #hpPrimTL). calc.html'de bu
      // iki sayfada da var.
      var primYuzdeEl = document.getElementById("hpPrimYuzde");
      var primPanel = document.getElementById("hpPrimKutu");
      if(primPanel) primPanel.classList.remove("hp-prim--tek");
      if(h.mudurPrim===0 && urun.iskonto>60){
        primKutu.innerHTML = "ÖZEL FİYAT";
        if(primPanel) primPanel.classList.add("hp-prim--tek");
      } else if(h.mudurPrim<0){
        primKutu.innerHTML = "Yok";
        if(primPanel) primPanel.classList.add("hp-prim--tek");
      } else {
        // 04.10.2026: prim TL'nin yanında satış üzerinden prim yüzdesi
        // (Prim TL ÷ Fatura Toplam × 100). 08.11.2026: cart.html ve calc.html'de
        // ORAN / TUTAR ayrı, ortalı iki kutu (#hpPrimYuzde + #hpPrimTL).
        var primYuzde = h.faturaToplam > 0 ? (primTL / h.faturaToplam * 100) : 0;
        if(primYuzdeEl) primYuzdeEl.textContent = "% " + CartData.fmt(primYuzde);
        primKutu.textContent = CartData.fmt(primTL) + " TL";
      }

      // 04.10.2026 (Abdullah'ın isteğiyle): bu popup'ta ayrı bir "hesapla"
      // butonu yok — hesaplama her girişte otomatik/canlı çalışıyor. Bu
      // yüzden Listeye Ekle butonu geçerli bir sonuç olup olmamasına göre
      // turuncu ("bekliyor") / yeşil ("hazır") arasında geçiş yapıyor.
      // ETİKET SADELEŞTİRME (26.10.2026, Abdullah onayı — SEÇ butonunun
      // kaldırılmasıyla birlikte): "LİSTEYE EKLE" → "SEPETE EKLE" — bu
      // popup cart.html'de de calc.html'de de AYNI sepete (CartData) ekliyor,
      // metin bunu daha açık yansıtıyor. Renk/boyut/geçiş mantığı AYNEN kaldı.
      var listeyeEkleBtn = document.getElementById("hpBtnListeyeEkle");
      var sonucHazirMi = listeFiyat > 0 && urun.adet > 0;
      if(sonucHazirMi){
        listeyeEkleBtn.className = "hc-listeye-ekle-buton hc-listeye-ekle-buton--hazir";
        butonEtiketiYaz(listeyeEkleBtn, "✓ SEPETE EKLE");
      } else {
        listeyeEkleBtn.className = "hc-listeye-ekle-buton hc-listeye-ekle-buton--bekliyor";
        butonEtiketiYaz(listeyeEkleBtn, "➕ SEPETE EKLE");
      }
      kurDegeriniGoster();
      degerleriSigdir();
    }catch(e){ hataGoster("Hesaplama yapılamadı: " + e.message); }
  }

  // Buton etiketini yazar. cart.html'deki butonda etiket ayrı bir
  // .hp-btn-etiket span'ında (yanında sayaç span'ı var — textContent ile
  // tüm butonu yazmak sayacı SİLERDİ); calc.html'deki butonda span yok,
  // eskisi gibi düz metin.
  function butonEtiketiYaz(btn, metin){
    var etiket = btn.querySelector(".hp-btn-etiket");
    // data-sabit: cart.html'in sepet düğmesinde yazı hep "SEPETE EKLE" kalır
    // (renk bekliyor/hazır sınıfıyla değişir) — 08.11.2026.
    if(etiket && etiket.hasAttribute("data-sabit")) return;
    if(etiket) etiket.textContent = metin;
    else btn.textContent = metin;
  }

  // Sepetteki ürün SATIRI sayısını sayaca yazar (0 iken gizli). Sayaç
  // elemanı yoksa (calc.html) hiçbir şey yapmaz.
  function sepetSayaciniGuncelle(){
    try{
      var sayac = document.getElementById("hpSepetSayac");
      if(!sayac) return;
      var n = (typeof CartData !== "undefined" && CartData.liste) ? CartData.liste().length : 0;
      sayac.textContent = n;
      sayac.hidden = !(n > 0);
    }catch(e){}
  }

  function htmlKacisi(t){
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ÜRÜN RESMİ (04.12.2026, Abdullah onayı; 10.12.2026'dan beri yalnız doğrulanmış web resmi): #hpUrunResim yalnız
  // cart.html'de var. Ürün seçilir seçilmez resmi gösterilir; yeni ürün açılınca yerini ona bırakır (önceki ürünün resmi KALMAZ).
  var resimSirasi = 0;
  function katalogSayfasi(bilgi){
    try{
      if(typeof izinVarMi === "function" && !izinVarMi("sepetKatalogAc")) return 0;
      if(typeof KatalogData === "undefined" || !KatalogData.hazirMi()) return 0;
      var e = KatalogData.eslestir({ad: bilgi.ad, abas: bilgi.abas, berta: bilgi.berta});
      return (e && e.sayfalar && e.sayfalar.length) ? e.sayfalar[0] : 0;
    }catch(err){ return 0; }
  }
  function urunResminiGoster(bilgi){
    var kap = document.getElementById("hpUrunResim");
    if(!kap) return;
    var img = document.getElementById("hpUrunResimImg");
    var kat = document.getElementById("hpUrunResimKat");
    var bos = document.getElementById("hpUrunResimBos");
    var sira = ++resimSirasi;
    function durum(resim, mesaj){
      if(sira !== resimSirasi) return;
      kap.hidden = false;
      if(resim){
        img.src = resim.url; img.hidden = false; bos.hidden = true;
        img.onerror = function(){ if(sira === resimSirasi) durum(null, "Doğrulanmış ürün resmi yok"); };
        // Resme (veya 📖 tuşuna) dokununca ürünün katalog sayfası açılır — sayfa ürünün tanımını/özelliklerini anlatır
        var katAc = function(ev){
          if(ev){ ev.preventDefault(); ev.stopPropagation(); }
          try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(e){}
          if(typeof KatalogGoruntuleyici !== "undefined") KatalogGoruntuleyici.ac({ad: bilgi.ad, abas: bilgi.abas, berta: bilgi.berta});
        };
        var sayfa = katalogSayfasi(bilgi);
        kat.hidden = !sayfa; kat.onclick = sayfa ? katAc : null;
        document.getElementById("hpUrunResimSayfa").textContent = sayfa || "";
        if(sayfa){ kap.onclick = katAc; kap.classList.add("hp-urun-resim--tik"); }
        else { kap.onclick = null; kap.classList.remove("hp-urun-resim--tik"); }
      } else {
        img.removeAttribute("src"); img.hidden = true; kat.hidden = true; kat.onclick = null;
        kap.onclick = null; kap.classList.remove("hp-urun-resim--tik");
        bos.textContent = mesaj || ""; bos.hidden = !mesaj;
      }
    }
    // Önceki ürünün resmi hemen kalksın (yeni gelene kadar boş alan)
    durum(null, "");
    try{
      // 10.12.2026: katalog PDF'inden kesilen resim BAŞKA ürünü gösterebiliyordu (10057191 → 1K Primer G).
      // Artık yalnız ürün numarasıyla doğrulanmış web resmi (UrunSecenek.resimBul) gösterilir.
      if(typeof UrunSecenek === "undefined" || !UrunSecenek.resimBul){ kap.hidden = true; return; }
      UrunSecenek.resimBul(bilgi).then(function(r){
        durum(r, r ? "" : "Doğrulanmış ürün resmi yok");
      }).catch(function(){ durum(null, "Ürün resmi yüklenemedi"); });
    }catch(e){ kap.hidden = true; }
  }

  // urun: {ad, berta, abas, fiyat}  (yeni) veya sepetteki tam ürün nesnesi (düzenleme)
  // duzenleIdx: null = yeni ürün olarak eklenecek, dolu = bu idx güncellenecek
  function ac(urun, duzenleIdx){
    try{
      duzenlenenIdx = (duzenleIdx===undefined) ? null : duzenleIdx;
      kurOverride = null;
      seciliUrunBilgi = {ad:urun.ad, berta:urun.berta, abas:urun.abas, ekstra:!!urun.ekstra};

      document.getElementById("hpUrunAd").textContent = urun.ad;
      // Berta/Abas kodları kendi renginde (ürün tablosundaki gibi — renkler cart-style.css'te,
      // yalnız cart.html penceresinde; calc.html'de span'lar renksiz kalır) — 04.12.2026
      var kodParcalari = [];
      if(urun.berta) kodParcalari.push((typeof FirmaAyar!=='undefined'?FirmaAyar.kod1Baslik():'Berta') + ": <span class='hp-kod-b'>" + htmlKacisi(urun.berta) + "</span>");
      if(urun.abas) kodParcalari.push((typeof FirmaAyar!=='undefined'?FirmaAyar.kod2Baslik():'Abas') + ": <span class='hp-kod-a'>" + htmlKacisi(urun.abas) + "</span>");
      document.getElementById("hpUrunKod").innerHTML = kodParcalari.join("   │   ");

      var listeFiyat = (duzenlenenIdx !== null) ? (urun.listeFiyat||0) : (urun.fiyat||0);
      document.getElementById("hpListeFiyat").value = listeFiyat;
      if(duzenlenenIdx !== null && urun.dipFiyat){
        document.getElementById("hpDipFiyat").value = urun.dipFiyat;
      } else {
        dipFiyatiOner();
      }
      document.getElementById("hpIskonto").value = (duzenlenenIdx !== null) ? (urun.iskonto||0) : 0;
      document.getElementById("hpAdet").value = (duzenlenenIdx !== null) ? (urun.adet||1) : 1;

      gecmisAlimIpucunuGuncelle(seciliUrunBilgi);
      hesaplaVeGoster();
      sepetSayaciniGuncelle();
      urunResminiGoster(seciliUrunBilgi);
      document.getElementById("hpOverlay").hidden = false;
      try{ kurDegeriniGoster(); }catch(e){}
      degerleriSigdir();
    }catch(e){ hataGoster("Hesaplama penceresi açılamadı: " + e.message); }
  }

  function kapat(){
    document.getElementById("hpOverlay").hidden = true;
    try{ kurDegeriniGoster(); }catch(e){}
  }

  function gecmisAlimTumunuGoster(){
    if(!gecmisAlimKayitlari || !gecmisAlimKayitlari.length) return;
    var html = gecmisAlimKayitlari.map(function(k){
      var tipEtiket = TIP_ETIKET_KISA[k.tip] || "";
      return "<div class='gecmis-alim-satir'>" + (k.tarih||"-") + (tipEtiket ? " (" + tipEtiket + ")" : "") + " · " + CartData.fmt(k.adet) + " adet · %" + CartData.fmt(k.iskonto) + " isk. · " + CartData.fmt(k.netFiyat) + (" " + PB_FK() + " net</div>");
    }).join("");
    document.getElementById("hpGecmisAlimListesi").innerHTML = html;
    document.getElementById("hpGecmisAlimOverlay").hidden = false;
  }

  function listeyeEkleTiklandi(){
    try{
      var iskonto = parseFloat(document.getElementById("hpIskonto").value)||0;
      if(iskonto === 100){
        bekleyenListeyeEkleIskonto100 = true;
        document.getElementById("hpBedelsizOzelFiyatOverlay").hidden = false;
        return;
      }
      listeyeEkleyiTamamla(null);
    }catch(e){ hataGoster("Listeye eklenemedi: " + e.message); }
  }

  function listeyeEkleyiTamamla(ozelEtiket){
    try{
      var ad = seciliUrunBilgi ? seciliUrunBilgi.ad : null;
      if(!ad) return;
      var listeFiyat = parseFloat(document.getElementById("hpListeFiyat").value)||0;
      var dipFiyat = parseFloat(document.getElementById("hpDipFiyat").value)||0;
      var iskonto = parseFloat(document.getElementById("hpIskonto").value)||0;
      var adet = parseFloat(document.getElementById("hpAdet").value)||1;

      if(kurOverride!=null) localStorage.setItem("weiconv2_sepet_kur_override", kurOverride);

      if(duzenlenenIdx !== null){
        CartData.hesaplandiIsaretle(duzenlenenIdx, listeFiyat, dipFiyat, iskonto, adet, ozelEtiket);
      } else {
        var yeniUrun = {
          idx: "manuel_" + Date.now(),
          ad: ad,
          berta: seciliUrunBilgi.berta || "",
          abas: seciliUrunBilgi.abas || "",
          listeFiyat: listeFiyat,
          dipFiyat: dipFiyat,
          iskonto: iskonto,
          adet: adet,
          hesaplandi: true
        };
        if(ozelEtiket) yeniUrun.ozelEtiket = ozelEtiket;
        CartData.ekle(yeniUrun);
      }
      var yeniEklemeMiydi = (duzenlenenIdx === null);
      sepetSayaciniGuncelle();
      kapat();
      if(typeof sayfayiCiz === "function") sayfayiCiz();
      // EKLENDİ (26.10.2026): kancaya artık bunun YENİ bir ekleme mi yoksa
      // sepetteki mevcut bir satırın DÜZENLENMESİ mi olduğu da geçiliyor —
      // calc.html'in mevcut kancası (argümansız tanımlı) bundan etkilenmez,
      // cart.html'in arama kutusunu sadece gerçek "yeni ekleme"de sıfırlayan
      // kancası bunu kullanıyor (bkz. urun-arama.js).
      if(typeof onEklendiCallback === "function") onEklendiCallback(yeniEklemeMiydi);
    }catch(e){ hataGoster("Listeye eklenemedi: " + e.message); }
  }

  document.addEventListener("DOMContentLoaded", function(){
    // cart.html'de alttaki Kapat butonu yok (02.11.2026) — var olduğunda bağla.
    var kapatBtn = document.getElementById("hpBtnKapat");
    if(kapatBtn) kapatBtn.onclick = kapat;
    document.getElementById("hpBtnListeyeEkle").onclick = listeyeEkleTiklandi;
    // ÜRÜN SEÇENEK PENCERESİ (08.12.2026, Abdullah isteği): ürün adına (veya kod satırına) dokununca
    // listelerdeki ortak pencere açılır: 🌐 Web · 📖 Katalog · 📄 TDS (urun-secenek.js).
    // Pencere yüklü değilse ya da hiçbir seçenek izinli değilse eskisi gibi WEİCON web araması açılır.
    // (17.11.2026'dan beri: ad → doğrudan WEİCON web araması.)
    function urunSecenekAc(){
      if(!seciliUrunBilgi || seciliUrunBilgi.ekstra) return;
      if(typeof UrunSecenek !== "undefined" && UrunSecenek.ac(Object.assign({}, seciliUrunBilgi))) return;
      var aramaKodu = seciliUrunBilgi.abas || seciliUrunBilgi.berta || seciliUrunBilgi.ad;
      if(!aramaKodu) return;
      window.open((typeof FirmaAyar!=='undefined'?FirmaAyar.webAra(aramaKodu):'https://www.weicon.com.tr/search?search='+encodeURIComponent(aramaKodu)), "_blank");
    }
    ["hpUrunAd","hpUrunKod"].forEach(function(id){
      var el = document.getElementById(id);
      if(!el) return;
      el.style.cursor = "pointer";
      el.title = "Web · Katalog · TDS seçenekleri için dokunun";
      el.addEventListener("click", urunSecenekAc);
    });
    // 08.11.2026: kur satırı artık sayfada hep görünür — açılışta ve kur
    // Firebase'den/ayarlardan güncellenince değeri yaz.
    try{ kurDegeriniGoster(); }catch(e){}
    window.addEventListener("istakipAuthHazir", function(){ try{ kurDegeriniGoster(); }catch(e){} });
    window.addEventListener("storage", function(ev){ if(ev.key === "weicon_kur"){ try{ kurDegeriniGoster(); }catch(e){} } });

    // Popup DIŞINA (koyu alana) dokununca kapan — SADECE
    // data-disari-dokun-kapat olan overlay'de (cart.html). Basma ve bırakma
    // ikisi de overlay'in kendisinde olmalı: kutunun içinde başlayıp (ör.
    // sayı alanında yazı seçerken) dışarıda biten sürükleme yanlışlıkla
    // kapatmasın.
    var hpOverlayEl = document.getElementById("hpOverlay");
    if(hpOverlayEl && hpOverlayEl.hasAttribute("data-disari-dokun-kapat")){
      var basmaOverlaydeydi = false;
      hpOverlayEl.addEventListener("pointerdown", function(ev){ basmaOverlaydeydi = (ev.target === hpOverlayEl); });
      hpOverlayEl.addEventListener("click", function(ev){
        if(ev.target === hpOverlayEl && basmaOverlaydeydi) kapat();
        basmaOverlaydeydi = false;
      });
    }
    ["hpListeFiyat","hpDipFiyat","hpIskonto","hpAdet"].forEach(function(id){
      document.getElementById(id).addEventListener("input", function(){
        if(id==="hpListeFiyat") dipFiyatiOner();
        hesaplaVeGoster();
      });
    });

    document.getElementById("hpGecmisAlimIpucu").onclick = gecmisAlimTumunuGoster;
    document.getElementById("hpGecmisAlimKapatBtn").onclick = function(){ document.getElementById("hpGecmisAlimOverlay").hidden = true; };

    document.getElementById("hpBtnOzelFiyatSec").onclick = function(){
      document.getElementById("hpBedelsizOzelFiyatOverlay").hidden = true;
      if(bekleyenListeyeEkleIskonto100){ bekleyenListeyeEkleIskonto100 = false; listeyeEkleyiTamamla("ozelfiyat"); }
    };
    document.getElementById("hpBtnBedelsizSec").onclick = function(){
      document.getElementById("hpBedelsizOzelFiyatOverlay").hidden = true;
      if(bekleyenListeyeEkleIskonto100){ bekleyenListeyeEkleIskonto100 = false; listeyeEkleyiTamamla("bedelsiz"); }
    };

    // Bu hesaplamaya özel döviz kuru (kalıcı değil — "Listeye Ekle"ye kadar).
    document.getElementById("hpKurRozetBtn").onkeydown = function(ev){
      if(ev && (ev.key === "Enter" || ev.key === " ")){ ev.preventDefault(); this.click(); }
    };
    // 04.12.2026: Hesapla penceresindeki küçük kur kutusu → aynı seçim ekranı (pencere açıkken).
    var hpKurMiniBtn = document.getElementById("hpKurPopupBtn");
    if(hpKurMiniBtn) hpKurMiniBtn.onclick = function(ev){ if(ev) ev.stopPropagation(); document.getElementById("hpKurRozetBtn").onclick(); };
    document.getElementById("hpKurRozetBtn").onclick = function(){
      // 08.11.2026: cart.html'de satır sayfanın en üstünde. Pencere KAPALIYKEN
      // (bu işleme özel kur anlamsız) günün kurları kartını açar.
      if((this.classList.contains("kur-ust-satir") || this.classList.contains("tp-kur-slot")) && !hpPencereAcikMi()){
        if(typeof KurPanel !== "undefined") KurPanel.ac();
        return;
      }
      var gunlukKur = CartData.kurOku();
      document.getElementById("hpKurGunlukDeger").textContent = CartData.fmt(gunlukKur);
      var manuelAlan = document.getElementById("hpKurManuelAlan");
      manuelAlan.hidden = true;
      document.getElementById("hpKurManuelInput").value = (kurOverride!=null) ? kurOverride : "";
      document.getElementById("hpBtnKurGunluk").className = "kur-secenek-btn" + (kurOverride==null ? " kur-secenek-btn--secili" : "");
      document.getElementById("hpBtnKurManuelAc").className = "kur-secenek-btn" + (kurOverride!=null ? " kur-secenek-btn--secili" : "");
      document.getElementById("hpKurSecimOverlay").hidden = false;
    };
    document.getElementById("hpBtnKurGunluk").onclick = function(){
      kurOverride = null;
      document.getElementById("hpKurSecimOverlay").hidden = true;
      hesaplaVeGoster();
    };
    document.getElementById("hpBtnKurManuelAc").onclick = function(){
      document.getElementById("hpKurManuelAlan").hidden = false;
      document.getElementById("hpKurManuelInput").focus();
    };
    document.getElementById("hpBtnKurManuelKaydet").onclick = function(){
      var deger = parseFloat(document.getElementById("hpKurManuelInput").value);
      if(!deger || deger <= 0){ hataGoster("Geçerli bir kur girin."); return; }
      kurOverride = deger;
      document.getElementById("hpKurSecimOverlay").hidden = true;
      hesaplaVeGoster();
    };
    document.getElementById("hpBtnKurSecimVazgec").onclick = function(){
      document.getElementById("hpKurSecimOverlay").hidden = true;
    };
  });

  return { ac: ac, kapat: kapat, onEklendi: onEklendi };

})();
