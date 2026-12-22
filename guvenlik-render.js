/* guvenlik-render.js — TKP.22.12.26-18:29.1875 */
/*
  GÜVENLİK sayfası (20.12.2026, Abdullah onayı). Yalnız yönetici hesabı.
  📱 SMS Doğrulama (Firebase çok adımlı giriş: telefon kaydı / kaldırma)
  ❓ Güvenlik Sorusu (gizli kural: bugünün tarihi + gizli ek / sabit kelime)
  🔢 Gönderim PIN'i (WhatsApp / Mail öncesi)
  📋 Güvenlik Günlüğü (son 100 olay; okunmamış uyarılar en üstte: Ben değilim · Engelle / Tanıyorum)
*/
(function(){
  var G = Guvenlik, esc = G.esc;
  function el(id){ return document.getElementById(id); }
  function db(){ return firebase.database(); }
  function u(){ return firebase.auth().currentUser; }

  var TUR = {
    giris: {ad: "Giriş", ik: "✓", renk: "#16a34a"},
    yeniCihaz: {ad: "Yeni cihazdan giriş", ik: "⚠", renk: "#e0262b"},
    soruDogru: {ad: "Güvenlik sorusu doğru", ik: "✓", renk: "#16a34a"},
    soruYanlis: {ad: "Güvenlik sorusu yanlış", ik: "✕", renk: "#e0262b"},
    kilit: {ad: "Hesap kilitlendi", ik: "🔒", renk: "#e0262b"},
    pinYanlis: {ad: "Gönderim PIN'i yanlış", ik: "✕", renk: "#e0262b"},
    gonderimOnay: {ad: "Gönderim onaylandı", ik: "✓", renk: "#1257c7"},
    gonderim: {ad: "Gönderim", ik: "↗", renk: "#ff9800"},
    smsAcildi: {ad: "SMS doğrulama açıldı", ik: "📱", renk: "#16a34a"},
    smsKapandi: {ad: "SMS doğrulama kapatıldı", ik: "📱", renk: "#64748b"},
    kuralDegisti: {ad: "Güvenlik sorusu kuralı değişti", ik: "❓", renk: "#1257c7"},
    kuralKapandi: {ad: "Güvenlik sorusu kapatıldı", ik: "❓", renk: "#64748b"},
    pinDegisti: {ad: "Gönderim PIN'i değişti", ik: "🔢", renk: "#1257c7"},
    pinKapandi: {ad: "Gönderim PIN'i kapatıldı", ik: "🔢", renk: "#64748b"},
    cihazEngellendi: {ad: "Cihaz engellendi", ik: "⏻", renk: "#64748b"},
    ayBasiDuzeltme: {ad: "Komisyon ay başı elle düzeltildi", ik: "✎", renk: "#d97a0e"},
    ayBasiGeriAlindi: {ad: "Komisyon ay başı otomatik değere döndü", ik: "↺", renk: "#1257c7"},
    hesapKapatildi: {ad: "Hesap devre dışı", ik: "⏻", renk: "#64748b"},
    sifreDegisti: {ad: "Şifre değiştirildi", ik: "🔑", renk: "#1257c7"}
  };

  // ---------------------------------------------------------------- DURUM SATIRLARI
  function durumYaz(id, acik, metin){
    var d = el(id); if(!d) return;
    d.textContent = metin; d.classList.toggle("gs-acik", !!acik); d.classList.toggle("gs-kapali", !acik);
  }
  function smsFaktorleri(){ try{ return (u().multiFactor.enrolledFactors || []).filter(function(f){ return f.factorId === "phone"; }); }catch(e){ return []; } }
  function durumlariYenile(){
    var f = smsFaktorleri();
    durumYaz("gsSmsDurum", f.length, f.length ? "Açık · " + G.telefonMaskele(f[0].phoneNumber) : "Kapalı · telefon kayıtlı değil");
    G.kuralOku(u().uid).then(function(k){
      durumYaz("gsSoruDurum", !!k, k ? "Açık · " + ((G.KURAL_TIPLERI[k.tip] || {}).ad || k.tip) + (k.ekVar && k.tip !== "sabit" ? " + gizli ek" : "") : "Kapalı");
    });
    db().ref("guvenlik/gonderimPin").once("value").then(function(s){
      var p = s.val();
      durumYaz("gsPinDurum", !!(p && p.hash), p && p.hash ? "Açık · " + (p.kapsam === "yonetici" ? "yalnız benim hesabım" : "tüm hesaplar") : "Kapalı");
    }).catch(function(){ durumYaz("gsPinDurum", false, "Okunamadı"); });
  }

  // ---------------------------------------------------------------- 📱 SMS
  function telefonDuzenle(t){
    var r = String(t || "").replace(/[^\d+]/g, "");
    if(/^\+90\d{10}$/.test(r)) return r;
    r = r.replace(/\D/g, "");
    if(/^90\d{10}$/.test(r)) return "+" + r;
    if(/^0\d{10}$/.test(r)) return "+9" + r;
    if(/^5\d{9}$/.test(r)) return "+90" + r;
    return "";
  }
  function smsPenceresi(){
    var f = smsFaktorleri();
    if(f.length){
      var p = G.pencere("📱 SMS DOĞRULAMA",
        "<div class='gv-tel'><div class='ik'>✓</div><div><small>KAYITLI TELEFON</small><b>" + esc(G.telefonMaskele(f[0].phoneNumber)) + "</b></div></div>"
        + "<div class='gv-not'>Her şifreli girişte bu numaraya 6 haneli kod gelir. Kaldırırsan giriş yalnız şifreyle olur.</div>",
        "<button type='button' class='gv-g' id='gsSmsKapat'>Kapat</button><button type='button' class='gv-k' id='gsSmsKaldir'>Telefonu Kaldır</button>");
      p.querySelector("#gsSmsKapat").onclick = p.kapat;
      p.querySelector("#gsSmsKaldir").onclick = function(){
        p.kapat();
        G.sifreSor("TELEFONU KALDIR", "SMS doğrulamayı kapatmak için şifreni gir.").then(function(){
          return u().multiFactor.unenroll(f[0]);
        }).then(function(){
          G.gunlukYaz("smsKapandi", "Telefon kaldırıldı", true);
          bilgi("SMS doğrulama kapatıldı.");
          durumlariYenile();
        }).catch(hataGoster);
      };
      return;
    }
    if(!u().emailVerified){
      var pv = G.pencere("📱 SMS DOĞRULAMA",
        "<div class='gv-hata'>SMS doğrulama için önce e-posta adresinin doğrulanması gerekiyor (Firebase kuralı).</div>"
        + "<div class='gv-not'>“Doğrulama maili gönder” tuşuna bas, gelen maildeki bağlantıya tıkla, sonra bu sayfayı yenile.</div>",
        "<button type='button' class='gv-g' id='gsEvKapat'>Kapat</button><button type='button' class='gv-y' id='gsEvGonder'>Doğrulama maili gönder</button>");
      pv.querySelector("#gsEvKapat").onclick = pv.kapat;
      pv.querySelector("#gsEvGonder").onclick = function(){
        var b = this; b.disabled = true;
        u().sendEmailVerification().then(function(){ pv.kapat(); bilgi("Doğrulama maili gönderildi. Bağlantıya tıkladıktan sonra bu sayfayı yenile."); })
          .catch(function(e){ b.disabled = false; hataGoster(e); });
      };
      return;
    }
    G.sifreSor("TELEFONU KAYDET", "Önce şifreni tekrar gir (Ayarlar › Güvenlik · bir kez yapılır).").then(telefonAdimi).catch(hataGoster);
  }
  function telefonAdimi(){
    var p = G.pencere("📱 TELEFONU KAYDET",
      "<div class='gv-not' style='margin:0 0 6px'>Kodun gönderileceği cep telefonu. Bundan sonra her şifreli girişte bu numaraya kod gelir.</div>"
      + "<div class='gv-et'>CEP TELEFONU</div><input class='gv-in' type='tel' id='gsTelIn' placeholder='05xx xxx xx xx' autocomplete='tel' style='letter-spacing:1px'>"
      + "<div class='gv-hata' id='gsTelHata' hidden></div>"
      + "<div class='gv-not'>“Kod Gönder”e basınca Google'ın robot kontrolü arka planda çalışır. Numara yalnız Firebase giriş sisteminde saklanır, programın veritabanına yazılmaz.</div>",
      "<button type='button' class='gv-g' id='gsTelVaz'>Vazgeç</button><button type='button' class='gv-y' id='gsTelGonder'>Kod Gönder</button>");
    var inp = p.querySelector("#gsTelIn"), h = p.querySelector("#gsTelHata");
    setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
    p.querySelector("#gsTelVaz").onclick = p.kapat;
    p.querySelector("#gsTelGonder").onclick = function(){
      var tel = telefonDuzenle(inp.value);
      if(!tel){ h.textContent = "Numarayı 05xx xxx xx xx biçiminde yaz."; h.hidden = false; return; }
      var ic = p.querySelector(".gv-ic"); var alt = p.querySelector(".gv-alt"); if(alt) alt.parentNode.removeChild(alt);
      G.smsAdimiCiz({
        kok: ic, telefon: tel, dugme: "Doğrula ve Kaydet", not: "Kod doğrulanınca SMS koruması açılır.",
        gonder: function(){ return u().multiFactor.getSession().then(function(oturum){ return G.smsGonder({phoneNumber: tel, session: oturum}); }); },
        dogrula: function(id, kod){ return u().multiFactor.enroll(G.smsOnayi(id, kod), "Telefon"); },
        vazgec: p.kapat,
        tamam: function(){
          p.kapat();
          G.gunlukYaz("smsAcildi", "Telefon kaydedildi · " + G.telefonMaskele(tel), true);
          bilgi("SMS doğrulama açıldı. Bir sonraki şifreli girişte telefonuna kod gelecek.");
          durumlariYenile();
        }
      });
    };
  }

  // ---------------------------------------------------------------- ❓ GÜVENLİK SORUSU
  function soruPenceresi(){
    G.kuralOku(u().uid).then(function(mevcut){
      var secili = (mevcut && mevcut.tip) || "ggaa";
      var bugun = new Date();
      function secenekHtml(){
        return Object.keys(G.KURAL_TIPLERI).map(function(t){
          var d = G.KURAL_TIPLERI[t], ornek = d.ornek(bugun);
          return "<button type='button' class='gv-sec" + (t === secili ? " on" : "") + "' data-tip='" + t + "'><div>" + esc(d.ad)
            + "<small>" + (t === "sabit" ? "tarihten bağımsız" : "bugün → " + esc(ornek)) + "</small></div>" + (t === secili ? "<b>✓ SEÇİLİ</b>" : "") + "</button>";
        }).join("");
      }
      var p = G.pencere("❓ GÜVENLİK SORUSU KURALI",
        "<div class='gv-not' style='margin:0 0 8px'>Girişte şaşırtmaca bir soru çıkar; cevabı sorunun kendisi değil, burada seçtiğin kural verir. Kural kaydedilmeden önce şifre sorulur.</div>"
        + "<div class='gv-et' style='margin-top:4px'>CEVAP NEYE GÖRE OLSUN?</div><div id='gsKuralSec'>" + secenekHtml() + "</div>"
        + "<div class='gv-et' id='gsEkEt'></div><input class='gv-in' type='password' id='gsEkIn' autocomplete='off' autocapitalize='off'>"
        + "<div class='gv-not' id='gsEkNot'></div>"
        + "<div class='gv-hata' id='gsKuralHata' hidden></div>",
        (mevcut ? "<button type='button' class='gv-k' id='gsKuralKapat'>Kapat</button>" : "<button type='button' class='gv-g' id='gsKuralVaz'>Vazgeç</button>")
        + "<button type='button' class='gv-y' id='gsKuralKaydet'>Kaydet</button>");
      var ekIn = p.querySelector("#gsEkIn"), hEl = p.querySelector("#gsKuralHata");
      function ekCiz(){
        var sabit = secili === "sabit";
        p.querySelector("#gsEkEt").textContent = sabit ? "GİZLİ KELİME" : "GİZLİ EK (isteğe bağlı)";
        var ornek = G.KURAL_TIPLERI[secili].ornek(bugun);
        p.querySelector("#gsEkNot").innerHTML = sabit ? "Cevap her zaman bu kelimedir. Kimseye söyleme; ekranda yazılmaz."
          : "Cevabın sonuna eklenir: " + esc(ornek) + " + ab → <b>" + esc(ornek) + "ab</b>. Boş bırakırsan cevap yalnız " + esc(ornek) + " olur.";
      }
      ekCiz();
      p.querySelector("#gsKuralSec").addEventListener("click", function(ev){
        var b = ev.target.closest("[data-tip]"); if(!b) return;
        secili = b.getAttribute("data-tip"); this.innerHTML = secenekHtml(); ekCiz();
      });
      var vaz = p.querySelector("#gsKuralVaz"); if(vaz) vaz.onclick = p.kapat;
      var kapatB = p.querySelector("#gsKuralKapat");
      if(kapatB) kapatB.onclick = function(){
        p.kapat();
        G.sifreSor("SORUYU KAPAT", "Güvenlik sorusunu kapatmak için şifreni gir.").then(function(){
          return db().ref("guvenlik/kural/" + u().uid).remove();
        }).then(function(){ G.gunlukYaz("kuralKapandi", "Güvenlik sorusu kapatıldı", true); bilgi("Güvenlik sorusu kapatıldı."); durumlariYenile(); }).catch(hataGoster);
      };
      p.querySelector("#gsKuralKaydet").onclick = function(){
        var ek = ekIn.value;
        if(secili === "sabit" && !ek.trim()){ hEl.textContent = "Gizli kelimeyi yaz."; hEl.hidden = false; return; }
        G.kuralHazirla(secili, ek).then(function(kural){
          p.kapat();
          return G.sifreSor("KURALI KAYDET", "Kuralı kaydetmek için şifreni gir.").then(function(){
            return db().ref("guvenlik/kural/" + u().uid).set(kural);
          });
        }).then(function(){
          G.gunlukYaz("kuralDegisti", "Kural: " + G.KURAL_TIPLERI[secili].ad, true);
          bilgi("Güvenlik sorusu açıldı. Bir sonraki şifreli girişte soru sorulacak.");
          durumlariYenile();
        }).catch(hataGoster);
      };
    });
  }

  // ---------------------------------------------------------------- 🔢 GÖNDERİM PIN'İ
  function pinPenceresi(){
    db().ref("guvenlik/gonderimPin").once("value").then(function(s){
      var mevcut = s.val();
      var kapsam = (mevcut && mevcut.kapsam) || "herkes";
      function kapsamHtml(){
        return [["herkes", "Tüm hesaplar", "Çalışan hesapları da PIN'i bilmeli"], ["yonetici", "Yalnız benim hesabım", "Çalışan hesaplarından PIN istenmez"]].map(function(k){
          return "<button type='button' class='gv-sec" + (k[0] === kapsam ? " on" : "") + "' data-kapsam='" + k[0] + "'><div>" + k[1] + "<small>" + k[2] + "</small></div>" + (k[0] === kapsam ? "<b>✓ SEÇİLİ</b>" : "") + "</button>";
        }).join("");
      }
      var p = G.pencere("🔢 GÖNDERİM PIN'İ",
        "<div class='gv-not' style='margin:0 0 8px'>WhatsApp / Mail açılmadan önce bu 4 haneli PIN sorulur. Giriş PIN'inden farklı olmalı.</div>"
        + "<div class='gv-et' style='margin-top:4px'>YENİ PIN</div><input class='gv-in' type='password' inputmode='numeric' maxlength='4' id='gsPin1' autocomplete='off'>"
        + "<div class='gv-et'>YENİ PIN (tekrar)</div><input class='gv-in' type='password' inputmode='numeric' maxlength='4' id='gsPin2' autocomplete='off'>"
        + "<div class='gv-et'>KİMLERDEN İSTENSİN?</div><div id='gsKapsam'>" + kapsamHtml() + "</div>"
        + "<div class='gv-hata' id='gsPinHata' hidden></div>",
        (mevcut && mevcut.hash ? "<button type='button' class='gv-k' id='gsPinKapat'>Kapat</button>" : "<button type='button' class='gv-g' id='gsPinVaz'>Vazgeç</button>")
        + "<button type='button' class='gv-y' id='gsPinKaydet'>Kaydet</button>");
      var hEl = p.querySelector("#gsPinHata");
      p.querySelector("#gsKapsam").addEventListener("click", function(ev){
        var b = ev.target.closest("[data-kapsam]"); if(!b) return;
        kapsam = b.getAttribute("data-kapsam"); this.innerHTML = kapsamHtml();
      });
      var vaz = p.querySelector("#gsPinVaz"); if(vaz) vaz.onclick = p.kapat;
      var kapatB = p.querySelector("#gsPinKapat");
      if(kapatB) kapatB.onclick = function(){
        p.kapat();
        G.sifreSor("PIN'İ KAPAT", "Gönderim PIN'ini kapatmak için şifreni gir.").then(function(){
          return db().ref("guvenlik/gonderimPin").remove();
        }).then(function(){ G.gunlukYaz("pinKapandi", "Gönderim PIN'i kapatıldı", true); bilgi("Gönderim PIN'i kapatıldı."); durumlariYenile(); }).catch(hataGoster);
      };
      p.querySelector("#gsPinKaydet").onclick = function(){
        var a = p.querySelector("#gsPin1").value, b = p.querySelector("#gsPin2").value;
        if(!/^\d{4}$/.test(a)){ hEl.textContent = "PIN 4 rakam olmalı."; hEl.hidden = false; return; }
        if(a !== b){ hEl.textContent = "İki PIN aynı değil."; hEl.hidden = false; return; }
        var salt = G.tuz();
        G.ozet(salt + "|" + a).then(function(h){
          p.kapat();
          return G.sifreSor("PIN'İ KAYDET", "Gönderim PIN'ini kaydetmek için şifreni gir.").then(function(){
            return db().ref("guvenlik/gonderimPin").set({hash: h, salt: salt, kapsam: kapsam, ts: Date.now()});
          });
        }).then(function(){
          G.gunlukYaz("pinDegisti", "Kapsam: " + (kapsam === "yonetici" ? "yalnız yönetici" : "tüm hesaplar"), true);
          bilgi("Gönderim PIN'i kaydedildi.");
          durumlariYenile();
        }).catch(hataGoster);
      };
    }).catch(hataGoster);
  }

  // ---------------------------------------------------------------- 🔑 ŞİFRE
  function sifrePenceresi(){
    G.sifreSor("ŞİFRE DEĞİŞTİR", "Önce şu anki şifreni gir.").then(function(){
      var p = G.pencere("🔑 YENİ ŞİFRE",
        "<div class='gv-et' style='margin-top:4px'>YENİ ŞİFRE</div><input class='gv-in' type='password' id='gsS1' autocomplete='new-password' style='letter-spacing:1px'>"
        + "<div class='gv-et'>YENİ ŞİFRE (tekrar)</div><input class='gv-in' type='password' id='gsS2' autocomplete='new-password' style='letter-spacing:1px'>"
        + "<div class='gv-hata' id='gsSHata' hidden></div><div class='gv-not'>En az 8 karakter; harf ve rakam karışık olsun.</div>",
        "<button type='button' class='gv-g' id='gsSVaz'>Vazgeç</button><button type='button' class='gv-y' id='gsSKaydet'>Kaydet</button>");
      var h = p.querySelector("#gsSHata");
      p.querySelector("#gsSVaz").onclick = p.kapat;
      p.querySelector("#gsSKaydet").onclick = function(){
        var a = p.querySelector("#gsS1").value, b = p.querySelector("#gsS2").value;
        if(a.length < 8){ h.textContent = "Şifre en az 8 karakter olmalı."; h.hidden = false; return; }
        if(a !== b){ h.textContent = "İki şifre aynı değil."; h.hidden = false; return; }
        var btn = this; btn.disabled = true;
        u().updatePassword(a).then(function(){
          p.kapat();
          G.gunlukYaz("sifreDegisti", "Hesap şifresi değiştirildi", true);
          bilgi("Şifren değiştirildi. Diğer cihazlarda yeni şifreyle girmen gerekecek.");
        }).catch(function(e){ btn.disabled = false; h.textContent = G.hataMetni(e); h.hidden = false; });
      };
    }).catch(hataGoster);
  }

  // ---------------------------------------------------------------- 📋 GÜNLÜK + UYARILAR
  var adlar = {};
  function hesapAdi(x){ return x.ad || adlar[x.uid] || "Bilinmeyen hesap"; }
  function gunlukCiz(){
    Promise.all([
      db().ref("guvenlikGunlugu").limitToLast(100).once("value"),
      db().ref("kisitliKullanicilar").once("value").catch(function(){ return null; })
    ]).then(function(r){
      var v = r[0].val() || {};
      var ku = (r[1] && r[1].val()) || {};
      Object.keys(ku).forEach(function(id){ adlar[id] = (ku[id] && (ku[id].kullaniciAdi || ku[id].ad)) || ""; });
      var l = Object.keys(v).map(function(id){ return Object.assign({id: id}, v[id]); }).sort(function(a, b){ return (b.ts || 0) - (a.ts || 0); });
      var uyarilar = l.filter(function(x){ return x.uyari && !x.okundu; });
      el("gsUyarilar").innerHTML = uyarilar.map(function(x){
        var t = TUR[x.tur] || {ad: x.tur};
        return "<div class='gs-uyari' data-id='" + esc(x.id) + "'><b>⚠ " + esc(t.ad) + "</b><small>Hesap: " + esc(hesapAdi(x)) + " · “" + esc(x.cihazAd || "Adsız Cihaz") + "” · " + esc(G.kisaZaman(x.ts)) + "</small>"
          + (x.detay && x.detay !== t.ad ? "<small>" + esc(x.detay) + "</small>" : "")
          + "<div class='gs-uyari-tus'><button type='button' class='gs-engelle' data-engelle='" + esc(x.id) + "'>Ben değilim · Engelle</button><button type='button' class='gs-taniyorum' data-tani='" + esc(x.id) + "'>Tanıyorum</button></div></div>";
      }).join("");
      el("gsUyarilar").__liste = l;
      el("gsGunlukSayac").textContent = l.length ? "son " + l.length + " olay" : "";
      el("gsGunluk").innerHTML = l.length ? l.map(function(x){
        var t = TUR[x.tur] || {ad: x.tur, ik: "•", renk: "#64748b"};
        return "<div class='gs-log'><div class='ik' style='background:" + t.renk + "'>" + t.ik + "</div><div class='gs-met'><b>" + esc(t.ad) + " · " + esc(hesapAdi(x)) + "</b><small>"
          + esc([x.detay !== t.ad ? x.detay : "", x.cihazAd || "Adsız Cihaz", G.kisaZaman(x.ts)].filter(Boolean).join(" · ")) + "</small></div>"
          + (x.uyari && !x.okundu ? "<span class='rz2'>DİKKAT</span>" : "") + "</div>";
      }).join("") : "<div class='gs-bos'>Henüz kayıtlı olay yok. Girişler ve gönderimler bundan sonra burada görünür.</div>";
    }).catch(function(e){ el("gsGunluk").innerHTML = "<div class='gs-bos'>Günlük okunamadı: " + esc(G.hataMetni(e)) + "</div>"; });
  }
  function uyariIslem(ev){
    var b = ev.target.closest("[data-engelle],[data-tani]"); if(!b) return;
    var id = b.getAttribute("data-engelle") || b.getAttribute("data-tani");
    var x = (el("gsUyarilar").__liste || []).filter(function(y){ return y.id === id; })[0];
    if(!x) return;
    var okundu = function(){ return db().ref("guvenlikGunlugu/" + id).update({okundu: true}); };
    if(b.hasAttribute("data-tani")){ okundu().then(gunlukCiz).catch(hataGoster); return; }
    var buCihaz = x.cihazId && window.istakipCihazIdOku && x.cihazId === window.istakipCihazIdOku();
    if(buCihaz && !confirm("Bu olay ŞU AN kullandığın cihazdan. Yine de bu cihaz engellensin mi?")) return;
    var isler = [];
    if(x.cihazId) isler.push(db().ref("cihazlar/" + x.cihazId).update({engelli: true}));
    var baskaHesap = x.uid && x.uid !== u().uid && adlar.hasOwnProperty(x.uid);
    if(baskaHesap) isler.push(db().ref("kisitliKullanicilar/" + x.uid).update({aktif: false}));
    Promise.all(isler).then(okundu).then(function(){
      G.gunlukYaz("cihazEngellendi", "“" + (x.cihazAd || "Adsız Cihaz") + "” engellendi" + (baskaHesap ? " · " + hesapAdi(x) + " hesabı kapatıldı" : ""));
      bilgi(baskaHesap ? "Cihaz engellendi ve " + hesapAdi(x) + " hesabı devre dışı bırakıldı."
        : "Cihaz engellendi. Hesap senin hesabınsa şifreni değiştir ve SMS doğrulamayı aç.");
      gunlukCiz();
    }).catch(hataGoster);
  }

  // ---------------------------------------------------------------- ORTAK
  function bilgi(m){
    var p = G.pencere("🛡️ GÜVENLİK", "<div class='gv-tamam'>" + esc(m) + "</div>", "<button type='button' class='gv-y' id='gsBilgiTamam'>Tamam</button>");
    p.querySelector("#gsBilgiTamam").onclick = p.kapat;
  }
  function hataGoster(e){
    if(e && e.code === "vazgecildi") return;
    var p = G.pencere("🛡️ GÜVENLİK", "<div class='gv-hata'>" + esc(G.hataMetni(e)) + "</div>", "<button type='button' class='gv-g' id='gsHataTamam'>Tamam</button>");
    p.querySelector("#gsHataTamam").onclick = p.kapat;
  }

  window.addEventListener("istakipAuthHazir", function(){
    G.stilEkle();
    if(!G.yoneticiMi()){ window.location.replace("home.html"); return; }
    // 22.12.2026 (Abdullah onayı): yalnız "Samsung S22" adlı ana cihazda açılır; diğer cihazlarda
    // ayarlar, uyarılar ve günlük ne gösterilir ne yüklenir (bkz. cihaz-kullanici-render.js ckErisimKontrolEt).
    if(!(window.CihazData && CihazData.korumaliMi(CihazData.benimAdim()))){
      var notu = el("gsSadeceS22Notu"), ana = notu && notu.parentElement;
      if(ana) Array.prototype.forEach.call(ana.children, function(c){ if(c !== notu) c.style.display = "none"; });
      if(notu) notu.hidden = false;
      return;
    }
    el("gsSms").onclick = smsPenceresi;
    el("gsSoru").onclick = soruPenceresi;
    el("gsPin").onclick = pinPenceresi;
    el("gsSifre").onclick = sifrePenceresi;
    el("gsUyarilar").addEventListener("click", uyariIslem);
    durumlariYenile();
    gunlukCiz();
  });
})();
