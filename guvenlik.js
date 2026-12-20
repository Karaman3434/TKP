/* guvenlik.js — TKP.20.12.26-16:38.1864 */
/*
  GÜVENLİK PAKETİ (20.12.2026, Abdullah onayı: "tüm güvenlik güncellemelerini kodlayalım onaylıyorum")
  ======================================================================================
  17.12.2026'daki istenmeyen FT001 kaydı üzerine. Tek ortak modül:
   - SMS doğrulama (Firebase çok adımlı giriş): kod kutusu, reCAPTCHA, kod gönderme / doğrulama
   - Güvenlik sorusu (gizli kural): şaşırtmaca soru, cevap senin belirlediğin kuraldan (bugünün tarihi + gizli ek)
   - Gönderim onayı: WhatsApp / Mail açılmadan önce gönderim PIN'i (send.html)
   - Kaydeden / Gönderen: kayıtlara kim, hangi cihazdan bilgisi; İşlem Ayrıntı'da gösterilir
   - Güvenlik Günlüğü uyarı şeridi (Ana Sayfa, yalnız yönetici)
  Veri yolları (bkz. database.rules.json):
   guvenlik/kural/{uid}     {tip, salt, hash, ekVar, ts}   — yalnız hesabın kendisi
   guvenlik/kilit/{uid}     sayı (kilit bitiş zamanı)       — yalnız ileri alınabilir
   guvenlik/gonderimPin     {hash, salt, kapsam, ts}        — herkes okur, yönetici yazar
   guvenlikGunlugu/{id}     {tur, ts, uid, ad, cihazId, cihazAd, detay, uyari, okundu}
  NOT: Güvenlik sorusu ve gönderim PIN'i tarayıcıda denetlenir; teknik bilgisi olan biri atlatabilir.
  Asıl sunucu korumalı adım SMS doğrulamadır (Firebase kodu doğrulamadan oturum açmaz).
*/
var Guvenlik = (function(){
  var KURAL_TIPLERI = {
    ggaa: {ad: "Bugünün tarihi (GGAA)", ornek: function(d){ return iki(d.getDate()) + iki(d.getMonth() + 1); }},
    aagg: {ad: "Bugünün tarihi tersten (AAGG)", ornek: function(d){ return iki(d.getMonth() + 1) + iki(d.getDate()); }},
    toplam: {ad: "Gün + ay toplamı", ornek: function(d){ return String(d.getDate() + d.getMonth() + 1); }},
    sabit: {ad: "Sabit gizli kelime", ornek: function(){ return ""; }}
  };
  var SAHTE_SORULAR = [
    "İlk arabanızın plakasının son 4 hanesi nedir?",
    "Annenizin kızlık soyadının ilk 3 harfi nedir?",
    "İlk okulunuzun bulunduğu ilçe hangisidir?",
    "En sevdiğiniz futbolcunun forma numarası kaçtır?",
    "Doğduğunuz hastanenin adı nedir?",
    "İlk evcil hayvanınızın adı nedir?",
    "Babanızın doğduğu köyün adı nedir?",
    "İlk iş yerinizin kapı numarası kaçtır?"
  ];
  var KILIT_SURE_MS = 30 * 60 * 1000;
  var PIN_KILIT_MS = 5 * 60 * 1000;
  var HAK = 3;

  function iki(n){ return ("0" + n).slice(-2); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function db(){ return firebase.database(); }
  function kullanici(){ try{ return firebase.auth().currentUser; }catch(e){ return null; } }
  function kimlik(){
    var k = window.ISTAKIP_KIMLIK || {};
    var u = kullanici();
    var cihazId = "", cihazAd = "";
    try{ cihazId = (window.istakipCihazIdOku ? window.istakipCihazIdOku() : localStorage.getItem("weicon_cihaz_id")) || ""; }catch(e){}
    try{ cihazAd = localStorage.getItem("weicon_cihaz_adi") || ""; }catch(e){}
    return {uid: k.uid || (u && u.uid) || "", ad: k.ad || "", kisitli: !!k.kisitli, cihazId: cihazId, cihazAd: cihazAd};
  }
  function yoneticiMi(){ var k = window.ISTAKIP_KIMLIK; return !!(k && k.uid && !k.kisitli); }
  function gunlukYaz(tur, detay, uyari){
    try{ if(typeof window.istakipGunlukYaz === "function") return window.istakipGunlukYaz(tur, detay, uyari); }catch(e){}
    return Promise.resolve();
  }
  function hex(buf){ return Array.from(new Uint8Array(buf)).map(function(b){ return b.toString(16).padStart(2, "0"); }).join(""); }
  function ozet(metin){ return crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(metin))).then(hex); }
  function tuz(){ var a = new Uint8Array(12); crypto.getRandomValues(a); return hex(a.buffer); }
  function normal(s){ return String(s == null ? "" : s).toLocaleLowerCase("tr").replace(/\s+/g, ""); }
  function tarihSaat(ts){
    var d = new Date(ts || Date.now());
    return iki(d.getDate()) + "." + iki(d.getMonth() + 1) + "." + d.getFullYear() + " " + iki(d.getHours()) + ":" + iki(d.getMinutes());
  }
  function kisaZaman(ts){
    var d = new Date(ts), bugun = new Date(), dun = new Date(Date.now() - 864e5);
    var saat = iki(d.getHours()) + ":" + iki(d.getMinutes());
    if(d.toDateString() === bugun.toDateString()) return "bugün " + saat;
    if(d.toDateString() === dun.toDateString()) return "dün " + saat;
    return iki(d.getDate()) + "." + iki(d.getMonth() + 1) + " " + saat;
  }

  // ---------------------------------------------------------------- STİL
  function stilEkle(){
    if(document.getElementById("guvCss")) return;
    var c = document.createElement("style"); c.id = "guvCss";
    c.textContent = [
      ".gv-et{font-size:13px;font-weight:800;color:#55657e;margin:14px 0 6px}",
      ".gv-adim{display:flex;gap:6px;margin:6px 0 12px}.gv-adim span{flex:1;height:6px;border-radius:4px;background:#dbe3ef}.gv-adim span.on{background:#e07b12}",
      ".gv-soru{background:#eef6ff;border:2px solid #9cc3f5;border-radius:14px;padding:12px;font-size:18px;font-weight:900;color:#0d2a55;line-height:1.3}",
      ".gv-soru small{display:block;font-size:12px;font-weight:700;color:#55657e;margin-bottom:4px}",
      ".gv-in{width:100%;box-sizing:border-box;min-height:52px;border:2px solid #c9d3e2;border-radius:12px;padding:0 14px;font-family:inherit;font-size:20px;font-weight:800;letter-spacing:2px;color:#0d2a55;background:#fff}",
      ".gv-in:focus{outline:none;border-color:#1257c7;box-shadow:0 0 0 3px #cfe0fb}",
      ".gv-not{font-size:12.5px;font-weight:700;color:#55657e;line-height:1.4;margin-top:8px}",
      ".gv-hata{font-size:13.5px;font-weight:800;color:#b3141a;background:#fdecec;border-radius:10px;padding:8px 10px;margin-top:8px}",
      ".gv-tamam{font-size:13.5px;font-weight:800;color:#0e6b34;background:#e7f7ec;border-radius:10px;padding:8px 10px;margin-top:8px}",
      ".gv-hak{display:flex;gap:6px;align-items:center;font-size:12.5px;font-weight:800;color:#b3141a;margin-top:8px}",
      ".gv-hak i{width:12px;height:12px;border-radius:50%;background:#e0262b;display:inline-block;flex:none}.gv-hak i.bos{background:#f5c2c3}",
      ".gv-btn{display:block;width:100%;min-height:52px;border:0;border-radius:12px;background:#d97a0e;color:#fff;font-family:inherit;font-size:17px;font-weight:900;margin-top:14px;cursor:pointer}",
      ".gv-btn:disabled{opacity:.5}.gv-btn--yesil{background:#16a34a}.gv-btn--kirmizi{background:#e0262b}.gv-btn--gri{background:#94a3b8}",
      ".gv-link{display:block;width:100%;background:none;border:0;font-family:inherit;font-size:14px;font-weight:800;color:#55657e;margin-top:10px;padding:8px;text-align:center;cursor:pointer}",
      ".gv-sec{display:flex;align-items:center;gap:10px;border:2px solid #c9d3e2;border-radius:12px;padding:10px 12px;margin-bottom:8px;font-weight:800;color:#0d2a55;font-size:14.5px;background:#fff;width:100%;box-sizing:border-box;text-align:left;font-family:inherit;cursor:pointer}",
      ".gv-sec.on{border-color:#16a34a;background:#f3fbf5}.gv-sec b{margin-left:auto;font-size:12px;color:#16a34a;flex:none}",
      ".gv-sec small{display:block;font-size:11.5px;color:#55657e;font-weight:700}",
      ".gv-ortu{position:fixed;inset:0;z-index:100000;background:rgba(8,20,45,.55);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}",
      ".gv-pop{width:100%;max-width:460px;max-height:calc(100vh - 28px);overflow:auto;background:#fff;border-radius:24px;box-shadow:0 0 0 2.5px #1257c7,0 20px 50px rgba(0,0,0,.35);color:#0d2a55;font-family:inherit}",
      ".gv-bas{background:linear-gradient(180deg,#0d477e,#062d58);color:#fff;font-weight:900;font-size:18px;padding:12px 14px;display:flex;align-items:center;gap:8px}",
      ".gv-bas .rz{margin-left:auto;font-size:11px;background:#e0262b;border-radius:20px;padding:3px 9px}",
      ".gv-ic{padding:12px 14px}",
      ".gv-ozet{border:1.5px solid #1257c7;border-radius:14px;padding:4px 12px}",
      ".gv-sat{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #e3e9f2;font-size:14px;font-weight:800;text-align:right}",
      ".gv-sat:last-child{border-bottom:0}.gv-sat span{color:#55657e;font-weight:700;text-align:left;flex:none}",
      ".gv-pin{display:flex;justify-content:center;gap:14px;margin:14px 0 6px}",
      ".gv-pin i{width:16px;height:16px;border-radius:50%;border:2px solid #1257c7;display:inline-block}.gv-pin i.d{background:#1257c7}",
      ".gv-pin.hata i{border-color:#e0262b}.gv-pin.hata i.d{background:#e0262b}",
      ".gv-tus{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}",
      ".gv-tus button{display:flex;align-items:center;justify-content:center;height:46px;border-radius:12px;background:#eef3fa;font-family:inherit;font-size:20px;font-weight:900;color:#0d2a55;border:0;cursor:pointer}",
      ".gv-tus button.bos{background:none;pointer-events:none}.gv-tus button.sil{background:#fdecec;color:#e0262b}",
      ".gv-alt{display:flex;gap:8px;padding:0 14px 14px}",
      ".gv-alt button{flex:1;min-height:52px;border-radius:14px;border:2px solid #fff;color:#fff;font-family:inherit;font-size:16px;font-weight:900;cursor:pointer}",
      ".gv-alt button:disabled{opacity:.5}",
      ".gv-g{background:#94a3b8;box-shadow:0 0 0 1.5px #64748b}.gv-y{background:#16a34a;box-shadow:0 0 0 1.5px #15803d;flex:1.6!important}.gv-k{background:#e0262b;box-shadow:0 0 0 1.5px #c3161b}",
      ".gv-kim{display:flex;gap:10px;align-items:center;background:#fff8ec;border:2px solid #ff9800;border-radius:12px;padding:8px 10px;margin-top:8px}",
      ".gv-kim .av{width:38px;height:38px;border-radius:50%;background:#ff9800;color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;flex:none}",
      ".gv-kim b{display:block;font-size:14.5px}.gv-kim small{display:block;font-size:11.5px;font-weight:700;color:#55657e}",
      ".gv-kim.ben{background:#f3fbf5;border-color:#16a34a}.gv-kim.ben .av{background:#16a34a}",
      ".gv-kod{position:relative;display:flex;gap:7px;justify-content:space-between;margin:6px 0}",
      ".gv-kod i{flex:1;max-width:48px;height:56px;border:2px solid #c9d3e2;border-radius:12px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:24px;font-weight:900;color:#0d2a55;background:#fff}",
      ".gv-kod i.on{border-color:#1257c7;box-shadow:0 0 0 3px #cfe0fb}",
      ".gv-kod input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;border:0;background:transparent;color:transparent;caret-color:transparent}",
      ".gv-tel{display:flex;align-items:center;gap:10px;background:#eef6ff;border:2px solid #9cc3f5;border-radius:14px;padding:10px 12px;font-weight:900;color:#0d2a55}",
      ".gv-tel .ik{width:38px;height:38px;border-radius:50%;background:#1257c7;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;flex:none}",
      ".gv-tel small{display:block;font-size:12px;color:#55657e;font-weight:700}.gv-tel b{font-size:17px;letter-spacing:1px}",
      ".gv-tekrar{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;color:#55657e;margin-top:8px}",
      ".gv-tekrar button{background:none;border:0;font-family:inherit;font-size:13px;font-weight:900;color:#1257c7;padding:4px 0;cursor:pointer}",
      ".gv-tekrar button:disabled{color:#94a3b8}",
      ".gv-seritu{display:flex;align-items:center;gap:10px;background:#fdecec;border:2px solid #e0262b;border-radius:14px;padding:10px 12px;margin:8px 10px;color:#b3141a;font-weight:900;font-size:14px;cursor:pointer}",
      ".gv-seritu small{display:block;font-size:12px;font-weight:700;color:#55657e}.gv-seritu .ok{margin-left:auto;font-size:20px}",
      ".gv-kimlik-kart{padding:8px 12px 12px}.gv-kimlik-kart .gv-et:first-child{margin-top:4px}",
      "#guvRecaptcha{position:fixed;bottom:0;right:0;z-index:100001}"
    ].join("\n");
    document.head.appendChild(c);
  }

  // ---------------------------------------------------------------- GENEL PENCERE
  function pencere(baslikHtml, govdeHtml, altHtml){
    stilEkle();
    var o = document.createElement("div");
    o.className = "gv-ortu";
    o.innerHTML = "<div class='gv-pop' role='dialog' aria-modal='true'><div class='gv-bas'>" + baslikHtml + "</div><div class='gv-ic'>" + govdeHtml + "</div>"
      + (altHtml ? "<div class='gv-alt'>" + altHtml + "</div>" : "") + "</div>";
    document.body.appendChild(o);
    o.kapat = function(){ if(o.parentNode) o.parentNode.removeChild(o); };
    return o;
  }

  // ---------------------------------------------------------------- SMS KOD KUTUSU
  // 6 görünür kutu + üstte saydam tek input (SMS'ten otomatik doldurma ve yapıştırma çalışsın diye).
  function kodKutusuHtml(id){
    var h = "<div class='gv-kod' id='" + id + "'>";
    for(var i = 0; i < 6; i++) h += "<i></i>";
    return h + "<input type='text' inputmode='numeric' autocomplete='one-time-code' maxlength='6' aria-label='SMS kodu'></div>";
  }
  function kodKutusuBagla(kutu, tamam){
    var inp = kutu.querySelector("input"), kutular = kutu.querySelectorAll("i");
    function ciz(){
      var v = inp.value.replace(/\D/g, "").slice(0, 6);
      if(inp.value !== v) inp.value = v;
      kutular.forEach(function(k, i){ k.textContent = v.charAt(i) || ""; k.classList.toggle("on", i === Math.min(v.length, 5) && document.activeElement === inp); });
      if(tamam) tamam(v);
    }
    inp.addEventListener("input", ciz); inp.addEventListener("focus", ciz); inp.addEventListener("blur", ciz);
    ciz();
    return {deger: function(){ return inp.value; }, temizle: function(){ inp.value = ""; ciz(); }, odakla: function(){ try{ inp.focus(); }catch(e){} }};
  }
  function telefonMaskele(tel){
    var s = String(tel || "").replace(/\s+/g, "");
    if(s.length < 6) return s;
    var m = s.match(/^\+90(\d)\d{7}(\d{2})$/);
    if(m) return "+90 " + m[1] + "•• ••• •• " + m[2];
    return s.slice(0, 3) + " •••• " + s.slice(-2);
  }

  // ---------------------------------------------------------------- SMS (Firebase çok adımlı giriş)
  var dogrulayici = null;
  function recaptchaHazirla(){
    if(dogrulayici){ try{ dogrulayici.clear(); }catch(e){} dogrulayici = null; }
    var eski = document.getElementById("guvRecaptcha"); if(eski) eski.parentNode.removeChild(eski);
    var d = document.createElement("div"); d.id = "guvRecaptcha"; document.body.appendChild(d);
    dogrulayici = new firebase.auth.RecaptchaVerifier("guvRecaptcha", {size: "invisible"});
    return dogrulayici;
  }
  // secenek: {multiFactorHint, session} (giriş) veya {phoneNumber, session} (kayıt)
  function smsGonder(secenek){
    try{
      var v = recaptchaHazirla();
      return new firebase.auth.PhoneAuthProvider().verifyPhoneNumber(secenek, v);
    }catch(e){ return Promise.reject(e); }
  }
  function smsOnayi(dogrulamaId, kod){
    var cred = firebase.auth.PhoneAuthProvider.credential(dogrulamaId, kod);
    return firebase.auth.PhoneMultiFactorGenerator.assertion(cred);
  }
  function hataMetni(e){
    var k = e && e.code ? e.code : "";
    var M = {
      "auth/invalid-verification-code": "Kod hatalı. Telefonuna gelen 6 haneli kodu kontrol et.",
      "auth/code-expired": "Kodun süresi doldu. “Tekrar gönder” ile yeni kod iste.",
      "auth/missing-verification-code": "Kodu yaz.",
      "auth/too-many-requests": "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.",
      "auth/quota-exceeded": "Günlük SMS sınırı doldu. Daha sonra tekrar dene.",
      "auth/invalid-phone-number": "Telefon numarası geçersiz. +90 5xx xxx xx xx biçiminde yaz.",
      "auth/missing-phone-number": "Telefon numarasını yaz.",
      "auth/operation-not-allowed": "SMS doğrulama Firebase'de henüz açılmadı (Firebase konsolu › Authentication › SMS çok adımlı giriş).",
      "auth/admin-restricted-operation": "SMS doğrulama Firebase'de henüz açılmadı (Firebase konsolu › Authentication).",
      "auth/unverified-email": "Önce e-posta adresin doğrulanmalı. “Doğrulama maili gönder” tuşunu kullan.",
      "auth/requires-recent-login": "Güvenlik için şifreni tekrar girmen gerekiyor.",
      "auth/wrong-password": "Şifre hatalı.",
      "auth/invalid-login-credentials": "Şifre hatalı.",
      "auth/invalid-credential": "Şifre hatalı.",
      "auth/second-factor-already-in-use": "Bu numara zaten kayıtlı.",
      "auth/maximum-second-factor-count-exceeded": "En fazla kayıtlı telefon sayısına ulaşıldı.",
      "auth/unsupported-first-factor": "Bu hesap türünde SMS doğrulama kullanılamıyor.",
      "auth/captcha-check-failed": "Google güvenlik kontrolü geçilemedi. Sayfayı yenileyip tekrar dene.",
      "auth/network-request-failed": "İnternet bağlantısı yok.",
      "auth/weak-password": "Şifre çok zayıf; en az 8 karakter, harf ve rakam kullan."
    };
    if(M[k]) return M[k];
    if(/billing/i.test((e && e.message) || "")) return "SMS için Firebase'de Blaze (kullandıkça öde) planı gerekiyor.";
    return "İşlem yapılamadı" + (k ? " (" + k + ")" : "") + ".";
  }

  // SMS kod adımı — hem giriş ekranında (kutu içinde) hem pencerede kullanılan ortak gövde.
  // o: {kok, baslik, adimHtml, telefon, gonder: fn()->Promise(dogrulamaId), dogrula: fn(dogrulamaId, kod)->Promise, vazgec, tamam}
  function smsAdimiCiz(o){
    stilEkle();
    var kok = o.kok, dogrulamaId = null, sayacT = null;
    kok.innerHTML = (o.baslik ? "<div style='font-size:20px;font-weight:900;color:#0d2a55'>📱 " + esc(o.baslik) + "</div>" : "")
      + (o.adimHtml || "")
      + "<div class='gv-tel'><div class='ik'>✉</div><div><small id='gvSmsDurum'>KOD GÖNDERİLİYOR…</small><b>" + esc(telefonMaskele(o.telefon)) + "</b></div></div>"
      + "<div class='gv-et'>SMS KODU</div>" + kodKutusuHtml("gvSmsKod")
      + "<div class='gv-tekrar'><span>Kod gelmedi mi?</span><button type='button' id='gvSmsTekrar' disabled>Tekrar gönder</button></div>"
      + "<div class='gv-hata' id='gvSmsHata' hidden></div>"
      + "<div class='gv-not'>" + esc(o.not || "Kod 5 dakika geçerlidir.") + "</div>"
      + "<button type='button' class='gv-btn' id='gvSmsBtn' disabled>" + esc(o.dugme || "Doğrula") + "</button>"
      + (o.vazgec ? "<button type='button' class='gv-link' id='gvSmsVazgec'>Vazgeç</button>" : "");
    var hataEl = kok.querySelector("#gvSmsHata"), btn = kok.querySelector("#gvSmsBtn"), tekrar = kok.querySelector("#gvSmsTekrar");
    var durumEl = kok.querySelector("#gvSmsDurum");
    var kod = kodKutusuBagla(kok.querySelector("#gvSmsKod"), function(v){ btn.disabled = !(dogrulamaId && v.length === 6); });
    function hata(m){ hataEl.textContent = m; hataEl.hidden = !m; }
    function sayac(){
      var kalan = 60; tekrar.disabled = true;
      clearInterval(sayacT);
      tekrar.textContent = "Tekrar gönder · 1:00";
      sayacT = setInterval(function(){
        kalan--;
        if(kalan <= 0){ clearInterval(sayacT); tekrar.disabled = false; tekrar.textContent = "Tekrar gönder"; return; }
        tekrar.textContent = "Tekrar gönder · 0:" + iki(kalan);
      }, 1000);
    }
    function gonder(){
      hata(""); durumEl.textContent = "KOD GÖNDERİLİYOR…";
      o.gonder().then(function(id){
        dogrulamaId = id; durumEl.textContent = "KOD GÖNDERİLDİ"; sayac(); kod.odakla();
      }).catch(function(e){
        durumEl.textContent = "KOD GÖNDERİLEMEDİ"; tekrar.disabled = false; tekrar.textContent = "Tekrar gönder";
        hata(hataMetni(e));
      });
    }
    tekrar.onclick = function(){ kod.temizle(); gonder(); };
    btn.onclick = function(){
      if(!dogrulamaId) return;
      btn.disabled = true; btn.textContent = "Doğrulanıyor…"; hata("");
      o.dogrula(dogrulamaId, kod.deger()).then(function(){
        clearInterval(sayacT);
        if(o.tamam) o.tamam();
      }).catch(function(e){
        btn.disabled = false; btn.textContent = o.dugme || "Doğrula";
        hata(hataMetni(e)); kod.temizle(); kod.odakla();
      });
    };
    if(o.vazgec) kok.querySelector("#gvSmsVazgec").onclick = function(){ clearInterval(sayacT); o.vazgec(); };
    gonder();
  }

  // Oturumdaki hesabı şifreyle yeniden doğrular (telefon kaydı / kural değişikliği öncesi).
  // SMS'li hesapta Firebase ikinci adımı da ister: o zaman SMS penceresi açılır.
  function yenidenDogrula(sifre){
    var u = kullanici();
    if(!u || !u.email) return Promise.reject({code: "auth/user-mismatch"});
    var cred = firebase.auth.EmailAuthProvider.credential(u.email, sifre);
    return u.reauthenticateWithCredential(cred).catch(function(e){
      if(!e || e.code !== "auth/multi-factor-auth-required" || !e.resolver) throw e;
      return cozucuPenceresi(e.resolver);
    });
  }
  function cozucuPenceresi(resolver){
    return new Promise(function(coz, reddet){
      var ipucu = resolver.hints[0];
      var p = pencere("📱 SMS DOĞRULAMA", "<div id='gvCozKok'></div>");
      smsAdimiCiz({
        kok: p.querySelector("#gvCozKok"), telefon: ipucu && ipucu.phoneNumber, dugme: "Doğrula",
        gonder: function(){ return smsGonder({multiFactorHint: ipucu, session: resolver.session}); },
        dogrula: function(id, kod){ return resolver.resolveSignIn(smsOnayi(id, kod)); },
        vazgec: function(){ p.kapat(); reddet({code: "vazgecildi"}); },
        tamam: function(){ p.kapat(); coz(); }
      });
    });
  }
  function sifreSor(baslik, aciklama){
    return new Promise(function(coz, reddet){
      var p = pencere("🔑 " + esc(baslik || "ŞİFRENİ GİR"),
        "<div class='gv-not' style='margin:0 0 10px'>" + esc(aciklama || "Güvenlik için hesap şifreni tekrar gir.") + "</div>"
        + "<input class='gv-in' type='password' id='gvSifreIn' autocomplete='current-password' style='letter-spacing:1px'>"
        + "<div class='gv-hata' id='gvSifreHata' hidden></div>",
        "<button type='button' class='gv-g' id='gvSifreVaz'>Vazgeç</button><button type='button' class='gv-y' id='gvSifreTamam'>Devam</button>");
      var inp = p.querySelector("#gvSifreIn"), h = p.querySelector("#gvSifreHata"), b = p.querySelector("#gvSifreTamam");
      setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
      p.querySelector("#gvSifreVaz").onclick = function(){ p.kapat(); reddet({code: "vazgecildi"}); };
      function dene(){
        if(!inp.value){ h.textContent = "Şifreni yaz."; h.hidden = false; return; }
        b.disabled = true; b.textContent = "Kontrol…"; h.hidden = true;
        yenidenDogrula(inp.value).then(function(){ p.kapat(); coz(); }).catch(function(e){
          if(e && e.code === "vazgecildi"){ p.kapat(); reddet(e); return; }
          b.disabled = false; b.textContent = "Devam"; h.textContent = hataMetni(e); h.hidden = false;
        });
      }
      b.onclick = dene;
      inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter") dene(); });
    });
  }

  // ---------------------------------------------------------------- GÜVENLİK SORUSU (gizli kural)
  function kuralOku(uid){
    return db().ref("guvenlik/kural/" + uid).once("value").then(function(s){ return s.val(); }).catch(function(){ return null; });
  }
  function kilitOku(uid){
    return db().ref("guvenlik/kilit/" + uid).once("value").then(function(s){ return s.val() || 0; }).catch(function(){ return 0; });
  }
  // Kural kaydı: tarih kurallarında yalnız gizli ekin özeti, sabit kelimede kelimenin özeti saklanır (düz metin yok).
  function kuralHazirla(tip, gizli){
    var salt = tuz(), g = normal(gizli);
    if(tip === "sabit" && !g) return Promise.reject(new Error("Gizli kelimeyi yaz."));
    return ozet(salt + "|" + g).then(function(h){ return {tip: tip, salt: salt, hash: h, ekVar: !!g, ts: Date.now()}; });
  }
  function kuralDogrula(kural, cevap){
    var c = normal(cevap);
    if(!kural || !KURAL_TIPLERI[kural.tip]) return Promise.resolve(true);
    if(kural.tip === "sabit") return ozet(kural.salt + "|" + c).then(function(h){ return h === kural.hash; });
    var tarih = KURAL_TIPLERI[kural.tip].ornek(new Date());
    if(c.indexOf(tarih) !== 0) return Promise.resolve(false);
    var ek = c.slice(tarih.length);
    if(!kural.ekVar) return Promise.resolve(ek === "");
    return ozet(kural.salt + "|" + ek).then(function(h){ return h === kural.hash; });
  }
  function sahteSoru(){ return SAHTE_SORULAR[Math.floor(Math.random() * SAHTE_SORULAR.length)]; }

  // Giriş sonrası soru adımı. o: {kok, uid, adimHtml, tamam, iptal}
  function soruAdimi(o){
    stilEkle();
    Promise.all([kuralOku(o.uid), kilitOku(o.uid)]).then(function(r){
      var kural = r[0], kilit = r[1];
      if(!kural){ o.tamam(); return; }
      if(kilit > Date.now()){
        o.kok.innerHTML = "<div style='font-size:20px;font-weight:900;color:#0d2a55'>🔒 Hesap kilitli</div>"
          + "<div class='gv-hata'>Güvenlik sorusu 3 kez yanlış cevaplandı. Hesap 30 dakika kilitli (bitiş saati " + esc(tarihSaat(kilit).slice(11)) + ").</div>"
          + "<button type='button' class='gv-btn gv-btn--gri' id='gvKilitTamam'>Tamam</button>";
        o.kok.querySelector("#gvKilitTamam").onclick = o.iptal;
        return;
      }
      var hak = HAK;
      o.kok.innerHTML = "<div style='font-size:20px;font-weight:900;color:#0d2a55'>🛡️ Güvenlik Sorusu</div>" + (o.adimHtml || "")
        + "<div class='gv-not' style='margin:0 0 10px'>Şifre doğru. Şimdi yalnız senin bildiğin cevabı yaz.</div>"
        + "<div class='gv-soru'><small>SORU</small>" + esc(sahteSoru()) + "</div>"
        + "<div class='gv-et'>CEVAP</div><input class='gv-in' type='password' id='gvSoruIn' autocomplete='off' autocapitalize='off'>"
        + "<div class='gv-hata' id='gvSoruHata' hidden></div>"
        + "<div class='gv-hak' id='gvSoruHak'></div>"
        + "<button type='button' class='gv-btn' id='gvSoruBtn'>Doğrula ve Gir</button>"
        + "<button type='button' class='gv-link' id='gvSoruVaz'>Vazgeç · Başka hesapla gir</button>";
      var inp = o.kok.querySelector("#gvSoruIn"), btn = o.kok.querySelector("#gvSoruBtn"), hEl = o.kok.querySelector("#gvSoruHata");
      function hakCiz(){
        var h = ""; for(var i = 0; i < HAK; i++) h += "<i" + (i < hak ? "" : " class='bos'") + "></i>";
        o.kok.querySelector("#gvSoruHak").innerHTML = h + " " + hak + " hakkın var · " + HAK + " yanlışta hesap 30 dk kilitlenir";
      }
      hakCiz();
      setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
      o.kok.querySelector("#gvSoruVaz").onclick = o.iptal;
      function dene(){
        if(!inp.value){ hEl.textContent = "Cevabı yaz."; hEl.hidden = false; return; }
        btn.disabled = true;
        kuralDogrula(kural, inp.value).then(function(dogru){
          if(dogru){ gunlukYaz("soruDogru", "Güvenlik sorusu doğru"); o.tamam(); return; }
          hak--; hakCiz(); btn.disabled = false; inp.value = ""; inp.focus();
          gunlukYaz("soruYanlis", "Güvenlik sorusu yanlış (" + (HAK - hak) + "/" + HAK + ")", true);
          if(hak > 0){ hEl.textContent = "Cevap yanlış."; hEl.hidden = false; return; }
          var bitis = Date.now() + KILIT_SURE_MS;
          db().ref("guvenlik/kilit/" + o.uid).set(bitis).catch(function(){}).then(function(){
            return gunlukYaz("kilit", "3 yanlış cevap — hesap 30 dk kilitlendi", true);
          }).then(o.iptal, o.iptal);
        });
      }
      btn.onclick = dene;
      inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter") dene(); });
    });
  }

  // ---------------------------------------------------------------- GÖNDERİM ONAYI (PIN)
  var pinAyari = undefined; // undefined = okunmadı, null = PIN yok
  function pinAyariOku(){
    if(pinAyari !== undefined) return Promise.resolve(pinAyari);
    return db().ref("guvenlik/gonderimPin").once("value").then(function(s){
      pinAyari = s.val() || null;
      try{ localStorage.setItem("weicon_gonderim_pin", JSON.stringify(pinAyari)); }catch(e){}
      return pinAyari;
    }).catch(function(){
      // Okunamadı (çevrimdışı vb.): son bilinen ayar kullanılır, yine de bir sonraki sefer tekrar okunur.
      try{ return JSON.parse(localStorage.getItem("weicon_gonderim_pin") || "null"); }catch(e){ return null; }
    });
  }
  function pinGerekliMi(ayar){
    if(!ayar || !ayar.hash) return false;
    if(ayar.kapsam === "yonetici") return yoneticiMi();
    return true;
  }
  function pinKilitBitis(){ try{ return parseInt(localStorage.getItem("weicon_gonderim_pin_kilit") || "0", 10) || 0; }catch(e){ return 0; } }

  // ozet: {firma, islem, tutar, kanal}; devam: kullanıcının "Onayla ve Gönder" dokunuşunun İÇİNDE çağrılır
  // (WhatsApp/Mail paylaşım menüsü yalnız doğrudan dokunuşla açılabildiği için PIN önceden doğrulanır).
  function gonderimPinPenceresi(ayar, oz, devam){
    var k = kimlik();
    var satirlar = [["Firma", oz.firma], ["İşlem", oz.islem], ["Tutar", oz.tutar], ["Kanal", oz.kanal]].filter(function(s){ return s[1]; });
    var p = pencere("🔒 GÖNDERİMİ ONAYLA",
      (satirlar.length ? "<div class='gv-ozet'>" + satirlar.map(function(s){ return "<div class='gv-sat'><span>" + esc(s[0]) + "</span>" + esc(s[1]) + "</div>"; }).join("") + "</div>" : "")
      + "<div class='gv-kim ben'><div class='av'>" + esc((k.ad || "?").charAt(0).toLocaleUpperCase("tr")) + "</div><div><b>Gönderen: " + esc(k.ad || "—") + "</b><small>" + esc((k.cihazAd || "Adsız cihaz") + " · " + kisaZaman(Date.now())) + "</small></div></div>"
      + "<div style='text-align:center;font-weight:900;margin-top:12px'>Gönderim PIN'ini gir</div>"
      + "<div class='gv-pin' id='gvPinNok'><i></i><i></i><i></i><i></i></div>"
      + "<div class='gv-hata' id='gvPinHata' hidden style='text-align:center'></div>"
      + "<div class='gv-tus' id='gvPinTus'>" + [1,2,3,4,5,6,7,8,9].map(function(n){ return "<button type='button' data-n='" + n + "'>" + n + "</button>"; }).join("")
      + "<button type='button' class='bos' tabindex='-1'></button><button type='button' data-n='0'>0</button><button type='button' class='sil' data-sil='1' aria-label='Sil'>⌫</button></div>"
      + "<div class='gv-not' style='text-align:center'>PIN olmadan WhatsApp / Mail açılmaz. Kayıt yine de “Beklemede” olarak durur.</div>",
      "<button type='button' class='gv-g' id='gvPinVaz'>Vazgeç</button><button type='button' class='gv-y' id='gvPinTamam' disabled>Onayla ve Gönder</button>");
    var girilen = "", dogru = false, hak = HAK;
    var nok = p.querySelector("#gvPinNok"), hEl = p.querySelector("#gvPinHata"), tamam = p.querySelector("#gvPinTamam");
    function ciz(){ nok.querySelectorAll("i").forEach(function(n, i){ n.classList.toggle("d", i < girilen.length); }); }
    function kilitliMi(){
      var b = pinKilitBitis();
      if(b > Date.now()){ hEl.textContent = "3 yanlış PIN — gönderim 5 dakika kilitli (bitiş saati " + tarihSaat(b).slice(11) + ")."; hEl.hidden = false; return true; }
      return false;
    }
    kilitliMi();
    p.querySelector("#gvPinTus").addEventListener("click", function(ev){
      var b = ev.target.closest("button"); if(!b || kilitliMi()) return;
      nok.classList.remove("hata");
      if(b.getAttribute("data-sil")){ girilen = girilen.slice(0, -1); dogru = false; tamam.disabled = true; ciz(); return; }
      var n = b.getAttribute("data-n"); if(n == null || girilen.length >= 4) return;
      girilen += n; ciz();
      if(girilen.length < 4) return;
      ozet(ayar.salt + "|" + girilen).then(function(h){
        if(h === ayar.hash){ dogru = true; tamam.disabled = false; hEl.hidden = true; return; }
        hak--; nok.classList.add("hata");
        gunlukYaz("pinYanlis", "Gönderim PIN'i yanlış (" + (HAK - hak) + "/" + HAK + ")" + (oz.islem ? " · " + oz.islem : ""), true);
        setTimeout(function(){ girilen = ""; ciz(); nok.classList.remove("hata"); }, 450);
        if(hak <= 0){
          try{ localStorage.setItem("weicon_gonderim_pin_kilit", String(Date.now() + PIN_KILIT_MS)); }catch(e){}
          kilitliMi();
        } else { hEl.textContent = "PIN yanlış. " + hak + " hakkın kaldı."; hEl.hidden = false; }
      });
    });
    p.querySelector("#gvPinVaz").onclick = function(){ p.kapat(); };
    tamam.onclick = function(){ if(!dogru) return; p.kapat(); devam(); };
  }
  // Gönder sayfasındaki tüm "dışarı gönderen" fonksiyonları PIN onayından geçirir. Aynı kayıt bu sayfada
  // bir kez onaylanınca (ör. önce Kopyala sonra WhatsApp) tekrar sorulmaz.
  var onayliKayit = {};
  function gonderimOzeti(kanal){
    var oz = {};
    try{
      var b = window.sonKaydedilenBelge, k = b && b.kayit, g = window.gonderBaglam;
      var tip = (g && g.tip) || (k && k.mod);
      oz.firma = (k && k.musteri) || (b && b.musteri && b.musteri.ad) || "";
      if(k && k.musteriId) oz.firma = k.musteriId + " · " + oz.firma;
      var tur = (typeof TipEtiket !== "undefined" && TipEtiket.uzun[tip]) ? TipEtiket.uzun[tip] : "";
      oz.islem = [tur, k && k.kod].filter(Boolean).join(" · ");
      var top = ((k && k.urunler) || []).reduce(function(s, u){ return s + (parseFloat(u && u.toplamEuro) || 0); }, 0);
      if(top) oz.tutar = top.toLocaleString("tr-TR", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " EURO";
      oz.anahtar = k && k.ts ? String(k.ts) : "";
    }catch(e){}
    oz.kanal = kanal === "whatsapp" ? "WhatsApp" : (kanal === "mail" ? "Mail" : "");
    return oz;
  }
  function gonderimKoru(){
    var korunan = {
      gonderSecimUygula: function(a){ return a[0] && a[0].kanal; },
      gonderTiklandi: function(a){ return a[0]; },
      belgePdfGonder: function(a){ return a[0]; },
      metinPenceresiAc: function(a){ return a[0]; },
      metinTabanliGonder: function(a){ return a[0]; },
      tabloyuPanoyaKopyala: function(a){ return a[0]; },
      tabloSadeceKopyala: function(){ return ""; },
      zinciriCevaplaKopyala: function(){ return "mail"; }
    };
    Object.keys(korunan).forEach(function(ad){
      var asil = window[ad];
      if(typeof asil !== "function" || asil.__guvenlik) return;
      var sarili = function(){
        var arg = arguments, bu = this;
        var oz = gonderimOzeti(korunan[ad](arg));
        if(oz.anahtar && onayliKayit[oz.anahtar]) return asil.apply(bu, arg);
        function karar(ayar){
          if(!pinGerekliMi(ayar)) return asil.apply(bu, arg);
          gonderimPinPenceresi(ayar, oz, function(){
            if(oz.anahtar) onayliKayit[oz.anahtar] = true;
            gunlukYaz("gonderimOnay", "Gönderim PIN'i doğru · " + [oz.islem, oz.firma].filter(Boolean).join(" · "));
            asil.apply(bu, arg);
          });
        }
        if(pinAyari !== undefined) return karar(pinAyari);
        pinAyariOku().then(karar); // ayar henüz okunmadıysa önce okunur (sayfa açılışında zaten okunuyor)
      };
      sarili.__guvenlik = true;
      window[ad] = sarili;
    });
    // GÖNDEREN: kanal kayda yazıldığı anda (gönderimin kendisi) kim / hangi cihaz bilgisi de yazılır.
    var kanalAsil = window.gonderimKanaliniKaydet;
    if(typeof kanalAsil === "function" && !kanalAsil.__guvenlik){
      var yazildi = {};
      var kanalSarili = function(kanal){
        var r = kanalAsil.apply(this, arguments);
        try{
          var b = window.sonKaydedilenBelge, kk = b && b.kayit, g = window.gonderBaglam;
          if(kk && kk.ts && g && g.tip && !yazildi[kk.ts + kanal]){
            yazildi[kk.ts + kanal] = true;
            var ki = kimlik(), oz = gonderimOzeti(kanal);
            var gonderen = {uid: ki.uid, ad: ki.ad || "", cihazId: ki.cihazId, cihazAd: ki.cihazAd, kanal: kanal || "", ts: Date.now()};
            setTimeout(function(){
              if(typeof SendData !== "undefined" && SendData.alanlariGuncelle) SendData.alanlariGuncelle(g.tip, kk.ts, {gonderen: gonderen}, function(){});
            }, 1200);
            gunlukYaz("gonderim", [oz.islem, oz.firma, oz.kanal].filter(Boolean).join(" · "));
          }
        }catch(e){}
        return r;
      };
      kanalSarili.__guvenlik = true;
      window.gonderimKanaliniKaydet = kanalSarili;
    }
    pinAyariOku();
  }

  // ---------------------------------------------------------------- KAYDEDEN / GÖNDEREN
  function kimlikSatiri(b, uidBen){
    var ben = uidBen && b.uid === uidBen;
    var ad = b.ad || "Bilinmeyen hesap";
    return "<div class='gv-kim" + (ben ? " ben" : "") + "'><div class='av'>" + esc(ad.charAt(0).toLocaleUpperCase("tr")) + "</div><div><b>" + esc(ad)
      + (b.kanal ? " · " + (b.kanal === "whatsapp" ? "WhatsApp" : b.kanal === "mail" ? "Mail" : esc(b.kanal)) : "") + "</b><small>"
      + esc([b.cihazAd || "Adsız cihaz", b.ts ? tarihSaat(b.ts) : ""].filter(Boolean).join(" · ")) + "</small></div></div>";
  }
  function kimlikKartHtml(k){
    if(!k || (!k.kaydeden && !k.gonderen && !k.revizeEden)) return "";
    stilEkle();
    var ben = (window.ISTAKIP_KIMLIK && window.ISTAKIP_KIMLIK.uid) || "";
    return (k.kaydeden ? "<div class='gv-et'>KAYDEDEN</div>" + kimlikSatiri(k.kaydeden, ben) : "")
      + (k.revizeEden ? "<div class='gv-et'>SON DÜZENLEYEN</div>" + kimlikSatiri(k.revizeEden, ben) : "")
      + (k.gonderen ? "<div class='gv-et'>GÖNDEREN</div>" + kimlikSatiri(k.gonderen, ben) : "");
  }

  // ---------------------------------------------------------------- ANA SAYFA UYARI ŞERİDİ
  function okunmamisUyarilar(){
    return db().ref("guvenlikGunlugu").limitToLast(200).once("value").then(function(s){
      var v = s.val() || {};
      return Object.keys(v).map(function(id){ return Object.assign({id: id}, v[id]); }).filter(function(x){ return x.uyari && !x.okundu; });
    });
  }
  function uyariSeridiKur(){
    if(!yoneticiMi()) return;
    okunmamisUyarilar().then(function(l){
      if(!l.length || document.getElementById("gvUyariSerit")) return;
      stilEkle();
      l.sort(function(a, b){ return (b.ts || 0) - (a.ts || 0); });
      var d = document.createElement("div");
      d.id = "gvUyariSerit"; d.className = "gv-seritu"; d.setAttribute("role", "alert");
      d.innerHTML = "<span style='font-size:22px'>⚠</span><div>" + l.length + " güvenlik uyarısı · incele<small>" + esc([l[0].ad, l[0].detay, l[0].cihazAd, kisaZaman(l[0].ts)].filter(Boolean).join(" · ")) + "</small></div><span class='ok'>›</span>";
      d.onclick = function(){ window.location.href = "guvenlik.html"; };
      var hedef = document.querySelector("main") || document.body;
      hedef.insertBefore(d, hedef.firstChild);
    }).catch(function(){});
  }

  return {
    KURAL_TIPLERI: KURAL_TIPLERI, esc: esc, kimlik: kimlik, yoneticiMi: yoneticiMi, gunlukYaz: gunlukYaz, ozet: ozet, tuz: tuz,
    tarihSaat: tarihSaat, kisaZaman: kisaZaman, stilEkle: stilEkle, pencere: pencere, hataMetni: hataMetni,
    kodKutusuHtml: kodKutusuHtml, kodKutusuBagla: kodKutusuBagla, telefonMaskele: telefonMaskele,
    smsGonder: smsGonder, smsOnayi: smsOnayi, smsAdimiCiz: smsAdimiCiz, sifreSor: sifreSor, yenidenDogrula: yenidenDogrula,
    kuralOku: kuralOku, kuralHazirla: kuralHazirla, kuralDogrula: kuralDogrula, soruAdimi: soruAdimi,
    pinAyariOku: pinAyariOku, gonderimKoru: gonderimKoru, kimlikKartHtml: kimlikKartHtml,
    okunmamisUyarilar: okunmamisUyarilar, uyariSeridiKur: uyariSeridiKur
  };
})();
