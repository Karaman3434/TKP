/*
  auth.js — TKP.27.12.26-21:19.1924
  =======
  TÜM sayfalar tarafından paylaşılan tek görevi: Firebase oturumunun açık
  olup olmadığını kontrol etmek. Oturum yoksa login.html'e yönlendirir.
  Oturum varsa sayfa içeriğini gösterir (body başta gizli tutulur — kısa
  bir an için "giriş yapılmamış" hâlinin görünmesini engellemek için).

  Her sayfanın <head> içine şu satır eklenmeli (diğer script'lerden ÖNCE):
    <script>document.documentElement.style.visibility='hidden';</script>
  ve body sonuna:
    <script src="auth.js"></script>
*/

(function(){

  // SERVICE WORKER KAYDI (29.10.2026 eklendi; açıklama 02.11.2026'da
  // DÜZELTİLDİ). sw.js hiçbir şeyi önbelleklemeyen bir geçiş katmanıdır
  // (bkz. sw.js). ESKİ AÇIKLAMA YANLIŞTI: "Yükle" (WebAPK) için kalıcı
  // service worker gerekmiyor — Chrome bunu mobilde 108'den beri aramıyor.
  // "Bu uygulama yüklenemez" uyarısının nedenini görmek için pwa-tani.html.
  // Kayıt duruyor çünkü zararsız ve .github/workflows/health-check.yml
  // sw.js'i bekliyor. Hata durumunda sessizce yutulur — kayıt başarısız
  // olsa bile uygulamanın geri kalanı normal çalışmaya devam eder.
  if("serviceWorker" in navigator){
    try{
      navigator.serviceWorker.register("/TKP/sw.js?v=TKP.02.11.26-01:59.1354").catch(function(){});
    }catch(e){}
  }

  if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }

  // Oturumun kalıcı (LOCAL) modda saklanmasını AÇIKÇA istiyoruz — bu zaten
  // SDK'nın varsayılanı ama bazı Android tarayıcı/sürüm kombinasyonlarında
  // açıkça belirtmek daha güvenilir çalışıyor (30.09.2026, Samsung S22'de
  // sık sık tam girişe düşme şikayeti üzerine eklendi).
  try{ firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL); }catch(e){}

  // PIN KİLİDİ (WG.270926.güncelleme): 5 dakika kullanılmazsa PIN istenir.
  // "Kullanılmama" = ekrana son dokunuş/kaydırma/tuş vuruşundan beri geçen
  // süre (aşağıdaki etkileşim dinleyicileri zaman damgasını taze tutar).
  var PIN_KILIT_ESIK_MS = 5*60*1000;
  var TAM_GIRIS_ESIK_MS = 2*60*60*1000; // 2 saat hareketsizlik -> tam e-posta/şifre girişi

  // EKRAN SIFIRLAMA EŞİĞİ (20.10.2026, Abdullah'ın isteğiyle): PIN sonrası
  // "kaldığı yerden devam" artık SADECE kısa bir ayrılık için geçerli.
  // Bir ekranda yarım kalmış işlem en fazla 30 dakika öyle beklesin —
  // 30 dakikadan uzun süre hiç dokunulmamışsa (PIN doğru girilse bile)
  // o yarım kalmış ekrana değil doğrudan Ana Sayfa'ya dönülür. Bkz.
  // aşağıdaki donusSayfasiniKaydet() ve pin-render.js'teki
  // pinBasariliYonlendir().
  var EKRAN_SIFIRLA_ESIK_MS = 30*60*1000;

  // ---- CİHAZ ENGELLEME (bkz. cihaz-data.js / cihazlar.html) ----
  // Bu bölüm KASITLI OLARAK cihaz-data.js'e bağımlı değil — auth.js zaten
  // TÜM sayfalarda yükleniyor, 28 ayrı HTML dosyasına yeni bir <script>
  // eklemek yerine gereken minimum mantık burada kendi başına duruyor.
  // GÜVENLİK PAKETİ (20.12.2026, Abdullah onayı): cihaz kimliği çerezde de yedeklenir. Tarayıcı verisi
  // (localStorage) silinince eskiden her seferinde YENİ bir cihaz kaydı açılıyordu (151 "Samsung S22" kaydı) —
  // artık localStorage boşsa çerezdeki kimlik geri yüklenir; cihaz engeli de bu yüzden kalıcı olur.
  function cihazCerezOku(){
    try{ var m = document.cookie.match(/(?:^|; )tkp_cihaz=([^;]+)/); return m ? decodeURIComponent(m[1]) : ""; }catch(e){ return ""; }
  }
  function cihazCerezYaz(id){
    try{ document.cookie = "tkp_cihaz=" + encodeURIComponent(id) + "; max-age=" + (5*365*86400) + "; path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : ""); }catch(e){}
  }
  function cihazIdOku(){
    try{
      var id = localStorage.getItem("weicon_cihaz_id");
      var cerez = cihazCerezOku();
      if(!id && /^c[0-9a-z]{6,24}$/.test(cerez)){
        id = cerez;
        localStorage.setItem("weicon_cihaz_id", id);
      }
      if(!id){
        id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
        localStorage.setItem("weicon_cihaz_id", id);
      }
      if(cerez !== id) cihazCerezYaz(id);
      return id;
    }catch(e){ return "bilinmeyen"; }
  }
  window.istakipCihazIdOku = cihazIdOku;

  // ---- GÜVENLİK GÜNLÜĞÜ (20.12.2026, Abdullah onayı) ----
  // Giriş, yeni cihaz, yanlış güvenlik cevabı / PIN, gönderim gibi olaylar guvenlikGunlugu'na yazılır;
  // yalnız yönetici okur (Güvenlik sayfası). Kayıt yalnız kendi uid'iyle eklenebilir, değiştirilemez (kurallar).
  window.istakipGunlukYaz = function(tur, detay, uyari){
    try{
      var u = firebase.auth().currentUser;
      if(!u) return Promise.resolve();
      var k = window.ISTAKIP_KIMLIK || {};
      var cihazAd = ""; try{ cihazAd = localStorage.getItem("weicon_cihaz_adi") || ""; }catch(e){}
      var kayit = {tur: String(tur || "").slice(0, 30), ts: Date.now(), uid: u.uid, ad: String(k.ad || "").slice(0, 60),
        cihazId: cihazIdOku(), cihazAd: String(cihazAd).slice(0, 60), detay: String(detay || "").slice(0, 200)};
      if(uyari) kayit.uyari = true;
      return firebase.database().ref("guvenlikGunlugu").push(kayit).then(function(){}, function(){});
    }catch(e){ return Promise.resolve(); }
  };
  function kimlikKur(user, kisitliVeri){
    window.ISTAKIP_KIMLIK = {uid: user.uid, kisitli: !!kisitliVeri,
      ad: kisitliVeri ? String(kisitliVeri.kullaniciAdi || kisitliVeri.ad || "Kullanıcı") : "Yönetici"};
    return window.ISTAKIP_KIMLIK;
  }
  // Şifreyle (gerekirse SMS ile) girişten hemen sonra: kimlik, yeni cihaz kontrolü, giriş kaydı ve
  // (yalnız yönetici hesabında, kural tanımlıysa) güvenlik sorusu — login-render.js istakipGirisEkAdim'ı tanımlar.
  var EK_DOGRULAMA_ANAHTAR = "weicon_ek_dogrulama_bekliyor";
  function girisSonrasi(user, devam){
    var db = firebase.database();
    var kimlikP = db.ref("kisitliKullanicilar/" + user.uid).once("value")
      .then(function(sn){ var k = kimlikKur(user, sn.exists() ? (sn.val() || {}) : null); k.okundu = true; return k; })
      .catch(function(){ window.ISTAKIP_KIMLIK = {uid: user.uid, kisitli: false, ad: ""}; return window.ISTAKIP_KIMLIK; });
    kimlikP.then(function(k){
      // 26.12.2026 (Abdullah onayı — yönetici girişi): giriş ekranında seçilen hesap türü hesapla uyuşmalı.
      // Yönetici e-postası "Kullanıcı", çalışan hesabı "Yönetici" seçilerek giremez: oturum kapatılır, uyarı gösterilir.
      var secTur = ""; try{ secTur = localStorage.getItem("weicon_hesap_turu") || ""; }catch(e){}
      if(k.okundu && secTur && (secTur === "yonetici") === !!k.kisitli && typeof window.istakipHesapTuruHatasi === "function"){
        window.istakipGunlukYaz("hesapTuruHata", "Yanlış hesap türüyle giriş denemesi (" + secTur + ")", true);
        var hata = function(){ window.istakipHesapTuruHatasi(!k.kisitli); };
        try{ firebase.auth().signOut().then(hata, hata); }catch(e){ hata(); }
        return;
      }
      function son(){
        try{ localStorage.removeItem(EK_DOGRULAMA_ANAHTAR); }catch(e){}
        var gecti = false;
        function git(){ if(gecti) return; gecti = true; devam(); }
        setTimeout(git, 2500);
        var bilinen = [];
        try{ bilinen = JSON.parse(localStorage.getItem("weicon_bilinen_hesaplar") || "[]") || []; }catch(e){}
        var smsli = false;
        try{ smsli = !!(user.multiFactor && user.multiFactor.enrolledFactors && user.multiFactor.enrolledFactors.length); }catch(e){}
        var cihazAd = ""; try{ cihazAd = localStorage.getItem("weicon_cihaz_adi") || ""; }catch(e){}
        var yeniKontrol = bilinen.indexOf(user.uid) >= 0 ? Promise.resolve(false)
          : db.ref("cihazlar/" + cihazIdOku()).once("value").then(function(sn){
              var c = sn.val() || {};
              return c.sonKullaniciUid !== user.uid && c.sonGirisHesabiUid !== user.uid;
            }).catch(function(){ return true; });
        yeniKontrol.then(function(yeni){
          var isler = [window.istakipGunlukYaz("giris", "Şifre ile giriş" + (smsli ? " + SMS kodu" : ""))];
          if(yeni) isler.push(window.istakipGunlukYaz("yeniCihaz", "Bu hesapla bu cihazda ilk giriş", true));
          if(bilinen.indexOf(user.uid) < 0){
            bilinen.push(user.uid);
            try{ localStorage.setItem("weicon_bilinen_hesaplar", JSON.stringify(bilinen.slice(-10))); }catch(e){}
          }
          return Promise.all(isler);
        }).then(git, git);
      }
      if(!k.kisitli && typeof window.istakipGirisEkAdim === "function") window.istakipGirisEkAdim(user, son);
      else son();
    });
  }
  function cihazKaydiGuncelle(user){
    try{
      // 04.11.2026: kapıdan (cihaz onayı) geçmiş cihaz işareti. cihaz-data.js'teki
      // kaydiGuncelle() bu işaret olmadan "sonGorulme" YAZMAZ — aksi halde yepyeni
      // bir cihaz, ana sayfa onay kontrolünden ÖNCE sonGorulme yazınca "eski
      // (onaylı) cihaz" sanılıp onaysız içeri girebiliyordu (3 cihaz sınırını delerdi).
      try{ localStorage.setItem("weicon_kapi_gecti", "1"); }catch(e){}
      var veri = { sonGorulme: Date.now() };
      // 04.11.2026: yerel ad sadece DEĞİŞTİYSE gönderilir — yönetici panelinde
      // verilen yeni isim, cihaz her sayfa açtığında eski yerel adla ezilmesin.
      var yerelAd = localStorage.getItem("weicon_cihaz_adi");
      if(yerelAd && yerelAd !== localStorage.getItem("weicon_cihaz_ad_gonderildi")){
        veri.ad = yerelAd;
        localStorage.setItem("weicon_cihaz_ad_gonderildi", yerelAd);
      }
      // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği için, Abdullah'ın
      // isteğiyle) — bu cihazda EN SON hangi kısıtlı/kısıtsız hesabın
      // oturum açtığını da yazıyoruz. "Kalıcı Olarak Sil" bir hesabı
      // kapattığında, o hesabı kullanmış TÜM cihazları bu alandan bulup
      // (cihaz-kullanici-render.js) "engelli:true" işaretleyebiliyor —
      // aynı kişi başka isimle yeni hesap açsa bile o telefon bir daha
      // asla içeri giremiyor.
      if(user && user.uid) veri.sonKullaniciUid = user.uid;
      firebase.database().ref("cihazlar/" + cihazIdOku()).update(veri).catch(function(){});
    }catch(e){}
  }
  // Çevrimdışıyken veya okuma başarısız olduğunda erişimi ENGELLEME —
  // sadece Firebase açıkça "engelli:true" derse kilitle.
  function cihazEngelliMi(geriBildir){
    try{
      firebase.database().ref("cihazlar/" + cihazIdOku() + "/engelli").once("value")
        .then(function(snap){ geriBildir(snap.val() === true); })
        .catch(function(){ geriBildir(false); });
    }catch(e){ geriBildir(false); }
  }
  // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği) — bir cihaz engelli
  // çıktığında VE o anki hesap bir kısıtlı kullanıcı hesabıysa, bunu
  // "Cihazlar ve Kullanıcılar" panelinde Abdullah'ın görebileceği bir
  // uyarıya çeviriyoruz ("aynı kişi başka isimle tekrar hesap açmış").
  // ÖNEMLİ GÜVENLİK NOTU: SADECE kisitliKullanicilar/{uid} kaydı ZATEN
  // VARSA yazıyoruz (önce .once ile kontrol) — yoksa (örn. Abdullah'ın
  // kendi admin hesabı kendi cihazında bir şekilde engelli çıkarsa) burada
  // YENİ bir kayıt oluşturmak, onu bir sonraki sayfa yüklemesinde YANLIŞLIKLA
  // "kısıtlı ama hiç izni olmayan" bir hesaba çevirip kendi admin erişimini
  // kilitlerdi (bkz. kisitliSayfaKontrolu'ndaki !snap.exists() -> tam erişim
  // mantığı). Bu yüzden var olmayan bir kayda ASLA yazılmıyor.
  function cihazEngelUyarisiYaz(user){
    try{
      if(!user || !user.uid) return;
      var ref = firebase.database().ref("kisitliKullanicilar/" + user.uid);
      ref.once("value").then(function(snap){
        if(snap.exists()) ref.update({ cihazEngellendiUyarisi: true }).catch(function(){});
      }).catch(function(){});
    }catch(e){}
  }

  // ---- CİHAZ ONAYI — İSTİSNASIZ (23.12.2026, Abdullah: "Sisteme giren her cihaz kendini tanıtacak, isim
  // verecek; giriş yapan HER KİMSE yöneticiden onay olmadan devam edemez. Kesin kural.") ----
  // • Yönetici hesabı DAHİL her hesap. Yöneticinin yeni cihazı, zaten onaylı bir yönetici cihazından onaylanır.
  // • Onay CİHAZ + HESAP için: cihazOnaylari/{uid}/{cihazId} = {durum: bekliyor|onayli|reddedildi, ...}.
  //   Onaylı bir cihazda başka hesapla girilirse o hesap için yeniden onay istenir.
  // • Eski otomatik geçişler kaldırıldı ("Samsung S22" adı, eski cihaz sayılan kayıt, okunamayınca geçir).
  // • Bağlantı yok / okunamıyor: yalnız bu cihazda bu hesap daha önce onaylı görüldüyse açılır (yerel kayıt).
  // • Kurallar: kısıtlı hesap kendi isteğini yalnız "bekliyor" olarak yazabilir; onaylı/reddedildi yapamaz.
  var ONAY_ONBELLEK = "weicon_onayli_hesaplar";   // {uid: cihazId} — son bilinen onay
  function onayOnbellek(uid, cihazId, deger){
    try{
      var o = JSON.parse(localStorage.getItem(ONAY_ONBELLEK) || "{}") || {};
      if(deger === undefined) return o[uid] === cihazId;
      if(deger) o[uid] = cihazId; else delete o[uid];
      localStorage.setItem(ONAY_ONBELLEK, JSON.stringify(o));
    }catch(e){}
    return false;
  }
  window.istakipOnayOnbellek = onayOnbellek;
  function cihazTipiBul(){
    try{
      var ua = navigator.userAgent || "";
      var cihaz = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
        : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android telefon" : "Android tablet")
        : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : "Cihaz";
      var tarayici = /SamsungBrowser/.test(ua) ? "Samsung" : /EdgA?\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome"
        : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
      return (cihaz + (tarayici ? " · " + tarayici : "")).slice(0, 60);
    }catch(e){ return "Cihaz"; }
  }
  function onayEkraninaGit(p){
    var q = [];
    Object.keys(p || {}).forEach(function(k){ if(p[k] !== undefined && p[k] !== "") q.push(k + "=" + encodeURIComponent(p[k])); });
    window.location.replace("cihaz-onay-bekliyor.html" + (q.length ? "?" + q.join("&") : ""));
  }
  // bilgi: {hesap, sinirDolu}. devam(true) → içeri; devam(false) → onay ekranına gidiliyor.
  function cihazOnayKapisi(user, bilgi, devam){
    var id = cihazIdOku(), bitti = false, db = firebase.database();
    var ref = db.ref("cihazOnaylari/" + user.uid + "/" + id);
    var hesap = String((bilgi && bilgi.hesap) || "").slice(0, 60);
    function sonuc(k){
      if(bitti) return; bitti = true; clearTimeout(zaman);
      if(k === null){   // okunamadı (çevrimdışı / hata)
        if(onayOnbellek(user.uid, id)){ devam(true); return; }
        document.documentElement.style.visibility = "hidden";
        onayEkraninaGit({durum: "baglanti", hesap: hesap});
        devam(false); return;
      }
      if(k.durum === "onayli"){
        onayOnbellek(user.uid, id, true);
        // 26.12.2026: yönetici kullanıcı adı + şifresiyle onaylanan cihaz "yönetici cihazı" (Cihazlar ve Kullanıcılar açılır).
        try{ if(bilgi && bilgi.yonetici && k.rol === "yonetici") localStorage.setItem("weicon_yonetici_cihaz", id); else localStorage.removeItem("weicon_yonetici_cihaz"); }catch(e){}
        db.ref("cihazlar/" + id).update({onayDurumu: "onayli", sonGirisHesabi: hesap, sonGirisHesabiUid: user.uid}).catch(function(){});
        devam(true); return;
      }
      onayOnbellek(user.uid, id, false);
      try{ localStorage.removeItem("weicon_yonetici_cihaz"); }catch(e){}
      document.documentElement.style.visibility = "hidden";
      if(k.durum === "reddedildi" && !(bilgi && bilgi.yonetici)){ onayEkraninaGit({durum: "red", ad: k.cihazAdi, hesap: hesap}); devam(false); return; }
      cihazAdiIste({ad: k.cihazAdi}, function(ad){
        // 26.12.2026: yönetici hesabı başka cihazın onayını beklemez — onay ekranında yönetici kullanıcı adı + şifresi.
        var git = function(){ onayEkraninaGit({ad: ad, hesap: hesap, sinir: bilgi && bilgi.sinirDolu ? "1" : "", yonetici: bilgi && bilgi.yonetici ? "1" : ""}); };
        if(k.durum === "bekliyor"){ git(); return; }
        var istek = {durum: "bekliyor", istek: Date.now(), cihazAdi: String(ad || "").slice(0, 60), hesap: hesap, cihazTipi: cihazTipiBul()};
        var kayit = ref.set(istek).catch(function(){});
        // Yönetici panelindeki hesap kartı için (kurallar izin vermezse sessizce geçer; asıl kayıt cihazOnaylari)
        db.ref("cihazlar/" + id).update({onayDurumu: "bekliyor", sonGirisHesabi: hesap, sonGirisHesabiUid: user.uid, ilkGorulme: Date.now()}).catch(function(){});
        var gunluk = window.istakipGunlukYaz("onayIstegi", "Onay isteği: " + istek.cihazAdi + " · " + istek.cihazTipi, true);
        var tm = setTimeout(git, 5000);
        Promise.all([kayit, gunluk]).then(function(){ clearTimeout(tm); git(); }, function(){ clearTimeout(tm); git(); });
      });
      devam(false);
    }
    var zaman = setTimeout(function(){ sonuc(null); }, 10000);
    try{ ref.once("value").then(function(sn){ sonuc(sn.val() || {}); }, function(){ sonuc(null); }); }catch(e){ sonuc(null); }
  }

  // ---- CİHAZ ADI (04.11.2026, Abdullah onayı — "şifre girilince cihaza isim
  // tanımlansın, yöneticinin ekranına isimle onaya düşsün") ----
  // Kısıtlı/çalışan hesap, onaylanmamış bir cihazdan doğru şifreyle girdiğinde
  // ve bu cihazın henüz bir adı yoksa: oturum kapatılıp "Onay Bekleniyor"
  // ekranına gitmeden ÖNCE (oturum hâlâ açıkken, cihazlar/{id} yazılabilir)
  // cihaza isim sorulur. Yönetici onay isteğini bu isimle görür. İsim aynı
  // zamanda yerelde (weicon_cihaz_adi / weicon_kullanici_adi) saklanır —
  // onaydan sonra eski "Kullanıcı Adını Tanımla" ekranı tekrar çıkmaz.
  var CIHAZ_SINIRI_AUTH = 3; // cihaz-kullanici-render.js CZ_CIHAZ_SINIRI_SABIT ile aynı olmalı
  function cihazAdiIste(c, devam){
    var bitti = false;
    function son(ad){ if(bitti) return; bitti = true; try{ devam(ad); }catch(e){} }
    try{
      var mevcut = String((c && c.ad) || "").trim();
      var yerel = "";
      try{ yerel = String(localStorage.getItem("weicon_cihaz_adi") || "").trim(); }catch(e){}
      if(mevcut || yerel){ son(mevcut || yerel); return; }

      var ov = document.createElement("div");
      ov.id = "cihazAdiOverlay";
      ov.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:#0d2f6b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;visibility:visible;font-family:-apple-system,Segoe UI,Roboto,sans-serif;";
      ov.innerHTML =
        "<div style='font-size:44px'>📱</div>" +
        "<div style='font-size:19px;font-weight:900;margin:8px 0 6px'>Cihazına İsim Ver</div>" +
        "<div style='font-size:12px;opacity:.85;line-height:1.45;margin-bottom:16px;max-width:300px'>Bu cihaza bir isim ver. Yönetici onay ekranında bu ismi görecek.</div>" +
        "<input id='cihazAdiInput' type='text' autocomplete='off' placeholder='örn. iPhone 13' style='width:100%;max-width:320px;box-sizing:border-box;border:none;border-radius:10px;padding:13px;font-size:16px;font-weight:700;text-align:center;color:#111'>" +
        "<div id='cihazAdiHata' style='display:none;color:#ffb4a8;font-size:12px;font-weight:800;margin-top:8px'>Lütfen bir isim gir.</div>" +
        "<div style='font-size:11px;opacity:.7;margin:8px 0 16px'>Örnek: iPhone 13, Tablet, Ofis bilgisayarı</div>" +
        "<button id='cihazAdiBtn' type='button' style='width:100%;max-width:320px;background:#1f9d55;color:#fff;border:none;border-radius:10px;padding:13px;font-size:15px;font-weight:900'>Kaydet ve Onaya Gönder</button>";
      (document.body || document.documentElement).appendChild(ov);
      var inp = document.getElementById("cihazAdiInput");
      var btn = document.getElementById("cihazAdiBtn");
      var hata = document.getElementById("cihazAdiHata");
      function kaydet(){
        var ad = String(inp.value || "").trim();
        if(!ad){ hata.style.display = "block"; return; }
        hata.style.display = "none";
        btn.disabled = true; btn.textContent = "Gönderiliyor...";
        try{
          localStorage.setItem("weicon_cihaz_adi", ad);
          localStorage.setItem("weicon_cihaz_ad_gonderildi", ad);
          localStorage.setItem("weicon_kullanici_adi", ad);
        }catch(e){}
        var zamanAsimi = setTimeout(function(){ son(ad); }, 5000);
        try{
          firebase.database().ref("cihazlar/" + cihazIdOku()).update({ ad: ad, kullaniciAdi: ad })
            .then(function(){ clearTimeout(zamanAsimi); son(ad); })
            .catch(function(){ clearTimeout(zamanAsimi); son(ad); });
        }catch(e){ clearTimeout(zamanAsimi); son(ad); }
      }
      btn.onclick = kaydet;
      inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter") kaydet(); });
      setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
    }catch(e){ son(""); }
  }

  var yol = window.location.pathname;
  var buSayfaLogin = yol.indexOf("login.html") >= 0;
  var buSayfaPin = yol.indexOf("pin.html") >= 0;
  var buSayfaCihazEngelli = yol.indexOf("cihaz-engelli.html") >= 0;
  var buSayfaOnayBekliyor = yol.indexOf("cihaz-onay-bekliyor.html") >= 0;

  // ---- ÇALIŞAN ERİŞİMİ / SINIRLI HESAP KONTROLÜ (01.10.2026) ----
  // Abdullah'ın Ayarlar > Çalışan Erişimi'nden oluşturduğu sınırlı hesaplar
  // "kisitliKullanicilar/{uid}" altında bir izin haritasıyla saklanır.
  // Bu harita YOKSA kullanıcı kısıtlı değildir (Abdullah'ın kendi hesabı).
  // YENİ BİR SAYFA İZNİ EKLEMEK İSTERSEN: bu haritaya dosya adını ekle VE
  // cihaz-kullanici-render.js'teki İZIN_TANIMLARI listesine aynı anahtarla
  // bir satır ekle — iki dosya senkron olmalı. (DÜZELTME 29.10.2026: bu not
  // eskiden "calisan-erisim-render.js" diyordu — o dosya 03.10.2026'da
  // Cihazlar ve Kullanıcılar sayfasına BİREBİR taşındı ve artık HİÇBİR
  // HTML dosyası tarafından yüklenmiyor, yani ölü/etkisiz kod; gerçek,
  // çalışan izin listesi artık cihaz-kullanici-render.js içinde.)
  var SAYFA_IZIN_ANAHTARI = {
    "calc.html": "hesapla",
    // 07.12.2026 (Abdullah: "kullanıcı hâlâ eski arayüzü kullanıyor"): eski bağımsız Hızlı Hesapla (calc.html)
    // emekli — Hızlı Hesapla artık yeni Ürün Bul / Hesapla / Sepet sayfasındaki pencere. "hesapla" izni de bu sayfayı açar.
    "cart.html": ["sepet", "hesapla", "urunBul"],
    "belge-onizleme.html": "sepet",
    "gonderim-basarili.html": "sepet",
    "send.html": "gonder",
    "customer.html": "musteriBul",
    "customer-hub.html": "musteriBul",
    "customer-detail.html": "musteriBul",
    "customer-cari-kart.html": "musteriBul",
    "customer-temas.html": "musteriBul",
    "customer-add.html": "musteriBul",
    "gecmis.html": "islemGecmisi",
    "raporlar.html": "raporlar",
    "reports.html": "raporlar",
    "satis-listesi.html": "satisListesi",
    "hareketler.html": "hareketler",
    // 06.12.2026: menüdeki "Son İşlemler" tuşu İşlem Geçmişi iznine bağlı — ikisinden biri yeter.
    "son-islemler.html": ["hareketler", "islemGecmisi"],
    "ziyaret.html": "ziyaret",
    "takip-gerekenler.html": "takipGerekenler",
    "vade-takip.html": "vadeTakip",
    "km.html": "kmTakip",
    "km-kayitlar.html": "kmTakip",
    "maas-hesaplama.html": "maasHesaplama",
    "ay-detay.html": "maasHesaplama",
    "avans-takibi.html": "avansTakibi",
    "odenebilir-komisyon.html": "odenebilirKomisyon",
    "bildirimler.html": "bildirimler",
    "home.html": "anaSayfa",
    // EKLENDİ (23.10.2026, Abdullah'ın isteğiyle) — "Marka Karşılaştırma"
    // (rakip ürün -> WEICON karşılığı arama sayfası).
    "marka-karsilastirma.html": "markaKarsilastirma",
    // EKLENDİ (06.12.2026, izin denetimi): bu sayfalar hiçbir izne bağlı değildi;
    // eşleşmesi olmayan sayfa kısıtlı hesabı ilk izinli sayfaya geri atıyordu.
    "bakiye-urunler.html": ["raporlar", "musteriBul"],
    "kacan-satislar.html": "raporlar",
    "avans-toplam.html": "avansTakibi",
    "yillik-km-odeme.html": "kmTakip",
    // BÖLGELER (27.12.2026): Araç KM ya da Ziyaret izni olan kısıtlı hesap görebilir (yazma yalnız kısıtsız).
    "bolgeler.html": ["kmTakip", "ziyaret"]
  };
  // Hiçbir izin eşleşmediğinde yönlendirilecek ilk uygun sayfayı bulmak için
  // taranan sıra (anahtar -> o izne ait varsayılan sayfa).
  // 07.12.2026: Ana Sayfa (yeni arayüzün girişi) EN BAŞTA — kısıtlı hesap eskiden ilk "hesapla" iznine,
  // yani eski calc.html'e düşüyordu.
  var SAYFA_IZIN_SIRASI = ["anaSayfa","sepet","hesapla","urunBul","gonder","musteriBul","islemGecmisi",
    "raporlar","satisListesi","hareketler","ziyaret","takipGerekenler","vadeTakip",
    "maasHesaplama","avansTakibi","odenebilirKomisyon","kmTakip","bildirimler",
    "markaKarsilastirma"];
  var SAYFA_IZIN_DOSYA = {
    hesapla:"cart.html", urunBul:"cart.html", sepet:"cart.html", gonder:"send.html",
    musteriBul:"customer.html", islemGecmisi:"gecmis.html", raporlar:"raporlar.html",
    satisListesi:"satis-listesi.html", hareketler:"hareketler.html", ziyaret:"ziyaret.html",
    takipGerekenler:"takip-gerekenler.html", vadeTakip:"vade-takip.html",
    maasHesaplama:"maas-hesaplama.html", netMaasHesaplama:"maas-hesaplama.html",
    avansTakibi:"avans-takibi.html", odenebilirKomisyon:"odenebilir-komisyon.html",
    anaSayfa:"home.html", kmTakip:"km.html", bildirimler:"bildirimler.html",
    markaKarsilastirma:"marka-karsilastirma.html"
  };
  // Bu sayfalar kısıtlı hesaplar için de HER ZAMAN erişilebilir — giriş/kilit
  // akışının kendisi oldukları için izin kontrolünden muaf tutulurlar.
  var KISITLI_MUSTESNA_SAYFALAR = ["login.html","pin.html","cihaz-engelli.html","erisim-reddedildi.html","cihaz-onay-bekliyor.html"];

  // İNCE AYAR (BUTON BAZLI) İZİNLER (02.10.2026, Birleşik Sayfa) — sayfa
  // seviyesinin altında, tek bir sayfa içindeki belirli düğmeleri açıp
  // kapatmak için. window.ISTAKIP_IZINLER = null demek "kısıtlı değil, her
  // şey açık" (Abdullah'ın kendi hesabı); dolu bir obje demek kısıtlı bir
  // çalışan demek — o objede YOKSA veya true İSE açık sayılır, SADECE
  // açıkça false İSE gizlenir/pasifleşir (geriye dönük uyumluluk: eski
  // çalışan kayıtlarında bu yeni anahtarlar hiç yok, hepsi "açık" kalmalı).
  // YENİ BİR İNCE AYAR İZNİ EKLEMEK İSTERSEN: calisan-erisim-render.js'teki
  // İZIN_TANIMLARI'na aynı anahtarla bir satır eklemen yeterli — burada
  // ayrıca bir şey tanımlamana gerek yok.
  window.ISTAKIP_IZINLER = undefined; // henüz çözülmedi
  window.izinVarMi = function(anahtar){
    var iz = window.ISTAKIP_IZINLER;
    return !iz || iz[anahtar] !== false;
  };
  // EKLENDİ (06.12.2026, izin denetimi): SAYFA ve KAYIT YETKİSİ anahtarları için.
  // izinVarMi tanımsız anahtarı "açık" sayar (ince ayarlar için doğru); ama
  // sayfa erişimi (kisitliSayfaKontrolu) ve veritabanı kuralları SADECE true'yu
  // kabul eder. Menü bu farktan dolayı açamayacağı sayfaları açık gösteriyordu.
  window.sayfaIzniVarMi = function(anahtar){
    var iz = window.ISTAKIP_IZINLER;
    return !iz || iz[anahtar] === true;
  };

  function kisitliSayfaKontrolu(user, cb){
    var dosyaAdi = yol.split("/").pop() || "home.html";
    if(KISITLI_MUSTESNA_SAYFALAR.indexOf(dosyaAdi) >= 0){ cb(true); return; }
    try{
      firebase.database().ref("kisitliKullanicilar/" + user.uid).once("value").then(function(snap){
        if(!snap.exists()){   // harita yok -> yönetici (kısıtlı değil) — 23.12.2026: yönetici de cihaz onayından geçer
          window.ISTAKIP_IZINLER = null; kimlikKur(user, null);
          cihazOnayKapisi(user, {hesap: "Ana hesap", yonetici: true}, function(onayli){ cb(onayli); });
          return;
        }
        var veri = snap.val() || {};
        kimlikKur(user, veri);
        if(veri.aktif === false){
          document.documentElement.style.visibility = "hidden";
          firebase.auth().signOut();
          cb(false);
          return;
        }
        // Cihaz + hesap onayı (bkz. cihazOnayKapisi). 3/3 doluysa onay ekranı "Cihaz Sınırı Doldu" der;
        // yönetici panelindeki "Onayla" da kapalıdır.
        var sinirDolu = (parseInt(veri.onayliCihazSayisi, 10) || 0) >= CIHAZ_SINIRI_AUTH;
        cihazOnayKapisi(user, {hesap: veri.kullaniciAdi || veri.ad || "", sinirDolu: sinirDolu}, function(onayli){
          if(!onayli){ cb(false); return; }
          izinKontroluneDevamEt(veri);
        });
      }).catch(function(){   // okunamazsa (çevrimdışı vb.): izinler eskisi gibi açık, ama cihaz onayı yine aranır (son bilinen onay)
        window.ISTAKIP_IZINLER = null;
        cihazOnayKapisi(user, {hesap: ""}, function(onayli){ cb(onayli); });
      });

      function izinKontroluneDevamEt(veri){
        var izinler = veri.izinler || {};
        var gerekliAnahtar = [].concat(SAYFA_IZIN_ANAHTARI[dosyaAdi] || []);
        if(gerekliAnahtar.some(function(k){ return izinler[k] === true; })){ window.ISTAKIP_IZINLER = izinler; cb(true); return; }
        // İzinsiz — izinli ilk sayfaya sessizce yönlendir, hiçbiri yoksa çıkış yap.
        var hedefAnahtar = null;
        for(var i=0; i<SAYFA_IZIN_SIRASI.length; i++){
          if(izinler[SAYFA_IZIN_SIRASI[i]] === true){ hedefAnahtar = SAYFA_IZIN_SIRASI[i]; break; }
        }
        document.documentElement.style.visibility = "hidden";
        if(!hedefAnahtar){
          firebase.auth().signOut();
          cb(false);
          return;
        }
        window.location.replace(SAYFA_IZIN_DOSYA[hedefAnahtar]);
        cb(false);
      }
    }catch(e){ window.ISTAKIP_IZINLER = null; try{ cihazOnayKapisi(user, {hesap: ""}, function(onayli){ cb(onayli); }); }catch(e2){ cb(false); } }
  }

  function aktiviteZamaniniGuncelle(){
    try{ localStorage.setItem("weicon_son_aktivite", Date.now().toString()); }catch(e){}
  }

  // Kilide düşülen anda "o ekrana ne kadar süredir dokunulmadığını" ölçer
  // (weicon_son_aktivite henüz bu fonksiyon çağrılmadan ÖNCE okunduğu için
  // hâlâ gerçek son dokunuş zamanını taşıyor). Kayıt yoksa veya saat geri
  // alınmışsa "uzun süre geçmiş" sayılır (EKRAN_SIFIRLA_ESIK_MS'in 1ms
  // üstü) — güvenli taraf.
  function sonAktiviteFarkiMs(){
    try{
      var son = parseInt(localStorage.getItem("weicon_son_aktivite")||"0", 10);
      if(!son) return EKRAN_SIFIRLA_ESIK_MS + 1;
      var fark = Date.now() - son;
      return fark < 0 ? (EKRAN_SIFIRLA_ESIK_MS + 1) : fark;
    }catch(e){ return 0; }
  }

  // PIN'e yönlendirmeden hemen önce çağrılır: hem dönüş sayfasını hem de
  // "bu ayrılık 30 dakikadan uzun mu" bilgisini kaydeder — pin-render.js
  // PIN başarılı girilince ikisini birden okuyup karar verir.
  function donusSayfasiniKaydet(){
    try{
      localStorage.setItem("weicon_pin_donus_sayfa", window.location.pathname + window.location.search);
      localStorage.setItem("weicon_pin_donus_uzun_sure", (sonAktiviteFarkiMs() > EKRAN_SIFIRLA_ESIK_MS) ? "1" : "0");
    }catch(e){}
  }

  function gecenSureDurumu(){
    try{
      var son = parseInt(localStorage.getItem("weicon_son_aktivite")||"0", 10);
      // Kayıt yoksa (tarayıcı verisi silinmiş / yeni cihaz / bozuk kayıt)
      // eskiden "kilit yok" sayılıyordu — bu, bazı cihazlarda PIN'in hiç
      // sorulmamasının nedenlerinden biriydi. Artık KİLİTLİ sayılır.
      if(!son) return 1;
      var fark = Date.now() - son;
      if(fark < 0) return 1;                 // saat geri alınmışsa da kilitli say
      if(fark > TAM_GIRIS_ESIK_MS) return 2;
      if(fark > PIN_KILIT_ESIK_MS) return 1;
      return 0;
    }catch(e){ return 0; }
  }

  // SAYFA YÜKLENMEDEN GERİ DÖNÜŞ KONTROLÜ: Uygulama arka plana atılıp (başka
  // uygulamaya geçme, ekran kilidi) geri gelindiğinde tarayıcı bazen sayfayı
  // YENİDEN YÜKLEMEZ (telefonun belleğine ve tarayıcıya göre değişir — S22,
  // iPhone ve iPad'de farklı davranır). Eskiden PIN kontrolü SADECE sayfa
  // yüklenirken yapıldığı için, sayfa yenilenmeyen cihazda PIN hiç sorulmuyordu.
  // Şimdi sayfa tekrar görünür olduğunda da aynı kontrol yapılır.
  var kilitleniyor = false;

  // ============================================================
  // GÜNÜN İLK GİRİŞİ HER ZAMAN ŞİFRE İLE (08.11.2026, Abdullah'ın isteği)
  // Şifreyle (e-posta/kullanıcı adı + şifre) yapılan son başarılı girişin
  // TAKVİM GÜNÜ weicon_son_sifre_gunu'nda tutulur. Oturum açık olsa bile
  // bugünün şifreli girişi yoksa (gece 00:00'dan sonraki ilk açılış) çıkış
  // yaptırılıp Giriş ekranına gönderilir; PIN o gün için yetmez. Şifreyle
  // girildikten sonra o günün diğer kilit açmaları PIN iledir.
  // Güncelleme öncesinden açık kalmış oturumda kayıt yoksa bugün sayılır
  // (ilk kurulumda herkesi bir kerelik şifreye düşürmemek için).
  // Kontrol sayfa açılışında ve uygulama öne gelince/önbellekten dönünce
  // yapılır; kullanım sırasında zamanlayıcıyla KESİLMEZ.
  // ============================================================
  var SIFRE_GUNU_ANAHTAR = "weicon_son_sifre_gunu";
  var GUN_ILK_GIRIS_NEDENI = "weicon_gun_ilk_giris_nedeni";
  function bugunAnahtari(){
    var d = new Date();
    return d.getFullYear() + "-" + ("0"+(d.getMonth()+1)).slice(-2) + "-" + ("0"+d.getDate()).slice(-2);
  }
  function sifreGunuKaydet(){
    try{ localStorage.setItem(SIFRE_GUNU_ANAHTAR, bugunAnahtari()); }catch(e){}
  }
  function gunSifreGerekliMi(){
    try{
      var k = localStorage.getItem(SIFRE_GUNU_ANAHTAR);
      if(!k){ sifreGunuKaydet(); return false; }
      return k !== bugunAnahtari();
    }catch(e){ return false; }
  }
  function gunSifreKontrolu(user){
    try{
      if(!user || buSayfaLogin || buSayfaCihazEngelli || buSayfaOnayBekliyor) return false;
      if(!gunSifreGerekliMi()) return false;
      try{ localStorage.setItem(GUN_ILK_GIRIS_NEDENI, "1"); }catch(e){}
      kilitleniyor = true;
      document.documentElement.style.visibility = "hidden";
      firebase.auth().signOut();
      return true;
    }catch(e){ return false; }
  }
  function geriDonusGunKontrolu(){
    try{ gunSifreKontrolu(firebase.auth().currentUser); }catch(e){}
  }
  document.addEventListener("visibilitychange", function(){
    if(!document.hidden) geriDonusGunKontrolu();
  });
  window.addEventListener("pageshow", function(ev){
    if(ev.persisted) geriDonusGunKontrolu();
  });

  function geriDonusKilitKontrolu(){
    if(kilitleniyor || buSayfaLogin || buSayfaPin || buSayfaCihazEngelli || buSayfaOnayBekliyor) return;
    try{ if(!firebase.auth().currentUser) return; }catch(e){ return; }
    var durum = gecenSureDurumu();
    if(durum === 0) return;
    kilitleniyor = true;
    document.documentElement.style.visibility = "hidden"; // içerik bir an bile görünmesin
    if(durum === 2){ firebase.auth().signOut(); }
    else {
      // Kaldığı yerden devam (22.09.2026, 30 dk eşiği 20.10.2026'da
      // eklendi): PIN sonrası her zaman Ana Sayfa'ya atılmak yerine,
      // kilitlenme anındaki sayfaya dönülsün diye tam adresi (yol + arama
      // parametreleri) kaydediyoruz — ama SADECE 30 dakikadan kısa bir
      // ayrılıksa. pin-render.js başarılı girişte bunu okuyup karar verir.
      donusSayfasiniKaydet();
      window.location.replace("pin.html");
    }
  }
  document.addEventListener("visibilitychange", function(){
    if(!document.hidden) geriDonusKilitKontrolu();
  });
  window.addEventListener("pageshow", function(ev){
    if(ev.persisted) geriDonusKilitKontrolu();   // geri/ileri önbelleğinden dönüş
  });
  window.addEventListener("focus", geriDonusKilitKontrolu);

  // PERİYODİK GÜVENLİK AĞI (30.09.2026): iOS'ta (iPhone/iPad, Safari standalone
  // PWA) uygulama arka plandan öne alındığında "visibilitychange"/"focus"
  // olayları Samsung/Android'deki kadar güvenilir tetiklenmiyor — bu yüzden
  // kilit kontrolü hiç çalışmadan oturum sonsuza kadar açık kalabiliyordu
  // (Samsung'da her seferinde soruyor, iPhone/iPad'de hiç sormuyordu; hedefimiz
  // ikisinde de AYNI kurala uymasıydı). Bu 20 saniyelik zamanlayıcı, olay
  // tetiklenmese bile süreyi düzenli kontrol eder. AKTİF KULLANIMI KESMEZ:
  // gecenSureDurumu() dokunma/kaydırma/yazma oldukça tazelenen zaman damgasına
  // bakıyor, yani ekrana dokunmaya devam ettiğin sürece (durum===0) bu
  // zamanlayıcı hiçbir şey yapmaz, işlemin ortasında seni asla PIN/şifre
  // ekranına atmaz — sadece GERÇEKTEN 5/120 dakika dokunulmamışsa devreye girer.
  setInterval(geriDonusKilitKontrolu, 20000);

  // GERÇEK KULLANIM TAKİBİ: Zaman damgası eskiden sadece sayfa açılırken
  // yenileniyordu. Artık ekrana dokunma/kaydırma/tuş vuruşu da (en fazla 2 sn'de
  // bir yazılarak) yeniler. PIN ekranında yenilenmez — aksi hâlde PIN ekranına
  // dokunmak kilidi kırardı.
  //
  // DÜZELTME (05.10.2026, Abdullah'ın iPad 9/iOS'ta bildirdiği hata — video
  // ile doğrulandı): iOS, arka plana alınan bir sekme/PWA'da JS
  // zamanlayıcılarını (setInterval dahil) durduruyor — yani yukarıdaki
  // 20 saniyelik "geriDonusKilitKontrolu" güvenlik ağı da, "visibilitychange"/
  // "focus" olayları da (bkz. yukarıdaki not) tam güvenmemiz gereken anda
  // (uygulama arka plandan öne geldiğinde) çalışmayabiliyor. Eskiden bu
  // durumda kullanıcının ekrana attığı İLK dokunuş sadece zaman damgasını
  // ("son aktivite") olduğu gibi şimdiye güncelliyordu — kilit kontrolünü
  // HİÇ çalıştırmadan — böylece gerçekte PIN/şifre istenmesi gereken bir
  // dönüş, sanki hiç boşluk yokmuş gibi sessizce "temizleniyor" ve program
  // şifre/PIN sormadan doğrudan açık kalıyordu. Şimdi her etkileşimde ÖNCE
  // kilit kontrolü (geriDonusKilitKontrolu) çalıştırılıyor — kilitliyse
  // PIN/login'e yönlendirir ve zaman damgası GÜNCELLENMEZ; kilitli değilse
  // (normal kullanım) hiçbir şey değişmez, zaman damgası her zamanki gibi
  // tazelenir. Böylece setInterval/visibilitychange çalışmasa bile, ilk
  // dokunuş kendisi güvenlik kontrolünü garantiliyor.
  if(!buSayfaPin){
    var sonEtkilesimYazimi = 0;
    var etkilesimKaydet = function(){
      var t = Date.now();
      if(t - sonEtkilesimYazimi < 2000) return;
      if(kilitleniyor) return;
      sonEtkilesimYazimi = t;
      geriDonusKilitKontrolu();
      if(kilitleniyor) return; // kilit tetiklendi (PIN/login'e yönlendiriliyor) — aktiviteyi güncelleme
      aktiviteZamaniniGuncelle();
    };
    ["touchstart","pointerdown","mousedown","keydown","scroll","input"].forEach(function(ad){
      window.addEventListener(ad, etkilesimKaydet, {passive:true, capture:true});
    });
  }

  // ÇEVRİMDIŞI FARKINDALIK BANNER'I — Firebase Realtime Database yazma
  // işlemlerini bağlantı kesikken de otomatik kuyruğa alıp bağlantı gelince
  // gönderir (SDK'nın kendi varsayılan davranışı), ama kullanıcı bunun
  // farkında olmalı — aksi hâlde "kaydettim ama gitti mi gitmedi mi" belirsizliği
  // yaşanır. Bu yüzden basit bir banner ile durumu her sayfada gösteriyoruz.
  function cevrimdisiBannerOlustur(){
    if(document.getElementById("cevrimdisiBanner")) return;
    var b = document.createElement("div");
    b.id = "cevrimdisiBanner";
    b.textContent = "📴 Çevrimdışısın — kayıtların bağlantı gelince otomatik gönderilecek.";
    b.style.cssText = "display:none;position:fixed;top:0;left:0;right:0;background:#f2994a;color:#fff;text-align:center;padding:8px 12px;font-size:12px;font-weight:800;z-index:99998;";
    document.body.insertBefore(b, document.body.firstChild);
  }

  function cevrimdisiDurumGuncelle(){
    cevrimdisiBannerOlustur();
    var b = document.getElementById("cevrimdisiBanner");
    if(b) b.style.display = navigator.onLine ? "none" : "block";
  }

  window.addEventListener("online", cevrimdisiDurumGuncelle);
  window.addEventListener("offline", cevrimdisiDurumGuncelle);
  document.addEventListener("DOMContentLoaded", cevrimdisiDurumGuncelle);

  // GÜNLÜK ARAÇ KM HATIRLATMA (08.11.2026: 13:00 sonrası kilit/zorunlu
  // yönlendirme KALDIRILDI — hatırlatma yalnızca 06:00-13:00 arası çıkar,
  // "1 Saat Ertele" devam eder).
  // (ilk sürüm: 16.10.2026 — Abdullah'ın ayrı
  // bir oturumda hazırlattığı paket; 20.10.2026'daki PIN "kaldığı yerden
  // devam" güncellemesinde auth.js'in bu bloğu yanlışlıkla atlanmış/
  // kaybolmuştu — 22.10.2026'da yüklediği orijinal paketten BİREBİR
  // AYNI mantıkla geri eklendi, tek değişen auth.js'in geri kalanıyla
  // bütünleşmesi). Mevcut km.html ve KmData kayıt yapısını kullanır;
  // yeni giriş sayfası oluşturmaz ve KM hesaplama/kayıt fonksiyonlarına
  // müdahale etmez.
  var KM_GUNLUK_HATIRLATMA_SNOOZE = "weicon_km_hatirlatma_erteleme";
  var KM_GUNLUK_HATIRLATMA_GOSTERILDI = "weicon_km_hatirlatma_gosterildi";
  var KM_GUNLUK_KONTROL_TIMER = null;
  function kmYerelTarihAnahtari(d){
    d = d || new Date();
    return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);
  }
  function kmSaatDakika(d){ return d.getHours()*60+d.getMinutes(); }
  function kmSaatKur(d, saat, dakika){ var x=new Date(d.getTime()); x.setHours(saat,dakika,0,0); return x; }

  // ANA EKRAN KISAYOLU ROZETİ (28.10.2026, Abdullah onayı — görsel mockup
  // üzerinden iki turda netleşti): "📄 Belge Önizleme" boşluk işinden sonraki
  // talep. iOS/Android'in "App Badge" (Uygulama Rozeti) API'si SADECE bir
  // tam sayı kabul eder — harf/metin/renk DEĞİŞTİRİLEMEZ (navigator.
  // setAppBadge(sayı) — OS bunu hep kırmızı daire + beyaz rakam çizer).
  // Bu yüzden Abdullah'la konuşulup netleşen gerçekçi karşılığı: 06:00-13:00
  // arası bugünün KM'si girilmemişse rozet "1" gösterir, girilince veya
  // 13:00 geçince rozet tamamen KALKAR (yeşile dönmüyor — OS buna izin
  // vermiyor). YENİ bir Firebase okuması YOK — aşağıdaki kaydiKontrolEt()
  // zaten her sayfa açılışında bu kaydı okuyor, rozet onun sonucunu
  // kullanıyor. Push/arka plan altyapısı YOK — rozet SADECE uygulama her
  // açıldığında (bu fonksiyon zaten her sayfada çalıştığı için) tazelenir,
  // uygulama hiç açılmazsa güncellenmez (Abdullah'a bu sınır açıkça
  // söylendi ve onaylandı).
  var KM_BASLANGIC_DK = 6*60, KM_BITIS_DK = 13*60;
  function kmRozetGuncelle(kmVar){
    try{
      if(!("setAppBadge" in navigator)) return;
      var dk = kmSaatDakika(new Date());
      if(!kmVar && dk>=KM_BASLANGIC_DK && dk<KM_BITIS_DK){
        navigator.setAppBadge(1).catch(function(){});
      } else if("clearAppBadge" in navigator){
        navigator.clearAppBadge().catch(function(){});
      }
    }catch(e){}
  }

  // HATA DÜZELTME (29.10.2026, devam — Abdullah güncellemeyi yükledikten
  // SONRA da rozet hâlâ çıkmadı): asıl kök neden PIN sayfasıyla ilgili
  // değilmiş — manifest.json'daki launch_handler.client_mode "focus-existing"
  // YÜZÜNDEN, uygulama arka planda (askıda) açık kalmışken ana ekran
  // ikonuna dokunmak YENİ bir sayfa yüklemesi YAPMAZ, sadece var olan
  // pencereyi öne getirir. auth.js'in TÜM mantığı (onAuthStateChanged →
  // kmGunlukKontrolu → kmRozetGuncelle) SADECE bir sayfa gerçekten
  // yüklendiğinde bir kez çalıştığı için, bu "öne getirme" durumunda rozet
  // ASLA tazelenmiyordu — bu, uygulama hangi sayfada bırakılmış olursa
  // olsun geçerli (pin.html olması bile şart değil). Çözüm: uygulama her
  // ÖN PLANA geldiğinde (visibilitychange → "visible") rozeti yeniden
  // kontrol et. Bu, kullanıcıyı bulunduğu sayfadan ATMAZ, formunu/işini
  // bozmaz — manifest'teki launch_handler ayarına hiç dokunulmadı.
  function kmRozetOnPlanaGelinceTazele(){
    try{
      var u = firebase.auth().currentUser;
      if(!u || !("setAppBadge" in navigator)) return;
      firebase.database().ref("kmTakip/"+kmYerelTarihAnahtari()).once("value").then(function(snap){
        var kayit = snap.val();
        var kmVar = !!(kayit && kayit.km!==undefined && kayit.km!==null && String(kayit.km).trim()!=="");
        kmRozetGuncelle(kmVar);
      }).catch(function(){});
    }catch(e){}
  }
  try{
    document.addEventListener("visibilitychange", function(){
      if(document.visibilityState === "visible") kmRozetOnPlanaGelinceTazele();
    });
  }catch(e){}

  function kmGunlukKontrolu(user, tamam){
    if(!user || buSayfaLogin || buSayfaPin || buSayfaCihazEngelli || buSayfaOnayBekliyor || window.location.pathname.split("/").pop()==="erisim-reddedildi.html"){
      // HATA DÜZELTME (29.10.2026, Abdullah bildirdi — "rozet sayısı
      // çıkmadı"): manifest.json'da start_url "/TKP/pin.html" — yani
      // uygulama ana ekran kısayolundan HER AÇILIŞTA önce PIN ekranına
      // düşüyor. Bu blok (buSayfaPin true olunca) aşağıdaki TÜM mantığı
      // (kaydiKontrolEt → kmRozetGuncelle dahil) atlayıp direkt dönüyordu
      // — yani rozet, kullanıcı PIN'i girip BAŞKA bir sayfaya (home.html
      // gibi) geçmeden ASLA tazelenmiyordu. Kullanıcı sadece ana ekrandaki
      // ikona bakıp uygulamayı açmadıysa (veya açıp PIN ekranında kaldıysa)
      // rozet dünkü son durumunda donuk kalıyordu. Artık PIN ekranındayken
      // de — kilidi açmadan, SADECE rozet için — Firebase'den bugünün KM
      // kaydı okunup rozet tazeleniyor; PIN/yönlendirme mantığına
      // DOKUNULMADI.
      if(user && buSayfaPin && ("setAppBadge" in navigator)){
        try{
          firebase.database().ref("kmTakip/"+kmYerelTarihAnahtari()).once("value").then(function(snap){
            var kayit = snap.val();
            var kmVar = !!(kayit && kayit.km!==undefined && kayit.km!==null && String(kayit.km).trim()!=="");
            kmRozetGuncelle(kmVar);
          }).catch(function(){});
        }catch(e){}
      }
      tamam(); return;
    }
    // KM giriş formu bizzat erişilebilir kalır; mevcut modüle yönlendirilir.
    var dosya = window.location.pathname.split("/").pop() || "home.html";
    var kmSayfasi = dosya === "km.html";
    var simdi = new Date();
    var dakika = kmSaatDakika(simdi);
    var baslangic = 6*60, bitis = 13*60;
    try{ if(KM_GUNLUK_KONTROL_TIMER) clearTimeout(KM_GUNLUK_KONTROL_TIMER); }catch(e){}

    function timerKur(hedef){
      var ms = Math.max(1000, hedef.getTime()-Date.now());
      KM_GUNLUK_KONTROL_TIMER = setTimeout(function(){ kmGunlukKontrolu(firebase.auth().currentUser, function(){}); }, ms);
    }
    function hatirlatmaGoster(){
      if(kmSayfasi || !document.body || document.getElementById("istakipKmGunlukOverlay")) return;
      var overlay=document.createElement("div");
      overlay.id="istakipKmGunlukOverlay";
      overlay.style.cssText="position:fixed;inset:0;z-index:100000;background:rgba(9,28,54,.70);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;font-family:Arial,sans-serif;";
      var kutu=document.createElement("div");
      kutu.style.cssText="width:100%;max-width:390px;background:#fff;border-radius:16px;padding:22px 18px 18px;box-sizing:border-box;box-shadow:0 18px 55px rgba(0,0,0,.28);text-align:center;color:#17365f;";
      var ikon=document.createElement("div"); ikon.textContent="🚗"; ikon.style.cssText="font-size:38px;margin-bottom:8px;";
      var baslik=document.createElement("div"); baslik.textContent="Günlük Araç KM Girişi"; baslik.style.cssText="font-size:21px;font-weight:800;margin:0 0 12px;";
      var metin=document.createElement("p"); metin.textContent="Bugünün ("+("0"+simdi.getDate()).slice(-2)+"."+("0"+(simdi.getMonth()+1)).slice(-2)+"."+simdi.getFullYear()+") tarihli araç KM girişi henüz yapılmamış."; metin.style.cssText="font-size:15px;line-height:1.5;margin:0 0 18px;color:#34445b;";
      var git=document.createElement("button"); git.type="button"; git.textContent="🚘  KM Giriş Sayfasına Git"; git.style.cssText="display:block;width:100%;border:0;border-radius:10px;padding:14px 10px;background:linear-gradient(135deg,#1684f8,#0758cf);color:#fff;font-size:15px;font-weight:800;margin-bottom:10px;";
      git.onclick=function(){ window.location.href="km.html?kmHatirlatma=1"; };
      var ertele=document.createElement("button"); ertele.type="button"; ertele.textContent="◷  1 Saat Ertele"; ertele.style.cssText="display:block;width:100%;border:1px solid #e05b5b;border-radius:10px;padding:13px 10px;background:#fff;color:#c62828;font-size:15px;font-weight:800;";
      ertele.onclick=function(){
        try{ localStorage.setItem(KM_GUNLUK_HATIRLATMA_SNOOZE,String(Date.now()+60*60*1000)); localStorage.setItem(KM_GUNLUK_HATIRLATMA_GOSTERILDI,kmYerelTarihAnahtari()); }catch(e){}
        overlay.remove();
        var hedef=new Date(Date.now()+60*60*1000), kilit=kmSaatKur(new Date(),13,0);
        if(kilit.getTime()<hedef.getTime()) hedef=kilit;
        timerKur(hedef);
      };
      kutu.appendChild(ikon); kutu.appendChild(baslik); kutu.appendChild(metin); kutu.appendChild(git); kutu.appendChild(ertele); overlay.appendChild(kutu); document.body.appendChild(overlay);
    }
    function kaydiKontrolEt(){
      // Okuma hatasında kullanıcıyı yanlışlıkla kilitleme; yalnızca kayıt
      // açıkça bulunamadığında hatırlatma/kısıtlama uygula.
      firebase.database().ref("kmTakip/"+kmYerelTarihAnahtari(simdi)).once("value").then(function(snap){
        var kayit=snap.val();
        var kmVar=!!(kayit && kayit.km!==undefined && kayit.km!==null && String(kayit.km).trim()!=="");
        kmRozetGuncelle(kmVar);
        if(kmVar){
          try{ localStorage.removeItem(KM_GUNLUK_HATIRLATMA_SNOOZE); localStorage.removeItem(KM_GUNLUK_HATIRLATMA_GOSTERILDI); }catch(e){}
          tamam(); return;
        }
        var simdiKontrol=new Date(), dk=kmSaatDakika(simdiKontrol);
        if(dk>=bitis){
          // 13:00 SONRASI (08.11.2026, Abdullah): hatırlatma çıkmaz ve sistem
          // KİLİTLENMEZ (eskiden km.html'e zorlanırdı). Açık kalmış bir
          // hatırlatma penceresi varsa kapatılır.
          var acik=document.getElementById("istakipKmGunlukOverlay"); if(acik) acik.remove();
          tamam(); return;
        }
        if(dk<baslangic){
          tamam(); timerKur(kmSaatKur(simdiKontrol,6,0)); return;
        }
        if(kmSayfasi){ tamam(); timerKur(kmSaatKur(simdiKontrol,13,0)); return; }
        var ertelenme=0;
        try{ ertelenme=parseInt(localStorage.getItem(KM_GUNLUK_HATIRLATMA_SNOOZE)||"0",10)||0; }catch(e){}
        if(ertelenme>Date.now()){
          tamam(); var sonraki=new Date(ertelenme), kilitSaati=kmSaatKur(simdiKontrol,13,0);
          if(kilitSaati.getTime()<sonraki.getTime()) sonraki=kilitSaati;
          timerKur(sonraki); return;
        }
        tamam(); hatirlatmaGoster();
        timerKur(kmSaatKur(simdiKontrol,13,0));
      }).catch(function(err){ console.warn("Günlük KM kontrolü okunamadı; program normal açılıyor.",err); tamam(); });
    }
    // 06:00 öncesinde kayda bakmak gerekmez; 06:00 başlangıcında kontrol başlar.
    if(dakika<baslangic){ kmRozetGuncelle(true); tamam(); timerKur(kmSaatKur(simdi,6,0)); return; }
    kaydiKontrolEt();
  }

  function normalAkisiIsle(user){
    if(user){
      // Giriş sayfasındaysak (yeni tamamlanmış bir giriş demektir), bayat
      // "son aktivite" zaman damgası yüzünden yanlışlıkla anında çıkışa
      // zorlamayı önlemek için aktiviteyi HEMEN tazeleyip durum kontrolünü
      // hiç uygulamadan doğrudan Ana Sayfa'ya geç.
      if(buSayfaLogin){
        // DÜZELTME (22.10.2026, Abdullah'ın bildirdiği hata) — "Giriş Linki"
        // (?kullanici=... ile açılan link) KESİNLİKLE o kullanıcı için bir
        // giriş formu göstermek amaçlı. Cihazda BAŞKA bir hesap (örn.
        // Abdullah'ın kendi hesabı) zaten açık kalmışsa, eskiden buradaki
        // kod sessizce o hesapla home.html'e geçiyordu — link hiç
        // denenmeden "tüm sistemlere erişim var" gibi görünüyordu. Linkte
        // ?kullanici= varsa önce mevcut oturumdan çıkış yapıp GERÇEKTEN
        // giriş formunu gösteriyoruz; bu dal tekrar user=null ile
        // tetiklenince aşağıdaki "else" kolu formu zaten görünür yapıyor.
        // DÜZELTME (22.10.2026) — Bu kontrol SADECE "sayfa yeni açıldığında
        // ZATEN BAŞKA bir oturum açıktı" durumu için; BU formdan az önce
        // TAMAMLANMIŞ gerçek bir girişi (window.istakipGirisFormundanDenendi,
        // login-render.js'te girisYap() tıklanır tıklanmaz true olur) YANLIŞ
        // ALARM sayıp hemen çıkış yapmamalı — aksi hâlde başarılı bir giriş
        // bile anında kendini sonsuza dek "Giriş yapılıyor..." durumunda
        // kilitli bırakıyordu (Abdullah'ın bildirdiği hata).
        var zorlaGirisFormu = false;
        try{ zorlaGirisFormu = /[?&]kullanici=/.test(window.location.search) && !window.istakipGirisFormundanDenendi; }catch(e){}
        if(zorlaGirisFormu){
          firebase.auth().signOut();
          return;
        }
        // Bu formdan az önce şifreyle girildi: günün şifreli girişi tamam.
        if(window.istakipGirisFormundanDenendi){
          sifreGunuKaydet();
          try{ localStorage.removeItem(GUN_ILK_GIRIS_NEDENI); }catch(e){}
          // GÜVENLİK PAKETİ (20.12.2026): Ana Sayfa'ya geçmeden önce giriş kaydı + (varsa) güvenlik sorusu.
          girisSonrasi(user, function(){
            // 26.12.2026: 3. adım — cihaz adı (yoksa) girişten sonra sorulur (login-render.js).
            var git = function(){ aktiviteZamaniniGuncelle(); window.location.href = "home.html"; };
            if(typeof window.istakipCihazAdiAdimi === "function") window.istakipCihazAdiAdimi(git); else git();
          });
          return;
        }
        aktiviteZamaniniGuncelle();
        window.location.href = "home.html";
        return;
      }
      // GÜVENLİK PAKETİ (20.12.2026): şifre doğru girilip güvenlik sorusu cevaplanmadan başka bir sayfaya
      // doğrudan gidilirse (adres çubuğu, geri tuşu) oturum kapatılır; soru adımı atlanamasın.
      var ekBekliyor = false;
      try{ ekBekliyor = localStorage.getItem(EK_DOGRULAMA_ANAHTAR) === "1"; }catch(e){}
      if(ekBekliyor){
        document.documentElement.style.visibility = "hidden";
        firebase.auth().signOut();
        return;
      }
      if(gunSifreKontrolu(user)) return;   // günün ilk girişi şifre ile (signOut → login.html)
      // 23.12.2026: Onay Bekleniyor ekranı oturum açık bekler; orada PIN / 2 saat kilidi aranmaz
      // (onay gelince Ana Sayfa'ya geçerken normal kontroller yine çalışır).
      if(buSayfaOnayBekliyor){ document.documentElement.style.visibility = "visible"; return; }
      var durum = gecenSureDurumu();
      if(durum === 2){
        firebase.auth().signOut();
        return; // signOut tekrar tetikleyecek (user=null dalı çalışacak)
      }
      if(durum === 1 && !buSayfaPin){
        donusSayfasiniKaydet();
        window.location.href = "pin.html";
        return;
      }
      if(!buSayfaCihazEngelli && !buSayfaOnayBekliyor){
        cihazEngelliMi(function(engelli){
          if(engelli){
            cihazEngelUyarisiYaz(user);
            firebase.auth().signOut().then(function(){
              window.location.href = "cihaz-engelli.html";
            });
            return;
          }
          kisitliSayfaKontrolu(user, function(izinVar){
            if(!izinVar) return; // yönlendirme/çıkış zaten tetiklendi
            kmGunlukKontrolu(user, function(){
              document.documentElement.style.visibility = "visible";
              if(!buSayfaPin) aktiviteZamaniniGuncelle();
              cihazKaydiGuncelle(user);
              window.dispatchEvent(new CustomEvent("istakipAuthHazir", {detail:{user:user}}));
            });
          });
        });
        return;
      }
      kisitliSayfaKontrolu(user, function(izinVar){
        if(!izinVar) return;
        kmGunlukKontrolu(user, function(){
          document.documentElement.style.visibility = "visible";
          if(!buSayfaPin) aktiviteZamaniniGuncelle();
          window.dispatchEvent(new CustomEvent("istakipAuthHazir", {detail:{user:user}}));
        });
      });
    } else {
      if(buSayfaCihazEngelli || buSayfaOnayBekliyor){
        document.documentElement.style.visibility = "visible";
      } else if(!buSayfaLogin){
        window.location.href = "login.html";
      } else {
        document.documentElement.style.visibility = "visible";
      }
    }
  }

  // ---- YARIM İŞLEM 30 DAKİKA KURALI (27.12.2026, Abdullah — KESİN KURAL) ----
  // Kaydedilmemiş sepet + seçili müşteri + İşlem Yap seçimleri (fatura/teslimat/yetkili/vade…) 30 dakika işleme
  // dokunulmazsa HER sayfada sıfırlanır (eskiden yalnız Sepet sayfası 10 dk sayıyordu). Damga
  // (weiconv2_sepet_baslangic_zamani) sepet değişince ve işlem sayfalarında dokunuşta yenilenir. Kaydedilmiş
  // belgeler ve Beklet ile kenara alınan işlemler SİLİNMEZ. Anahtar listesi cart-render.js
  // sepetOturumAnahtarlariniTemizle ile aynı olmalı.
  var YARIM_SURE_MS = 30 * 60 * 1000, YARIM_DAMGA = "weiconv2_sepet_baslangic_zamani";
  var YARIM_ANAHTARLAR = ["weiconv2_sepet_kur_override","weiconv2_onceden_secilen_tip","weiconv2_hesapla_duzenle_idx",
    "weiconv2_ilerlet_kaynak","weiconv2_islem_yap_akisi","weiconv2_secili_iletisim",
    "weiconv2_son_kaydedilen_belge","weiconv2_gonderim_kanali","weicon_secili_musteri",
    "weiconv2_musteri_donus_sayfa","weiconv2_musteri_arama_durumu",
    "weiconv2_sepet_musteri_baglantisi","weiconv2_sepetten_cari_acildi",
    "weiconv2_gonderden_cari_acildi","weiconv2_gonder_kanal_acik","weiconv2_gonderden_secim_uygula"];
  var ISLEM_SAYFALARI = ["cart.html","send.html","belge-onizleme.html"];
  function yarimIslemVarMi(){
    try{
      var s = JSON.parse(localStorage.getItem("weiconv2_sepet") || "[]");
      return (Array.isArray(s) && s.length > 0) || !!localStorage.getItem("weicon_secili_musteri")
        || !!localStorage.getItem("weiconv2_ilerlet_kaynak") || !!localStorage.getItem("weiconv2_secili_iletisim");
    }catch(e){ return false; }
  }
  function yarimIslemKontrol(){
    try{
      if(!yarimIslemVarMi()){ localStorage.removeItem(YARIM_DAMGA); return; }
      var d = parseInt(localStorage.getItem(YARIM_DAMGA), 10);
      if(!d){ localStorage.setItem(YARIM_DAMGA, String(Date.now())); return; }
      if(Date.now() - d <= YARIM_SURE_MS) return;
      YARIM_ANAHTARLAR.forEach(function(k){ try{ localStorage.removeItem(k); }catch(e){} });
      if(window.CartData && typeof CartData.sifirla === "function"){
        CartData.sifirla(function(){ try{ if(typeof sayfayiCiz === "function") sayfayiCiz(); }catch(e){} });
      } else {
        localStorage.setItem("weiconv2_sepet", "[]");
        localStorage.removeItem(YARIM_DAMGA);
        localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now()));
        try{
          var u = firebase.auth().currentUser;
          if(u) firebase.database().ref("sepetTaslak/" + u.uid).set({sepet: [], zaman: Date.now()}).catch(function(){});
        }catch(e){}
      }
      // Sepet / Gönder ekranındaysa yarım işlem ekranda kalmasın: Ana Sayfa'ya dönülür.
      var dosya = window.location.pathname.split("/").pop();
      if(dosya === "send.html" || dosya === "belge-onizleme.html") window.location.replace("home.html");
    }catch(e){}
  }
  window.istakipYarimIslemKontrol = yarimIslemKontrol;
  (function(){
    var dosya = window.location.pathname.split("/").pop() || "home.html";
    if(buSayfaLogin || buSayfaPin) return;
    yarimIslemKontrol();
    setInterval(yarimIslemKontrol, 60000);
    document.addEventListener("visibilitychange", function(){ if(!document.hidden) yarimIslemKontrol(); });
    window.addEventListener("pageshow", yarimIslemKontrol);
    if(ISLEM_SAYFALARI.indexOf(dosya) < 0) return;
    // İşlem sayfasında dokunuş = işlem sürüyor: damga yenilenir (30 sn'de bir).
    var son = 0;
    ["touchstart","pointerdown","keydown","input"].forEach(function(ad){
      document.addEventListener(ad, function(){
        var t = Date.now(); if(t - son < 30000) return; son = t;
        try{ if(yarimIslemVarMi()) localStorage.setItem(YARIM_DAMGA, String(t)); }catch(e){}
      }, {passive: true, capture: true});
    });
  })();

  firebase.auth().onAuthStateChanged(function(user){
    normalAkisiIsle(user);
  });

})();
