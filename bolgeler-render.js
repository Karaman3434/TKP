/* bolgeler-render.js — TKP.27.12.26-21:19.1924
  BÖLGELER SAYFASI (27.12.2026, Abdullah: "günlük gittiğim bölgeleri tarihleriyle birlikte liste üzerinde işaretleyecektim")
    • GÜNLÜK GİDİLEN BÖLGELER: tarih seç (‹ bugün ›) → listedeki bölgeleri işaretle → Kaydet.
      Firebase "bolgeZiyaretleri/{YYYY-MM-DD}" = {bolgeler:[ad…], not, zaman}. Boş kaydedilirse o günün kaydı silinir.
    • BÖLGE DURUMU: her bölgenin son gidiş tarihi + son 30 gündeki gidiş sayısı; en uzun süredir gidilmeyen en üstte.
    • GEÇMİŞ: tarih tarih gidilen bölgeler; dokununca o gün üstte düzenlemeye açılır. Excel olarak indirilir.
  Bölge listesinin kendisi (yükle / değiştir / güncelle) bolge.js BolgeYonet — Ayarlar'dakiyle aynı pencere.
*/
(function(){
  var kayitlar = {};          // "YYYY-MM-DD" → {bolgeler:[], not, zaman}
  var yuklendi = false;
  var secTarih = anahtar(new Date());
  var taslak = null;          // o tarih için işaretlenen (kaydedilmemiş) bölgeler
  var taslakNot = null;
  var gecmisSay = 15;

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function anahtar(d){ return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  function tarihten(a){ var p = String(a).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  var GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  function trTarih(a){ var d = tarihten(a); return p2(d.getDate()) + "." + p2(d.getMonth() + 1) + "." + d.getFullYear(); }
  function gunFarki(a){ var b = tarihten(anahtar(new Date())); return Math.round((b - tarihten(a)) / 86400000); }
  function kayitBolgeleri(k){ var l = k && k.bolgeler; return Array.isArray(l) ? l.filter(Boolean) : (l ? Object.values(l).filter(Boolean) : []); }

  function secililer(){
    if(taslak) return taslak;
    return kayitBolgeleri(kayitlar[secTarih]).slice();
  }

  // ---------------- GÜNLÜK GİRİŞ ----------------
  function gunlukCiz(){
    var el = document.getElementById("bgGunluk"); if(!el) return;
    var liste = BolgeData.liste();
    var sec = secililer();
    var d = tarihten(secTarih);
    var bugun = anahtar(new Date());
    var kayitli = !!kayitlar[secTarih];
    var degisti = !!taslak || taslakNot !== null;
    var notDeger = taslakNot !== null ? taslakNot : ((kayitlar[secTarih] && kayitlar[secTarih].not) || "");
    // listede olmayan ama o gün kaydedilmiş bölgeler de görünsün
    var adlar = liste.map(function(b){ return b.ad; });
    sec.forEach(function(a){ if(adlar.indexOf(a) === -1) adlar.push(a); });
    var h = "<div class='bg-bas'><h3>📅 GÜNLÜK GİDİLEN BÖLGELER</h3></div>"
      + "<div class='bg-tarih'><button type='button' id='bgOnce' aria-label='Önceki gün'>‹</button>"
      + "<label class='bg-tarih-orta'><b>" + trTarih(secTarih) + (kayitli ? "<span class='bg-kayitli'>KAYITLI</span>" : "") + "</b><small>"
      + (secTarih === bugun ? "Bugün · " : "") + GUNLER[d.getDay()] + "</small>"
      + "<input type='date' id='bgTarihGir' value='" + secTarih + "' max='" + bugun + "'></label>"
      + "<button type='button' id='bgSonra' aria-label='Sonraki gün'" + (secTarih >= bugun ? " disabled" : "") + ">›</button></div>";
    if(!adlar.length){
      h += "<div class='bl-bos'>Bölge listesi henüz yüklenmedi.<br>Yukarıdaki <b>Bölge Listesi › Yükle / Güncelle</b> ile Excel / CSV yükleyin ya da yapıştırın.</div>";
    } else {
      h += "<div class='bg-cipler'>" + adlar.map(function(a){
        var on = sec.indexOf(a) !== -1;
        return "<button type='button' class='bg-cip" + (on ? " bg-cip--on" : "") + "' data-bg='" + esc(a) + "'><i>" + (on ? "✓" : "") + "</i><span>" + esc(a) + "</span></button>";
      }).join("") + "</div>"
      + "<input class='bg-not' id='bgNot' placeholder='Not (isteğe bağlı)' value='" + esc(notDeger) + "' maxlength='200'>"
      + "<button type='button' class='bg-kaydet' id='bgKaydet'" + (degisti ? "" : " disabled") + ">✓ " + trTarih(secTarih) + " için Kaydet · " + sec.length + " bölge</button>"
      + (kayitli ? "<button type='button' class='bg-sil' id='bgSil'>Bu günün kaydını sil</button>" : "");
    }
    el.innerHTML = h;
    document.getElementById("bgOnce").onclick = function(){ tarihDegis(-1); };
    document.getElementById("bgSonra").onclick = function(){ tarihDegis(1); };
    document.getElementById("bgTarihGir").onchange = function(){ if(this.value){ secTarih = this.value > bugun ? bugun : this.value; taslak = null; taslakNot = null; gunlukCiz(); } };
    var n = document.getElementById("bgNot");
    if(n) n.oninput = function(){ taslakNot = this.value; var k = document.getElementById("bgKaydet"); if(k) k.disabled = false; };
    var k = document.getElementById("bgKaydet"); if(k) k.onclick = kaydet;
    var s = document.getElementById("bgSil"); if(s) s.onclick = function(){
      if(!window.confirm(trTarih(secTarih) + " günü için kaydedilen bölgeler silinsin mi?")) return;
      yaz(null);
    };
  }
  function tarihDegis(f){
    var d = tarihten(secTarih); d.setDate(d.getDate() + f);
    var a = anahtar(d); if(a > anahtar(new Date())) return;
    if((taslak || taslakNot !== null) && !window.confirm("Kaydedilmemiş işaretler var. Kaydetmeden gün değişsin mi?")) return;
    secTarih = a; taslak = null; taslakNot = null; gunlukCiz();
  }
  function kaydet(){
    var sec = secililer();
    var notD = taslakNot !== null ? taslakNot : ((kayitlar[secTarih] && kayitlar[secTarih].not) || "");
    notD = String(notD || "").trim().slice(0, 200);
    yaz(sec.length || notD ? {bolgeler: sec, not: notD, zaman: Date.now()} : null);
  }
  function yaz(v){
    var tus = document.getElementById("bgKaydet"); if(tus){ tus.disabled = true; tus.textContent = "Kaydediliyor…"; }
    try{
      firebase.database().ref("bolgeZiyaretleri/" + secTarih).set(v).then(function(){
        if(v) kayitlar[secTarih] = v; else delete kayitlar[secTarih];
        taslak = null; taslakNot = null; hepsiniCiz();
      }).catch(function(e){ alert("Kaydedilemedi: " + ((e && e.message) || "izin yok")); gunlukCiz(); });
    }catch(e){ alert("Kaydedilemedi: " + e.message); gunlukCiz(); }
  }

  // ---------------- BÖLGE DURUMU ----------------
  function durumHesapla(){
    var son = {}, otuz = {};
    var sinir = anahtar(new Date(Date.now() - 30 * 86400000));
    Object.keys(kayitlar).forEach(function(t){
      kayitBolgeleri(kayitlar[t]).forEach(function(a){
        var k = BolgeData.katla(a);
        if(!son[k] || son[k] < t) son[k] = t;
        if(t >= sinir) otuz[k] = (otuz[k] || 0) + 1;
      });
    });
    return {son: son, otuz: otuz};
  }
  function durumCiz(){
    var el = document.getElementById("bgDurum"); if(!el) return;
    var liste = BolgeData.liste();
    if(!liste.length){ el.hidden = true; return; }
    el.hidden = false;
    var dr = durumHesapla();
    var satirlar = liste.map(function(b){ var k = BolgeData.katla(b.ad); return {b: b, son: dr.son[k] || "", otuz: dr.otuz[k] || 0}; });
    satirlar.sort(function(a, b){ if(!a.son && b.son) return -1; if(a.son && !b.son) return 1; return a.son < b.son ? -1 : a.son > b.son ? 1 : 0; });
    var hic = satirlar.filter(function(x){ return !x.son; }).length;
    el.innerHTML = "<div class='bg-bas'><h3>🧭 BÖLGE DURUMU</h3></div>"
      + "<div class='bl-oz'><div><b>" + liste.length + "</b><small>BÖLGE</small></div><div><b class='bl-kirmizi'>" + hic + "</b><small>HİÇ GİDİLMEDİ</small></div><div><b>"
      + satirlar.filter(function(x){ return x.son && gunFarki(x.son) > 30; }).length + "</b><small>30+ GÜN</small></div></div>"
      + satirlar.map(function(x){
        var f = x.son ? gunFarki(x.son) : null;
        var gun = f === null ? "<span class='bg-gun bg-gun--kirmizi'><b>—</b>hiç</span>"
          : "<span class='bg-gun " + (f <= 14 ? "bg-gun--yesil" : f <= 30 ? "bg-gun--sari" : "bg-gun--kirmizi") + "'><b>" + (f === 0 ? "bugün" : f) + "</b>" + (f === 0 ? "" : "gün önce") + "</span>";
        var alt = (x.son ? "Son gidiş: " + trTarih(x.son) : "Henüz gidilmedi") + (x.otuz ? " · 30 günde " + x.otuz + " kez" : "");
        return "<div class='bg-d'>" + gun + "<div class='bl-m'><b>" + esc(x.b.ad) + "</b><small>" + esc(alt) + "</small></div></div>";
      }).join("");
  }

  // ---------------- GEÇMİŞ ----------------
  function gecmisCiz(){
    var el = document.getElementById("bgGecmis"); if(!el) return;
    var tarihler = Object.keys(kayitlar).sort().reverse();
    var h = "<div class='bg-bas'><h3>🗓️ GEÇMİŞ</h3>" + (tarihler.length ? "<button type='button' class='bg-bas-tus' id='bgExcel'>⬇ Excel İndir</button>" : "") + "</div>";
    if(!tarihler.length) h += "<div class='bl-bos'>" + (yuklendi ? "Henüz kayıt yok. Yukarıda gün seçip gittiğiniz bölgeleri işaretleyin." : "Yükleniyor…") + "</div>";
    else {
      h += tarihler.slice(0, gecmisSay).map(function(t){
        var d = tarihten(t), k = kayitlar[t];
        return "<div class='bg-g' data-gt='" + t + "'><div class='bg-g-t'><b>" + p2(d.getDate()) + " " + AYLAR[d.getMonth()].slice(0, 3) + "</b>" + GUNLER[d.getDay()].slice(0, 3) + " · " + d.getFullYear() + "</div>"
          + "<div class='bg-g-m'>" + kayitBolgeleri(k).map(function(a){ return "<span>" + esc(a) + "</span>"; }).join("") + (k.not ? "<em>" + esc(k.not) + "</em>" : "") + "</div></div>";
      }).join("");
      if(tarihler.length > gecmisSay) h += "<button type='button' class='bg-daha' id='bgDaha'>Daha fazla göster (" + (tarihler.length - gecmisSay) + ")</button>";
    }
    el.innerHTML = h;
    var x = document.getElementById("bgExcel"); if(x) x.onclick = excelIndir;
    var m = document.getElementById("bgDaha"); if(m) m.onclick = function(){ gecmisSay += 30; gecmisCiz(); };
  }
  function excelIndir(){
    var tarihler = Object.keys(kayitlar).sort();
    var g = [["Tarih", "Gün", "Gidilen Bölgeler", "Bölge Sayısı", "Not"]].concat(tarihler.map(function(t){
      var l = kayitBolgeleri(kayitlar[t]); return [trTarih(t), GUNLER[tarihten(t).getDay()], l.join(", "), l.length, kayitlar[t].not || ""];
    }));
    var dr = durumHesapla();
    var b = [["Bölge", "İl", "İlçe", "Son Gidiş", "Kaç Gün Önce", "Son 30 Günde"]].concat(BolgeData.liste().map(function(x){
      var k = BolgeData.katla(x.ad), s = dr.son[k];
      return [x.ad, x.il, x.ilce, s ? trTarih(s) : "Hiç", s ? gunFarki(s) : "", dr.otuz[k] || 0];
    }));
    BolgeYonet.xlsxYukle(function(ok){
      if(!ok){ alert("Excel hazırlanamadı (internet bağlantısı?)."); return; }
      var wb = XLSX.utils.book_new();
      var w1 = XLSX.utils.aoa_to_sheet(g); w1["!cols"] = [{wch: 12}, {wch: 11}, {wch: 50}, {wch: 12}, {wch: 30}];
      var w2 = XLSX.utils.aoa_to_sheet(b); w2["!cols"] = [{wch: 26}, {wch: 14}, {wch: 18}, {wch: 12}, {wch: 13}, {wch: 13}];
      XLSX.utils.book_append_sheet(wb, w1, "Günlük Bölgeler");
      XLSX.utils.book_append_sheet(wb, w2, "Bölge Durumu");
      XLSX.writeFile(wb, "bolge-ziyaretleri-" + anahtar(new Date()) + ".xlsx");
    });
  }

  function hepsiniCiz(){ gunlukCiz(); durumCiz(); gecmisCiz(); }

  document.addEventListener("click", function(ev){
    var c = ev.target.closest && ev.target.closest("[data-bg]");
    if(c){
      var a = c.getAttribute("data-bg"); var s = secililer().slice(); var i = s.indexOf(a);
      if(i === -1) s.push(a); else s.splice(i, 1);
      taslak = s; gunlukCiz(); return;
    }
    var g = ev.target.closest && ev.target.closest("[data-gt]");
    if(g){
      if((taslak || taslakNot !== null) && !window.confirm("Kaydedilmemiş işaretler var. Yine de o güne geçilsin mi?")) return;
      secTarih = g.getAttribute("data-gt"); taslak = null; taslakNot = null; gunlukCiz();
      document.getElementById("bgGunluk").scrollIntoView({behavior: "smooth", block: "start"});
    }
  });

  function dinle(){
    try{
      if(typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) return false;
      firebase.database().ref("bolgeZiyaretleri").on("value", function(snap){
        kayitlar = {}; var v = snap.val() || {};
        Object.keys(v).forEach(function(t){ if(/^\d{4}-\d{2}-\d{2}$/.test(t) && v[t]) kayitlar[t] = v[t]; });
        yuklendi = true; hepsiniCiz();
      }, function(){ yuklendi = true; gecmisCiz(); });
      return true;
    }catch(e){ return false; }
  }
  function basla(){
    hepsiniCiz();
    BolgeData.degisince(function(){ hepsiniCiz(); });
    (function bekle(n){ if(!dinle() && n < 40) setTimeout(function(){ bekle(n + 1); }, 250); })(0);
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla); else basla();
})();
