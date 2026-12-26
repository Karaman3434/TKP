/*
  login-render.js
  ===============
  Giriş formunun onclick mantığı. Firebase'in kendi auth.js'i (paylaşılan
  dosya) zaten oturum durumunu izliyor ve başarılı girişte otomatik olarak
  home.html'e yönlendiriyor — bu dosya sadece formu Firebase'e bağlıyor.
*/

document.addEventListener("DOMContentLoaded", function(){
  var btn = document.getElementById("girisBtn");
  var hataEl = document.getElementById("girisHata");

  // EKLENDİ (22.10.2026, Abdullah'ın isteğiyle) — "Giriş Linki" özelliği:
  // ...login.html?kullanici=<ad> ile açılan link, kullanıcı adını otomatik
  // doldurur; şifreyi çalışan kendisi yazar (şifre linkte YOKTUR).
  try{
    var url = new URL(window.location.href);
    var onDoldurDeger = url.searchParams.get("kullanici");
    if(onDoldurDeger){
      document.getElementById("girisEmail").value = onDoldurDeger;
      document.getElementById("girisSifre").focus();
    }
  }catch(e){}

  window.addEventListener("error", function(ev){
    console.error("Sayfa hatası:", ev);
    hataEl.textContent = "Sayfa hatası: " + ev.message;
    hataEl.hidden = false;
    btn.disabled = false;
    btn.textContent = "Giriş Yap";
  });
  window.addEventListener("unhandledrejection", function(ev){
    console.error("Yakalanmamış promise hatası:", ev);
    hataEl.textContent = "Hata: " + (ev.reason && ev.reason.message ? ev.reason.message : ev.reason);
    hataEl.hidden = false;
    btn.disabled = false;
    btn.textContent = "Giriş Yap";
  });

  // Çalışan hesapları e-posta yerine Abdullah'ın belirlediği kullanıcı
  // adıyla girer (01.10.2026) — "@" içermeyen bir değer, Firebase Auth'un
  // e-posta/şifre sağlayıcısı için arka planda sahte bir e-postaya çevrilir.
  // Bu dönüşüm calisan-erisim-render.js'teki hesap oluşturma ile AYNI
  // sabiti (ISTAKIP_CALISAN_EMAIL_DOMAINI) kullanmalı.
  function girisDegeriEpostaYap(deger){
    deger = String(deger).trim();
    if(deger.indexOf("@") >= 0) return deger;
    return deger.toLowerCase().replace(/\s+/g,"") + ISTAKIP_CALISAN_EMAIL_DOMAINI;
  }

  function girisYap(){
    var girilenDeger = document.getElementById("girisEmail").value.trim();
    var sifre = document.getElementById("girisSifre").value;
    hataEl.hidden = true;
    if(!girilenDeger || !sifre){
      hataEl.textContent = "E-posta/kullanıcı adı ve şifre girin.";
      hataEl.hidden = false;
      return;
    }
    var email = girisDegeriEpostaYap(girilenDeger);
    // DÜZELTME (22.10.2026, Abdullah'ın bildirdiği hata) — auth.js'teki
    // "?kullanici= linki + zaten açık oturum" kontrolü, BU FORMDAN AZ ÖNCE
    // TAMAMLANMIŞ gerçek bir girişi de yanlışlıkla "bayat oturum" sanıp
    // anında signOut yapıyordu — bu da "Giriş yapılıyor..." düğmesinin
    // sonsuza dek takılı kalmasına yol açıyordu. Bu bayrak, "giriş az önce
    // BU formdan denendi" bilgisini auth.js'e taşır; o kontrol bu bayrak
    // varken devreye girmez.
    window.istakipGirisFormundanDenendi = true;
    // GÜVENLİK PAKETİ (20.12.2026): güvenlik sorusu cevaplanana kadar diğer sayfalar oturumu kabul etmez (auth.js).
    try{ localStorage.setItem("weicon_ek_dogrulama_bekliyor", "1"); }catch(e){}
    btn.disabled = true;
    btn.textContent = "Giriş yapılıyor...";
    try{
      firebase.auth().signInWithEmailAndPassword(email, sifre).then(function(){
        // Başarılı giriş — auth.js'teki "3 saat hareketsizlik" kontrolü eski/
        // bayat bir "weicon_son_aktivite" değeri yüzünden bu YENİ girişi bile
        // "hareketsiz" sanıp anında tekrar çıkış yaptırabiliyordu. Bunu önlemek
        // için aktivite zamanını, auth.js'in kontrolü çalışmadan HEMEN ÖNCE
        // burada tazeliyoruz.
        try{ localStorage.setItem("weicon_son_aktivite", Date.now().toString()); }catch(e){}
        // Başarılı — auth.js'teki onAuthStateChanged otomatik yönlendirecek.
      }).catch(function(e){
        // GÜVENLİK PAKETİ (20.12.2026): telefonu kayıtlı hesapta Firebase ikinci adım (SMS kodu) ister.
        if(e && e.code === "auth/multi-factor-auth-required" && e.resolver && typeof Guvenlik !== "undefined"){
          smsAdimi(e.resolver);
          return;
        }
        console.error("Firebase giriş hatası:", e);
        hataEl.textContent = "Giriş başarısız: " + (e && e.code ? e.code : (e && e.message ? e.message : "bilinmeyen hata"));
        hataEl.hidden = false;
        btn.disabled = false;
        btn.textContent = "Giriş Yap";
      });
    }catch(e){
      console.error("Giriş işlemi başlatılamadı:", e);
      hataEl.textContent = "Giriş başlatılamadı: " + (e && e.message ? e.message : e);
      hataEl.hidden = false;
      btn.disabled = false;
      btn.textContent = "Giriş Yap";
    }
  }

  // ---- GÜVENLİK PAKETİ (20.12.2026, Abdullah onayı) ----
  var kutu = document.querySelector(".giris-kutu");
  function adimCubugu(no, toplam){
    var h = "<div class='gv-adim'>";
    for(var i = 1; i <= toplam; i++) h += "<span" + (i <= no ? " class='on'" : "") + "></span>";
    return h + "</div><div class='gv-not' style='margin:0 0 8px'>Adım " + no + "/" + toplam + "</div>";
  }
  function formaDon(){
    // Ek doğrulama bayrağı BİLEREK silinmez: çıkış bir an gecikse bile başka sayfa oturumu kabul etmez.
    window.istakipGirisFormundanDenendi = false;
    var git = function(){ window.location.replace("login.html"); };
    try{ firebase.auth().signOut().then(git, git); }catch(e){ git(); }
  }
  function smsAdimi(resolver){
    var ipucu = resolver.hints[0];
    Guvenlik.smsAdimiCiz({
      kok: kutu, baslik: "SMS Doğrulama", adimHtml: adimCubugu(2, 2),
      telefon: ipucu && ipucu.phoneNumber, dugme: "Doğrula ve Gir",
      not: "Şifreyi bilen biri bu telefona sahip değilse giremez. Kod 5 dakika geçerlidir.",
      gonder: function(){ return Guvenlik.smsGonder({multiFactorHint: ipucu, session: resolver.session}); },
      dogrula: function(id, kod){
        try{ localStorage.setItem("weicon_son_aktivite", Date.now().toString()); }catch(e){}
        return resolver.resolveSignIn(Guvenlik.smsOnayi(id, kod));
      },
      vazgec: formaDon
    });
  }
  // auth.js girişten sonra (yalnız yönetici hesabında) bunu çağırır; kural yoksa soru sorulmadan geçilir.
  window.istakipGirisEkAdim = function(user, devam){
    if(typeof Guvenlik === "undefined" || !kutu){ devam(); return; }
    var smsli = false;
    try{ smsli = !!(user.multiFactor && user.multiFactor.enrolledFactors.length); }catch(e){}
    Guvenlik.soruAdimi({kok: kutu, uid: user.uid, adimHtml: smsli ? adimCubugu(3, 3) : adimCubugu(2, 2), tamam: devam, iptal: formaDon});
  };

  // ---- HESAP TÜRÜ · GİRİŞ · CİHAZ ADI (26.12.2026, Abdullah onayı — yönetici girişi) ----
  // 1 Hesap türü (Kullanıcı / Yönetici) → 2 Giriş (e-posta + şifre) → 3 Cihaz adı (girişten sonra, ad yoksa)
  // → 4 Onay (auth.js cihazOnayKapisi → cihaz-onay-bekliyor.html). Seçilen tür bu cihazda saklanır
  // (weicon_hesap_turu); hesapla uyuşmazsa auth.js girişi geri alır ve istakipHesapTuruHatasi'nı çağırır.
  var TUR_ANAHTAR = "weicon_hesap_turu";
  var turBolum = document.getElementById("coTur"), form = document.getElementById("girisFormu");
  var tanitSablon = (document.getElementById("coTanit") || {}).outerHTML || "";
  var logoHtml = (kutu && kutu.querySelector(".logo")) ? kutu.querySelector(".logo").outerHTML : "";
  function yerelAd(){ try{ return String(localStorage.getItem("weicon_cihaz_adi") || "").trim(); }catch(e){ return ""; } }
  function turOku(){ try{ var t = localStorage.getItem(TUR_ANAHTAR); return t === "yonetici" || t === "kullanici" ? t : ""; }catch(e){ return ""; } }
  var secilenTur = turOku();
  function adimCiz(no){
    var ad = ["Hesap türü", "Giriş", "Cihaz adı", "Onay"];
    for(var i = 1; i <= 4; i++){
      var e = document.getElementById("coAdim" + i); if(!e) continue;
      e.className = i < no ? "co-adim--tamam" : i === no ? "co-adim--simdi" : "";
      e.textContent = (i < no ? "✓ " : i + " ") + ad[i - 1];
    }
  }
  function serit(m){ var e = document.querySelector(".sayfa-rota-serit-isim"); if(e) e.textContent = m; }
  function turGoster(){
    if(!turBolum || !form) return;
    document.body.classList.add("co-giris");
    turBolum.hidden = false; form.hidden = true; adimCiz(1); serit("🔑 Hesap Türü");
    turBolum.querySelectorAll(".co-tur button").forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-tur") === secilenTur); });
  }
  function formGoster(){
    if(!turBolum || !form) return;
    document.body.classList.add("co-giris");
    turBolum.hidden = true; form.hidden = false; adimCiz(2); serit("🔑 Giriş Yap");
    var roz = document.getElementById("coRoz");
    roz.textContent = secilenTur === "yonetici" ? "🛡️ Yönetici girişi" : "👤 Kullanıcı girişi";
    roz.className = "co-roz" + (secilenTur === "yonetici" ? "" : " co-roz--k");
    setTimeout(function(){ try{ document.getElementById(document.getElementById("girisEmail").value ? "girisSifre" : "girisEmail").focus(); }catch(e){} }, 50);
  }
  if(turBolum){
    turBolum.querySelectorAll(".co-tur button").forEach(function(b){
      b.onclick = function(){ secilenTur = b.getAttribute("data-tur"); document.getElementById("coTurHata").style.display = "none"; turGoster(); };
    });
    document.getElementById("coTurDevam").onclick = function(){
      if(!secilenTur){ document.getElementById("coTurHata").style.display = "block"; return; }
      try{ localStorage.setItem(TUR_ANAHTAR, secilenTur); }catch(e){}
      formGoster();
    };
    document.getElementById("coTurDegistir").onclick = function(){ hataEl.hidden = true; turGoster(); };
    // ?kullanici= giriş linki çalışana gönderilir: tür "Kullanıcı" seçili gelir, doğrudan forma geçilir.
    var linkli = false; try{ linkli = !!new URL(window.location.href).searchParams.get("kullanici"); }catch(e){}
    if(linkli){ secilenTur = "kullanici"; try{ localStorage.setItem(TUR_ANAHTAR, secilenTur); }catch(e){} formGoster(); }
    else turGoster();
  }
  // auth.js: girilen hesap seçilen türle uyuşmadı (oturum kapatılıyor) → türü seçme adımı + uyarı.
  window.istakipHesapTuruHatasi = function(yoneticiHesabi){
    secilenTur = "";
    try{ localStorage.removeItem(TUR_ANAHTAR); }catch(e){}
    window.location.replace("login.html?tur=" + (yoneticiHesabi ? "yonetici-hesap" : "kullanici-hesap"));
  };
  try{
    var turHata = new URL(window.location.href).searchParams.get("tur");
    if(turHata){
      var th = document.getElementById("coTurHata");
      th.textContent = turHata === "yonetici-hesap"
        ? "Bu e-posta bir YÖNETİCİ hesabı. Hesap türü olarak Yönetici'yi seçip tekrar gir."
        : "Bu hesap bir KULLANICI hesabı. Hesap türü olarak Kullanıcı'yı seçip tekrar gir.";
      th.style.display = "block";
    }
  }catch(e){}
  // auth.js girişten sonra (güvenlik adımlarından sonra) çağırır: cihaz adı yoksa 3. adım.
  window.istakipCihazAdiAdimi = function(devam){
    if(yerelAd() || !kutu || !tanitSablon){ devam(); return; }
    document.documentElement.style.visibility = "visible";
    kutu.innerHTML = logoHtml + "<div class='co-adim'><span id='coAdim1'></span><span id='coAdim2'></span><span id='coAdim3'></span><span id='coAdim4'></span></div>" + tanitSablon;
    adimCiz(3); serit("📱 Cihazını Tanıt");
    var tanit = document.getElementById("coTanit"); tanit.hidden = false;
    var adGirdi = document.getElementById("coAdGirdi"), adHata = document.getElementById("coAdHata");
    function adKaydet(){
      var ad = String(adGirdi.value || "").trim().slice(0, 60);
      if(!ad){ adHata.style.display = "block"; return; }
      adHata.style.display = "none";
      try{ localStorage.setItem("weicon_cihaz_adi", ad); localStorage.setItem("weicon_kullanici_adi", ad); }catch(e){}
      var b = document.getElementById("coDevamBtn"); b.disabled = true; b.textContent = "Kaydediliyor...";
      var bitti = false, son = function(){ if(bitti) return; bitti = true; devam(); };
      setTimeout(son, 4000);
      try{ firebase.database().ref("cihazlar/" + window.istakipCihazIdOku()).update({ad: ad, kullaniciAdi: ad}).then(son, son); }catch(e){ son(); }
    }
    document.getElementById("coDevamBtn").onclick = adKaydet;
    adGirdi.addEventListener("keydown", function(e){ if(e.key === "Enter") adKaydet(); });
    tanit.querySelectorAll(".co-ornek button").forEach(function(b){ b.onclick = function(){ adGirdi.value = b.textContent; adGirdi.focus(); }; });
    setTimeout(function(){ try{ adGirdi.focus(); }catch(e){} }, 50);
  };

  btn.onclick = function(){ if(turBolum && !secilenTur){ turGoster(); return; } girisYap(); };
  document.getElementById("girisSifre").addEventListener("keydown", function(e){
    if(e.key === "Enter") btn.onclick();
  });
});
