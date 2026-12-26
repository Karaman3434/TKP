/* cihaz-onay-panel.js — TKP.26.12.26-23:50.1914
   ONAY BEKLEYEN CİHAZLAR — yönetici (23.12.2026, Abdullah onayı — istisnasız cihaz onayı):
   • Kaynak: cihazOnaylari/{uid}/{cihazId} = {durum: bekliyor|onayli|reddedildi, cihazAdi, hesap, cihazTipi, istek}.
     Onay CİHAZ + HESAP içindir (bkz. auth.js cihazOnayKapisi).
   • Ana Sayfa: bekleyen varsa en üstte kırmızı şerit → Cihazlar ve Kullanıcılar.
   • Cihazlar ve Kullanıcılar: sayfanın en üstünde "Onay Bekleyenler" kartları (Onayla / Reddet) ve
     "Reddedilenler" (Kaldır → o cihaz o hesapla yeniden onay isteyebilir).
   • Yönetici hesabının (kısıtlı olmayan) yeni cihazı mavi kartla "Yönetici hesabı" olarak görünür; onu da
     yalnız zaten onaylı bir yönetici cihazı onaylar (bu ekrana yalnız onaylı cihaz girebildiği için).
   • Çalışan hesabında en fazla 3 onaylı cihaz: dolunca "Onayla" kapalı.
   24.12.2026 (Abdullah: "Bir tane yönetici var o da Samsung S22; onun dışındakiler benim cihazım da olsa
   kullanıcıdır"): kısıtlı olmayan hesap artık "Ana hesap" diye yazılır, "Yönetici" yalnız Samsung S22.
   Cihazlar ve Kullanıcılar › 👥 Kullanıcılar'ın en üstünde "Ana hesapla giren cihazlar" kartı: ana hesapla
   girişi onaylı cihazlar (Samsung S22 hariç), en son kullanılan üstte; her satırda Onayı Kaldır. */
(function(){
  var SINIR = 3;
  var veri = {}, kisitli = {}, cihazlar = {};
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function zaman(ms){
    if(!ms) return "—";
    var d = new Date(ms), b = new Date(), dun = new Date(); dun.setDate(b.getDate() - 1);
    var saat = ("0"+d.getHours()).slice(-2) + ":" + ("0"+d.getMinutes()).slice(-2);
    if(d.toDateString() === b.toDateString()) return "bugün " + saat;
    if(d.toDateString() === dun.toDateString()) return "dün " + saat;
    return ("0"+d.getDate()).slice(-2) + "." + ("0"+(d.getMonth()+1)).slice(-2) + "." + d.getFullYear() + " " + saat;
  }
  function liste(durum){
    var l = [];
    Object.keys(veri || {}).forEach(function(uid){
      var c = veri[uid] || {};
      Object.keys(c).forEach(function(id){ var k = c[id] || {}; if(k.durum === durum) l.push({uid: uid, id: id, k: k}); });
    });
    return l.sort(function(a, b){ return (a.k.istek || 0) - (b.k.istek || 0); });
  }
  function onayliSayi(uid){
    var c = veri[uid] || {};
    return Object.keys(c).filter(function(id){ return c[id] && c[id].durum === "onayli"; }).length;
  }
  function yoneticiMi(uid){ return !kisitli[uid]; }

  // ---- Ana Sayfa şeridi ----
  function seritCiz(){
    var n = liste("bekliyor").length;
    var s = document.getElementById("coSerit");
    if(!n){ if(s) s.remove(); return; }
    var kok = document.getElementById("coBolum") ? document.getElementById("coBolum") : document.querySelector("main.sayfa");
    if(!kok) return;
    if(!s){
      s = document.createElement(document.getElementById("coBolum") ? "div" : "a");
      s.id = "coSerit"; s.className = "co-serit";
      if(s.tagName === "A") s.href = "cihaz-kullanici.html";
      kok.insertBefore(s, kok.firstChild);
    }
    s.innerHTML = "<span class='co-serit-ik'>⏳</span><span><b>" + n + " cihaz onay bekliyor</b><small>Onaylanmadan bu cihazlar programı açamaz</small></span>" + (s.tagName === "A" ? "<span class='co-serit-ok'>›</span>" : "");
  }

  // ---- Cihazlar ve Kullanıcılar bölümü ----
  function kartHtml(o){
    var k = o.k, yon = yoneticiMi(o.uid), sayi = onayliSayi(o.uid), dolu = !yon && sayi >= SINIR;
    var ucuncu = yon ? "<div><small>ONAYLI CİHAZ</small><b>" + sayi + "</b></div>"
      : "<div" + (dolu ? " class='co-kv--dolu'" : "") + "><small>HESAP CİHAZI</small><b>" + sayi + "/" + SINIR + "</b></div>";
    return "<div class='co-kart" + (yon ? " co-kart--yonetici" : "") + "' data-uid='" + esc(o.uid) + "' data-id='" + esc(o.id) + "'>" +
      "<div class='co-kart-ust'><div class='co-kare'>📱</div><div class='co-kart-m'><div class='co-kart-ad'>" + esc(k.cihazAdi || "Adsız cihaz") + "</div>" +
      "<div class='co-kart-alt'>istek: " + esc(zaman(k.istek)) + "</div></div>" +
      "<span class='co-roz'>" + (yon ? "Ana hesap" : "Onay bekliyor") + "</span></div>" +
      "<div class='co-kv'><div><small>HESAP</small><b>" + esc(yon ? "Ana hesap" : (k.hesap || kisitli[o.uid] || "?")) + "</b></div>" +
      "<div><small>CİHAZ</small><b>" + esc(k.cihazTipi || "—") + "</b></div>" + ucuncu + "</div>" +
      (dolu ? "<div class='co-sinir'>🚫 Bu hesabın cihaz sınırı dolu (" + sayi + "/" + SINIR + "). Onaylamak için önce mevcut cihazlardan birini engelle/kaldır.</div>" : "") +
      "<div class='co-tuslar'><button type='button' class='co-onayla' data-is='onayla'" + (dolu ? " disabled" : "") + ">" + (dolu ? "🚫 Sınır Doldu" : "✓ Onayla") + "</button>" +
      "<button type='button' class='co-reddet' data-is='reddet'>🚫 Reddet</button></div></div>";
  }
  function bolumCiz(){
    var b = document.getElementById("coBolum");
    if(!b) return;
    var bek = liste("bekliyor"), red = liste("reddedildi");
    var h = "";
    if(bek.length) h += "<div class='co-bb'>ONAY BEKLEYENLER <i>" + bek.length + "</i></div>" + bek.map(kartHtml).join("");
    if(red.length) h += "<details class='co-red'><summary class='okk-ozet'>🚫 Reddedilenler (" + red.length + ")</summary>" + red.map(function(o){
      return "<div class='co-red-satir' data-uid='" + esc(o.uid) + "' data-id='" + esc(o.id) + "'><span><b>" + esc(o.k.cihazAdi || "Adsız cihaz") + "</b><small>" +
        esc(yoneticiMi(o.uid) ? "Ana hesap" : (o.k.hesap || "?")) + " · " + esc(o.k.cihazTipi || "") + "</small></span>" +
        "<button type='button' data-is='kaldir'>Kaldır</button></div>";
    }).join("") + "<div class='co-not'>Kaldırılan cihaz bu hesapla yeniden onay isteyebilir.</div></details>";
    if(bek.length || red.length) h += "<div class='co-not'>Onay cihaz + hesap için ayrı verilir: onaylı bir cihazda başka hesapla girilirse yeniden onay istenir. Programa giren her cihaz bu listede görünür.</div>";
    var ser = document.getElementById("coSerit");
    b.innerHTML = h;
    if(ser && bek.length) b.insertBefore(ser, b.firstChild);
    b.hidden = !h;
  }
  // ---- 👥 Kullanıcılar › Ana hesapla giren cihazlar (Samsung S22 hariç) ----
  function s22Mi(id, ad){
    try{ if(id === CihazData.benimIdim()) return true; }catch(e){}
    try{ return !!ad && CihazData.korumaliMi(ad); }catch(e){ return /^samsung s22$/i.test(String(ad || "").trim()); }
  }
  function tur(tip, ad){
    var t = (String(tip || "") + " " + String(ad || "")).toLowerCase();
    if(/ipad|tablet|\btab\b/.test(t)) return ["TAB", " co-ah-k--tab"];
    if(/bilgisayar|windows|mac|masaüstü|\bpc\b/.test(t)) return ["PC", " co-ah-k--pc"];
    return ["TEL", ""];
  }
  function anaHesapCiz(){
    var liste_ = document.getElementById("ceKullaniciListesi");
    if(!liste_) return;
    var b = document.getElementById("coAnaHesap");
    if(!b){ b = document.createElement("section"); b.id = "coAnaHesap"; b.className = "co-ah"; liste_.parentNode.insertBefore(b, liste_); }
    var l = [];
    Object.keys(veri || {}).forEach(function(uid){
      if(!yoneticiMi(uid)) return;
      var c = veri[uid] || {};
      Object.keys(c).forEach(function(id){
        var k = c[id] || {};
        if(k.durum !== "onayli") return;
        var cz = cihazlar[id] || {}, ad = cz.ad || k.cihazAdi || "Adsız cihaz";
        if(s22Mi(id, ad)) return;
        l.push({uid: uid, id: id, k: k, ad: ad, son: cz.sonGorulme || 0});
      });
    });
    l.sort(function(a, x){ return x.son - a.son; });
    if(!l.length){ b.hidden = true; b.innerHTML = ""; return; }
    b.hidden = false;
    b.innerHTML = "<div class='co-ah-bas'><span>📱 Ana hesapla giren cihazlar<small>Senin e-postanla giriş yapan, onaylı cihazlar</small></span><b>" + l.length + "</b></div>"
      + l.map(function(o){
        var t = tur(o.k.cihazTipi, o.ad);
        return "<div class='co-ah-s' data-uid='" + esc(o.uid) + "' data-id='" + esc(o.id) + "'>"
          + "<div class='co-ah-k" + t[1] + "'><b>" + t[0] + "</b><small>CİHAZ</small></div>"
          + "<div class='co-ah-o'><div class='co-ah-ad'><span>" + esc(o.ad) + "</span>" + (o.k.rol === "yonetici" ? "<i class='co-ah-y'>Yönetici</i>" : "<i>Kullanıcı</i>") + "</div>"
          + "<div class='co-ah-d'>" + esc((o.k.cihazTipi ? o.k.cihazTipi + " · " : "") + "son giriş " + (o.son ? zaman(o.son) : "—")) + "</div></div>"
          + "<button type='button' class='co-ah-kaldir' data-is='onayKaldir'>Onayı Kaldır</button></div>";
      }).join("")
      + "<div class='co-ah-not'>Yönetici paneli Samsung S22’de ve yönetici kullanıcı adı ile şifresiyle onaylanan cihazlarda (Yönetici) açılır. Onayı kaldırılan cihaz bir dahaki açılışta yeniden onay ister.</div>";
  }
  function isYap(ev){
    var t = ev.target.closest && ev.target.closest("button[data-is]");
    if(!t) return;
    var kart = t.closest("[data-uid]"), uid = kart.getAttribute("data-uid"), id = kart.getAttribute("data-id");
    var k = (veri[uid] || {})[id] || {}, db = firebase.database(), is = t.getAttribute("data-is");
    if(is === "onayla"){
      if(!yoneticiMi(uid) && onayliSayi(uid) >= SINIR) return;
      t.disabled = true; t.textContent = "⏳ Onaylanıyor...";
      var benimAd = ""; try{ benimAd = localStorage.getItem("weicon_cihaz_adi") || ""; }catch(e){}
      var g = {};
      g["cihazOnaylari/" + uid + "/" + id + "/durum"] = "onayli";
      g["cihazOnaylari/" + uid + "/" + id + "/onayTarihi"] = Date.now();
      g["cihazOnaylari/" + uid + "/" + id + "/onaylayanCihaz"] = String(benimAd).slice(0, 60);
      g["cihazlar/" + id + "/onayDurumu"] = "onayli";
      db.ref("cihazlar/" + id).once("value").then(function(sn){
        var c = sn.val() || {};
        if(!c.ad && k.cihazAdi) g["cihazlar/" + id + "/ad"] = k.cihazAdi;
        if(!c.sonGirisHesabiUid){ g["cihazlar/" + id + "/sonGirisHesabiUid"] = uid; g["cihazlar/" + id + "/sonGirisHesabi"] = k.hesap || ""; }
        if(!yoneticiMi(uid)) g["kisitliKullanicilar/" + uid + "/onayliCihazSayisi"] = onayliSayi(uid) + 1;
        return db.ref().update(g);
      }).then(function(){
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("cihazOnay", "Onaylandı: " + (k.cihazAdi || id) + " · " + (yoneticiMi(uid) ? "Ana hesap" : (k.hesap || ""))); }catch(e){}
      }).catch(function(e){ t.disabled = false; t.textContent = "✓ Onayla"; alert("Onaylanamadı: " + (e && e.message || e)); });
    } else if(is === "reddet"){
      if(!confirm("\"" + (k.cihazAdi || "Adsız cihaz") + "\" cihazının bu hesapla girişi reddedilsin mi? Bu cihaz bu hesapla programı açamaz.")) return;
      db.ref("cihazOnaylari/" + uid + "/" + id).update({durum: "reddedildi", redTarihi: Date.now()}).then(function(){
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("cihazRed", "Reddedildi: " + (k.cihazAdi || id), true); }catch(e){}
      }).catch(function(e){ alert("Reddedilemedi: " + (e && e.message || e)); });
    } else if(is === "onayKaldir"){
      var ad = (cihazlar[id] && cihazlar[id].ad) || k.cihazAdi || "Adsız cihaz";
      if(s22Mi(id, ad)) return;
      if(!confirm("\"" + ad + "\" cihazının onayı kaldırılsın mı? Bu cihaz bir dahaki açılışta yeniden onay ister.")) return;
      t.disabled = true; t.textContent = "⏳";
      db.ref("cihazOnaylari/" + uid + "/" + id).remove().then(function(){
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("cihazOnayKaldir", "Onay kaldırıldı: " + ad, true); }catch(e){}
      }).catch(function(e){ t.disabled = false; t.textContent = "Onayı Kaldır"; alert("Onay kaldırılamadı: " + (e && e.message || e)); });
    } else if(is === "kaldir"){
      if(!confirm("\"" + (k.cihazAdi || "Adsız cihaz") + "\" reddedilenlerden kaldırılsın mı? Bu cihaz bu hesapla yeniden onay isteyebilir.")) return;
      db.ref("cihazOnaylari/" + uid + "/" + id).remove().catch(function(e){ alert("Kaldırılamadı: " + (e && e.message || e)); });
    }
  }
  function ciz(){ bolumCiz(); seritCiz(); anaHesapCiz(); }
  function basla(){
    var k = window.ISTAKIP_KIMLIK;
    if(k && k.kisitli) return;   // yalnız yönetici
    try{
      var db = firebase.database();
      // Yönetici / çalışan ayrımı kayıttaki alana değil kisitliKullanicilar'a bakar (istek sahibi kendini yönetici gösteremez).
      var kHazir = false, oHazir = false;
      db.ref("kisitliKullanicilar").on("value", function(sn){
        var v = sn.val() || {}; kisitli = {};
        Object.keys(v).forEach(function(uid){ var x = v[uid] || {}; kisitli[uid] = x.kullaniciAdi || x.ad || "Kullanıcı"; });
        kHazir = true; if(oHazir) ciz();
      }, function(){});
      db.ref("cihazOnaylari").on("value", function(sn){ veri = sn.val() || {}; oHazir = true; if(kHazir) ciz(); }, function(){});
      // Son giriş / güncel ad yalnız Cihazlar ve Kullanıcılar sayfasında gerekir.
      if(document.getElementById("ceKullaniciListesi"))
        db.ref("cihazlar").on("value", function(sn){ cihazlar = sn.val() || {}; if(kHazir && oHazir) anaHesapCiz(); }, function(){});
    }catch(e){}
    var b = document.getElementById("coBolum");
    if(b) b.addEventListener("click", isYap);
    document.addEventListener("click", function(ev){ if(ev.target.closest && ev.target.closest("#coAnaHesap")) isYap(ev); });
  }
  window.addEventListener("istakipAuthHazir", basla);
})();
