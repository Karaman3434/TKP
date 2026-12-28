/* km-kayitlar-render.js — TKP.28.12.26-15:19.1946 */
/*
  km-kayitlar-render.js
  ======================
  Eskiden km-render.js içindeydi, km.html'de aynı sayfada aşağı açılıyordu
  (24.09.2026'da ayrı sayfaya taşındı — bkz. km-kayitlar.html). Üstte
  YILLIK/AYLIK TOPLAM panoları (İş/Özel), altında ay seçici + gerçek/
  düzenlenebilir tablo + Kaydet + Excel'e Aktar.
*/

var GUNLER = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
var AYLAR = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

// "YYYY-MM-DD" anahtarını "GG.AA.YYYY" gösterim metnine çevirir — Tarih
// hücresi elle düzenlenince gerçekten değişmiş mi diye karşılaştırmak için.
function tarihMetniAyikla(anahtar){
  var p = (anahtar||"").split("-");
  if(p.length !== 3) return "";
  return p[2] + "." + p[1] + "." + p[0];
}

// ÖZEL GÜN (08.11.2026): hafta sonu (Cumartesi/Pazar — tarihten otomatik),
// raporlu, resmi tatil, dinî bayram, yıllık izin, izin günleri → satır SARI.
// Kelime eşleşmesi Türkçe harflerden bağımsızdır (İzin / IZIN / izin hepsi).
var OZEL_GUN_ANAHTAR_KELIMELER = ["HAFTA SONU","HAFTASONU","TATIL","RAPOR","IZIN","BAYRAM","YILLIK"];
function ozelGunMetniSadelestir(m){
  return (m||"").toLocaleUpperCase("tr-TR")
    .replace(/İ/g,"I").replace(/Ş/g,"S").replace(/Ğ/g,"G")
    .replace(/Ü/g,"U").replace(/Ö/g,"O").replace(/Ç/g,"C");
}
function ozelGunMuHesapla(k){
  if(typeof KmData !== "undefined" && KmData.ozelGunMu) return KmData.ozelGunMu(k.anahtar, k);   // 27.12.2026: tek kaynak km-data.js
  var p = (k.anahtar||"").split("-");
  if(p.length === 3){
    var gun = new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10)).getDay();
    if(gun === 0 || gun === 6) return true; // Pazar / Cumartesi
  }
  var satirMetni = ozelGunMetniSadelestir((k.guzergah||"") + " " + (k.ziyaretYerleri||""));
  return OZEL_GUN_ANAHTAR_KELIMELER.some(function(kelime){ return satirMetni.indexOf(kelime) !== -1; });
}

var seciliDonem = null; // null = bugünün dönemi (açık dönem); "YYYY-MM-DD" = seçilen dönemin ilk günü (28.12.2026: aylar yerine dönemler)

// DÖNEM yardımcıları (28.12.2026) — dönemler KmData.donemler()'den gelir (merkeze gönderildiği günden bölünür).
function kmTarihTR(g){ var p = g.split("-"); return p[2] + "." + p[1] + "." + p[0]; }
function kmDonem(){
  var d = seciliDonem ? KmData.donemBul(seciliDonem) : null;
  if(!d) d = KmData.gununDonemi(KmData.bugunAnahtari()) || KmData.donemler()[0] || null;
  return d;
}
function kmDonemAraligi(d){ return kmTarihTR(d.bas) + " – " + kmTarihTR(d.gosterSon); }
function aySeciciyiDoldur(){
  var b = document.getElementById("kmAySecici"), d = kmDonem();
  if(!b || !d) return;
  b.innerHTML = "<span>" + d.ad + " dönemi" + (d.tur === "acik" ? " (açık)" : d.kilit ? " · 🔒 gönderildi" : "") + "</span><i aria-hidden='true'>▾</i>";
}
function kmDonemSecPenceresi(){
  var secili = kmDonem(), l = KmData.donemler();
  var d = document.createElement("div"); d.className = "kmm-dim";
  d.innerHTML = "<div class='kmm kmds' role='dialog' aria-modal='true' aria-label='Dönem seç'><div class='kmm-bas'>DÖNEM SEÇ<button type='button' data-kmm-kapat aria-label='Kapat'>✕</button></div>"
    + "<div class='kmds-liste'>" + l.map(function(x){
        var et = x.tur === "acik" ? "<span class='kmds-et kmds-et--a'>AÇIK</span>" : x.kilit ? "<span class='kmds-et kmds-et--k'>🔒 GÖNDERİLDİ</span>" : "";
        var alt = x.tur === "acik" ? kmTarihTR(x.bas) + " – devam ediyor" : kmTarihTR(x.bas) + " – " + kmTarihTR(x.son);
        return "<button type='button' class='kmm-s" + (secili && x.id === secili.id ? " kmds-sec" : "") + "' data-donem='" + x.id + "'><i>" + (secili && x.id === secili.id ? "✓" : "") + "</i><span><b>" + x.ad + "</b><small>" + alt + "</small></span>" + et + "</button>";
      }).join("") + "</div></div>";
  function kapat(){ if(d.parentNode) d.parentNode.removeChild(d); }
  d.addEventListener("click", function(ev){
    var t = ev.target;
    if(t === d || (t.closest && t.closest("[data-kmm-kapat]"))){ kapat(); return; }
    var bt = t.closest ? t.closest("[data-donem]") : null; if(!bt) return;
    seciliDonem = bt.getAttribute("data-donem"); kapat(); aySeciciyiDoldur(); tabloyuCiz();
  });
  document.body.appendChild(d);
}

// YILLIK TOPLAM (24.09.2026) — seçili ayın YILINDAKİ tüm kayıtların
// İş/Özel toplamı. Ay değişince yıl da değişebileceği için her çizimde
// yeniden hesaplanır.
function yillikToplamiCiz(yil){
  var kayitlar = KmData.yilinKayitlari(String(yil));
  var toplamIs = 0, toplamOzel = 0;
  kayitlar.forEach(function(k){
    if(k.isKm!=null) toplamIs += k.isKm;
    if(k.ozelKm!=null) toplamOzel += k.ozelKm;
  });
  document.getElementById("kmYilEtiket").textContent = yil;
  document.getElementById("kmYilToplamIs").textContent = toplamIs + " km";
  document.getElementById("kmYilToplamOzel").textContent = toplamOzel + " km";
}

// MERKEZE GÖNDER (28.12.2026, Abdullah: "merkeze gönderildiği zaman … bir daha bu liste düzenlenemesin, tamamıyla kilitlensin").
// Kayıt: kmTakipAyarlari/merkezeGonderilen/{YYYY-MM} = {zaman}. Kilitli ayda tablo hücreleri düzenlenemez, Kaydet pasif;
// Excel'e Aktar ve Gönder (yalnız okur) açık kalır. Kilit geri alınmaz.
function kmDonemKilidi(d){ return (d && d.kilit) || null; }
function kmTarihSaat(ts){ var d = new Date(ts); var p = function(n){ return ("0" + n).slice(-2); }; return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + " " + p(d.getHours()) + ":" + p(d.getMinutes()); }
function kmKilitUygula(dn){
  var k = kmDonemKilidi(dn), et = document.getElementById("kmKilitEt"), kb = document.getElementById("btnKmTabloKaydet");
  if(et){ et.hidden = !k; et.innerHTML = k ? "🔒 MERKEZE GÖNDERİLDİ <small>" + kmTarihSaat(k.zaman).slice(0, 5) + "</small>" : ""; }
  if(kb) kb.disabled = !!k;
  var g = document.getElementById("kmTabloGovde"); if(g) g.classList.toggle("km-kilitli", !!k);
}
function kmIslemMenusu(){
  var dn = kmDonem(), k = kmDonemKilidi(dn); if(!dn) return;
  var d = document.createElement("div"); d.className = "kmm-dim";
  d.innerHTML = "<div class='kmm' role='dialog' aria-modal='true' aria-label='İşlemler'>"
    + "<div class='kmm-bas'>" + dn.ad.toLocaleUpperCase("tr-TR") + " · İŞLEMLER<button type='button' data-kmm-kapat aria-label='Kapat'>✕</button></div>"
    + "<button type='button' class='kmm-s' data-kmm='excel'><i>📊</i><span><b>Excel'e Aktar</b><small>.xlsx dosyası indirilir</small></span></button>"
    + "<button type='button' class='kmm-s' data-kmm='imza'><i>✍️</i><span><b>İmzayı Düzenle</b><small>" + ((kmAyarlarOnbellek && kmAyarlarOnbellek.imza) ? "Yükle, büyüt, döndür, yerini değiştir" : "İmza yüklü değil — yüklemek için dokunun") + "</small></span></button>"
    + "<button type='button' class='kmm-s' data-kmm='gonder'><i>📤</i><span><b>Gönder</b><small>Excel ya da PNG · WhatsApp ya da Mail</small></span></button>"
    + (k ? "<div class='kmm-s kmm-s--gitti'><i>🔒</i><span><b>Merkeze gönderildi</b><small>" + kmTarihSaat(k.zaman) + " · liste kilitli</small></span></div>"
         : "<button type='button' class='kmm-s kmm-s--merkez' data-kmm='merkez'><i>🏢</i><span><b>Merkeze Gönder</b><small>Dönemin listesini kilitler, yeni dönem başlar</small></span></button>")
    + "</div>";
  function kapat(){ if(d.parentNode) d.parentNode.removeChild(d); }
  d.addEventListener("click", function(ev){
    var t = ev.target;
    if(t === d || (t.closest && t.closest("[data-kmm-kapat]"))){ kapat(); return; }
    var b = t.closest ? t.closest("[data-kmm]") : null; if(!b) return;
    var ne = b.getAttribute("data-kmm");
    if(ne === "excel"){ kapat(); excelAktar(); return; }
    if(ne === "gonder"){ kapat(); kmGonder(); return; }
    if(ne === "imza"){ kapat(); kmBilgiDuzenle({imzaIcin: true, menudan: true}); return; }
    if(ne === "merkez"){
      var kayitlarM = KmData.donemKayitlari(dn);
      if(!kayitlarM.length){ alert("Bu dönemde hiç kayıt yok."); return; }
      var bugunM = KmData.bugunAnahtari(), acikM = dn.tur === "acik";
      var sonGunM = acikM ? KmData.tarihAnahtari(new Date(Date.now() - 864e5)) : dn.son;
      if(acikM && bugunM <= dn.bas){ alert("Bu dönem bugün başladı; kapatılacak gün yok."); return; }
      var uyariM = "";
      if(acikM && !KmData.kaydiOku(bugunM)) uyariM = "\n\n⚠ Bugünün km'si henüz girilmedi. Önce sabah km'sini girerseniz son günün bitiş km'si de listeye yazılır.";
      if(!confirm(dn.ad + " dönemi (" + kmTarihTR(dn.bas) + " – " + kmTarihTR(sonGunM) + ") merkeze gönderildi olarak işaretlenecek ve KİLİTLENECEK.\nBu dönemin kayıtları bir daha değiştirilemez."
        + (acikM ? "\nBugünden (" + kmTarihTR(bugunM) + ") itibaren yeni dönem başlar." : "") + uyariM + "\n\nEmin misiniz?")) return;
      if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); // yazılmakta olan hücre önce kaydedilsin
      b.disabled = true;
      KmData.donemKapat(dn.id, function(ok, deger){
        if(!ok){ b.disabled = false; hataGoster("Kaydedilemedi: " + (deger && deger.message ? deger.message : "izin yok")); return; }
        var adM = dn.ad;
        seciliDonem = acikM ? null : dn.id; // açık dönem kapandıysa yeni (bugünün) dönemi gösterilir
        kapat(); aySeciciyiDoldur(); tabloyuCiz();
        if(typeof bilgiGoster === "function") bilgiGoster("🔒 " + adM + " dönemi merkeze gönderildi, liste kilitlendi." + (acikM ? " Yeni dönem başladı." : ""));
      });
    }
  });
  document.body.appendChild(d);
}

function kmDuzenPenceresi(anahtar, alan){
  var kayit = KmData.kaydiOku(anahtar) || {};
  var mevcut = alan === "bitis" ? kayit.bitisKm : kayit.km;
  mevcut = (mevcut === undefined || mevcut === null) ? "" : String(mevcut);
  var GUN = ["PAZAR","PAZARTESİ","SALI","ÇARŞAMBA","PERŞEMBE","CUMA","CUMARTESİ"];
  function tarihYaz(a){ var p = a.split("-"); return p[2] + "." + p[1] + "." + p[0]; }
  function gunAdi(a){ var p = a.split("-"); return GUN[new Date(+p[0], p[1] - 1, +p[2]).getDay()]; }
  function deg(x){ return (x === null || x === undefined || x === "") ? "-" : x; }
  function hucre(e, y){
    if(String(deg(e)) === String(deg(y))) return "<td>" + deg(y) + "</td>";
    return "<td class='kmd-degisti'><s>" + deg(e) + "</s><b>" + deg(y) + "</b></td>";
  }
  var d = document.createElement("div"); d.className = "kmm-dim";
  d.innerHTML = "<div class='kmm kmd' role='dialog' aria-modal='true'>"
    + "<div class='kmm-bas'>" + (alan === "bitis" ? "BİTİŞ KM" : "BAŞLANGIÇ KM") + " · " + tarihYaz(anahtar) + " " + gunAdi(anahtar) + "<button type='button' data-kmd-kapat aria-label='Kapat'>✕</button></div>"
    + "<div class='kmd-govde'>"
    +   "<label class='kmd-giris'><span>Yeni " + (alan === "bitis" ? "bitiş" : "başlangıç") + " km <small>şu an: " + deg(mevcut) + "</small></span>"
    +   "<input type='text' inputmode='numeric' autocomplete='off' value='" + mevcut + "'></label>"
    +   "<div class='kmd-bas2'>KAYDEDİNCE DEĞİŞECEKLER</div><div class='kmd-onizle'></div>"
    + "</div>"
    + "<div class='kmd-tuslar'><button type='button' class='kmd-vazgec' data-kmd-kapat>Vazgeç</button><button type='button' class='kmd-kaydet'>✓ Kaydet</button></div>"
    + "</div>";
  var inp = d.querySelector("input"), on = d.querySelector(".kmd-onizle"), kb = d.querySelector(".kmd-kaydet");
  function ciz(){
    var v = inp.value.replace(/[^0-9.,]/g, "").replace(",", ".");
    if(v === mevcut || (v === "" && mevcut === "")){ on.innerHTML = "<p class='kmd-bos'>Henüz değişiklik yok. Yeni km'yi yazın.</p>"; kb.disabled = true; return; }
    var plan = KmData.kmZincirPlani(anahtar, alan, v);
    if(plan.hata){ on.innerHTML = "<p class='kmd-hata'>" + plan.hata + "</p>"; kb.disabled = true; return; }
    var h = "<table><thead><tr><th>TARİH</th><th>BAŞL.</th><th>BİTİŞ</th><th>İŞ</th><th>ÖZEL</th></tr></thead><tbody>";
    plan.gunler.forEach(function(g){
      h += "<tr" + (g.anahtar === anahtar ? " class='kmd-bu'" : "") + "><td class='kmd-t'>" + tarihYaz(g.anahtar).slice(0, 5) + "<small>" + gunAdi(g.anahtar).slice(0, 3) + "</small></td>"
        + hucre(g.eski.km, g.yeni.km) + hucre(g.eski.bitisKm, g.yeni.bitisKm) + hucre(g.eski.isKm, g.yeni.isKm) + hucre(g.eski.ozelKm, g.yeni.ozelKm) + "</tr>";
    });
    h += "</tbody></table>";
    if(plan.kilitliKomsu) h += "<p class='kmd-not'>🔒 " + tarihYaz(plan.kilitliKomsu) + " merkeze gönderilmiş aya ait, o gün değişmez.</p>";
    if(plan.uyari){ h += "<p class='kmd-hata'>⚠ " + tarihYaz(plan.uyari) + ": bitiş km başlangıçtan küçük olamaz.</p>"; kb.disabled = true; }
    else kb.disabled = false;
    on.innerHTML = h;
  }
  function kapat(){ if(d.parentNode) d.parentNode.removeChild(d); }
  inp.addEventListener("input", ciz);
  d.addEventListener("click", function(ev){ var t = ev.target; if(t === d || (t.closest && t.closest("[data-kmd-kapat]"))) kapat(); });
  kb.addEventListener("click", function(){
    var v = inp.value.replace(/[^0-9.,]/g, "").replace(",", ".");
    kb.disabled = true; kb.textContent = "Kaydediliyor…";
    KmData.kmZincirGuncelle(anahtar, alan, v, function(ok, err){
      if(!ok){ kb.disabled = false; kb.textContent = "✓ Kaydet"; hataGoster("Kaydedilemedi: " + (err && err.message ? err.message : (err || "bilinmeyen hata"))); return; }
      kapat();
    });
  });
  document.body.appendChild(d);
  ciz();
  inp.focus(); try{ inp.setSelectionRange(0, inp.value.length); }catch(e){}
}

function tabloyuCiz(){
  try{
    var dn = kmDonem();
    if(!dn) return;
    // Yıllık toplam takvim yılıdır: açık/bugünün dönemi → bugünün yılı, geçmiş dönem → dönemin son gününün yılı.
    var bugunY = KmData.bugunAnahtari();
    var yil = (dn.son === null || (bugunY >= dn.bas && bugunY <= dn.son)) ? bugunY.slice(0, 4) : dn.son.slice(0, 4);
    yillikToplamiCiz(yil);
    document.getElementById("kmAyEtiket").textContent = dn.ad;

    var kayitlar = KmData.donemKayitlari(dn);
    var buDonemMi = dn.tur === "acik" || (KmData.bugunAnahtari() >= dn.bas && (dn.son === null || KmData.bugunAnahtari() <= dn.son));
    document.getElementById("kmTabloBaslik").textContent = (buDonemMi ? "Bu Dönemin Kayıtları" : dn.ad + " Dönemi Kayıtları");
    var govde = document.getElementById("kmTabloGovde");
    var bugunAnahtar = KmData.bugunAnahtari();

    kmKilitUygula(dn);
    var kilitli = !!kmDonemKilidi(dn), ce = kilitli ? "false" : "true";
    if(kayitlar.length === 0){
      govde.innerHTML = "<tr><td colspan='8' style='text-align:center;color:#44494f;padding:16px 0;'>Bu dönemde henüz kayıt yok.</td></tr>";
      document.getElementById("kmAyToplamIs").textContent = "0 km";
      document.getElementById("kmAyToplamOzel").textContent = "0 km";
      document.getElementById("kmToplamlarIs").textContent = "İş KM: 0";
      document.getElementById("kmToplamlarOzel").textContent = "Özel KM: 0";
      bilgiSeridiniGuncelle(dn);
      return;
    }

    var toplamIs = 0, toplamOzel = 0;
    govde.innerHTML = kayitlar.map(function(k){
      var parca = k.anahtar.split("-");
      var d = new Date(parseInt(parca[0],10), parseInt(parca[1],10)-1, parseInt(parca[2],10));
      var tarihGosterim = ("0"+d.getDate()).slice(-2) + "." + ("0"+(d.getMonth()+1)).slice(-2) + "." + d.getFullYear();
      var gunAdiGosterim = GUNLER[d.getDay()].toLocaleUpperCase("tr-TR");
      if(k.isKm!=null) toplamIs += k.isKm;
      if(k.ozelKm!=null) toplamOzel += k.ozelKm;
      var bugunMu = k.anahtar === bugunAnahtar;
      var satirSinifi = bugunMu ? " class='km-satir--bugun'" : "";
      // Hafta sonu / tatil / rapor / izin / bayram gibi özel kullanım
      // günlerinde satırın tamamı SARI zemin olur (bugün olsa bile).
      if(ozelGunMuHesapla(k)) satirSinifi = " class='km-satir--ozelgun'";
      var baslangicSinifi = bugunMu ? " km-td-baslangic-bugun" : "";
      // Saat: "09:00-18:00" gibi aralık girilmişse iki satır (üstte
      // başlangıç, altta bitiş); tek saat varsa tek satır.
      var saatGosterim = (k.saat||"-").split("-").map(function(s){ return s.trim(); }).join("\n");
      return "<tr" + satirSinifi + " data-anahtar='" + k.anahtar + "'>"
        + "<td class='km-td-tarih'><div class='km-tarih-gun' contenteditable='" + ce + "' data-alan='tarih'>" + tarihGosterim + "</div><div class='km-tarih-adi'>" + gunAdiGosterim + "</div></td>"
        + "<td class='km-td-saat' contenteditable='" + ce + "' data-alan='saat'>" + saatGosterim + "</td>"
        + "<td class='km-td-metin' contenteditable='" + ce + "' data-alan='guzergah'>" + (k.guzergah||"-") + "</td>"
        + "<td class='km-td-metin' contenteditable='" + ce + "' data-alan='ziyaret'>" + (k.ziyaretYerleri||"-") + "</td>"
        + "<td data-kmduzen='baslangic' class='km-td-baslangic km-td-kmduzen" + baslangicSinifi + "'>" + (k.km!=null?k.km:"-") + "</td>"
        + "<td data-kmduzen='bitis' class='km-td-kmduzen'>" + (k.bitisKm!=null?k.bitisKm:"-") + "</td>"
        + "<td class='km-td-is' contenteditable='" + ce + "' data-alan='isKm'>" + (k.isKm!=null?k.isKm:"-") + "</td>"
        + "<td class='km-td-ozel' contenteditable='" + ce + "' data-alan='ozelKm'>" + (k.ozelKm!=null?k.ozelKm:"-") + "</td>"
        + "</tr>";
    }).join("");

    document.getElementById("kmAyToplamIs").textContent = toplamIs + " km";
    document.getElementById("kmAyToplamOzel").textContent = toplamOzel + " km";
    document.getElementById("kmToplamlarIs").textContent = "İş KM: " + toplamIs;
    document.getElementById("kmToplamlarOzel").textContent = "Özel KM: " + toplamOzel;
    bilgiSeridiniGuncelle(dn);

    if(kilitli) return; // merkeze gönderilmiş ay: hücreler düzenlenemez
    // BAŞLANGIÇ / BİTİŞ KM (28.12.2026): tabloda doğrudan yazılmaz; dokununca düzenleme penceresi açılır, kaydetmeden önce
    // komşu gün ve İş/Özel km'de ne değişeceğini gösterir (yanlışlıkla dokunma hiçbir şeyi değiştirmez).
    govde.querySelectorAll("[data-kmduzen]").forEach(function(td){
      td.addEventListener("click", function(){ kmDuzenPenceresi(this.closest("tr").getAttribute("data-anahtar"), this.getAttribute("data-kmduzen")); });
    });
    govde.querySelectorAll("[contenteditable]").forEach(function(td){
      td.addEventListener("blur", function(){
        var tr = this.closest("tr");
        var anahtar = tr.getAttribute("data-anahtar");
        var alan = this.getAttribute("data-alan");
        var deger = this.textContent.trim();
        // Tarih hücresi diğerlerinden farklı: bir "alan" değil, kaydın
        // kendi anahtarı (Firebase'de kayıt tarihe göre saklanıyor) — bu
        // yüzden değer güncellemesi değil, kaydı yeni tarihe TAŞIMA işlemi.
        if(alan === "tarih"){
          if(deger === tarihMetniAyikla(anahtar)) return; // değişmemiş
          KmData.tarihiDegistir(anahtar, deger, function(basarili, err){
            if(!basarili){
              hataGoster("Tarih değiştirilemedi: " + (err && err.message ? err.message : err));
              tabloyuCiz(); // eski tarihe geri döndür
              return;
            }
            tabloyuCiz(); // satır yeni tarihiyle/sırasıyla yeniden çizilir
          });
          return;
        }
        // Saat hücresi iki satır (başlangıç/bitiş) olarak gösteriliyor —
        // kaydederken tekrar tek satır "09:00-18:00" formatına çeviriyoruz.
        if(alan === "saat"){
          deger = deger.split("\n").map(function(s){ return s.trim(); }).filter(Boolean).join("-");
        }
        if(deger === "-") deger = "";
        KmData.hucreGuncelle(anahtar, alan, deger, function(basarili, err){
          if(!basarili) hataGoster("Güncellenemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
        });
      });
    });
  }catch(e){ hataGoster("Tablo çizilemedi: " + e.message); }
}

var kmAyarlarOnbellek = {};

// Bilgi şeridi (25.09.2026) — programdaki AD SOYAD/DÖNEM/PLAKA şeridi,
// excelAktar()'ın aynı bilgiyi yazdığı üst satırla BİREBİR kaynak
// (kmAyarlarOnbellek + o an görüntülenen ay) kullanır.
// DÖNEM etiketi (28.12.2026, Abdullah'ın tasarımı): üstte başlangıç – bitiş tarihi, altında tam genişlik çizgi, altında dönem adı.
function bilgiSeridiniGuncelle(dn){
  var ay = kmAyarlarOnbellek || {};
  dn = (dn && dn.bas) ? dn : kmDonem();
  document.getElementById("kmBilgiAdSoyad").textContent = ay.adSoyad || "-";
  document.getElementById("kmBilgiDonem").innerHTML = dn ? "<span class='km-dn-tar'>" + kmDonemAraligi(dn) + "</span><span class='km-dn-cz'></span><span class='km-dn-ad'>" + dn.ad.toLocaleUpperCase("tr-TR") + "</span>" : "-";
  document.getElementById("kmBilgiPlaka").textContent = ay.plaka || "-";
}

// excelAktar() (25.09.2026, TAM YENİDEN YAZILDI) — Abdullah'ın kendi elle
// biçimlendirdiği örnek dosyayla (06 HNC 135_Eylül 2026.xlsx) BİREBİR:
// A sütunu boş kenar payı, B'de başlayan AD SOYAD/DÖNEM/PLAKA bilgi
// kutusu (orta-kalın #505050 çerçeve + #EAF2FC zemin + 14pt kalın lacivert
// yazı), bej başlık satırı, ince #333 hücre ızgarası, özel gün satırlarında
// sarı zemin, ve en altta kırmızı kalın "TOPLAMLAR" satırı. TEK KAYNAK
// KURALI: bu renk/kenar değerleri km-style.css'teki .km-bilgi-serit /
// .km-veri-tablo / .km-toplamlar-serit ile AYNI tutulmalı — biri
// değişince diğeri de burada güncellenmeli.
// 27.12.2026: Excel dosyası artık excelOlustur() ile hazırlanır; İndir (excelAktar) ve Gönder (kmGonder) aynısını kullanır.
function excelAktar(){
  var x = excelOlustur();
  if(x) XLSX.writeFile(x.wb, x.dosyaAdi);
}
function excelOlustur(imzali){
  try{
    if(typeof XLSX === "undefined"){
      hataGoster("Excel kütüphanesi yüklenemedi, internet bağlantınızı kontrol edin.");
      return null;
    }
    var dnX = kmDonem();
    var kayitlar = KmData.donemKayitlari(dnX); // eski tarih üstte, yeni altta
    if(kayitlar.length === 0){
      alert("Bu dönemde hiç kayıt yok, aktarılacak veri bulunamadı.");
      return null;
    }
    var kayaliAyarlar = kmAyarlarOnbellek || {};
    var adSoyad = kayaliAyarlar.adSoyad || "";
    var plaka = kayaliAyarlar.plaka || "";
    var donemEtiket = dnX.ad;
    var donemHucre = kmDonemAraligi(dnX) + "\n" + dnX.ad.toLocaleUpperCase("tr-TR"); // ekrandaki gibi: tarih aralığı + dönem adı

    var basliklar = ["Tarih","Saat","Seyir Güzergahı","Ziyaret Edilen Yerler","Başlangıç KM","Bitiş KM","İş KM","Özel KM"];
    var toplamIsXl = 0, toplamOzelXl = 0;
    var veriSatirlari = kayitlar.map(function(k){
      var parca = k.anahtar.split("-");
      var d = new Date(parseInt(parca[0]), parseInt(parca[1])-1, parseInt(parca[2]));
      // İstenen format: "26.08.2026" (rakam) alt satırda "ÇARŞAMBA" (harf) —
      // hücre içinde iki satır (wrapText ile aşağıda etkinleştiriliyor).
      var tarihStr = ("0"+d.getDate()).slice(-2)+"."+("0"+(d.getMonth()+1)).slice(-2)+"."+d.getFullYear()+"\n"+GUNLER[d.getDay()].toLocaleUpperCase("tr-TR");
      // Saat: "09:00-18:00" gibi eski/aralıklı girişlerde başlangıç üstte,
      // bitiş altta iki satır olsun. Tek saat girilmişse tek satır kalır.
      var saatStr = k.saat || "";
      if(saatStr.indexOf("-") >= 0){
        var saatParca = saatStr.split("-");
        saatStr = saatParca[0].trim() + "\n" + saatParca[1].trim();
      }
      // İş KM / Özel KM — depolanmış değere güvenmek yerine HER ZAMAN
      // Excel'e aktarırken (Bitiş KM - Başlangıç KM) taze hesaplanır ve
      // günün kategorisine (İş/Özel) göre ilgili sütuna yazılır. Böylece
      // tablo satırı sonradan elle düzenlenmiş olsa bile Excel çıktısı
      // her zaman tutarlı kalır.
      var isKmDeger = "", ozelKmDeger = "";
      if(k.km!=null && k.bitisKm!=null){
        var fark = k.bitisKm - k.km;
        if(KmData.etkinKategori(k.anahtar, k) === "ozel") ozelKmDeger = fark;   // 27.12.2026: özel gün → ÖZEL
        else isKmDeger = fark; // varsayılan/"is" kategorisi
      }
      if(typeof isKmDeger === "number") toplamIsXl += isKmDeger;
      if(typeof ozelKmDeger === "number") toplamOzelXl += ozelKmDeger;
      return [tarihStr, saatStr, k.guzergah||"", k.ziyaretYerleri||"", k.km!=null?k.km:"", k.bitisKm!=null?k.bitisKm:"", isKmDeger, ozelKmDeger];
    });

    var n = veriSatirlari.length;
    // Satır haritası (0-indeksli): 0=boş kenar, 1=BİLGİ satırı, 2=boş ara,
    // 3=BAŞLIK satırı, 4..(4+n-1)=veri satırları, sonra 1 boş satır, sonra
    // TOPLAMLAR satırı — örnek dosyadaki 22 veri satırlı düzenle birebir.
    var R_BILGI = 1, R_BASLIK = 3, R_VERI0 = 4, R_TOPLAM = R_VERI0 + n + 1;

    var aoa = [];
    aoa[0] = [];
    aoa[R_BILGI] = ["", "AD SOYAD", adSoyad, "", "DÖNEM", donemHucre, "PLAKA", plaka, ""];
    aoa[2] = [];
    aoa[R_BASLIK] = [""].concat(basliklar);
    for(var i=0; i<n; i++){ aoa[R_VERI0+i] = [""].concat(veriSatirlari[i]); }
    aoa[R_TOPLAM] = [];
    aoa[R_TOPLAM][5] = "TOPLAMLAR";
    aoa[R_TOPLAM][7] = toplamIsXl;
    aoa[R_TOPLAM][8] = toplamOzelXl;

    var ws = XLSX.utils.aoa_to_sheet(aoa);
    // A boş kenar payı, B..I veri sütunları (örnek dosyayla birebir genişlik).
    ws["!cols"] = [{wch:1.7},{wch:20.8},{wch:10.9},{wch:15.7},{wch:12.8},{wch:12.6},{wch:11.7},{wch:10.6},{wch:11.4}];
    var satirYukseklikleri = [];
    satirYukseklikleri[R_BILGI] = {hpt:40}; // dönem hücresi iki satır (tarih aralığı + dönem adı)
    satirYukseklikleri[R_BASLIK] = {hpt:27};
    for(var ry=0; ry<n; ry++){ satirYukseklikleri[R_VERI0+ry] = {hpt:32}; }
    satirYukseklikleri[R_TOPLAM] = {hpt:19.5};
    // İMZA (Gönder › İmzamı ekle): TOPLAMLAR'ın 2 satır altında, sağda (G:I) çizgi + "İMZA"; imza resmi (excelImzaEkle)
    // bu çizginin üstüne oturur ve büyüklüğüne göre yukarıdaki satırların üzerine taşabilir (Abdullah, 27.12.2026).
    var R_IMZA = R_TOPLAM + 2;
    if(imzali){
      ws[XLSX.utils.encode_cell({r:R_IMZA, c:6})] = {t:"s", v:"İMZA"};
      satirYukseklikleri[R_IMZA] = {hpt:18};
    }
    ws["!rows"] = satirYukseklikleri;

    ws["!merges"] = [
      {s:{r:R_BILGI,c:7}, e:{r:R_BILGI,c:8}},   // PLAKA değeri (H:I)
      {s:{r:R_TOPLAM,c:5}, e:{r:R_TOPLAM,c:6}}   // "TOPLAMLAR" etiketi (F:G)
    ];

    // Programdaki tabloyla (km-style.css) BİREBİR aynı tonlar.
    var KENAR_ORTA = { style:"medium", color:{rgb:"505050"} };
    var KENAR_INCE = { style:"thin", color:{rgb:"333333"} };
    var SUTUN_ILK = 1, SUTUN_SON = 8; // B..I

    function hucreAyarla(r, c, style){ excelHucreAyarla(ws, r, c, style); } // → ortak-araclar.js

    // BİLGİ satırı — tüm hücreler medium top/bottom, medium sadece dış
    // kenarlarda (sol B, sağ I), aradaki hücreler ince ayraç. Hizalama,
    // örnek dosyadaki elle ayarlanmış düzenle birebir (etiket/değer
    // sütununa göre değişiyor, tek kalıba uymuyor).
    var BILGI_HIZA = {1:"right", 2:"left", 3:"center", 4:"right", 5:"center", 6:"center", 7:"left", 8:"center"};
    for(var ic=SUTUN_ILK; ic<=SUTUN_SON; ic++){
      hucreAyarla(R_BILGI, ic, {
        // 27.12.2026 (Abdullah: "Excel tablosunun bilgi satırı da lacivert olsun"): ekrandaki/PNG'deki şeritle aynı lacivert,
        // değerler beyaz; AD SOYAD / DÖNEM / PLAKA etiketleri daha küçük ve açık mavi.
        fill: {patternType:"solid", fgColor:{rgb:"073B70"}, bgColor:{rgb:"073B70"}},
        font: (ic === 1 || ic === 4 || ic === 6) ? {bold:true, sz:10, color:{rgb:"CFE0FF"}} : {bold:true, sz:(ic === 5 ? 12 : 14), color:{rgb:"FFFFFF"}},
        alignment: ic === 5 ? {horizontal:"center", vertical:"center", wrapText:true} : {horizontal:BILGI_HIZA[ic], vertical:"center"},
        border: {
          top:KENAR_ORTA, bottom:KENAR_ORTA,
          left:(ic===SUTUN_ILK?KENAR_ORTA:KENAR_INCE),
          right:(ic===SUTUN_SON?KENAR_ORTA:KENAR_INCE)
        }
      });
    }

    // BAŞLIK satırı — bej zemin, ince ızgara, sadece dış sol/sağ kenar medium.
    for(var hc=0; hc<basliklar.length; hc++){
      var col = SUTUN_ILK + hc;
      hucreAyarla(R_BASLIK, col, {
        fill: {patternType:"solid", fgColor:{rgb:"FAEEDA"}, bgColor:{rgb:"FAEEDA"}},
        font: {bold:true, color:{rgb:"003A70"}},
        alignment: {horizontal:"center", vertical:"center"},
        border: {
          top:KENAR_INCE, bottom:KENAR_INCE,
          left:(col===SUTUN_ILK?KENAR_ORTA:KENAR_INCE),
          right:(col===SUTUN_SON?KENAR_ORTA:KENAR_INCE)
        }
      });
    }

    // VERİ satırları — ince ızgara, sol/sağ dış kenar medium; özel gün
    // (hafta sonu/tatil/rapor/izin/bayram) satırları sarı zeminle vurgulu.
    for(var vr=0; vr<n; vr++){
      var ozelGunMuXl = ozelGunMuHesapla(kayitlar[vr]);
      for(var vc=0; vc<basliklar.length; vc++){
        var col2 = SUTUN_ILK + vc;
        var stil = {
          alignment: {horizontal:"center", vertical:"center", wrapText: (vc===0||vc===1)},
          border: {
            top:KENAR_INCE, bottom:KENAR_INCE,
            left:(col2===SUTUN_ILK?KENAR_ORTA:KENAR_INCE),
            right:(col2===SUTUN_SON?KENAR_ORTA:KENAR_INCE)
          }
        };
        if(ozelGunMuXl){
          stil.fill = {patternType:"solid", fgColor:{rgb:"FFFF00"}, bgColor:{rgb:"FFFF00"}};
        }
        hucreAyarla(R_VERI0+vr, col2, stil);
      }
    }

    // TOPLAMLAR satırı — "TOPLAMLAR" etiketi (F:G, sağa yaslı) + İş KM/
    // Özel KM toplamları (H, I), kalın kırmızı 14pt, alt kenar medium.
    hucreAyarla(R_TOPLAM, 5, { font:{bold:true, sz:14, color:{rgb:"FF0000"}}, alignment:{horizontal:"right"}, border:{bottom:KENAR_ORTA} });
    hucreAyarla(R_TOPLAM, 6, { font:{bold:true, sz:14, color:{rgb:"FF0000"}}, border:{bottom:KENAR_ORTA} });
    hucreAyarla(R_TOPLAM, 7, { font:{bold:true, sz:14, color:{rgb:"FF0000"}}, alignment:{horizontal:"center"}, border:{bottom:KENAR_ORTA} });
    hucreAyarla(R_TOPLAM, 8, { font:{bold:true, sz:14, color:{rgb:"FF0000"}}, alignment:{horizontal:"center"}, border:{bottom:KENAR_ORTA, right:KENAR_ORTA} });

    if(imzali){
      ws["!merges"].push({s:{r:R_IMZA,c:6}, e:{r:R_IMZA,c:8}});
      hucreAyarla(R_IMZA, 6, { font:{bold:true, sz:10, color:{rgb:"5A6676"}}, alignment:{horizontal:"center"}, border:{top:{style:"thin", color:{rgb:"333333"}}} });
      [7, 8].forEach(function(c){ hucreAyarla(R_IMZA, c, { border:{top:{style:"thin", color:{rgb:"333333"}}} }); });
      var ref = XLSX.utils.decode_range(ws["!ref"]); if(ref.e.r < R_IMZA){ ref.e.r = R_IMZA; ws["!ref"] = XLSX.utils.encode_range(ref); }
    }
    // İmza resmini konumlamak için satır yükseklikleri ve sütun genişlikleri (px).
    var satirPx = [], sutunPx = ws["!cols"].map(function(c){ return Math.round(c.wch * 7 + 5); });
    for(var sp = 0; sp <= R_IMZA; sp++) satirPx[sp] = Math.round(((satirYukseklikleri[sp] && satirYukseklikleri[sp].hpt) || 15) * 96 / 72);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "KM Takip");
    var dosyaAdi = ((plaka||"KM").replace(/\s/g,"_"))+"_"+donemEtiket.replace(/\s/g,"_")+".xlsx";
    return {wb: wb, dosyaAdi: dosyaAdi, donem: donemEtiket, plaka: plaka, isKm: toplamIsXl, ozelKm: toplamOzelXl, imza: imzali ? {satir: R_IMZA, satirPx: satirPx, sutunPx: sutunPx} : null};
  }catch(e){ hataGoster("Excel oluşturulamadı: " + e.message); return null; }
}

// ============================================================
// GÖNDER (27.12.2026, Abdullah: "Excel olarak indirebildiğim gibi Excel ya da PNG, WhatsApp ya da Mail ile
// gönderebileceğim bir gönder tuşu ve dosya türü seçebileceğim bir sistem"). Ortak Gönder penceresi (gonder-secim.js):
//   1 · NE GÖNDERİLSİN?  📊 Excel (.xlsx — İndir'deki dosyanın aynısı) · 🖼️ PNG Görsel (ekrandaki tablo)
//   2 · NEREDEN?         💬 WhatsApp · ✉️ Mail
// Dosya telefonun paylaş ekranıyla gider; Mail'de konu ve kısa mesaj dolu gelir.
// ============================================================
// ayOzel: henüz kaydedilmemiş imza ayarlarıyla görsel (KM BİLGİLERİ › Tam Boy Önizle).
function kmPngOlustur(bitti, imzali, ayOzel){
  var ay0 = ayOzel || kmAyarlarOnbellek || {};
  if(imzali && ay0.imza && !kmPngOlustur._imza){
    imzaCevir(ay0.imza, ay0.imzaAci, function(u, w, h){ kmPngOlustur._imza = {u: u, w: w, h: h}; kmPngOlustur(function(b){ kmPngOlustur._imza = null; bitti(b); }, true, ayOzel); });
    return;
  }
  html2canvasYukle(function(){
    if(typeof html2canvas === "undefined"){ hataGoster("Görsel aracı yüklenemedi, internet bağlantınızı kontrol edin."); bitti(null); return; }
    // Ekrandaki bilgi şeridi + tablo + toplamlar, tam genişlikte (yatay kaydırma olmadan) ekran dışında kopyalanır.
    var kap = document.createElement("div");
    kap.style.cssText = "position:fixed;left:-12000px;top:0;width:820px;background:#fff;padding:14px;box-sizing:border-box;";
    ["kmBilgiSerit"].forEach(function(id){ kap.appendChild(document.getElementById(id).cloneNode(true)); });
    var tk = document.querySelector(".data-table-container").cloneNode(true);
    tk.style.overflow = "visible"; tk.style.maxHeight = "none";
    kap.appendChild(tk);
    kap.appendChild(document.querySelector(".km-toplamlar-serit").cloneNode(true));
    if(imzali && kmPngOlustur._imza) kap.appendChild(imzaBloguOlustur(kmPngOlustur._imza.u, ay0, kmPngOlustur._imza.w, kmPngOlustur._imza.h));
    Array.prototype.forEach.call(kap.querySelectorAll("[contenteditable]"), function(e){ e.removeAttribute("contenteditable"); });
    Array.prototype.forEach.call(kap.querySelectorAll(".km-bilgi-ed"), function(e){ e.parentNode.removeChild(e); });   // ✎ görselde yok
    Array.prototype.forEach.call(kap.querySelectorAll("[id]"), function(e){ e.removeAttribute("id"); });
    // html2canvas büyük harfe çevirirken Türkçe "i"yi "I" yapıyor (TARIH, BITIŞ) → başlıklar Türkçe kuralla önceden çevrilir.
    Array.prototype.forEach.call(kap.querySelectorAll("th, .km-bilgi-etiket"), function(e){
      e.textContent = e.textContent.toLocaleUpperCase("tr-TR"); e.style.setProperty("text-transform", "none", "important");
    });
    document.body.appendChild(kap);
    html2canvas(kap, {scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false}).then(function(c){
      kap.parentNode.removeChild(kap);
      c.toBlob(function(b){ bitti(b); }, "image/png");
    }).catch(function(e){
      if(kap.parentNode) kap.parentNode.removeChild(kap);
      hataGoster("Görsel oluşturulamadı: " + (e && e.message ? e.message : e)); bitti(null);
    });
  });
}
// ============================================================
// İMZA (27.12.2026, Abdullah: "Belgeleri İstanbul merkeze göndermem gerekiyor, ıslak imzalı olmalı …
// istediğim zaman Gönder tuşundan sonra Excel sayfasına veya PNG görsele imzamı eklemeliyim").
// İmza fotoğrafı telefonda işlenir: beyaz/açık zemin şeffaf olur, imzanın çevresi kırpılır, en fazla 600 px.
// Kayıt yeri yalnız veritabanı (kmTakipAyarlari/imza) — depo herkese açık, imza dosyası depoya konmaz.
// ============================================================
// Kayıtlı alanlar: imza (zemini silinmiş, döndürülmemiş PNG), imzaAci (derece, + saat yönünün tersi), imzaBoyut (%, 50–250).
var IMZA_TABAN_PX = 130;   // %100'de, 820 px genişlikteki görselde imzanın yüksekliği
function imzaHazirla(dosya, bitti){
  var url = URL.createObjectURL(dosya), img = new Image();
  img.onload = function(){
    URL.revokeObjectURL(url);
    try{
      var o = Math.min(1, 1400 / Math.max(img.width, img.height));
      var w = Math.max(1, Math.round(img.width * o)), h = Math.max(1, Math.round(img.height * o));
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d"); x.drawImage(img, 0, 0, w, h);
      var v = x.getImageData(0, 0, w, h), p = v.data;
      var minX = w, minY = h, maxX = -1, maxY = -1, sn = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      for(var i = 0; i < p.length; i += 4){
        var L = 0.299 * p[i] + 0.587 * p[i+1] + 0.114 * p[i+2];
        var a = L >= 215 ? 0 : (L <= 140 ? 255 : Math.round((215 - L) / 75 * 255));
        p[i+3] = Math.min(p[i+3], a);
        if(p[i+3] > 40){
          var n = i / 4, px = n % w, py = (n - px) / w;
          if(px < minX) minX = px; if(px > maxX) maxX = px; if(py < minY) minY = py; if(py > maxY) maxY = py;
          sn++; sx += px; sy += py; sxx += px * px; syy += py * py; sxy += px * py;
        }
      }
      if(maxX < 0){ bitti(null); return; }
      // Otomatik düzeltme: imzanın ana ekseni (mürekkep noktalarının yönü) yatay olacak açı.
      var mx = sx / sn, my = sy / sn, cxx = sxx / sn - mx * mx, cyy = syy / sn - my * my, cxy = sxy / sn - mx * my;
      var aci = Math.round(0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI);
      x.putImageData(v, 0, 0);
      var pay = 6; minX = Math.max(0, minX - pay); minY = Math.max(0, minY - pay); maxX = Math.min(w - 1, maxX + pay); maxY = Math.min(h - 1, maxY + pay);
      var kw = maxX - minX + 1, kh = maxY - minY + 1, k = Math.min(1, 600 / Math.max(kw, kh));
      var c2 = document.createElement("canvas"); c2.width = Math.round(kw * k); c2.height = Math.round(kh * k);
      c2.getContext("2d").drawImage(c, minX, minY, kw, kh, 0, 0, c2.width, c2.height);
      bitti(c2.toDataURL("image/png"), aci);
    }catch(e){ bitti(null); }
  };
  img.onerror = function(){ URL.revokeObjectURL(url); bitti(null); };
  img.src = url;
}
// Kayıtlı imzayı verilen açıyla döndürür, boş kenarları kırpar → PNG data URL (aynı imza+açı için önbellekten).
var imzaCevirOnbellek = {};
function imzaCevir(dataUrl, aci, bitti){
  aci = Math.round(aci || 0);
  var anahtar = aci + "|" + dataUrl.length + "|" + dataUrl.slice(-40);
  var ob = imzaCevirOnbellek[anahtar]; if(ob){ bitti(ob.u, ob.w, ob.h); return; }
  var img = new Image();
  img.onload = function(){
    var r = -aci * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
    var W = Math.ceil(img.width * cs + img.height * sn), H = Math.ceil(img.width * sn + img.height * cs);
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"); x.translate(W / 2, H / 2); x.rotate(r); x.drawImage(img, -img.width / 2, -img.height / 2);
    var p = x.getImageData(0, 0, W, H).data, minX = W, minY = H, maxX = -1, maxY = -1;
    for(var i = 3; i < p.length; i += 4){ if(p[i] > 30){ var n = (i - 3) / 4, px = n % W, py = (n - px) / W; if(px < minX) minX = px; if(px > maxX) maxX = px; if(py < minY) minY = py; if(py > maxY) maxY = py; } }
    if(maxX < 0){ bitti(dataUrl, img.width, img.height); return; }
    var c2 = document.createElement("canvas"); c2.width = maxX - minX + 1; c2.height = maxY - minY + 1;
    c2.getContext("2d").drawImage(c, minX, minY, c2.width, c2.height, 0, 0, c2.width, c2.height);
    var u = c2.toDataURL("image/png"); imzaCevirOnbellek[anahtar] = {u: u, w: c2.width, h: c2.height}; bitti(u, c2.width, c2.height);
  };
  img.onerror = function(){ bitti(dataUrl, 1, 1); };
  img.src = dataUrl;
}
function imzaBoyu(ay){ var b = Number(ay && ay.imzaBoyut) || 100; return Math.round(IMZA_TABAN_PX * Math.max(50, Math.min(250, b)) / 100); }
// PNG görselin altına: sağda çizgi + "İMZA"; imza çizginin üstüne oturur, büyükse tablonun son satırlarının üzerine taşar.
function imzaBloguOlustur(url, ay, w, h){
  // İmza, İMZA çizgisinin ortasına hizalanır; genişse sağ kenardan taşmasın diye sola kayar (görsel 820 px, çizgi ortası sağdan 145 px).
  // imzaX / imzaY (27.12.2026, Abdullah: "İmzayı sağa sola yukarı aşağı taşıyabilmeliyim"): 820 px'lik görsele göre px; + sağ / + aşağı.
  var yuk = imzaBoyu(ay), gen = Math.round(yuk * (w || 1) / (h || 1)), sag = Math.max(4, Math.round(145 - gen / 2));
  var X = Number(ay && ay.imzaX) || 0, Y = Number(ay && ay.imzaY) || 0;
  var b = document.createElement("div"); b.className = "km-imza-blok";
  b.innerHTML = "<div class='km-imza-et'>İMZA</div><img class='km-imza-img' alt='' src='" + url + "' style='height:" + yuk + "px;width:" + gen + "px;right:" + (sag - X) + "px;bottom:" + (26 - Y) + "px'>";
  return b;
}
// Excel'e imza resmi: xlsx-js-style resim yazamadığı için hazır .xlsx (zip) dosyasına çizim katmanı eklenir.
var jszipYukleniyor = false, jszipBekleyen = [];
function jszipYukle(hazir){
  if(typeof JSZip !== "undefined"){ hazir(); return; }
  jszipBekleyen.push(hazir); if(jszipYukleniyor) return; jszipYukleniyor = true;
  var s = document.createElement("script"); s.crossOrigin = "anonymous";
  s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
  s.onload = s.onerror = function(){ jszipYukleniyor = false; var l = jszipBekleyen; jszipBekleyen = []; l.forEach(function(f){ f(); }); };
  document.head.appendChild(s);
}
function excelImzaEkle(dizi, ay, yer, bitti){
  jszipYukle(function(){
    if(typeof JSZip === "undefined"){ hataGoster("İmza eklenemedi: kütüphane yüklenemedi, internet bağlantınızı kontrol edin."); bitti(null); return; }
    imzaCevir(ay.imza, ay.imzaAci, function(imzaUrl){
    var img = new Image();
    img.onload = function(){
      // Excel'deki tablo ≈ 760 px (PNG 820 px) → aynı oranda. İmza "İMZA" çizgisine oturur (5 px taşar), G:I ortasına hizalanır.
      var EMU = 9525, ph = Math.round(imzaBoyu(ay) * 0.93), pw = Math.round(img.width * ph / img.height);
      var sp = yer.sutunPx, rp = yer.satirPx, i;
      var gx = 0; for(i = 0; i < 6; i++) gx += sp[i];
      var tum = 0; for(i = 0; i < sp.length; i++) tum += sp[i];
      var orta = gx + (sp[6] + sp[7] + sp[8]) / 2, sol = Math.max(0, Math.min(Math.round(orta - pw / 2), tum - pw - 4));   // I sütununun sağından taşmasın
      var ust = 0; for(i = 0; i < yer.satir; i++) ust += rp[i];
      ust = Math.max(0, ust + 5 - ph + Math.round((Number(ay.imzaY) || 0) * 0.93));
      sol = Math.max(0, Math.min(sol + Math.round((Number(ay.imzaX) || 0) * 0.93), tum - pw));
      var col = 0; while(col < sp.length - 1 && sol >= sp[col]){ sol -= sp[col]; col++; }
      var row = 0; while(row < yer.satir && ust >= rp[row]){ ust -= rp[row]; row++; }
      var b64 = imzaUrl.split(",")[1];
      var satir = row, solPay = sol, ustPay = ust;
      JSZip.loadAsync(dizi).then(function(z){
        var sayfa = "xl/worksheets/sheet1.xml", rels = "xl/worksheets/_rels/sheet1.xml.rels";
        return Promise.all([z.file(sayfa).async("string"), z.file(rels) ? z.file(rels).async("string") : Promise.resolve(null), z.file("[Content_Types].xml").async("string")]).then(function(r){
          var xml = r[0], rx = r[1], ct = r[2];
          z.file("xl/media/kmimza.png", b64, {base64: true});
          z.file("xl/drawings/drawing1.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            + '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            + '<xdr:oneCellAnchor><xdr:from><xdr:col>' + col + '</xdr:col><xdr:colOff>' + (solPay * EMU) + '</xdr:colOff><xdr:row>' + satir + '</xdr:row><xdr:rowOff>' + (ustPay * EMU) + '</xdr:rowOff></xdr:from>'
            + '<xdr:ext cx="' + (pw * EMU) + '" cy="' + (ph * EMU) + '"/>'
            + '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="İmza"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>'
            + '<xdr:blipFill><a:blip r:embed="rIdImza1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'
            + '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + (pw * EMU) + '" cy="' + (ph * EMU) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>'
            + '<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>');
          z.file("xl/drawings/_rels/drawing1.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImza1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/kmimza.png"/></Relationships>');
          var rel = '<Relationship Id="rIdImzaCizim" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>';
          z.file(rels, rx ? rx.replace("</Relationships>", rel + "</Relationships>")
            : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rel + '</Relationships>');
          if(xml.indexOf('xmlns:r=') === -1) xml = xml.replace("<worksheet ", '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
          var cizim = '<drawing r:id="rIdImzaCizim"/>';
          var sonra = xml.search(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[\s>\/]/);
          xml = sonra === -1 ? xml.replace("</worksheet>", cizim + "</worksheet>") : xml.slice(0, sonra) + cizim + xml.slice(sonra);
          z.file(sayfa, xml);
          if(!/Extension="png"/i.test(ct)) ct = ct.replace("<Default ", '<Default Extension="png" ContentType="image/png"/><Default ');
          ct = ct.replace("</Types>", '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
          z.file("[Content_Types].xml", ct);
          return z.generateAsync({type: "uint8array", compression: "DEFLATE"});
        });
      }).then(function(d){ bitti(d); }).catch(function(e){ hataGoster("İmza eklenemedi: " + (e && e.message ? e.message : e)); bitti(null); });
    };
    img.onerror = function(){ hataGoster("İmza resmi okunamadı."); bitti(null); };
    img.src = imzaUrl;
    });
  });
}

// KM BİLGİLERİ (27.12.2026, Abdullah: "kullanıcı ve plaka değiştirilebilir olmalı"): Ad Soyad / Plaka düzenleme penceresi.
// Kayıt: kmTakipAyarlari (tüm aylar için tek değer) — tablo, Excel, PNG ve Mail mesajı bunu kullanır.
function kmBilgiDuzenle(sec){
  sec = (sec && sec.imzaIcin) ? sec : {};
  var ay = kmAyarlarOnbellek || {};
  var esc = function(t){ return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); };
  var d = document.createElement("div"); d.className = "km-dz-dim";
  d.innerHTML = "<div class='km-dz' role='dialog' aria-modal='true' aria-label='KM bilgileri'>"
    + "<div class='km-dz-bas'><span>✎ KM BİLGİLERİ</span><button type='button' class='km-dz-x' data-dz-kapat aria-label='Kapat'>✕</button></div>"
    + "<label class='km-dz-et' for='kmDzAd'>AD SOYAD</label><input id='kmDzAd' class='km-dz-in' maxlength='60' autocomplete='off' value='" + esc(ay.adSoyad || "") + "'>"
    + "<label class='km-dz-et' for='kmDzPl'>PLAKA</label><input id='kmDzPl' class='km-dz-in km-dz-in--pl' maxlength='16' autocomplete='off' autocapitalize='characters' value='" + esc(ay.plaka || "") + "'>"
    + "<div class='km-dz-et'>İMZA</div>"
    + "<div class='km-dz-imza' id='kmDzImza'></div>"
    + "<div class='km-dz-ayar' id='kmDzAyar'>"
    +   "<div class='km-dz-ay-sat'><b>DÜZLEŞTİR</b><button type='button' data-aci='-1' aria-label='Sola çevir'>↺</button><input type='range' id='kmDzAci' min='-90' max='90' step='1'><button type='button' data-aci='1' aria-label='Sağa çevir'>↻</button><em id='kmDzAciY'></em></div>"
    +   "<div class='km-dz-ay-sat'><b>BÜYÜKLÜK</b><button type='button' data-boy='-10' aria-label='Küçült'>−</button><input type='range' id='kmDzBoy' min='50' max='250' step='5'><button type='button' data-boy='10' aria-label='Büyüt'>+</button><em id='kmDzBoyY'></em></div>"
    +   "<div class='km-dz-ay-sat km-dz-ay-sat--konum'><b>KONUM</b><button type='button' data-kx='-10' aria-label='Sola'>◀</button><button type='button' data-ky='-10' aria-label='Yukarı'>▲</button><button type='button' data-ky='10' aria-label='Aşağı'>▼</button><button type='button' data-kx='10' aria-label='Sağa'>▶</button><button type='button' id='kmDzKonumSifir' class='km-dz-sifir'>Ortala</button></div>"
    +   "<div class='km-dz-ay-ipucu'>İmzayı önizlemede parmağınızla da sürükleyebilirsiniz.</div>"
    +   "<button type='button' class='km-dz-tamboy' id='kmDzTamBoy'>👁 Tam Boy Önizle<small>Gönderilecek sayfanın imzalı hâli</small></button>"
    + "</div>"
    + "<div class='km-dz-imza-tus'><button type='button' id='kmDzImzaYukle'>📷 İmza Yükle</button><button type='button' id='kmDzImzaOto'>✨ Otomatik Düzle</button><button type='button' id='kmDzImzaSil'>🗑 Sil</button></div>"
    + "<input type='file' id='kmDzImzaDosya' accept='image/*' hidden>"
    + "<div class='km-dz-not'>Değişiklik tüm aylara (tablo, Excel, PNG) yansır. Dönem, üstteki ay seçiminden gelir. İmza, Gönder'de “İmzamı ekle” seçilince eklenir; beyaz zemin kendiliğinden silinir. Büyük imza tablonun son satırlarının üzerine taşabilir.</div>"
    + "<div class='km-dz-tus'><button type='button' class='km-dz-vaz' data-dz-kapat>Vazgeç</button><button type='button' class='km-dz-kay' id='kmDzKaydet'>✓ Kaydet</button></div>"
    + "</div>";
  document.body.appendChild(d);
  function kapat(){ if(d.parentNode) d.parentNode.removeChild(d); }
  d.addEventListener("click", function(ev){ if(ev.target === d || (ev.target.closest && ev.target.closest("[data-dz-kapat]"))) kapat(); });
  var adEl = d.querySelector("#kmDzAd"), plEl = d.querySelector("#kmDzPl");
  if(sec.imzaIcin){
    // Gönder'den "İmzamı ekle"ye dokunarak gelindi: İMZA bölümü görünür ve vurgulu.
    setTimeout(function(){ var ik = d.querySelector("#kmDzImza"); try{ ik.scrollIntoView({block: "center"}); }catch(e){} ik.classList.add("km-dz-imza--vurgu"); }, 60);
  }
  // İMZA: yeni seçilen imza, düzleştirme açısı ve büyüklük yalnız Kaydet'e basınca yazılır.
  // Önizleme: küçük tablo örneğinin altındaki İMZA çizgisinin üstünde, gerçek orandaki imza.
  var imza = ay.imza || "", imzaAci = Number(ay.imzaAci) || 0, imzaBoyut = Number(ay.imzaBoyut) || 100, otoAci = imzaAci, imzaDegisti = false;
  var imzaX = Number(ay.imzaX) || 0, imzaY = Number(ay.imzaY) || 0;
  function konumSinirla(){ imzaX = Math.max(-650, Math.min(150, Math.round(imzaX))); imzaY = Math.max(-700, Math.min(40, Math.round(imzaY))); }
  var aciEl = d.querySelector("#kmDzAci"), boyEl = d.querySelector("#kmDzBoy");
  function imzaCiz(){
    var k = d.querySelector("#kmDzImza");
    aciEl.value = imzaAci; boyEl.value = imzaBoyut;
    d.querySelector("#kmDzAciY").textContent = (imzaAci > 0 ? "+" : "") + imzaAci + "°";
    d.querySelector("#kmDzBoyY").textContent = "%" + imzaBoyut;
    d.querySelector("#kmDzAyar").style.display = imza ? "" : "none";
    d.querySelector("#kmDzTamBoy").style.display = imza ? "" : "none";
    d.querySelector("#kmDzImzaOto").disabled = !imza; d.querySelector("#kmDzImzaSil").disabled = !imza;
    if(!imza){ k.className = "km-dz-imza"; k.innerHTML = "<span>İmza yüklü değil — 📷 İmza Yükle'ye dokunup imzanızın fotoğrafını seçin.</span>"; return; }
    imzaCevir(imza, imzaAci, function(u, w, h){
      k.className = "km-dz-imza km-dz-imza--onizle";
      var olcek = (k.clientWidth || 330) / 820;
      // 28.12.2026 (Abdullah: "imzayı tekrar tekrar düzenleyebilmeliyim"): imza yukarı (KM satırlarının üstüne) taşındığında
      // küçük örneğin dışında kalıp görünmüyor, tutulamıyordu → örnek tablo, imzanın en üst noktasını içine alacak kadar uzar.
      var satSay = 6;
      var sat = ""; for(var i = 0; i < satSay; i++) sat += "<i></i>";
      // PNG'deki konumun küçültülmüşü: çizgi ortası sağdan 145 px, imza çizgiden 4 px yukarıda; X/Y kaydırması aynı oranda.
      var yuk = IMZA_TABAN_PX * imzaBoyut / 100, gen = yuk * (w || 1) / (h || 1), sag = Math.max(4, 145 - gen / 2);
      k.innerHTML = "<div class='km-dz-ornek'>" + sat + "<u>TOPLAMLAR — İş KM · Özel KM</u></div><div class='km-dz-cizgi'>İMZA</div>"
        + "<img alt='İmza' draggable='false' src='" + u + "' style='height:" + Math.round(yuk * olcek) + "px;width:" + Math.round(gen * olcek) + "px;right:" + Math.round((sag - imzaX) * olcek) + "px;bottom:" + Math.round(13 - imzaY * olcek) + "px'>";
      k._olcek = olcek;
      var im = k.querySelector("img"), tepe = im ? im.offsetTop : 0;
      var orn = k.querySelector(".km-dz-ornek");
      for(var j = 0; im && tepe < 4 && j < 80; j++){ orn.insertAdjacentHTML("afterbegin", "<i></i>"); tepe = im.offsetTop; }
    });
  }
  imzaCiz();
  var dosyaEl = d.querySelector("#kmDzImzaDosya");
  d.querySelector("#kmDzImzaYukle").onclick = function(){ dosyaEl.value = ""; dosyaEl.click(); };
  dosyaEl.onchange = function(){
    var f = dosyaEl.files && dosyaEl.files[0]; if(!f) return;
    imzaHazirla(f, function(url, aci){ if(!url){ hataGoster("Fotoğrafta imza bulunamadı — beyaz kâğıda koyu renkle atılmış imzanın fotoğrafını seçin."); return; }
      imza = url; imzaAci = otoAci = Math.max(-90, Math.min(90, aci || 0)); imzaDegisti = true; imzaCiz(); });
  };
  d.querySelector("#kmDzImzaOto").onclick = function(){
    // Otomatik: imzanın ana yönü yatay olacak açı (fotoğraf yüklenirken hesaplanan).
    imzaAci = otoAci; imzaDegisti = true; imzaCiz();
  };
  d.querySelector("#kmDzImzaSil").onclick = function(){ imza = ""; imzaDegisti = true; imzaCiz(); };
  Array.prototype.forEach.call(d.querySelectorAll("[data-kx],[data-ky]"), function(b){ b.onclick = function(){
    imzaX += Number(b.getAttribute("data-kx") || 0); imzaY += Number(b.getAttribute("data-ky") || 0); konumSinirla(); imzaDegisti = true; imzaCiz(); }; });
  // TAM BOY ÖNİZLE (27.12.2026, Abdullah: "imzayı ayarladıktan sonra sayfayı tam boy görmeliyim"): kaydetmeden, o anki
  // açı / büyüklük / konumla gönderilecek PNG'nin aynısı ayrı pencerede; parmakla büyütülüp kaydırılabilir.
  d.querySelector("#kmDzTamBoy").onclick = function(){
    if(!imza) return;
    var btn = this; btn.disabled = true;
    var ayO = {adSoyad: ay.adSoyad, plaka: ay.plaka, imza: imza, imzaAci: imzaAci, imzaBoyut: imzaBoyut, imzaX: imzaX, imzaY: imzaY};
    if(typeof bilgiGoster === "function") bilgiGoster("⏳ Önizleme hazırlanıyor…");
    kmPngOlustur(function(b){
      btn.disabled = false; if(!b) return;
      var url = URL.createObjectURL(b);
      var p = document.createElement("div"); p.className = "km-ob-dim";
      p.innerHTML = "<div class='km-ob' role='dialog' aria-modal='true' aria-label='Tam boy önizleme'>"
        + "<div class='km-dz-bas'><span>👁 ÖNİZLEME</span><button type='button' class='km-dz-x' data-ob-kapat aria-label='Kapat'>✕</button></div>"
        + "<div class='km-ob-gov'><img alt='Sayfa önizlemesi' src='" + url + "'></div>"
        + "<div class='km-ob-not'>Parmaklarınızla büyütüp kaydırabilirsiniz. Değiştirmek için kapatın, ayarlayın, yeniden önizleyin.</div>"
        + "<button type='button' class='km-ob-tamam' data-ob-kapat>Tamam</button></div>";
      document.body.appendChild(p);
      p.addEventListener("click", function(ev){ if(ev.target === p || (ev.target.closest && ev.target.closest("[data-ob-kapat]"))){ p.parentNode.removeChild(p); URL.revokeObjectURL(url); } });
    }, true, ayO);
  };
  d.querySelector("#kmDzKonumSifir").onclick = function(){ imzaX = 0; imzaY = 0; imzaDegisti = true; imzaCiz(); };
  // Önizlemede sürükleme: parmak/fare hareketi, önizleme ölçeğine bölünerek X/Y'ye eklenir.
  (function(){
    var k = d.querySelector("#kmDzImza"), sur = null;
    k.addEventListener("pointerdown", function(ev){ if(!imza) return; sur = {x: ev.clientX, y: ev.clientY, X: imzaX, Y: imzaY}; try{ k.setPointerCapture(ev.pointerId); }catch(e){} ev.preventDefault(); });
    k.addEventListener("pointermove", function(ev){
      if(!sur) return; var o = k._olcek || 0.4;
      imzaX = sur.X + (ev.clientX - sur.x) / o; imzaY = sur.Y + (ev.clientY - sur.y) / o; konumSinirla();
      var im = k.querySelector("img"); if(im){ im.style.transform = "translate(" + Math.round((imzaX - sur.X) * o) + "px," + Math.round((imzaY - sur.Y) * o) + "px)"; }
    });
    function birak(){ if(!sur) return; var degisti = imzaX !== sur.X || imzaY !== sur.Y; sur = null; if(degisti){ imzaDegisti = true; imzaCiz(); } }
    k.addEventListener("pointerup", birak); k.addEventListener("pointercancel", birak);
  })();
  aciEl.oninput = function(){ imzaAci = Number(aciEl.value); imzaDegisti = true; imzaCiz(); };
  boyEl.oninput = function(){ imzaBoyut = Number(boyEl.value); imzaDegisti = true; imzaCiz(); };
  Array.prototype.forEach.call(d.querySelectorAll("[data-aci]"), function(b){ b.onclick = function(){ imzaAci = Math.max(-90, Math.min(90, imzaAci + Number(b.getAttribute("data-aci")))); imzaDegisti = true; imzaCiz(); }; });
  Array.prototype.forEach.call(d.querySelectorAll("[data-boy]"), function(b){ b.onclick = function(){ imzaBoyut = Math.max(50, Math.min(250, imzaBoyut + Number(b.getAttribute("data-boy")))); imzaDegisti = true; imzaCiz(); }; });
  d.querySelector("#kmDzKaydet").onclick = function(){
    var ad = adEl.value.replace(/\s+/g, " ").trim(), pl = plEl.value.toLocaleUpperCase("tr-TR").replace(/\s+/g, " ").trim();
    if(!ad || !pl){ hataGoster("Ad Soyad ve Plaka boş bırakılamaz."); return; }
    var btn = this; btn.disabled = true; btn.textContent = "Kaydediliyor…";
    KmData.ayarlarKaydet(ad, pl, function(ok, err){
      if(!ok){ btn.disabled = false; btn.textContent = "✓ Kaydet"; hataGoster("Kaydedilemedi: " + (err && err.message ? err.message : "izin yok")); return; }
      function bitir(){
        kmAyarlarOnbellek = {adSoyad: ad, plaka: pl, imza: imza || "", imzaAci: imzaAci, imzaBoyut: imzaBoyut, imzaX: imzaX, imzaY: imzaY};
        bilgiSeridiniGuncelle(kmDonem());
        kapat();
        if(sec.imzaIcin && imza && !sec.menudan){ try{ localStorage.setItem("weiconv2_km_gonder_imza", "1"); }catch(e){} kmGonder({belge: sec.belge}); }
      }
      if(!imzaDegisti){ bitir(); return; }
      KmData.imzaKaydet(imza || null, imza ? {imzaAci: imzaAci, imzaBoyut: imzaBoyut, imzaX: imzaX, imzaY: imzaY} : null, function(ok2, err2){
        if(!ok2){ btn.disabled = false; btn.textContent = "✓ Kaydet"; hataGoster("İmza kaydedilemedi: " + (err2 && err2.message ? err2.message : "izin yok")); return; }
        bitir();
      });
    });
  };
}

function kmGonder(secOn){
  if(typeof GonderSecim === "undefined"){ hataGoster("Gönder penceresi yüklenemedi."); return; }
  var dnG = kmDonem();
  if(!KmData.donemKayitlari(dnG).length){ alert("Bu dönemde hiç kayıt yok, gönderilecek veri bulunamadı."); return; }
  GonderSecim.ac({
    kopyalaYok: true,
    sonAnahtar: "weiconv2_km_gonder_son_belge",
    belgeler: [
      {k: "excel", ikon: "📊", ad: "Excel", alt: ".xlsx dosyası"},
      {k: "png", izin: "pngGonder", ikon: "🖼️", ad: "PNG Görsel", alt: "tablonun resmi"}
    ],
    ekSecim: {ad: "✍️ İmzamı ekle", alt: "İmzanız tablonun altına, İMZA çizgisinin üstüne eklenir", anahtar: "weiconv2_km_gonder_imza",
      pasif: !(kmAyarlarOnbellek && kmAyarlarOnbellek.imza), pasifAlt: "İmza yüklü değil — imzanızı yüklemek için dokunun ›",
      // İmza yoksa: KM BİLGİLERİ İMZA bölümünde açılır; imza kaydedilince Gönder "İmzamı ekle" seçili olarak yeniden açılır.
      pasifTikla: function(b){ kmBilgiDuzenle({imzaIcin: true, belge: b}); },
      // İmza varken de "✎ Düzenle" (28.12.2026, Abdullah: "imzayı her seferinde yeniden düzenlemek istiyorum") — aynı İMZA bölümü açılır,
      // kaydedince Gönder aynı seçimle geri gelir.
      duzenle: function(b){ kmBilgiDuzenle({imzaIcin: true, belge: b}); }},
    belgeVarsayilan: (secOn && secOn.belge) || "",
    notlar: {
      "": "Dosya türünü seç, sonra WhatsApp ya da Mail'e dokun.",
      excel: "Excel'e Aktar'daki dosyanın aynısı, telefonun paylaş ekranıyla gönderilir.",
      png: "Ekrandaki tablonun resmi (bilgi şeridi + kayıtlar + toplamlar), paylaş ekranıyla gönderilir."
    },
    uygula: function(secim){
      var ay = kmAyarlarOnbellek || {}, donem = dnG.ad + " dönemi (" + kmDonemAraligi(dnG) + ")", plaka = ay.plaka || "";
      var mail = secim.kanal === "mail";
      var konu = "KM Takip — " + donem + (plaka ? " — " + plaka : "");
      var isT = 0, ozT = 0;
      KmData.donemKayitlari(dnG).forEach(function(k){
        if(k.km != null && k.bitisKm != null){ var f = k.bitisKm - k.km; if(KmData.etkinKategori(k.anahtar, k) === "ozel") ozT += f; else isT += f; }
      });
      var metin = mail ? (donem + " KM kayıtları ektedir.\nİş KM: " + isT + " · Özel KM: " + ozT + (ay.adSoyad ? "\n\n" + ay.adSoyad : "")) : "";
      var ad = ((plaka || "KM").replace(/\s/g, "_")) + "_" + dnG.ad.replace(/\s/g, "_");
      var imzali = !!(secim.ekSecim && ay.imza);
      if(secim.belge === "excel"){
        var x = excelOlustur(imzali); if(!x) return;
        var dizi = XLSX.write(x.wb, {bookType: "xlsx", type: "array"});
        var XL_TUR = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        var paylas = function(d2){ GonderSecim.dosyaPaylas(new Blob([d2], {type: XL_TUR}), x.dosyaAdi, XL_TUR, mail ? konu : "", metin, null, {kanal: secim.kanal}); };
        if(!imzali){ paylas(dizi); return; }
        if(typeof bilgiGoster === "function") bilgiGoster("⏳ İmzalı Excel hazırlanıyor…");
        excelImzaEkle(dizi, ay, x.imza, function(d3){ if(d3) paylas(d3); });
      } else {
        if(typeof bilgiGoster === "function") bilgiGoster("⏳ Tablo görseli hazırlanıyor…");
        kmPngOlustur(function(b){
          if(b) GonderSecim.dosyaPaylas(b, ad + ".png", "image/png", mail ? konu : "", metin, null, {kanal: secim.kanal});
        }, imzali);
      }
    }
  });
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  document.getElementById("btnExcel").onclick = excelAktar;
  document.getElementById("btnKmGonder").onclick = function(){ kmGonder(); };
  Array.prototype.forEach.call(document.querySelectorAll("[data-km-duzen]"), function(b){ b.onclick = kmBilgiDuzenle; });
  document.getElementById("btnKmTabloKaydet").onclick = function(){
    // Tablodaki hücreler zaten yazarken (blur olunca) otomatik kaydediyor —
    // bu tuş, o an düzenlemede olan (henüz blur olmamış) bir hücre varsa
    // onu zorla kaydettirip kullanıcıya açık bir onay gösteriyor.
    var btn = this;
    if(document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute("contenteditable")){
      document.activeElement.blur();
    }
    setTimeout(function(){
      var eskiMetin = btn.textContent;
      btn.textContent = "✓ Kaydedildi";
      btn.disabled = true;
      setTimeout(function(){ btn.textContent = eskiMetin; btn.disabled = false; }, 1500);
    }, 150);
  };
  document.getElementById("kmAySecici").onclick = kmDonemSecPenceresi;

  KmData.ayarlarOku(function(ayarlar){
    kmAyarlarOnbellek = ayarlar || {};
    // Ayarlar Firebase'den ASENKRON geldiği için ilk çizimde AD SOYAD/
    // PLAKA boş görünebilir — geldiği an şeridi yeniden doldur.
    aySeciciyiDoldur();
    tabloyuCiz(); // merkeze gönderilmiş ayın kilidi ayarlar gelince uygulansın
  });

  aySeciciyiDoldur();
  tabloyuCiz();
  KmData.degistiginde(function(){
    aySeciciyiDoldur();
    tabloyuCiz();
  });
});
