/* bolge.js — TKP.27.12.26-23:33.1930
  ============================================================
  BÖLGELER (27.12.2026, Abdullah: "ziyaret takibini daha kolay yapmak, ziyaretleri sistematik hale getirmek için")
  İLK TASLAK — kullandıkça geliştirilecek.
    • BolgeData   : bölge listesi (Firebase "bolgeler" → {liste:[{ad, il, ilce}], zaman, kaynak}); cihazda da saklanır.
    • BolgeSec    : programın her yerinde aynı "Bölge Seç" penceresi (yazılmaz, listeden seçilir; tek ya da çoklu).
                    Müşterinin şehir/il/adresine uyan bölgeler "ÖNERİLEN" olarak en üstte.
    • BolgeYonet  : Ayarlar › Saha › Bölgeler penceresi — Excel (.xlsx/.xls) / CSV yükle, metin yapıştır, tek ekle,
                    düzelt / sil, Excel olarak indir. Yüklenen liste kaydedilmeden önce YENİ / AYNI / ÇIKACAK gösterilir;
                    "Listeyi Değiştir" ya da "Listeye Ekle". Liste her zaman yeniden yüklenip güncellenebilir.
  Müşteride bölge yalnız adıyla durur (musteriler[].bolge). Listeden çıkan bölge müşteriden silinmez.
  Yazma izni veritabanı kuralında: kısıtlı kullanıcı listeyi okur/seçer, değiştiremez.
*/
var BolgeData = (function(){
  var ANAHTAR = "weiconv2_bolgeler";
  var veri = {liste: [], zaman: 0, kaynak: ""};
  var dinleyiciler = [];
  try{ var y = JSON.parse(localStorage.getItem(ANAHTAR) || "null"); if(y && Array.isArray(y.liste)) veri = y; }catch(e){}

  function katla(s){
    if(typeof trKatla === "function") return trKatla(s);
    return String(s == null ? "" : s).toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
      .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/i̇/g, "i").trim();
  }
  function temizle(liste){
    var gorulen = {}, sonuc = [];
    (liste || []).forEach(function(b){
      if(!b) return;
      var ad = String(b.ad || "").replace(/\s+/g, " ").trim().slice(0, 60);
      if(!ad) return;
      var k = katla(ad);
      if(gorulen[k]) return;
      gorulen[k] = 1;
      sonuc.push({ad: ad, il: String(b.il || "").replace(/\s+/g, " ").trim().slice(0, 40), ilce: String(b.ilce || "").replace(/\s+/g, " ").trim().slice(0, 60)});
    });
    return sonuc.slice(0, 500);
  }
  function yay(){
    try{ localStorage.setItem(ANAHTAR, JSON.stringify(veri)); }catch(e){}
    dinleyiciler.forEach(function(fn){ try{ fn(veri); }catch(e){} });
  }
  function dinle(){
    try{
      if(typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) return false;
      firebase.database().ref("bolgeler").on("value", function(snap){
        var v = snap.val() || {};
        var l = Array.isArray(v.liste) ? v.liste : (v.liste ? Object.values(v.liste) : []);
        veri = {liste: temizle(l), zaman: v.zaman || 0, kaynak: v.kaynak || ""};
        yay();
      }, function(){});
      return true;
    }catch(e){ return false; }
  }
  (function bekle(n){ if(!dinle() && n < 40) setTimeout(function(){ bekle(n + 1); }, 250); })(0);

  function kaydet(liste, kaynak, cb){
    cb = cb || function(){};
    var yeni = {liste: temizle(liste), zaman: Date.now(), kaynak: String(kaynak || "").slice(0, 80)};
    try{
      firebase.database().ref("bolgeler").set(yeni).then(function(){ veri = yeni; yay(); cb(true); })
        .catch(function(e){ cb(false, e); });
    }catch(e){ cb(false, e); }
  }

  // Müşteriye uyan bölgeler: ilçe eşleşmesi (3) > bölge adı adreste geçiyor (2) > yalnız il (1)
  function oner(m){
    if(!m) return [];
    var adresler = [];
    try{ (m.adresler || m.faturaAdresleri || []).forEach(function(a){ adresler.push(a && (a.adres || a.metin || a)); }); }catch(e){}
    var konum = katla([m.sehir, m.il, m.ilce, m.adres, m.faturaAdresi].concat(adresler).filter(function(x){ return typeof x === "string"; }).join(" "));
    var il = katla(m.il || "");
    if(!konum) return [];
    var puanli = [];
    veri.liste.forEach(function(b){
      var p = 0;
      var bi = katla(b.ilce), ba = katla(b.ad), bil = katla(b.il);
      if(bi && konum.indexOf(bi) !== -1) p = 3;
      else if(ba && ba.length > 2 && konum.indexOf(ba) !== -1) p = 2;
      else if(bil && (il === bil || konum.indexOf(bil) !== -1)) p = 1;
      if(p) puanli.push({b: b, p: p});
    });
    puanli.sort(function(a, b){ return b.p - a.p; });
    var enIyi = puanli.length ? puanli[0].p : 0;
    return puanli.filter(function(x){ return x.p === enIyi || x.p >= 2; }).slice(0, 4).map(function(x){ return x.b.ad; });
  }
  function var_(ad){ var k = katla(ad); return veri.liste.some(function(b){ return katla(b.ad) === k; }); }

  return {
    liste: function(){ return veri.liste.slice(); },
    bilgi: function(){ return {sayi: veri.liste.length, zaman: veri.zaman, kaynak: veri.kaynak}; },
    kaydet: kaydet, temizle: temizle, oner: oner, listedeMi: var_, katla: katla,
    degisince: function(fn){ dinleyiciler.push(fn); }
  };
})();

// ============================================================
// BÖLGE SEÇ penceresi (ortak)
// ============================================================
var BolgeSec = (function(){
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function ac(o){
    o = o || {};
    var secili = (o.secili || []).filter(Boolean).slice();
    var eski = document.getElementById("blSecOv"); if(eski) eski.remove();
    var ov = document.createElement("div");
    ov.id = "blSecOv"; ov.className = "bl-ov";
    ov.innerHTML = "<div class='bl-sh' role='dialog' aria-modal='true'>"
      + "<div class='bl-b'>📍 " + esc(o.baslik || "Bölge Seç") + "</div>"
      + "<div class='bl-a'>" + esc(o.alt || (o.coklu ? "Birden çok bölge seçilebilir" : "Listeden bir bölge seçin")) + "</div>"
      + "<input class='bl-ara' id='blSecAra' placeholder='Bölge ara…' autocomplete='off'>"
      + "<div id='blSecGovde'></div>"
      + "<div class='bl-alt'><button type='button' class='bl-t bl-t--gri' id='blSecVaz'>Vazgeç</button><button type='button' class='bl-t bl-t--yesil' id='blSecTamam'>✓ Seç</button></div>"
      + "</div>";
    document.body.appendChild(ov);
    var ara = "";
    var oneri = BolgeData.oner(o.musteri);
    function ciz(){
      var liste = BolgeData.liste();
      var g = document.getElementById("blSecGovde");
      if(!liste.length){
        g.innerHTML = "<div class='bl-bos'>Bölge listesi henüz yüklenmedi.<br>Ayarlar › Saha › Bölgeler'den yükleyebilirsiniz.</div>";
        return;
      }
      var k = BolgeData.katla(ara);
      function cip(ad){
        var on = secili.indexOf(ad) !== -1;
        return "<button type='button' class='bl-cip" + (on ? " bl-cip--on" : "") + "' data-ad='" + esc(ad) + "'>" + (on ? "✓ " : "") + esc(ad) + "</button>";
      }
      var h = "";
      var listeDisi = secili.filter(function(a){ return !BolgeData.listedeMi(a); });
      if(listeDisi.length && !k) h += "<div class='bl-et'>SEÇİLİ · listede yok</div><div class='bl-cipler'>" + listeDisi.map(cip).join("") + "</div>";
      if(oneri.length && !k) h += "<div class='bl-et'>ÖNERİLEN · müşterinin adresine göre</div><div class='bl-cipler'>" + oneri.map(cip).join("") + "</div>";
      var suz = liste.filter(function(b){ return !k || BolgeData.katla(b.ad + " " + b.il + " " + b.ilce).indexOf(k) !== -1; });
      h += "<div class='bl-et'>" + (k ? "ARAMA SONUCU (" + suz.length + ")" : "TÜM BÖLGELER (" + liste.length + ")") + "</div>"
        + (suz.length ? "<div class='bl-cipler'>" + suz.map(function(b){ return cip(b.ad); }).join("") + "</div>" : "<div class='bl-bos'>Eşleşen bölge yok.</div>");
      if(!o.coklu && secili.length) h += "<button type='button' class='bl-temizle' id='blSecTemizle'>Bölgeyi kaldır</button>";
      g.innerHTML = h;
    }
    ciz();
    ov.addEventListener("click", function(ev){
      if(ev.target === ov){ ov.remove(); return; }
      var c = ev.target.closest && ev.target.closest(".bl-cip");
      if(c){
        var ad = c.getAttribute("data-ad");
        var i = secili.indexOf(ad);
        if(o.coklu){ if(i === -1) secili.push(ad); else secili.splice(i, 1); }
        else secili = (i === -1) ? [ad] : [];
        ciz(); return;
      }
      if(ev.target.id === "blSecTemizle"){ secili = []; ciz(); }
    });
    document.getElementById("blSecAra").addEventListener("input", function(){ ara = this.value; ciz(); });
    document.getElementById("blSecVaz").onclick = function(){ ov.remove(); };
    document.getElementById("blSecTamam").onclick = function(){ ov.remove(); if(o.tamam) o.tamam(o.coklu ? secili : (secili[0] || "")); };
  }
  return {ac: ac};
})();

// ============================================================
// AYARLAR › BÖLGELER
// ============================================================
var BolgeYonet = (function(){
  var XLSX_URL = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
  var kok = null, aday = null, adayKaynak = "", musteriSay = {}, bolgeliMusteri = 0, ara = "";
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function tarih(z){ if(!z) return "—"; var d = new Date(z); function p(n){ return (n < 10 ? "0" : "") + n; } return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear(); }
  function mesaj(t, iyi){
    var m = document.getElementById("blMesaj");
    if(m){ m.textContent = t; m.className = "bl-mesaj" + (iyi ? " bl-mesaj--iyi" : ""); m.hidden = !t; }
  }
  function xlsxYukle(cb){
    if(typeof XLSX !== "undefined") return cb(true);
    var s = document.createElement("script"); s.src = XLSX_URL;
    s.onload = function(){ cb(typeof XLSX !== "undefined"); };
    s.onerror = function(){ cb(false); };
    document.head.appendChild(s);
  }
  function satirlardan(satirlar){
    var l = [];
    (satirlar || []).forEach(function(r, i){
      if(!r) return;
      var a = String(r[0] == null ? "" : r[0]).trim();
      if(!a) return;
      if(i === 0 && /^(b[oö]lge|bölge ad[ıi]|bolge adi|ad)$/i.test(a)) return;   // başlık satırı
      l.push({ad: a, il: r[1] == null ? "" : String(r[1]), ilce: r[2] == null ? "" : String(r[2])});
    });
    return BolgeData.temizle(l);
  }
  function metinden(t){
    var satirlar = String(t || "").split(/\r?\n/).map(function(s){ return s.trim(); }).filter(Boolean);
    var ayr = /\t/.test(t) ? "\t" : (/;/.test(t) ? ";" : (satirlar.every(function(s){ return (s.match(/,/g) || []).length <= 2; }) && /,/.test(t) ? "," : null));
    return satirlardan(satirlar.map(function(s){ return ayr ? s.split(ayr).map(function(x){ return x.replace(/^"|"$/g, "").trim(); }) : [s]; }));
  }
  function musterileriSay(){
    try{
      firebase.database().ref("musteriler").once("value").then(function(snap){
        var v = snap.val() || {}; var l = Array.isArray(v) ? v : Object.values(v);
        musteriSay = {}; bolgeliMusteri = 0;
        l.forEach(function(m){ if(m && m.bolge){ var k = BolgeData.katla(m.bolge); musteriSay[k] = (musteriSay[k] || 0) + 1; bolgeliMusteri++; } });
        if(!aday) ciz();
      }).catch(function(){});
    }catch(e){}
  }
  function satir(b, i, tur){
    var sag = tur === "yeni" ? "<span class='bl-rz bl-rz--yeni'>YENİ</span>" : tur === "cik" ? "<span class='bl-rz bl-rz--cik'>ÇIKACAK</span>"
      : "<span class='bl-rz'>" + (musteriSay[BolgeData.katla(b.ad)] || 0) + " müşteri</span><button type='button' class='bl-kalem' data-duz='" + i + "' aria-label='Düzenle'>✎</button>";
    var alt = [b.il, b.ilce].filter(Boolean).join(" · ");
    return "<div class='bl-r" + (tur ? " bl-r--" + tur : "") + "'><span class='bl-no'>" + (i + 1) + "</span><div class='bl-m'><b>" + esc(b.ad) + "</b>" + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</div>" + sag + "</div>";
  }
  function ciz(){
    if(!kok) return;
    if(aday) return kontrolCiz();
    var bilgi = BolgeData.bilgi(), liste = BolgeData.liste();
    var k = BolgeData.katla(ara);
    var gorunen = liste.map(function(b, i){ return {b: b, i: i}; }).filter(function(x){ return !k || BolgeData.katla(x.b.ad + " " + x.b.il + " " + x.b.ilce).indexOf(k) !== -1; });
    kok.innerHTML = "<div class='sheet-baslik'>📍 Bölgeler</div>"
      + "<div class='sheet-alt'>Ziyaret takibini kolaylaştırmak için: cari kart, günlük KM girişi, ziyaretler ve temaslarda seçilecek bölge listesi. Liste her zaman yeniden yüklenip güncellenebilir.</div>"
      + "<div class='bl-oz'><div><b>" + bilgi.sayi + "</b><small>BÖLGE</small></div><div><b>" + bolgeliMusteri + "</b><small>BÖLGELİ MÜŞTERİ</small></div><div><b>" + tarih(bilgi.zaman) + "</b><small>SON GÜNCELLEME</small></div></div>"
      + "<div class='bl-tus'><button type='button' class='bl-t bl-t--yesil' id='blDosyaTus'>📄 Excel / CSV Yükle<small>.xlsx · .xls · .csv</small></button><button type='button' class='bl-t bl-t--mavi' id='blYapistirTus'>📋 Metin Yapıştır<small>her satır bir bölge</small></button></div>"
      // ELLE EKLE (27.12.2026, Abdullah: "listeye elle manuel bölge ekleyebileyim"): her zaman açık kutu; Ekle'den sonra imleç
      // yine Bölge adı kutusunda kalır — art arda yazıp eklenir. İl / İlçe isteğe bağlı.
      + "<div class='bl-elle'><div class='bl-elle-b'>✍️ ELLE BÖLGE EKLE</div>"
      +   "<input id='blEAd' placeholder='Bölge adı (örn. OSTİM)' autocomplete='off' maxlength='60' enterkeyhint='done'>"
      +   "<div class='bl-iki'><input id='blEIl' placeholder='İl (isteğe bağlı)' autocomplete='off' maxlength='40'><input id='blEIlce' placeholder='İlçe (isteğe bağlı)' autocomplete='off' maxlength='60'></div>"
      +   "<button type='button' class='bl-t bl-t--yesil bl-elle-tus' id='blEEkle'>＋ Listeye Ekle</button></div>"
      + "<div class='bl-tus'><button type='button' class='bl-t bl-t--beyaz' id='blIndirTus'" + (liste.length ? "" : " disabled") + ">⬇ Excel Olarak İndir</button></div>"
      + "<input type='file' id='blDosya' accept='.xlsx,.xls,.csv,.txt' hidden>"
      + "<div class='bl-mesaj' id='blMesaj' hidden></div>"
      + "<div id='blForm'></div>"
      + (liste.length ? "<input class='bl-ara' id='blAra' placeholder='Bölge ara…' autocomplete='off' value='" + esc(ara) + "'>"
          + "<div class='bl-l'>" + (gorunen.length ? gorunen.map(function(x){ return satir(x.b, x.i); }).join("") : "<div class='bl-bos'>Eşleşen bölge yok.</div>") + "</div>"
        : "<div class='bl-bos'>Henüz bölge yok. Excel / CSV yükleyin, metin yapıştırın ya da tek tek ekleyin.</div>")
      + "<div class='bl-not'>Excel / CSV biçimi: 1. sütun <b>Bölge adı</b> (zorunlu) · 2. sütun <b>İl</b> · 3. sütun <b>İlçe</b> (isteğe bağlı). İlk satır başlıksa atlanır. Müşterinin adresi ilçe / bölge adı / il ile eşleşirse seçimde önerilir.</div>"
      + "<div class='sheet-buton-satir'><button class='btn-vazgec' data-bl-kapat>Kapat</button></div>";
    var a = document.getElementById("blAra");
    if(a){ a.oninput = function(){ ara = this.value; var p = this.selectionStart; ciz(); var y = document.getElementById("blAra"); if(y){ y.focus(); try{ y.setSelectionRange(p, p); }catch(e){} } }; }
    document.getElementById("blDosyaTus").onclick = function(){ document.getElementById("blDosya").click(); };
    document.getElementById("blDosya").onchange = function(){ if(this.files && this.files[0]) dosyaOku(this.files[0]); this.value = ""; };
    document.getElementById("blYapistirTus").onclick = yapistirFormu;
    document.getElementById("blEEkle").onclick = elleEkle;
    ["blEAd", "blEIl", "blEIlce"].forEach(function(id){ document.getElementById(id).addEventListener("keydown", function(ev){ if(ev.key === "Enter"){ ev.preventDefault(); elleEkle(); } }); });
    document.getElementById("blIndirTus").onclick = indir;
  }
  function elleEkle(){
    var ad = String(document.getElementById("blEAd").value || "").replace(/\s+/g, " ").trim();
    if(!ad){ mesaj("Bölge adını yazın."); document.getElementById("blEAd").focus(); return; }
    var l = BolgeData.liste();
    if(l.some(function(x){ return BolgeData.katla(x.ad) === BolgeData.katla(ad); })){ mesaj("“" + ad + "” zaten listede."); return; }
    var yeni = {ad: ad, il: document.getElementById("blEIl").value, ilce: document.getElementById("blEIlce").value};
    var il = yeni.il, ilce = yeni.ilce;
    var tus = document.getElementById("blEEkle"); tus.disabled = true;
    BolgeData.kaydet(l.concat([yeni]), "elle ekleme", function(ok, e){
      tus.disabled = false;
      if(!ok){ mesaj("Eklenemedi: " + ((e && e.message) || "izin yok")); return; }
      ciz();
      // il / ilçe aynı kalsın (aynı ilden art arda ekleme kolay olsun), ad kutusu boş ve odakta
      document.getElementById("blEIl").value = il; document.getElementById("blEIlce").value = ilce;
      mesaj("✓ “" + ad + "” eklendi (" + BolgeData.bilgi().sayi + " bölge)", true);
      var a = document.getElementById("blEAd"); if(a) a.focus();
    });
  }
  function dosyaOku(f){
    var ad = f.name || "dosya";
    var r = new FileReader();
    if(/\.(csv|txt)$/i.test(ad)){
      r.onload = function(){ adayGoster(metinden(String(r.result || "").replace(/^\uFEFF/, "")), ad); };
      r.readAsText(f, "utf-8");
      return;
    }
    mesaj("Excel okunuyor…", true);
    xlsxYukle(function(ok){
      if(!ok){ mesaj("Excel okuyucu yüklenemedi (internet?). CSV olarak kaydedip yükleyin ya da metni yapıştırın."); return; }
      r.onload = function(){
        try{
          var wb = XLSX.read(new Uint8Array(r.result), {type: "array"});
          var sh = wb.Sheets[wb.SheetNames[0]];
          adayGoster(satirlardan(XLSX.utils.sheet_to_json(sh, {header: 1, raw: false, defval: ""})), ad);
        }catch(e){ mesaj("Dosya okunamadı: " + e.message); }
      };
      r.readAsArrayBuffer(f);
    });
  }
  function yapistirFormu(){
    var f = document.getElementById("blForm");
    f.innerHTML = "<div class='bl-form'><label>Bölgeleri yapıştırın — her satır bir bölge (isteğe bağlı: Bölge ; İl ; İlçe)</label>"
      + "<textarea id='blMetin' rows='6' placeholder='OSTİM ; Ankara ; Yenimahalle&#10;Sincan OSB ; Ankara ; Sincan'></textarea>"
      + "<div class='bl-alt'><button type='button' class='bl-t bl-t--gri' id='blFormVaz'>Vazgeç</button><button type='button' class='bl-t bl-t--mavi' id='blMetinTamam'>Kontrol Et ›</button></div></div>";
    document.getElementById("blFormVaz").onclick = function(){ f.innerHTML = ""; };
    document.getElementById("blMetinTamam").onclick = function(){ adayGoster(metinden(document.getElementById("blMetin").value), "yapıştırılan metin"); };
    document.getElementById("blMetin").focus();
  }
  function duzenleFormu(i){
    var liste = BolgeData.liste(), b = i >= 0 ? liste[i] : {ad: "", il: "", ilce: ""};
    var f = document.getElementById("blForm");
    f.innerHTML = "<div class='bl-form'><label>" + (i >= 0 ? "Bölgeyi düzelt" : "Yeni bölge") + "</label>"
      + "<input id='blFAd' placeholder='Bölge adı (zorunlu)' value='" + esc(b.ad) + "'>"
      + "<div class='bl-iki'><input id='blFIl' placeholder='İl' value='" + esc(b.il) + "'><input id='blFIlce' placeholder='İlçe' value='" + esc(b.ilce) + "'></div>"
      + "<div class='bl-alt'>" + (i >= 0 ? "<button type='button' class='bl-t bl-t--kirmizi' id='blFSil'>Sil</button>" : "")
      + "<button type='button' class='bl-t bl-t--gri' id='blFormVaz'>Vazgeç</button><button type='button' class='bl-t bl-t--yesil' id='blFKaydet'>✓ Kaydet</button></div></div>";
    f.scrollIntoView({block: "nearest"});
    document.getElementById("blFAd").focus();
    document.getElementById("blFormVaz").onclick = function(){ f.innerHTML = ""; };
    document.getElementById("blFKaydet").onclick = function(){
      var yeni = {ad: document.getElementById("blFAd").value, il: document.getElementById("blFIl").value, ilce: document.getElementById("blFIlce").value};
      if(!String(yeni.ad).trim()){ mesaj("Bölge adı boş olamaz."); return; }
      var l = liste.slice();
      var eskiAd = i >= 0 ? l[i].ad : "";
      var cakisma = l.some(function(x, j){ return j !== i && BolgeData.katla(x.ad) === BolgeData.katla(yeni.ad); });
      if(cakisma){ mesaj("Bu adla bir bölge zaten var."); return; }
      if(i >= 0) l[i] = yeni; else l.push(yeni);
      BolgeData.kaydet(l, i >= 0 ? "düzeltme" : "tek ekleme", function(ok, e){
        if(!ok){ mesaj("Kaydedilemedi: " + ((e && e.message) || "izin yok")); return; }
        if(eskiAd && BolgeData.katla(eskiAd) !== BolgeData.katla(yeni.ad)) musteriBolgeAdiTasi(eskiAd, String(yeni.ad).trim());
        f.innerHTML = ""; ciz(); mesaj("✓ Kaydedildi", true);
      });
    };
    var sil = document.getElementById("blFSil");
    if(sil) sil.onclick = function(){
      if(!window.confirm("“" + b.ad + "” listeden silinsin mi? (Bu bölgedeki müşterilerin bölgesi silinmez.)")) return;
      var l = liste.slice(); l.splice(i, 1);
      BolgeData.kaydet(l, "silme", function(ok, e){ if(!ok){ mesaj("Silinemedi: " + ((e && e.message) || "izin yok")); return; } f.innerHTML = ""; ciz(); mesaj("✓ Silindi", true); });
    };
  }
  // Bölge adı düzeltilince o bölgedeki müşteriler de yeni adı alır (yalnız "bolge" alanı değişir).
  function musteriBolgeAdiTasi(eski, yeni){
    try{
      var k = BolgeData.katla(eski);
      firebase.database().ref("musteriler").transaction(function(v){
        if(!v) return v;
        var degisti = false;
        Object.keys(v).forEach(function(x){ var m = v[x]; if(m && m.bolge && BolgeData.katla(m.bolge) === k){ m.bolge = yeni; degisti = true; } });
        return degisti ? v : undefined;
      }).then(musterileriSay).catch(function(){});
    }catch(e){}
  }
  function adayGoster(liste, kaynak){
    if(!liste.length){ mesaj("Listede bölge bulunamadı. 1. sütunda bölge adları olmalı."); return; }
    aday = liste; adayKaynak = kaynak; ciz();
  }
  function kontrolCiz(){
    var mevcut = BolgeData.liste();
    var mk = {}; mevcut.forEach(function(b){ mk[BolgeData.katla(b.ad)] = 1; });
    var ak = {}; aday.forEach(function(b){ ak[BolgeData.katla(b.ad)] = 1; });
    var yeni = aday.filter(function(b){ return !mk[BolgeData.katla(b.ad)]; });
    var ayni = aday.length - yeni.length;
    var cik = mevcut.filter(function(b){ return !ak[BolgeData.katla(b.ad)]; });
    var n = 0;
    kok.innerHTML = "<div class='sheet-baslik'>📄 Yüklenen liste kontrolü</div>"
      + "<div class='sheet-alt'>" + esc(adayKaynak) + " · " + aday.length + " bölge okundu</div>"
      + "<div class='bl-oz'><div><b class='bl-yesil'>" + yeni.length + "</b><small>YENİ</small></div><div><b>" + ayni + "</b><small>AYNI KALAN</small></div><div><b class='bl-kirmizi'>" + cik.length + "</b><small>LİSTEDEN ÇIKACAK</small></div></div>"
      + ((yeni.length || cik.length) ? "<div class='bl-l'>" + yeni.map(function(b){ return satir(b, n++, "yeni"); }).join("") + cik.map(function(b){ return satir(b, n++, "cik"); }).join("") + "</div>"
          : "<div class='bl-bos'>Yüklenen liste mevcut listeyle aynı.</div>")
      + "<div class='bl-not'><b>Listeyi Değiştir</b>: eski liste tamamen yenisiyle değişir (ÇIKACAK olanlar silinir). <b>Listeye Ekle</b>: yalnız YENİ bölgeler eklenir, hiçbiri silinmez. Çıkan bölgedeki müşterilerin bölgesi silinmez.</div>"
      + "<div class='bl-mesaj' id='blMesaj' hidden></div>"
      + "<div class='bl-alt'><button type='button' class='bl-t bl-t--gri' id='blKVaz'>Vazgeç</button><button type='button' class='bl-t bl-t--mavi' id='blKEkle'" + (yeni.length ? "" : " disabled") + ">Listeye Ekle</button><button type='button' class='bl-t bl-t--yesil' id='blKDeg'>✓ Listeyi Değiştir</button></div>";
    document.getElementById("blKVaz").onclick = function(){ aday = null; ciz(); };
    function bitir(l){
      BolgeData.kaydet(l, adayKaynak, function(ok, e){
        if(!ok){ mesaj("Kaydedilemedi: " + ((e && e.message) || "izin yok")); return; }
        aday = null; ciz(); mesaj("✓ Bölge listesi güncellendi (" + BolgeData.bilgi().sayi + " bölge)", true);
      });
    }
    document.getElementById("blKEkle").onclick = function(){ bitir(mevcut.concat(yeni)); };
    document.getElementById("blKDeg").onclick = function(){ bitir(aday); };
  }
  function indir(){
    var liste = BolgeData.liste();
    var aoa = [["Bölge", "İl", "İlçe"]].concat(liste.map(function(b){ return [b.ad, b.il, b.ilce]; }));
    xlsxYukle(function(ok){
      if(ok){
        try{
          var ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{wch: 28}, {wch: 16}, {wch: 20}];
          var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Bölgeler");
          XLSX.writeFile(wb, "bolgeler.xlsx"); return;
        }catch(e){}
      }
      var csv = "\uFEFF" + aoa.map(function(r){ return r.map(function(x){ return '"' + String(x || "").replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"})); a.download = "bolgeler.csv";
      document.body.appendChild(a); a.click(); setTimeout(function(){ a.remove(); }, 500);
    });
  }
  function ozetYaz(){
    var el = document.getElementById("ayBolgeOzet");
    if(!el) return;
    var b = BolgeData.bilgi();
    el.textContent = b.sayi ? (b.sayi + " bölge · son güncelleme " + tarih(b.zaman)) : "Henüz yüklenmedi";
  }
  function kur(){
    var tus = document.getElementById("ayNavBolgeler");
    kok = document.getElementById("ayBolgeSheet");
    if(!tus || !kok) return;
    var ov = document.getElementById("ayBolgeSheetOverlay");
    tus.onclick = function(){ aday = null; ara = ""; ciz(); ov.hidden = false; musterileriSay(); };
    ov.addEventListener("click", function(ev){
      if(ev.target.closest && ev.target.closest("[data-bl-kapat]")){ ov.hidden = true; return; }
      var d = ev.target.closest && ev.target.closest("[data-duz]");
      if(d) duzenleFormu(+d.getAttribute("data-duz"));
    });
    ozetYaz();
    BolgeData.degisince(function(){ ozetYaz(); if(!ov.hidden && !aday && !document.getElementById("blFAd") && !document.getElementById("blMetin")) ciz(); });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
  return {ciz: ciz, metinden: metinden, xlsxYukle: xlsxYukle};
})();

// ============================================================
// GÜZERGAH BÖLGE SEÇİMİ (27.12.2026, Abdullah: "bölge bilgisi KM günlük sayfasında seyir güzergahı panelinin içinde
// seçmeli olsun; tıklayınca seçilebilir liste çıksın, yukarı-aşağı kayan liste olabilir")
// Verilen kutu yazılmaz, dokununca hemen altında kaydırılabilir bölge listesi açılır (çoklu seçim, ✓ Tamam).
// Seçilen bölgeler kutuda "OSTİM - Sincan OSB" olarak görünür ve o günün kaydına
// (Firebase "bolgeZiyaretleri/{YYYY-MM-DD}", Bölgeler sayfasıyla AYNI kayıt) hemen yazılır. Notu korur.
//   BolgeGuzergah.kur(inputEl, function(){ return "2026-12-27"; }, {sonra: function(adlar){}})
// ============================================================
var BolgeGuzergah = (function(){
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function kur(inp, tarihFn, o){
    if(!inp) return null;
    o = o || {};
    var kayit = null, ref = null, acik = null, secim = [];
    inp.readOnly = true;
    inp.classList.add("bl-gz-kutu");
    inp.setAttribute("placeholder", "Bölge seçin");
    var konum = (inp.closest && inp.closest(".hesap-alan-grid")) || inp.parentNode;
    function liste(){ var l = kayit && kayit.bolgeler; return Array.isArray(l) ? l.filter(Boolean) : (l ? Object.values(l).filter(Boolean) : []); }
    function kutuYaz(){ var l = liste(); if(l.length) inp.value = l.join(" - "); }
    function kapat(){ if(acik){ acik.remove(); acik = null; inp.classList.remove("bl-gz-kutu--acik"); } }
    function ciz(){
      if(!acik) return;
      var adlar = BolgeData.liste().map(function(b){ return b.ad; });
      secim.forEach(function(a){ if(adlar.indexOf(a) === -1) adlar.push(a); });
      var ara = (acik.querySelector(".bl-gz-ara") || {}).value || "";
      var k = BolgeData.katla(ara);
      var gor = adlar.filter(function(a){ return !k || BolgeData.katla(a).indexOf(k) !== -1; });
      acik.querySelector(".bl-gz-l").innerHTML = !adlar.length
        ? "<div class='bl-bos'>Bölge listesi henüz yüklenmedi.<br>Menü › Bölgeler › Yükle / Güncelle</div>"
        : (gor.length ? gor.map(function(a){ var on = secim.indexOf(a) !== -1;
            return "<button type='button' class='bl-gz-s" + (on ? " bl-gz-s--on" : "") + "' data-gz='" + esc(a) + "'><i>" + (on ? "✓" : "") + "</i><span>" + esc(a) + "</span></button>"; }).join("")
          : "<div class='bl-bos'>Eşleşen bölge yok.</div>");
      acik.querySelector(".bl-gz-say").textContent = secim.length ? secim.length + " bölge seçili" : "Seçilmedi";
    }
    function ac(){
      if(acik){ kapat(); return; }
      secim = liste().slice();
      acik = document.createElement("div");
      acik.className = "bl-gz-ac";
      acik.innerHTML = "<div class='bl-gz-ust'><b>📍 GİDİLEN BÖLGELER</b><span class='bl-gz-say'></span></div>"
        + "<input class='bl-gz-ara' placeholder='Bölge ara…' autocomplete='off'>"
        + "<div class='bl-gz-l'></div>"
        + "<div class='bl-alt'><button type='button' class='bl-t bl-t--gri' data-gz-vaz>Vazgeç</button><button type='button' class='bl-t bl-t--yesil' data-gz-tamam>✓ Tamam</button></div>";
      konum.parentNode.insertBefore(acik, konum.nextSibling);
      inp.classList.add("bl-gz-kutu--acik");
      acik.querySelector(".bl-gz-ara").addEventListener("input", ciz);
      acik.addEventListener("click", function(ev){
        var s = ev.target.closest && ev.target.closest("[data-gz]");
        if(s){ var a = s.getAttribute("data-gz"), i = secim.indexOf(a); if(i === -1) secim.push(a); else secim.splice(i, 1); ciz(); return; }
        if(ev.target.closest && ev.target.closest("[data-gz-vaz]")){ kapat(); return; }
        if(ev.target.closest && ev.target.closest("[data-gz-tamam]")) kaydet();
      });
      ciz();
      try{ acik.scrollIntoView({block: "nearest", behavior: "smooth"}); }catch(e){}
    }
    function kaydet(){
      var sec = secim.slice();
      var notD = (kayit && kayit.not) || "";
      var v = (sec.length || notD) ? {bolgeler: sec, not: notD, zaman: Date.now()} : null;
      inp.value = sec.join(" - "); try{ inp.dispatchEvent(new Event("input")); }catch(e){}
      kapat();
      try{
        firebase.database().ref("bolgeZiyaretleri/" + tarihFn()).set(v).then(function(){ kayit = v; if(o.sonra) o.sonra(sec); })
          .catch(function(e){ alert("Bölgeler kaydedilemedi: " + ((e && e.message) || "izin yok")); });
      }catch(e){ alert("Bölgeler kaydedilemedi: " + e.message); }
    }
    function dinle(){
      try{
        if(typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) return false;
        if(ref) ref.off();
        ref = firebase.database().ref("bolgeZiyaretleri/" + tarihFn());
        ref.on("value", function(s){ kayit = s.val(); kutuYaz(); }, function(){});
        return true;
      }catch(e){ return false; }
    }
    inp.addEventListener("click", ac);
    BolgeData.degisince(ciz);
    (function bekle(n){ if(!dinle() && n < 40) setTimeout(function(){ bekle(n + 1); }, 250); })(0);
    return {kapat: kapat};
  }
  return {kur: kur};
})();

// ============================================================
// TEMAS / ZİYARET BÖLGESİ (27.12.2026, Abdullah: "ziyaret ve temas ekranlarına bölge seçimini ekle")
// Kayıt formuna "📍 BÖLGE · X ›" satırı koyar. Firma seçilince bölge kendiliğinden gelir: müşterinin kayıtlı bölgesi,
// yoksa adresine uyan ilk öneri ("önerilen" yazar). Dokununca ortak Bölge Seç penceresi (tek seçim) açılır.
// Kayıt sonrası BolgeTemas.sonra(): temas kaydına "bolge" alanı (CustomerData.ziyaretEkle ekAlan.bolge) yazılır;
//   tür ZİYARET ise bölge o günün bölge kaydına (bolgeZiyaretleri) eklenir; müşterinin bölgesi boşsa müşteriye de yazılır.
//   var s = BolgeTemas.kur(el); s.musteri(m); s.deger(); BolgeTemas.sonra(m, bolge, tur, "YYYY-MM-DD")
// ============================================================
var BolgeTemas = (function(){
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function tamMusteri(m){
    if(!m) return null;
    try{
      if(typeof CustomerData !== "undefined"){
        var g = (m.id && CustomerData.musteriIdIleBul) ? CustomerData.musteriIdIleBul(m.id) : null;
        if(!g && m.ad && CustomerData.musteriBul) g = CustomerData.musteriBul(m.ad);
        if(g) return g;
      }
    }catch(e){}
    return m;
  }
  function kur(el){
    if(!el) return null;
    var m = null, deger = "", oneri = false, elle = false;
    function ciz(){
      if(!m){ el.innerHTML = ""; return; }
      el.innerHTML = "<button type='button' class='bl-tm'><span class='bl-tm-et'>📍 BÖLGE</span><span class='bl-tm-de" + (deger ? "" : " bl-tm-de--bos") + "'>"
        + esc(deger || "Seçilmedi — dokunup seçin") + "</span>" + (deger && oneri ? "<span class='bl-tm-on'>önerilen</span>" : "") + "<span class='ck-bolge-ok'>›</span></button>";
    }
    el.addEventListener("click", function(ev){
      if(!(ev.target.closest && ev.target.closest(".bl-tm")) || !m) return;
      BolgeSec.ac({baslik: "Bölge Seç", alt: m.ad || "", secili: deger ? [deger] : [], musteri: m, tamam: function(ad){ deger = ad || ""; oneri = false; elle = true; ciz(); }});
    });
    return {
      musteri: function(yeni){
        m = tamMusteri(yeni); elle = false;
        if(!m){ deger = ""; oneri = false; }
        else if(m.bolge){ deger = m.bolge; oneri = false; }
        else { var o = BolgeData.oner(m); deger = o[0] || ""; oneri = !!deger; }
        ciz();
      },
      deger: function(){ return deger; },
      temizle: function(){ m = null; deger = ""; ciz(); }
    };
  }
  function sonra(m, bolge, tur, gun){
    if(!bolge) return;
    m = tamMusteri(m);
    if(tur === "ziyaret" || !tur){
      try{
        var d = new Date();
        gun = gun || (d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2));
        firebase.database().ref("bolgeZiyaretleri/" + gun).transaction(function(v){
          v = v || {};
          var l = Array.isArray(v.bolgeler) ? v.bolgeler.filter(Boolean) : (v.bolgeler ? Object.values(v.bolgeler).filter(Boolean) : []);
          if(l.some(function(a){ return BolgeData.katla(a) === BolgeData.katla(bolge); })) return;   // zaten var: değiştirme
          l.push(bolge);
          return {bolgeler: l, not: v.not || "", zaman: Date.now()};
        }).catch(function(){});
      }catch(e){}
    }
    if(m && !m.bolge && typeof CustomerData !== "undefined" && CustomerData.musteriGuncelle){
      try{ CustomerData.musteriGuncelle(m.ad, {bolge: bolge}, function(){}, m.id); }catch(e){}
    }
  }
  // Temas listelerinde bölge etiketi (27.12.2026, Abdullah: "temas listelerinde bölgeyi göster"). Bölge yoksa boş.
  function etiket(bolge){ return bolge ? "<span class='bl-et'>📍 " + esc(bolge) + "</span>" : ""; }
  return {kur: kur, sonra: sonra, etiket: etiket};
})();
