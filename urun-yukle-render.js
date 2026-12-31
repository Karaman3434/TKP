/* urun-yukle-render.js — TKP.31.12.26-08:50.1994 */
/*
  urun-yukle-render.js (21.09.2026)
  ==================================
  Kök nedeni: Abdullah Firebase Console'da "Import JSON"ı urunler/ düğümünün
  İÇİNE değil, veritabanının EN KÖKÜNE uyguladı — bu da musteriler/arsiv gibi
  her şeyin üzerine yazılmasına yol açtı. Bu ekran o riski TAMAMEN ortadan
  kaldırıyor: kod her zaman db.ref("urunler") yoluna, başka hiçbir yere
  yazamaz — path sabit, elle Firebase Console'a hiç girilmiyor.

  Ayrıca yüklenen dosyanın gerçekten bir ürün listesi olduğu (berta/abas +
  urun + fiyat alanları) doğrulanmadan hiçbir yazma yapılmıyor — yanlış
  dosya (örn. tam yedek dosyası) seçilirse net bir hatayla reddediliyor.
*/
var secilenUrunler = null;

function sonucGoster(basariMi, mesaj){
  var kutu = document.getElementById("sonucKutu");
  kutu.hidden = false;
  kutu.style.background = basariMi ? "#eafaf0" : "#fdeaea";
  kutu.style.color = basariMi ? "#0e6b34" : "#c0392b";
  kutu.textContent = (basariMi ? "✓ " : "⚠️ ") + mesaj;
}

function dosyaSecildi(dosya){
  document.getElementById("onizlemeKutu").hidden = true;
  document.getElementById("sonucKutu").hidden = true;
  secilenUrunler = null;
  if(!dosya) return;
  var okuyucu = new FileReader();
  okuyucu.onload = function(e){
    var veri;
    try{ veri = JSON.parse(e.target.result); }
    catch(err){ sonucGoster(false, "Bu dosya geçerli bir JSON değil."); return; }

    if(!Array.isArray(veri)){
      sonucGoster(false, "Bu dosya bir ürün LİSTESİ (dizi/array) değil — yanlış dosya seçmiş olabilirsin.");
      return;
    }
    if(veri.length === 0){
      sonucGoster(false, "Liste boş, hiç ürün yok.");
      return;
    }
    var geçersizSayisi = 0;
    veri.forEach(function(u){
      var kodVar = !!(u && (u.berta || u.abas));
      var adVar = !!(u && u.urun);
      var fiyatVar = u && typeof u.fiyat === "number";
      if(!kodVar || !adVar || !fiyatVar) geçersizSayisi++;
    });
    if(geçersizSayisi > 0){
      sonucGoster(false, geçersizSayisi + " kayıt ürün formatına uymuyor (berta/abas, urun, fiyat alanları eksik) — bu dosya bir ürün listesi olmayabilir.");
      return;
    }

    secilenUrunler = veri;
    document.getElementById("onizlemeOzet").textContent = veri.length + " ürün bulundu.";
    var ilkUc = veri.slice(0, 3).map(function(u){
      return "• " + (u.urun||"") + " — " + (u.fiyat!=null?u.fiyat.toFixed(2):"?") + (" " + PB_FK() + " (Berta: ") + (u.berta||"-") + ", Abas: " + (u.abas||"-") + ")";
    }).join("<br>");
    document.getElementById("onizlemeListe").innerHTML = ilkUc + (veri.length>3 ? "<br>…ve " + (veri.length-3) + " ürün daha" : "");
    document.getElementById("onizlemeKutu").hidden = false;
  };
  okuyucu.onerror = function(){ sonucGoster(false, "Dosya okunamadı."); };
  okuyucu.readAsText(dosya, "UTF-8");
}

function onayVeYukle(){
  if(!secilenUrunler || !secilenUrunler.length) return;
  var btn = document.getElementById("btnOnayYukle");
  var eskiMetin = btn.textContent;
  btn.disabled = true;
  btn.textContent = "⏳ Yükleniyor...";
  function bitir(){ btn.disabled = false; btn.textContent = eskiMetin; }
  try{
    // ESKİ / YENİ LİSTE (30.12.2026, Abdullah onayı): o anki "urunler" listesi "urunlerOnceki"
    // yoluna taşınır, eski liste adı = o anki yeni liste adı. Üç yol da SABİT ve tek bir
    // güncellemede yazılır: urunler, urunlerOnceki, urunListeBilgi — başka hiçbir yere değil.
    var db = firebase.database();
    var yeniAd = lyTemiz(document.getElementById("lyYeni").value);
    Promise.all([db.ref("urunler").once("value"), db.ref("urunListeBilgi").once("value")]).then(function(s){
      var mevcut = s[0].val();
      var bilgi = s[1].val() || {};
      var guncelleme = {
        "urunler": secilenUrunler,
        "urunListeBilgi": {
          eski: lyTemiz(bilgi.yeni) || (mevcut ? "Önceki liste" : ""),
          yeni: yeniAd,
          guncelleme: Date.now(),
          kilit: Date.now()   // 31.12.2026: yeni liste yüklenince liste kilitlenir
        }
      };
      if(mevcut) guncelleme["urunlerOnceki"] = mevcut;
      return db.ref().update(guncelleme).then(function(){ return !!mevcut; });
    }).then(function(oncekiVar){
      sonucGoster(true, secilenUrunler.length + " ürün başarıyla yüklendi." + (oncekiVar ? " Önceki liste “Eski Liste” olarak saklandı." : "") + " Müşterilere, işlem geçmişine ve ayarlara dokunulmadı.");
      document.getElementById("onizlemeKutu").hidden = true;
      bitir();
      lkAcik = false;
      lyYukle();
    }).catch(function(err){
      sonucGoster(false, "Yükleme başarısız: " + (err && err.message ? err.message : "bilinmeyen hata"));
      bitir();
    });
  }catch(e){
    sonucGoster(false, "Yükleme başlatılamadı: " + e.message);
    bitir();
  }
}

// ---- Liste etiketleri (30.12.2026) ----
function lyTemiz(t){ return String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, 30); }
// ---- Liste kilidi (31.12.2026, Abdullah onayı) ----
// Yeni liste yüklenince liste kilitlenir. Kilitliyken ya da kayıtlı bir Eski Liste varken
// yeni dosya seçmeden önce uyarı penceresi açılır: o anki Yeni Liste → Eski Liste olur,
// o anki Eski Liste kalıcı olarak silinir. "Vazgeç" hiçbir şeyi değiştirmez.
var lkDurum = { kilitli: false, eski: "", yeni: "", ts: 0 };
var lkAcik = false;
function lkTarih(ts){
  var d = new Date(ts), p = function(n){ return String(n).padStart(2, "0"); };
  return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}
function lkCiz(){
  var kutu = document.getElementById("lkKutu"), btn = document.getElementById("btnDosyaSec");
  if(lkDurum.kilitli && !lkAcik){
    var ad = lkDurum.yeni ? "“" + lkDurum.yeni + "”" : "Şu anki liste";
    document.getElementById("lkMetin").textContent = ad + (lkDurum.ts ? " " + lkTarih(lkDurum.ts) + " tarihinde yüklendi." : " yüklü.")
      + " Yeni liste yüklemek için aşağıdaki tuşa basın; önce uyarı gösterilir.";
    kutu.hidden = false;
    btn.textContent = "🔓 Yeni Liste Yükle";
  } else {
    kutu.hidden = true;
    btn.textContent = "📄 JSON Dosyası Seç";
  }
}
function lkEsc(t){ return String(t).replace(/[&<>"]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function lkUyari(devam){
  if(document.getElementById("lkZemin")) return;
  var yeni = lkDurum.yeni || "Şu anki liste", eski = lkDurum.eski || "Şu anki Eski Liste";
  var o = document.createElement("div"); o.id = "lkZemin"; o.className = "lk-zemin";
  o.innerHTML = "<div class='lk-pen' role='dialog' aria-modal='true' aria-label='Yeni ürün listesi'>"
    + "<div class='lk-ik' aria-hidden='true'>⚠️</div><div class='lk-bas'>Yeni ürün listesi yüklenecek</div>"
    + "<div class='lk-m'>Yeni bir liste yüklerseniz:<br>• <b>“" + lkEsc(yeni) + "”</b> → <b>Eski Liste</b> olur"
    + (lkDurum.eskiVar ? "<br>• <b class='lk-sil'>“" + lkEsc(eski) + "” kalıcı olarak silinir</b> (eski fiyatlar kaybolur)" : "")
    + "<br>• Müşterilere ve işlem geçmişine dokunulmaz</div>"
    + "<button type='button' class='lk-vazgec'>Vazgeç</button>"
    + "<button type='button' class='lk-devam'>Anladım, yeni liste yükle</button></div>";
  o.querySelector(".lk-vazgec").onclick = function(){ o.remove(); };
  o.querySelector(".lk-devam").onclick = function(){ o.remove(); lkAcik = true; lkCiz(); devam(); };
  document.body.appendChild(o);
}
function dosyaSecTiklandi(){
  var sec = function(){ document.getElementById("jsonFileInput").click(); };
  if(lkDurum.kilitli && !lkAcik) lkUyari(sec); else sec();
}

function lyYukle(){
  var db = firebase.database();
  Promise.all([db.ref("urunListeBilgi").once("value"), db.ref("urunlerOnceki").limitToFirst(1).once("value")]).then(function(r){
    var b = r[0].val() || {}, eskiVar = r[1].exists();
    document.getElementById("lyEski").value = lyTemiz(b.eski);
    document.getElementById("lyYeni").value = lyTemiz(b.yeni);
    document.getElementById("lyIlk").hidden = eskiVar;
    lkDurum = { kilitli: !!b.kilit || eskiVar, eskiVar: eskiVar, eski: lyTemiz(b.eski), yeni: lyTemiz(b.yeni), ts: Number(b.kilit) || 0 };
    lkCiz();
  }).catch(function(){});
}
function lyKaydet(){
  var btn = document.getElementById("btnLyKaydet");
  btn.disabled = true;
  firebase.database().ref("urunListeBilgi").update({
    eski: lyTemiz(document.getElementById("lyEski").value),
    yeni: lyTemiz(document.getElementById("lyYeni").value),
    guncelleme: Date.now()
  }).then(function(){
    btn.disabled = false;
    sonucGoster(true, "Liste etiketleri kaydedildi.");
  }).catch(function(err){
    btn.disabled = false;
    sonucGoster(false, "Etiketler kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
  });
}
// İlk kurulum: 2026 listesi (programın içindeki 21.09.2026 kaydı, urunler-eski-2026.json)
// "urunlerOnceki" yoluna bir kez yazılır. Yalnız eski liste HİÇ yoksa görünür.
function lyIlkKaydet(){
  var btn = document.getElementById("btnLyIlk");
  btn.disabled = true;
  btn.textContent = "⏳ Kaydediliyor...";
  var db = firebase.database();
  db.ref("urunlerOnceki").limitToFirst(1).once("value").then(function(s){
    if(s.exists()) throw new Error("Eski liste zaten kayıtlı.");
    return fetch("urunler-eski-2026.json", {cache:"no-cache"}).then(function(r){ if(!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }).then(function(liste){
    if(!Array.isArray(liste) || !liste.length) throw new Error("2026 listesi okunamadı.");
    var eskiAd = lyTemiz(document.getElementById("lyEski").value) || "2026 Liste";
    return db.ref().update({ "urunlerOnceki": liste, "urunListeBilgi/eski": eskiAd, "urunListeBilgi/guncelleme": Date.now() }).then(function(){ return liste.length; });
  }).then(function(n){
    sonucGoster(true, n + " ürünlük 2026 listesi “Eski Liste” olarak kaydedildi.");
    lyYukle();
  }).catch(function(err){
    btn.disabled = false;
    btn.textContent = "2026 listesini Eski Liste olarak kaydet";
    sonucGoster(false, "Kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
  });
}

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  document.getElementById("btnDosyaSec").onclick = dosyaSecTiklandi;
  document.getElementById("jsonFileInput").onchange = function(e){ dosyaSecildi(e.target.files[0]); };
  document.getElementById("btnOnayYukle").onclick = onayVeYukle;
  document.getElementById("btnLyKaydet").onclick = lyKaydet;
  document.getElementById("btnLyIlk").onclick = lyIlkKaydet;
  try{ firebase.auth().onAuthStateChanged(function(k){ if(k) lyYukle(); }); }catch(e){}
  document.documentElement.style.visibility = 'visible';
});
