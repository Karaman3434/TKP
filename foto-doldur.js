/*
  foto-doldur.js — TKP.28.12.26-10:06.1937
  =====================================
  "📷 Fotoğraf/Ekran Görüntüsünden Doldur" — TEK KAYNAK paylaşılan modül
  (15.10.2026, Abdullah'ın isteğiyle, eski tek-dosyalık v1 uygulamadaki
  "Karttan/Tabeladan Doldur" özelliğinin v2 mimarisinde yeniden kurulmuş
  hâli). Kartvizit/tabela/fatura başlığı fotoğrafını veya WhatsApp/mail'den
  gelen bir ekran görüntüsünü — kamerayla çekerek ya da dosya/galeriden
  seçerek — ai-config.js'teki ISTAKIP_AI_WORKER_URL adresindeki
  Firebase Cloud Function'a gönderir, AI'nin okuduğu alanları JSON olarak
  geri alır ve çağıran sayfaya iletir.

  KULLANIM (her sayfa kendi alan eşlemesini kendisi yapar, bu dosya hiçbir
  sayfaya özel alan adı bilmez):
    FotoDoldur.ac(function(veri){
      // veri = {firmaAdi, sehir, acikAdres, teslimatAdresi, telefon,
      //         eposta, yetkiliIsim, yetkiliGorev, vergiDairesi, vergiNo}
      // (AI bir alanı okuyamadıysa o alan boş string veya tanımsız olur)
      document.getElementById("...").value = veri.firmaAdi || "";
    });

  Seçim penceresi ve iki gizli dosya girişi (kamera / dosya-galeri) ilk
  çağrıda kendi kendine oluşturulur (document.body'ye eklenir) — hiçbir
  sayfanın kendi HTML'ine bu overlay'i elle eklemesi gerekmez. Görsel
  tasarım, uygulamanın zaten kullandığı .overlay/.sheet/.sheet-secenek
  sınıflarını (cari-kart-style.css) aynen kullanır — yeni bir popup
  biçimi İCAT EDİLMEDİ, iPad'de de zaten test edilmiş aynı bileşen.
*/
var FotoDoldur = (function(){

  var overlayHazirMi = false;
  var aktifDolduFn = null;

  function elOlustur(){
    if(overlayHazirMi) return;
    var sarmal = document.createElement("div");
    sarmal.innerHTML =
      // 28.12.2026 (Abdullah'ın bildirdiği hata): Cari Düzenle paneli (z-index 1900) bu pencerenin ÜSTÜNDE kalıyordu —
      // seçim, "okunuyor" ve hata mesajları görünmüyordu. Artık her panelin üstünde, ekranın tamamında açılır.
      "<div class='overlay' id='fdSecOverlay' style='z-index:100050;top:0;align-items:center;padding:12px;box-sizing:border-box' hidden>" +
        "<div class='sheet' style='border-radius:16px;max-width:520px'>" +
          "<div class='sheet-baslik' id='fdSecBaslik'>Nasıl doldurmak istersiniz?</div>" +
          "<div class='sheet-alt'>Kartvizit, tabela, fatura başlığı veya WhatsApp/mail'den gelen ekran görüntüsü — sistem bilgileri okuyup ilgili alanlara otomatik dağıtır, kaydetmeden önce kontrol edersiniz.</div>" +
          "<button class='sheet-secenek' type='button' id='fdBtnKamera'><span class='ikon'>📷</span>Kamera ile Çek</button>" +
          "<button class='sheet-secenek' type='button' id='fdBtnDosya'><span class='ikon'>📁</span>Dosya / Galeriden Yükle</button>" +
          "<button class='sheet-secenek sheet-secenek--vazgec' type='button' id='fdBtnVazgec'>Vazgeç</button>" +
        "</div>" +
      "</div>" +
      "<input type='file' accept='image/*' capture='environment' id='fdInputKamera' style='display:none;'>" +
      "<input type='file' accept='image/*' id='fdInputDosya' style='display:none;'>";
    while(sarmal.firstChild) document.body.appendChild(sarmal.firstChild);

    document.getElementById("fdBtnKamera").onclick = function(){ document.getElementById("fdInputKamera").click(); };
    document.getElementById("fdBtnDosya").onclick = function(){ document.getElementById("fdInputDosya").click(); };
    document.getElementById("fdBtnVazgec").onclick = kapatOverlay;
    document.getElementById("fdInputKamera").onchange = function(){ dosyaSecildi(this); };
    document.getElementById("fdInputDosya").onchange = function(){ dosyaSecildi(this); };
    overlayHazirMi = true;
  }

  function kapatOverlay(){
    sayacDurdur();
    document.getElementById("fdSecOverlay").hidden = true;
  }

  function dosyaSecildi(inputEl){
    var dosya = inputEl.files && inputEl.files[0];
    inputEl.value = "";
    if(!dosya) return;

    document.getElementById("fdBtnKamera").style.display = "none";
    document.getElementById("fdBtnDosya").style.display = "none";
    document.getElementById("fdSecBaslik").textContent = "⏳ Fotoğraf okunuyor...";
    sayacBaslat();

    // HATA DÜZELTME (20.10.2026, Abdullah'ın bildirdiği hata — "AI
    // servisinden geçerli bir yanıt alınamadı"): iPhone'da "Kamera ile Çek"
    // veya galeriden HEIC formatlı bir fotoğraf seçilince, eskiden dosya
    // OLDUĞU GİBİ (image/heic MIME tipiyle) sunucuya gidiyordu — OpenAI'nin
    // görsel API'si HEIC'i desteklemiyor, bu yüzden arka uç OpenAI'den
    // 400 benzeri bir hata alıp bu genel mesajı döndürüyordu. Artık her
    // fotoğraf, göndermeden önce tarayıcıda (OS'un kendi HEIC çözücüsü
    // üzerinden) bir canvas'a çizilip JPEG'e çevriliyor — hem format
    // sorunu çözülüyor hem de dosya boyutu küçülüp daha hızlı yükleniyor.
    // Tarayıcı bu dönüşümü desteklemiyorsa (eski/az rastlanan durum),
    // eskisi gibi dosyayı OLDUĞU GİBİ göndermeye geri dönülüyor.
    resmiJpegeCevir(dosya).then(function(dataUrl){
      var virgul = dataUrl.indexOf(",");
      var base64 = dataUrl.substring(virgul + 1);
      sunucuyaGonder(base64, "image/jpeg");
    }).catch(function(){
      var reader = new FileReader();
      reader.onload = function(){
        var dataUrl = reader.result; // "data:image/jpeg;base64,xxxx"
        var virgul = dataUrl.indexOf(",");
        var mimeType = dataUrl.substring(5, dataUrl.indexOf(";"));
        var base64 = dataUrl.substring(virgul + 1);
        sunucuyaGonder(base64, mimeType);
      };
      reader.onerror = function(){
        tamamlaHata("Fotoğraf okunamadı, tekrar deneyin.");
      };
      reader.readAsDataURL(dosya);
    });
  }

  // Dosyayı (HEIC dahil, tarayıcı/OS destekliyorsa) bir canvas'a çizip
  // JPEG data URL'i olarak döner — OpenAI'nin görsel API'si sadece
  // png/jpeg/webp/gif kabul ediyor, HEIC'i değil. Uzun kenar 1600px'e
  // indirilir (okuma kalitesini etkilemez, yükleme hızını artırır).
  // Bekleme sayacı: "Fotoğraf hazırlanıyor / gönderiliyor / okunuyor · 7 sn" — ekran donmuş sanılmasın.
  var sayacId = null, sayacT0 = 0, asama = "Fotoğraf hazırlanıyor";
  function sayacYaz(){
    var el = document.querySelector("#fdSecOverlay .sheet-alt");
    if(el) el.textContent = asama + "… " + Math.round((Date.now() - sayacT0) / 1000) + " sn — lütfen bekleyin.";
  }
  function sayacBaslat(){ sayacDurdur(); sayacT0 = Date.now(); asama = "Fotoğraf hazırlanıyor"; sayacYaz(); sayacId = setInterval(sayacYaz, 1000); }
  function asamaYaz(a){ asama = a; sayacYaz(); }
  function sayacDurdur(){ if(sayacId){ clearInterval(sayacId); sayacId = null; } }

  function resmiJpegeCevir(dosya){
    if(typeof createImageBitmap !== "function"){
      return Promise.reject(new Error("createImageBitmap desteklenmiyor"));
    }
    // 28.12.2026 (hız): uzun kenar 1280px, JPEG kalite 0,8 — yazı okumaya yeter, yükleme ~%40 küçülür.
    return createImageBitmap(dosya, {imageOrientation: "from-image"}).catch(function(){ return createImageBitmap(dosya); }).then(function(bitmap){
      var maxKenar = 1280;
      var olcek = Math.min(1, maxKenar / Math.max(bitmap.width, bitmap.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * olcek);
      canvas.height = Math.round(bitmap.height * olcek);
      var ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if(bitmap.close) bitmap.close();
      return canvas.toDataURL("image/jpeg", 0.8);
    });
  }

  function sunucuyaGonder(base64, mimeType){
    if(typeof ISTAKIP_AI_WORKER_URL === "undefined" || !ISTAKIP_AI_WORKER_URL){
      tamamlaHata("Bu özellik henüz bağlanmadı (sunucu adresi ayarlanmamış). Bilgileri elle girebilirsiniz.");
      return;
    }
    if(typeof firebase === "undefined" || !firebase.auth || !firebase.auth().currentUser){
      tamamlaHata("Oturum bulunamadı, sayfayı yenileyip tekrar deneyin.");
      return;
    }
    asamaYaz("Fotoğraf gönderiliyor ve okunuyor");
    firebase.auth().currentUser.getIdToken().then(function(idToken){
      return fetch(ISTAKIP_AI_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
        body: JSON.stringify({ resim: base64, mimeType: mimeType })
      });
    })
    .then(function(res){
      return res.json().catch(function(){ return {}; }).then(function(govde){
        if(!res.ok) throw new Error((govde && govde.hata) || ("Sunucu hatası (" + res.status + ")"));
        return govde;
      });
    })
    .then(function(veri){
      sayacDurdur();
      kapatOverlay();
      veri = veriDuzenle(veri || {});
      if(aktifDolduFn) aktifDolduFn(veri);
    })
    .catch(function(err){
      tamamlaHata(anlasilirHata(err));
    });
  }

  // 09.12.2026 (Abdullah isteği): teknik İngilizce hata ("Failed to fetch") yerine anlaşılır Türkçe mesaj.
  // Tarayıcılar sunucuya ulaşamayınca farklı yazar: Chrome "Failed to fetch", Safari "Load failed",
  // Firefox "NetworkError…". Sunucu çalışmıyorsa (500/503) yanıtta izin başlığı olmadığı için de aynı hata gelir.
  function anlasilirHata(err){
    var m = (err && err.message) || "";
    var son = " Bilgileri elle girebilirsiniz.";
    if(typeof navigator !== "undefined" && navigator.onLine === false)
      return "İnternet bağlantısı yok. Bağlantıyı kontrol edip tekrar deneyin." + son;
    if(/failed to fetch|load failed|networkerror|network request failed/i.test(m))
      return "Fotoğraf okuma sunucusuna ulaşılamadı — sunucu şu an çalışmıyor olabilir. Biraz sonra tekrar deneyin; sorun sürerse yöneticiye bildirin." + son;
    var kod = /Sunucu hatası \((\d+)\)/.exec(m);
    if(kod && +kod[1] >= 500)
      return "Fotoğraf okuma sunucusu şu an hizmet veremiyor (hata " + kod[1] + "). Biraz sonra tekrar deneyin." + son;
    if(kod && (kod[1] === "401" || kod[1] === "403"))
      return "Oturum doğrulanamadı. Sayfayı yenileyip tekrar deneyin." + son;
    return "Fotoğraf okunamadı: " + m + "." + son;
  }

  function tamamlaHata(mesaj){
    sayacDurdur();
    document.getElementById("fdSecBaslik").textContent = "⚠️ Okunamadı";
    document.querySelector("#fdSecOverlay .sheet-alt").textContent = mesaj;
    document.getElementById("fdBtnVazgec").textContent = "Kapat";
    document.getElementById("fdBtnKamera").style.display = "none";
    document.getElementById("fdBtnDosya").style.display = "none";
  }

  // dolduFn(veri) — veri alanları: firmaAdi, sehir, acikAdres,
  // teslimatAdresi, telefon, eposta, yetkiliIsim, yetkiliGorev,
  // vergiDairesi, vergiNo (AI okuyamadıysa boş/tanımsız gelir)
  function ac(dolduFn){
    elOlustur();
    aktifDolduFn = dolduFn;
    document.getElementById("fdSecBaslik").textContent = "Nasıl doldurmak istersiniz?";
    document.querySelector("#fdSecOverlay .sheet-alt").textContent = "Kartvizit, tabela, fatura başlığı veya WhatsApp/mail'den gelen ekran görüntüsü — sistem bilgileri okuyup ilgili alanlara otomatik dağıtır, kaydetmeden önce kontrol edersiniz.";
    document.getElementById("fdBtnVazgec").textContent = "Vazgeç";
    document.getElementById("fdBtnKamera").style.display = "";
    document.getElementById("fdBtnDosya").style.display = "";
    document.getElementById("fdSecOverlay").hidden = false;
  }

  // İLÇE / İL AYRIMI (09.11.2026, Abdullah isteği — "fotoğraftan okumada bu
  // ayrımı sistem kendisi otomatik yapsın"): AI konumu tek metin olarak
  // verir ("Altınordu/Ordu", "Sincan - Temelli / Ankara", "Altınordu Ordu",
  // "Ordu"). Burada {ilce, il}e ayrılır:
  //   1) AI ayrıca "il" verdiyse o il; konum metninden il kısmı çıkarılır.
  //   2) Metinde "/" (yoksa ",") varsa SON parça il, öncesi ilçe.
  //   3) Yoksa son kelime 81 il listesinde varsa (Türkçe harf/büyük-küçük
  //      harf farkı gözetmeden) o il, kalanı ilçe; metnin tamamı bir ilse
  //      ilçe boş, il dolu kalır.
  //   4) İl listede yoksa metin olduğu gibi ilçeye yazılır, il boş kalır.
  // İl, listedeki doğru yazımıyla ("ORDU" → "Ordu", "ISTANBUL" → "İstanbul")
  // döner. Liste CustomerData'dan; yüklü değilse yalnız "/" kuralı çalışır.
  function trKatla(m){
    return String(m || "").toLocaleLowerCase("tr-TR")
      .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
      .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
      .replace(/i̇/g, "i").trim();
  }
  function ilDogruYazim(ham){
    var t = String(ham || "").replace(/\s+/g, " ").trim();
    if(!t) return "";
    var liste = (typeof CustomerData !== "undefined" && CustomerData.ilListesiGetir) ? CustomerData.ilListesiGetir() : [];
    var anahtar = trKatla(t);
    for(var i = 0; i < liste.length; i++){ if(trKatla(liste[i]) === anahtar) return liste[i]; }
    var kucuk = t.toLocaleLowerCase("tr-TR");
    return kucuk.charAt(0).toLocaleUpperCase("tr-TR") + kucuk.slice(1);
  }
  function ilMi(m){
    var liste = (typeof CustomerData !== "undefined" && CustomerData.ilListesiGetir) ? CustomerData.ilListesiGetir() : [];
    var a = trKatla(m);
    return !!a && liste.some(function(il){ return trKatla(il) === a; });
  }
  // OKUNAN VERİYİ DÜZENLE (10.12.2026, Abdullah onayı): fatura açık adresinden posta kodu, ülke, ilçe ve il
  // ayıklanır (ilçe/il "İlçe - İl" kutusuna gider; boşsa oradan tamamlanır), yapışık kelimeler ayrılır,
  // telefon "0462 228 13 00" düzenine getirilir. veri.acikAdresTam: ilçe/il dahil tam hali (teslimat yedeği için).
  function veriDuzenle(veri){
    try{
      if(typeof CustomerData === "undefined" || !CustomerData.adresKonumAyikla) return veri;
      var k = konumAyir(veri.sehir, veri.il);
      if(veri.acikAdres){
        var r = CustomerData.adresKonumAyikla(veri.acikAdres, k);
        if(r.ayiklandi){
          var il = k.il || r.il, ilce = k.ilce || ((!k.il || !r.il || trKatla(k.il) === trKatla(r.il)) ? r.ilce : "");
          if(ilce && trKatla(ilce) === trKatla(il)) ilce = "";
          veri.acikAdresTam = r.adres + ", " + [ilce, il].filter(Boolean).join(" - ");
          veri.acikAdres = r.adres;
          veri.sehir = ilce; veri.il = il;
        } else veri.acikAdresTam = veri.acikAdres;
      }
      // Teslimat adresi ilçe/il ile kalır (başka şehirde olabilir); yalnız yapışık kelimeler ayrılır, sondaki ülke atılır.
      if(veri.teslimatAdresi) veri.teslimatAdresi = String(veri.teslimatAdresi).replace(/([a-zçğıöşü])([A-ZÇĞİÖŞÜ]{2,})/g, "$1 $2")
        .replace(/[\s,]*\b(T[ÜU]RK[İI]YE|TURKEY)\s*$/i, "").replace(/[ \t]+/g, " ").trim();
      if(veri.telefon) veri.telefon = CustomerData.telefonDuzenle(veri.telefon);
    }catch(e){}
    return veri;
  }
  function temizUc(m){ return String(m || "").replace(/^[\s\-\/,;.]+|[\s\-\/,;.]+$/g, "").replace(/\s+/g, " "); }
  function konumAyir(konum, aiIl){
    var t = String(konum || "").replace(/\s+/g, " ").trim();
    var il = String(aiIl || "").trim();
    if(il){
      var kalan = t;
      var idx = trKatla(t).lastIndexOf(trKatla(il));
      if(idx >= 0 && trKatla(t).length === t.length) kalan = t.slice(0, idx) + t.slice(idx + il.length);
      return { ilce: temizUc(kalan), il: ilDogruYazim(il) };
    }
    if(!t) return { ilce: "", il: "" };
    var ayrac = t.lastIndexOf("/");
    if(ayrac < 0) ayrac = t.lastIndexOf(",");
    if(ayrac >= 0){
      return { ilce: temizUc(t.slice(0, ayrac)), il: ilDogruYazim(temizUc(t.slice(ayrac + 1))) };
    }
    if(ilMi(t)) return { ilce: "", il: ilDogruYazim(t) };
    var son = t.lastIndexOf(" ");
    if(son > 0 && ilMi(t.slice(son + 1))){
      return { ilce: temizUc(t.slice(0, son)), il: ilDogruYazim(t.slice(son + 1)) };
    }
    return { ilce: t, il: "" };
  }

  // TEK KUTU (16.11.2026, Abdullah isteği): ilçe ve il artık formlarda TEK kutu —
  // fotoğraf/kameradan okunan konum, ayrılıp "İlçe - İl" olarak birlikte yazılır.
  function konumBirlestir(konum, aiIl){
    var k = konumAyir(konum, aiIl);
    return [k.ilce, k.il].filter(Boolean).join(" - ");
  }
  return { ac: ac, konumAyir: konumAyir, konumBirlestir: konumBirlestir };
})();
