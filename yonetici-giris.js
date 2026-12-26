/* yonetici-giris.js — TKP.26.12.26-23:50.1914
   YÖNETİCİ GİRİŞİ (26.12.2026, Abdullah onayı):
   • Yönetici hesabı (kısıtlı olmayan e-posta hesabı) yeni bir cihazda, başka cihazdan onay beklemeden
     YÖNETİCİ KULLANICI ADI + ŞİFRESİ ile kendi cihazını onaylar. Cihaz "yönetici cihazı" olur
     (cihazOnaylari/{uid}/{cihazId}.rol = "yonetici") ve Cihazlar ve Kullanıcılar paneli orada açılır.
   • İlk kurulum: yoneticiGiris kaydı yoksa yönetici hesabıyla ilk girişte kullanıcı adı ve şifre oluşturulur.
   • Şifre koda ve depoya HİÇ yazılmaz: veritabanında yalnız PBKDF2-SHA256 özeti (tuzlu, 150.000 tekrar) durur;
     yoneticiGiris yolunu kısıtlı hesaplar okuyamaz (database.rules.json).
   • 5 yanlış denemede bu cihazda 5 dakika bekleme; yanlış denemeler güvenlik günlüğüne yazılır.
   Not: kontrol programın içinde çalışır; e-posta şifresini bilen biri veritabanına program dışından
   erişebilir (Abdullah'a anlatıldı). */
(function(){
  var YOL = "yoneticiGiris", TEKRAR = 150000;
  var HATA_ANAHTAR = "weicon_yg_hata", KILIT_SURE = 5 * 60 * 1000, HATA_SINIR = 5;
  function hex(buf){ return Array.from(new Uint8Array(buf)).map(function(b){ return b.toString(16).padStart(2, "0"); }).join(""); }
  function hexBuf(h){ var a = new Uint8Array(h.length / 2); for(var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function adNorm(ad){ return String(ad || "").trim().toLocaleLowerCase("tr"); }
  function ozet(sifre, tuz, tekrar){
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(String(sifre)), "PBKDF2", false, ["deriveBits"]).then(function(k){
      return crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: hexBuf(tuz), iterations: tekrar}, k, 256);
    }).then(hex);
  }
  function oku(){
    return firebase.database().ref(YOL).once("value").then(function(sn){ return sn.val(); });
  }
  function hataDurumu(){
    try{ return JSON.parse(localStorage.getItem(HATA_ANAHTAR) || "{}") || {}; }catch(e){ return {}; }
  }
  function kilitKalan(){
    var d = hataDurumu();
    return d.kilit && d.kilit > Date.now() ? Math.ceil((d.kilit - Date.now()) / 60000) : 0;
  }
  function hataSay(){
    var d = hataDurumu(); d.n = (d.n || 0) + 1;
    if(d.n >= HATA_SINIR){ d.kilit = Date.now() + KILIT_SURE; d.n = 0; }
    try{ localStorage.setItem(HATA_ANAHTAR, JSON.stringify(d)); }catch(e){}
    try{ window.istakipGunlukYaz && window.istakipGunlukYaz("yoneticiGirisHata", "Yanlış yönetici kullanıcı adı / şifresi", true); }catch(e){}
  }
  function hataSifirla(){ try{ localStorage.removeItem(HATA_ANAHTAR); }catch(e){} }
  function sifreKontrol(sifre){
    sifre = String(sifre || "");
    if(sifre.length < 6) return "Şifre en az 6 karakter olmalı.";
    return "";
  }
  // Doğrula: {ad, sifre} → Promise<true/false>; kayıt yoksa "kurulmamis" döner.
  function dogrula(ad, sifre){
    if(kilitKalan()) return Promise.reject(new Error("Çok fazla yanlış deneme. " + kilitKalan() + " dakika sonra tekrar dene."));
    return oku().then(function(k){
      if(!k || !k.ozet) return "kurulmamis";
      if(adNorm(ad) !== adNorm(k.kullaniciAdi)){ return ozet(sifre, k.tuz, k.tekrar || TEKRAR).then(function(){ hataSay(); return false; }); }
      return ozet(sifre, k.tuz, k.tekrar || TEKRAR).then(function(o){
        if(o === k.ozet){ hataSifirla(); return true; }
        hataSay(); return false;
      });
    });
  }
  function kaydet(ad, sifre){
    var tuzA = new Uint8Array(16); crypto.getRandomValues(tuzA);
    var tuz = hex(tuzA.buffer);
    return ozet(sifre, tuz, TEKRAR).then(function(o){
      return firebase.database().ref(YOL).set({kullaniciAdi: String(ad).trim().slice(0, 40), tuz: tuz, ozet: o, tekrar: TEKRAR, guncelleme: Date.now()});
    });
  }
  function kurulumuYap(ad, sifre){
    // Yarış/ikinci kurulum olmasın: kayıt varsa yazma.
    return oku().then(function(k){
      if(k && k.ozet) throw new Error("Yönetici girişi zaten kurulmuş. Kullanıcı adı ve şifreyle doğrula.");
      return kaydet(ad, sifre);
    });
  }
  function degistir(mevcutAd, mevcutSifre, yeniAd, yeniSifre){
    return dogrula(mevcutAd, mevcutSifre).then(function(s){
      if(s !== true) throw new Error(s === "kurulmamis" ? "Yönetici girişi henüz kurulmamış." : "Mevcut kullanıcı adı veya şifre yanlış.");
      return kaydet(yeniAd, yeniSifre);
    });
  }
  // Bu cihazı yönetici cihazı olarak onayla (yalnız yönetici hesabının kendi kaydı).
  function cihaziOnayla(user, cihazId, cihazAdi, cihazTipi){
    var db = firebase.database(), simdi = Date.now();
    var kayit = {durum: "onayli", istek: simdi, onay: simdi, rol: "yonetici", hesap: "Ana hesap",
      cihazAdi: String(cihazAdi || "").slice(0, 60), cihazTipi: String(cihazTipi || "").slice(0, 60), onaylayan: "Yönetici girişi"};
    return db.ref("cihazOnaylari/" + user.uid + "/" + cihazId).set(kayit).then(function(){
      try{ localStorage.setItem("weicon_yonetici_cihaz", cihazId); }catch(e){}
      try{ window.istakipOnayOnbellek && window.istakipOnayOnbellek(user.uid, cihazId, true); }catch(e){}
      try{ window.istakipGunlukYaz && window.istakipGunlukYaz("yoneticiGiris", "Cihaz yönetici girişiyle onaylandı: " + kayit.cihazAdi); }catch(e){}
      return db.ref("cihazlar/" + cihazId).update({onayDurumu: "onayli", rol: "yonetici", sonGirisHesabi: "Ana hesap", sonGirisHesabiUid: user.uid}).catch(function(){});
    });
  }
  // ---- Cihazlar ve Kullanıcılar: "🛡️ Yönetici Girişi" kutusu (kapalı: kullanıcı adının başı; açık: değiştir formu) ----
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function gizle(ad){ ad = String(ad || ""); return ad.length <= 3 ? ad.charAt(0) + "••" : ad.slice(0, Math.min(7, ad.length - 3)) + "••••"; }
  function panelKur(){
    var kutu = document.getElementById("ygKutu");
    if(!kutu || kutu.getAttribute("data-kuruldu")) return;
    kutu.setAttribute("data-kuruldu", "1");
    var acik = false, kayit = null;
    function ciz(){
      var kurulu = !!(kayit && kayit.ozet);
      kutu.hidden = false;
      kutu.innerHTML = "<div class='yg-bas' data-yg='ac'><span>🛡️</span><b>Yönetici Girişi<small>"
        + (kurulu ? "Kullanıcı adı: " + esc(gizle(kayit.kullaniciAdi)) + " · Şifre: ••••••••" : "Henüz kurulmadı — yönetici hesabıyla yeni cihazdan ilk girişte oluşturulur")
        + "</small></b><span class='okk" + (acik ? " okk--acik" : "") + "'></span></div>"
        + (acik && kurulu ? "<div class='yg-form'>"
          + "<label for='ygpAd'>Mevcut kullanıcı adı</label><input id='ygpAd' maxlength='40' autocomplete='username' autocapitalize='off'>"
          + "<label for='ygpSifre'>Mevcut yönetici şifresi</label><input id='ygpSifre' type='password' autocomplete='current-password'>"
          + "<label for='ygpYeniAd'>Yeni kullanıcı adı</label><input id='ygpYeniAd' maxlength='40' autocomplete='off' autocapitalize='off' placeholder='Aynı kalacaksa boş bırak'>"
          + "<label for='ygpYeni'>Yeni şifre / PIN</label><input id='ygpYeni' type='password' autocomplete='new-password' placeholder='En az 6 karakter'>"
          + "<label for='ygpYeni2'>Yeni şifre (tekrar)</label><input id='ygpYeni2' type='password' autocomplete='new-password'>"
          + "<div class='co-hata' id='ygpHata'></div><button type='button' class='co-tus' id='ygpKaydet'>Kaydet</button>"
          + "</div>" : "")
        + "<div class='yg-tamam' id='ygpTamam'>✓ Yönetici girişi güncellendi.</div>";
      if(acik && kurulu) kutu.querySelector("#ygpKaydet").onclick = kaydetTik;
    }
    function hata(m){ var h = kutu.querySelector("#ygpHata"); if(h){ h.textContent = m; h.style.display = m ? "block" : "none"; } }
    function kaydetTik(){
      var b = this, v = function(id){ return kutu.querySelector("#" + id).value; };
      var mAd = v("ygpAd").trim(), mS = v("ygpSifre"), yAd = v("ygpYeniAd").trim() || String((kayit && kayit.kullaniciAdi) || mAd), yS = v("ygpYeni");
      hata("");
      if(!mAd || !mS){ hata("Mevcut kullanıcı adı ve şifreyi gir."); return; }
      if(yAd.length < 3){ hata("Kullanıcı adı en az 3 karakter olmalı."); return; }
      var sk = sifreKontrol(yS); if(sk){ hata(sk); return; }
      if(yS !== v("ygpYeni2")){ hata("Yeni şifreler aynı değil."); return; }
      b.disabled = true; b.textContent = "⏳ Kaydediliyor...";
      degistir(mAd, mS, yAd, yS).then(function(){
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("yoneticiGirisDegisti", "Yönetici kullanıcı adı / şifresi değiştirildi"); }catch(e){}
        return oku();
      }).then(function(k){
        kayit = k; acik = false; ciz();
        var t = kutu.querySelector("#ygpTamam"); if(t) t.style.display = "block";
      }).catch(function(e){ b.disabled = false; b.textContent = "Kaydet"; hata((e && e.message) || "Kaydedilemedi."); });
    }
    kutu.addEventListener("click", function(ev){
      if(!(ev.target.closest && ev.target.closest("[data-yg='ac']"))) return;
      if(!(kayit && kayit.ozet)) return;
      acik = !acik; ciz();
    });
    oku().then(function(k){ kayit = k; ciz(); }, function(){ kutu.removeAttribute("data-kuruldu"); });
  }
  if(document.getElementById("ygKutu") !== null || document.readyState === "loading"){
    window.addEventListener("istakipAuthHazir", function(){ try{ if(!window.ISTAKIP_IZINLER) panelKur(); }catch(e){} });
  }

  window.YoneticiGiris = {oku: oku, dogrula: dogrula, kurulumuYap: kurulumuYap, degistir: degistir,
    cihaziOnayla: cihaziOnayla, sifreKontrol: sifreKontrol, kilitKalan: kilitKalan};
})();
