/* cihaz-onay-panel.js — TKP.23.12.26-23:06.1898
   ONAY BEKLEYEN CİHAZLAR — yönetici (23.12.2026, Abdullah onayı — istisnasız cihaz onayı):
   • Kaynak: cihazOnaylari/{uid}/{cihazId} = {durum: bekliyor|onayli|reddedildi, cihazAdi, hesap, cihazTipi, istek}.
     Onay CİHAZ + HESAP içindir (bkz. auth.js cihazOnayKapisi).
   • Ana Sayfa: bekleyen varsa en üstte kırmızı şerit → Cihazlar ve Kullanıcılar.
   • Cihazlar ve Kullanıcılar: sayfanın en üstünde "Onay Bekleyenler" kartları (Onayla / Reddet) ve
     "Reddedilenler" (Kaldır → o cihaz o hesapla yeniden onay isteyebilir).
   • Yönetici hesabının (kısıtlı olmayan) yeni cihazı mavi kartla "Yönetici hesabı" olarak görünür; onu da
     yalnız zaten onaylı bir yönetici cihazı onaylar (bu ekrana yalnız onaylı cihaz girebildiği için).
   • Çalışan hesabında en fazla 3 onaylı cihaz: dolunca "Onayla" kapalı. */
(function(){
  var SINIR = 3;
  var veri = {}, kisitli = {};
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
      "<span class='co-roz'>" + (yon ? "Yönetici hesabı" : "Onay bekliyor") + "</span></div>" +
      "<div class='co-kv'><div><small>HESAP</small><b>" + esc(yon ? "Yönetici" : (k.hesap || kisitli[o.uid] || "?")) + "</b></div>" +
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
    if(red.length) h += "<details class='co-red'><summary>🚫 Reddedilenler (" + red.length + ")</summary>" + red.map(function(o){
      return "<div class='co-red-satir' data-uid='" + esc(o.uid) + "' data-id='" + esc(o.id) + "'><span><b>" + esc(o.k.cihazAdi || "Adsız cihaz") + "</b><small>" +
        esc(yoneticiMi(o.uid) ? "Yönetici" : (o.k.hesap || "?")) + " · " + esc(o.k.cihazTipi || "") + "</small></span>" +
        "<button type='button' data-is='kaldir'>Kaldır</button></div>";
    }).join("") + "<div class='co-not'>Kaldırılan cihaz bu hesapla yeniden onay isteyebilir.</div></details>";
    if(bek.length || red.length) h += "<div class='co-not'>Onay cihaz + hesap için ayrı verilir: onaylı bir cihazda başka hesapla girilirse yeniden onay istenir. Programa giren her cihaz bu listede görünür.</div>";
    var ser = document.getElementById("coSerit");
    b.innerHTML = h;
    if(ser && bek.length) b.insertBefore(ser, b.firstChild);
    b.hidden = !h;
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
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("cihazOnay", "Onaylandı: " + (k.cihazAdi || id) + " · " + (yoneticiMi(uid) ? "Yönetici" : (k.hesap || ""))); }catch(e){}
      }).catch(function(e){ t.disabled = false; t.textContent = "✓ Onayla"; alert("Onaylanamadı: " + (e && e.message || e)); });
    } else if(is === "reddet"){
      if(!confirm("\"" + (k.cihazAdi || "Adsız cihaz") + "\" cihazının bu hesapla girişi reddedilsin mi? Bu cihaz bu hesapla programı açamaz.")) return;
      db.ref("cihazOnaylari/" + uid + "/" + id).update({durum: "reddedildi", redTarihi: Date.now()}).then(function(){
        try{ window.istakipGunlukYaz && window.istakipGunlukYaz("cihazRed", "Reddedildi: " + (k.cihazAdi || id), true); }catch(e){}
      }).catch(function(e){ alert("Reddedilemedi: " + (e && e.message || e)); });
    } else if(is === "kaldir"){
      if(!confirm("\"" + (k.cihazAdi || "Adsız cihaz") + "\" reddedilenlerden kaldırılsın mı? Bu cihaz bu hesapla yeniden onay isteyebilir.")) return;
      db.ref("cihazOnaylari/" + uid + "/" + id).remove().catch(function(e){ alert("Kaldırılamadı: " + (e && e.message || e)); });
    }
  }
  function ciz(){ bolumCiz(); seritCiz(); }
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
    }catch(e){}
    var b = document.getElementById("coBolum");
    if(b) b.addEventListener("click", isYap);
  }
  window.addEventListener("istakipAuthHazir", basla);
})();
