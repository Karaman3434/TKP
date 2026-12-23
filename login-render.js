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

  // ---- CİHAZINI TANIT (23.12.2026, Abdullah onayı — istisnasız cihaz onayı) ----
  // Linke tıklayan her cihaz önce adını verir; ad yoksa giriş formu hiç gösterilmez.
  // Ad bu cihazda saklanır (weicon_cihaz_adi); girişten sonra onay isteğiyle yöneticiye gider.
  var tanit = document.getElementById("coTanit"), form = document.getElementById("girisFormu");
  var adGirdi = document.getElementById("coAdGirdi"), adHata = document.getElementById("coAdHata");
  function yerelAd(){ try{ return String(localStorage.getItem("weicon_cihaz_adi") || "").trim(); }catch(e){ return ""; } }
  function adimGoster(tanitmaAdimi){
    if(!tanit || !form) return;
    document.body.classList.add("co-giris");
    tanit.hidden = !tanitmaAdimi; form.hidden = tanitmaAdimi;
    var a1 = document.getElementById("coAdim1"), a2 = document.getElementById("coAdim2");
    a1.className = tanitmaAdimi ? "co-adim--simdi" : "co-adim--tamam";
    a1.textContent = tanitmaAdimi ? "1 Cihaz adı" : "✓ Cihaz adı";
    a2.className = tanitmaAdimi ? "" : "co-adim--simdi";
    document.getElementById("coCipAd").textContent = yerelAd();
    var serit = document.querySelector(".sayfa-rota-serit-isim");
    if(serit) serit.textContent = tanitmaAdimi ? "📱 Cihazını Tanıt" : "🔑 Giriş Yap";
    setTimeout(function(){ try{ (tanitmaAdimi ? adGirdi : document.getElementById(document.getElementById("girisEmail").value ? "girisSifre" : "girisEmail")).focus(); }catch(e){} }, 50);
  }
  function adKaydet(){
    var ad = String(adGirdi.value || "").trim().slice(0, 60);
    if(!ad){ adHata.style.display = "block"; return; }
    adHata.style.display = "none";
    try{ localStorage.setItem("weicon_cihaz_adi", ad); localStorage.setItem("weicon_kullanici_adi", ad); }catch(e){}
    adimGoster(false);
  }
  if(tanit){
    document.getElementById("coDevamBtn").onclick = adKaydet;
    adGirdi.addEventListener("keydown", function(e){ if(e.key === "Enter") adKaydet(); });
    tanit.querySelectorAll(".co-ornek button").forEach(function(b){
      b.onclick = function(){ adGirdi.value = b.textContent; adGirdi.focus(); };
    });
    document.getElementById("coAdDegistir").onclick = function(){ adGirdi.value = yerelAd(); adimGoster(true); };
    adimGoster(!yerelAd());
  }

  btn.onclick = function(){ if(tanit && !yerelAd()){ adimGoster(true); return; } girisYap(); };
  document.getElementById("girisSifre").addEventListener("keydown", function(e){
    if(e.key === "Enter") btn.onclick();
  });
});
