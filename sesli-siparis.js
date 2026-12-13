/* sesli-siparis.js — TKP.13.12.26-20:51.1862 (YENİ DOSYA, 13.12.2026)
  ============================================================
  SESLİ SİPARİŞ (13.12.2026, Abdullah onayı — 5 ekranlı tasarım):
    1) Ana Sayfa'da kırmızı "SESLİ SİPARİŞ" tuşu → cart.html açılır, panel kendiliğinden gelir.
    2) Sepet'te arama kutusunun solunda mikrofon tuşu.
    3) "Dinliyorum" paneli: telefonun kendi ses tanıması (Web Speech API, tr-TR) söyleneni anında
       yazıya döker. Yazı kutusu düzenlenebilir; ses tanıma yoksa klavyedeki 🎤 dikte ile yazılır.
    4) "Anlaşılanlar": firma, işlem türü, iskonto ve ürünler; program özeti sesli okur.
    5) Bir ad birden çok kayda uyarsa "Hangisi?" listesi — program KENDİ SEÇMEZ.
  "Önizlemeye Geç" ürünleri sepete işler ve Sepet'in kendi ÖNİZLEME akışını çalıştırır (kayıt + Gönder
  ekranı). Mail/WhatsApp gönderimi her zamanki gibi kullanıcının elindedir; bu dosya hiçbir şey göndermez.
  Programda olmayan alan uydurulmaz: yalnız firma, tür, ürün, adet, iskonto anlaşılır.
*/
var SesliSiparis = (function(){

  var MIK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z"/></svg>';
  var HOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>';   // bilgi (i) simgesi — sesli yanıt yok

  function katla(s){
    if(typeof trKatla === "function") return trKatla(s);
    return String(s == null ? "" : s).toLocaleLowerCase("tr-TR");
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function fmt(n){
    return (n || 0).toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2});
  }
  function buyukBas(s){
    return String(s || "").split(" ").map(function(w){ return w ? w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1) : w; }).join(" ");
  }
  function sesSayi(n){
    var y = Math.round((n || 0) * 100) / 100;
    return (y % 1 === 0) ? String(y) : String(y).replace(".", ",");
  }

  // ============================================================
  // ANLAMA — söylenen cümleden firma, tür, iskonto ve kalemleri çıkarır
  // ============================================================
  var SAYI_KELIME = {sifir:0, bir:1, iki:2, uc:3, dort:4, bes:5, alti:6, yedi:7, sekiz:8, dokuz:9,
    on:10, yirmi:20, otuz:30, kirk:40, elli:50, altmis:60, yetmis:70, seksen:80, doksan:90};
  var BIRIM = /^(adet|tane)$/;
  var DOLGU = /^(ve|ile|olarak|mail|maili|e-?posta|gonder|gonderin|gonderelim|whatsapp|watsap|hazirla|hazirlayin|yap|yapin|lutfen|sepete|ekle|ekleyin|bir|tane|adet|da|de|icin|olsun|hazir)$/;
  var FIRMA_DOLGU = /^(firma|firmasi|firmasina|firmaya|firmanin|firmasinin|sirket|sirketi|sirketine|sirketinin|musteri|musterisi|musteriye|cari|carisi|icin|adina|a|e|ya|ye|na|ne|kodlu)$/;

  function tipBul(t){
    if(/^siparis/.test(t)) return "siparis";
    if(/^teklif/.test(t)) return "teklif";
    if(/^proforma/.test(t)) return "proforma";
    if(/^numune/.test(t)) return "numune";
    return "";
  }

  // Bitişik yazılmış sayı sözcüklerini ayırır: "beşyüz" → ["bes","yuz"], "ikiyüzelli" → ["iki","yuz","elli"].
  var SAYI_PARCA = ["altmis","yetmis","seksen","doksan","sekiz","dokuz","yirmi","otuz","elli","kirk","dort","alti","yedi","iki","bes","bir","uc","on","yuz","bin"];
  function sayiKelimeAyir(t){
    if(!/^[a-z]{5,}$/.test(t) || SAYI_KELIME.hasOwnProperty(t)) return [t];
    var parca = [], i = 0;
    while(i < t.length){
      var bul = "";
      for(var k = 0; k < SAYI_PARCA.length; k++){ if(t.substr(i, SAYI_PARCA[k].length) === SAYI_PARCA[k]){ bul = SAYI_PARCA[k]; break; } }
      if(!bul) return [t];
      parca.push(bul); i += bul.length;
    }
    return parca.length > 1 ? parca : [t];
  }

  function belirtecle(metin){
    var s = katla(metin)
      .replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2")          // 1.000 → 1000
      .replace(/%\s*/g, " yuzde ")
      .replace(/(\d)(ml|lt|l|gr|g|kg|mm|cm)\b/g, "$1 $2")
      .replace(/[,;:!?]/g, " , ")
      .replace(/\.(?!\d)/g, " , ")
      .replace(/[“”"'’()]/g, " ");
    var ham = [];
    s.split(/\s+/).filter(Boolean).forEach(function(t){ ham.push.apply(ham, sayiKelimeAyir(t)); });
    // Yazıyla söylenen sayıları rakama çevir: "yüz altmış" → 160, "iki yüz" → 200, "bin iki yüz" → 1200
    var cikti = [], i = 0;
    while(i < ham.length){
      var t = ham[i];
      if(SAYI_KELIME.hasOwnProperty(t) || t === "yuz" || t === "bin"){
        // Sayı sözcükleri: "yüz altmış" → 160, "bin iki yüz" → 1200; ama kod gibi rakam rakam söylenen
        // diziler ayrı parçalara bölünüp yan yana yazılır: "seksen dört sıfır altı" → 8406.
        var parcalar = [], top = 0, cur = 0, son = 0, j = i;
        while(j < ham.length && (SAYI_KELIME.hasOwnProperty(ham[j]) || ham[j] === "yuz" || ham[j] === "bin")){
          var w = ham[j], v = SAYI_KELIME[w];
          var basamak = w === "yuz" ? 3 : (w === "bin" ? 4 : (v >= 10 ? 2 : 1));
          if(basamak <= 2 && son && (son <= basamak || (son === 2 && v === 0)) && !(son === 3 || son === 4)){
            parcalar.push(top + cur); top = 0; cur = 0;
          } else if(basamak <= 2 && son === 1 && basamak === 1){
            parcalar.push(top + cur); top = 0; cur = 0;
          }
          if(w === "yuz") cur = (cur || 1) * 100;
          else if(w === "bin"){ top += (cur || 1) * 1000; cur = 0; }
          else cur += v;
          son = basamak; j++;
        }
        parcalar.push(top + cur);
        var tekBir = (j - i === 1 && t === "bir" && !(ham[j] && BIRIM.test(ham[j])));
        if(!tekBir){ cikti.push(parcalar.map(String).join("")); i = j; continue; }
      }
      cikti.push(t); i++;
    }
    return cikti;
  }

  function sayiMi(t){ return /^\d+([.,]\d+)?$/.test(t); }
  function sayiDeger(t){ return parseFloat(String(t).replace(",", ".")); }

  function cozumle(metin){
    var tk = belirtecle(metin);
    var kul = tk.map(function(){ return false; });
    var sonuc = {tip:"", iskonto:null, kalemler:[], firmaSorgu:""};
    var i;
    // Tür ve iskonto
    for(i = 0; i < tk.length; i++){
      var tp = tipBul(tk[i]);
      if(tp){ if(!sonuc.tip) sonuc.tip = tp; kul[i] = true; continue; }
      if(tk[i] === "yuzde" && sayiMi(tk[i+1] || "")){
        sonuc.iskonto = sayiDeger(tk[i+1]); kul[i] = kul[i+1] = true;
        var k = i + 2;
        while(tk[k] && /^(iskonto|iskontolu|iskontoyla|iskontoile|indirim|indirimli|indirimle)$/.test(tk[k])){ kul[k] = true; k++; }
        continue;
      }
      if(/^(iskonto|indirim)/.test(tk[i])){
        kul[i] = true;
        if(sonuc.iskonto === null && sayiMi(tk[i+1] || "")){ sonuc.iskonto = sayiDeger(tk[i+1]); kul[i+1] = true; }
        else if(sonuc.iskonto === null && tk[i+1] === "yuzde" && sayiMi(tk[i+2] || "")){ sonuc.iskonto = sayiDeger(tk[i+2]); kul[i+1] = kul[i+2] = true; }
        else if(sonuc.iskonto === null && i > 0 && sayiMi(tk[i-1]) && !kul[i-1]){ sonuc.iskonto = sayiDeger(tk[i-1]); kul[i-1] = true; }
      }
    }
    if(sonuc.iskonto !== null && (sonuc.iskonto < 0 || sonuc.iskonto > 100)) sonuc.iskonto = null;
    // Kalemler: "<sayı> adet|tane <ürün adı>" (ya da "<ürün adı> <sayı> adet")
    var ilkKalem = -1;
    for(i = 0; i < tk.length; i++){
      if(kul[i] || !sayiMi(tk[i]) || !BIRIM.test(tk[i+1] || "")) continue;
      if(ilkKalem < 0) ilkKalem = i;
      var adet = sayiDeger(tk[i]);
      kul[i] = kul[i+1] = true;
      var ad = [], j = i + 2;
      while(j < tk.length && !kul[j] && tk[j] !== "," && !(sayiMi(tk[j]) && BIRIM.test(tk[j+1] || ""))){
        ad.push(tk[j]); j++;
      }
      while(ad.length && DOLGU.test(ad[ad.length-1])) ad.pop();
      var adBas = i + 2;
      if(!ad.length){
        // "genel temizleyici 100 adet" — ad sayıdan önce söylendi
        var g = [], b = i - 1;
        while(b >= 0 && !kul[b] && tk[b] !== ","){ g.unshift(tk[b]); b--; }
        while(g.length && DOLGU.test(g[0])) g.shift();
        if(g.length){ for(var x = i - g.length; x < i; x++) kul[x] = true; ad = g; if(ilkKalem === i) ilkKalem = i - g.length; }
      } else {
        for(var y = adBas; y < adBas + ad.length; y++) kul[y] = true;
      }
      sonuc.kalemler.push({adet: adet, sorgu: urunSorgusuHazirla(ad).join(" "), duyulanAd: ad.join(" "), duyulan: tk[i] + " adet " + ad.join(" ")});
    }
    // Firma: ilk kalemden önce kalan, dolgu olmayan sözcükler
    var sinir = ilkKalem < 0 ? tk.length : ilkKalem;
    var f = [];
    for(i = 0; i < sinir; i++){
      if(kul[i] || tk[i] === ",") { if(f.length && tk[i] === ",") break; continue; }
      if(FIRMA_DOLGU.test(tk[i]) || DOLGU.test(tk[i])) continue;
      f.push(tk[i]);
    }
    sonuc.firmaSorgu = f.join(" ");
    return sonuc;
  }

  // ============================================================
  // EŞLEŞTİRME — ürün kataloğu ve cari listesi
  // ============================================================
  // ---- ÜRÜN SORGUSU: söyleyiş varyasyonlarını kataloğun yazımına yaklaştırır ----
  // (14.12.2026, Abdullah: "W44T'yi bulamadı — harfler arasında boşluk, büyük/küçük harf… ürün adını birebir söyleyemem")
  //  • Harf harf söylenen kodlar birleşir: "w 44 t", "ve 44 te", "dabılyu kırk dört te", "ve a 8406" → w44t / va8406
  //  • W ile V aynı sayılır (Türkçe tanıma W'yi çoğu zaman V yazar)
  //  • Birim sözcükleri kısalır: gram → g, litre → l, mililitre → ml, kilogram → kg
  //  • Uzun sözcüklerde 1-2 harflik söyleyiş/yazım farkı tolere edilir ("temizliyici", "başlıklı")
  var HARF_ADI = {a:"a", be:"b", ce:"c", de:"d", e:"e", fe:"f", ge:"g", he:"h", i:"i", je:"j", ka:"k", le:"l", me:"m", ne:"n", o:"o", pe:"p", re:"r", se:"s", te:"t", u:"u", ve:"v", ye:"y", ze:"z",
    dabilyu:"w", dablyu:"w", dabilyu_:"w", dubleve:"w", dabil:"w", w:"w", v:"v", x:"x", iks:"x", q:"q", ku:"q"};
  var BIRIM_ADI = {gram:"g", gr:"g", gramlik:"g", litre:"l", lt:"l", litrelik:"l", mililitre:"ml", mililitrelik:"ml", mlt:"ml", kilogram:"kg", kilo:"kg", kiloluk:"kg", santim:"cm", milim:"mm", metre:"m"};

  function harfMi(t){ return HARF_ADI.hasOwnProperty(t) || /^[a-z]$/.test(t); }
  function urunSorgusuHazirla(ham){
    var t = [];
    ham.forEach(function(x){ String(x || "").split(/\s+/).forEach(function(y){ if(y) t.push(y); }); });
    t = t.map(function(x){ return BIRIM_ADI[x] || x; });
    // "çift ve" → w
    for(var c = 0; c < t.length - 1; c++){ if(t[c] === "cift" && t[c+1] === "ve"){ t.splice(c, 2, "w"); } }
    // Harf/rakam dizilerini KOD olarak birleştir: "ve 44 te" → v44t, "ve a 8406" → va8406.
    // Ölçü (sayı + birim: "500 ml", "200 g") hiçbir zaman koda katılmaz.
    var BIRIM = /^(ml|l|g|kg|mm|cm|m|lt|gr)$/;
    var out = [], i = 0;
    while(i < t.length){
      var kod = [], j = i, rakamGordu = false, rakamSonrasiHarf = false;
      while(j < t.length){
        var d = t[j];
        var saf = /^\d+$/.test(d);
        var karma = /^[a-z]{1,2}\d+[a-z]{0,2}$/.test(d) || /^\d+[a-z]{1,2}$/.test(d);
        if(!(saf || karma || harfMi(d))) break;
        if(saf && BIRIM.test(t[j+1] || "")) break;              // ölçü başlıyor
        if(saf && rakamSonrasiHarf) break;                      // yeni bir sayı: kod bitti
        if(BIRIM.test(d) && rakamGordu && kod.length && /^\d+$/.test(t[j-1] || "")) break;
        var harf = HARF_ADI.hasOwnProperty(d) ? HARF_ADI[d] : d;
        if(/\d/.test(harf)) rakamGordu = true;
        else if(rakamGordu) rakamSonrasiHarf = true;
        kod.push(harf); j++;
      }
      var kj = kod.join("");
      if(kod.length >= 2 && /[a-z]/.test(kj) && /\d/.test(kj)){ out.push(kj); i = j; continue; }
      if(!DOLGU.test(t[i]) || /\d/.test(t[i])) out.push(t[i]);
      i++;
    }
    return out;
  }

  function sikistir(s){ return String(s || "").replace(/[^a-z0-9]/g, ""); }
  // Söyleyiş eşitlemesi (sorguya ve ürün adına aynı uygulanır): W=V, C=K ("kontakt" ≈ "Contact"), Q=K
  function vw(s){ return String(s || "").replace(/w/g, "v").replace(/[cq]/g, "k"); }
  function mesafe(a, b){
    if(Math.abs(a.length - b.length) > 2) return 9;
    var p = [], i, j;
    for(j = 0; j <= b.length; j++) p[j] = j;
    for(i = 1; i <= a.length; i++){
      var onceki = p[0]; p[0] = i;
      for(j = 1; j <= b.length; j++){
        var g = p[j];
        p[j] = Math.min(p[j] + 1, p[j-1] + 1, onceki + (a[i-1] === b[j-1] ? 0 : 1));
        onceki = g;
      }
    }
    return p[b.length];
  }

  var urunIndeks = null, urunIndeksBoy = -1;
  function urunIndeksi(){
    var tum = ProductData.ara("");
    if(urunIndeks && urunIndeksBoy === tum.length) return urunIndeks;
    urunIndeks = tum.map(function(r){
      var bilgi = ProductData.urunBilgisi(r.item);
      var ad = vw(katla(bilgi.ad).replace(/(\d)(ml|l|g|kg|mm|cm|lt|gr)\b/g, "$1 $2"));
      var kelime = ad.split(/[^a-z0-9]+/).filter(Boolean);
      // ardışık harf/rakam kelimeleri birleşik hâlleriyle de eklenir: "w 44 t" → "v44t", "va 8406" → "va8406"
      var ek = [];
      for(var i = 0; i < kelime.length; i++){
        var birl = kelime[i];
        for(var j = i + 1; j < Math.min(kelime.length, i + 4); j++){ birl += kelime[j]; if(/\d/.test(birl) && /[a-z]/.test(birl)) ek.push(birl); }
      }
      return {idx: r.idx, item: r.item, bilgi: bilgi, ad: ad, sik: sikistir(ad), kelime: kelime.concat(ek),
        kod: katla(String(bilgi.berta || "") + " " + String(bilgi.abas || ""))};
    });
    urunIndeksBoy = tum.length;
    return urunIndeks;
  }

  function tokenPuani(t, u){
    if(/^\d+$/.test(t)){
      if(u.kelime.indexOf(t) >= 0) return 1;
      if(t.length >= 5 && u.kod.replace(/[^0-9 ]/g, "").split(" ").some(function(k){ return k && k.indexOf(t) === 0; })) return 1.5;
      return 0;
    }
    if(t.length === 1) return u.kelime.indexOf(t) >= 0 ? 1 : 0;
    if(u.kelime.indexOf(t) >= 0) return 1;
    if(t.length >= 3 && u.sik.indexOf(t) >= 0) return 0.9;
    // Ürün kodu (harf+rakam) tek harf yanlış duyulmuşsa: "w44d" ≈ "w44t"
    if(/[a-z]/.test(t) && /\d/.test(t) && t.length >= 3){
      for(var c = 0; c < u.kelime.length; c++){
        var kw = u.kelime[c];
        if(/[a-z]/.test(kw) && /\d/.test(kw) && kw.replace(/\D/g, "") === t.replace(/\D/g, "") && mesafe(t, kw) <= 1) return 0.8;
      }
      return 0;
    }
    if(t.length >= 4){
      var izin = t.length >= 8 ? 2 : 1;
      for(var i = 0; i < u.kelime.length; i++){
        var w = u.kelime[i];
        if(w.length >= 4 && mesafe(t, w) <= izin) return 0.8;
        if(w.length > t.length && mesafe(t, w.slice(0, t.length)) <= izin - 1 + (t.length >= 6 ? 1 : 0) && t.length >= 6) return 0.7;
      }
    }
    return 0;
  }

  // Dönen dizi: en iyi adaylar. .yakin = true → tam eşleşme yok, en yakın ürünler (kullanıcı seçmeli).
  function urunAdaylari(sorgu){
    var q = vw(katla(sorgu)).split(/\s+/).filter(Boolean);
    q = urunSorgusuHazirla(q).map(vw);
    var bos = []; bos.yakin = false;
    if(!q.length || typeof ProductData === "undefined") return bos;
    var qSik = sikistir(q.join(""));
    var enIyi = 0, adaylar = [], puanlar = [];
    urunIndeksi().forEach(function(u){
      var puan = 0, isabet = 0;
      q.forEach(function(t){ var p = tokenPuani(t, u); puan += p; if(p > 0) isabet++; });
      if(qSik.length >= 4 && u.sik.indexOf(qSik) >= 0) puan += 1;
      if(puan <= 0) return;
      puanlar.push({u: u, puan: puan, isabet: isabet});
      if(puan > enIyi + 1e-9){ enIyi = puan; adaylar = []; }
      if(Math.abs(puan - enIyi) < 1e-9) adaylar.push(u);
    });
    var esik = Math.max(1, q.length * 0.6);
    var sonuc;
    if(enIyi >= esik){
      sonuc = adaylar.slice(); sonuc.yakin = false;
    } else {
      // Tam eşleşme yok: en yakın 8 ürün seçime sunulur (program kendi seçmez).
      puanlar.sort(function(a, b){ return b.puan - a.puan; });
      sonuc = puanlar.filter(function(p){ return p.puan >= 0.7; }).slice(0, 8).map(function(p){ return p.u; });
      sonuc.yakin = true;
    }
    if(!sonuc.yakin) sonuc.sort(function(a, b){ return a.bilgi.ad.localeCompare(b.bilgi.ad, "tr"); });
    return sonuc;
  }

  function firmaAdaylari(sorgu){
    if(!sorgu || typeof CustomerData === "undefined") return [];
    var tam = CustomerData.ara(sorgu);
    if(tam.length) return tam.slice();
    var q = katla(sorgu).split(/\s+/).filter(function(t){ return t.length >= 2; });
    var enIyi = 0, adaylar = [];
    CustomerData.ara("").forEach(function(m){
      var metin = katla((m.id || "") + " " + (m.ad || "") + " " + (m.sehir || ""));
      var kel = metin.split(/[^a-z0-9]+/).filter(Boolean);
      // Tek harf farkı tolere edilir ("makine" ≈ "makina", "hidrolik" ≈ "hidirolik")
      var p = 0; q.forEach(function(t){
        if(metin.indexOf(t) >= 0) p++;
        else if(t.length >= 4 && kel.some(function(w){ return w.length >= 4 && mesafe(t, w) <= (t.length >= 8 ? 2 : 1); })) p += 0.8;
      });
      if(!p) return;
      if(p > enIyi){ enIyi = p; adaylar = []; }
      if(p === enIyi) adaylar.push(m);
    });
    return enIyi >= Math.max(1, Math.ceil(q.length / 2)) ? adaylar : [];
  }

  // ============================================================
  // SES — tanıma ve sesli yanıt
  // ============================================================
  var TanimaSinifi = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var tanima = null, dinliyor = false;

  // 14.12.2026 (Abdullah): "İşlem sonrası sesli geri bildirim istemiyorum" — program artık KONUŞMAZ;
  // bilgi yalnız ekrandaki kutuda yazılı gösterilir. (konus() bilerek boş bırakıldı.)
  function konus(metin, bitince){ if(bitince) bitince(); }
  function sustur(){ try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){} }

  function dinlemeyiDurdur(){
    if(sessizlikZaman){ clearTimeout(sessizlikZaman); sessizlikZaman = null; }
    if(tanima){ try{ tanima.onend = null; tanima.onresult = null; tanima.onerror = null; tanima.abort(); }catch(e){} }
    tanima = null; dinliyor = false;
  }

  // Kısa dinleme (Hangisi? numarası, "evet / hayır"). Ses tanıma yoksa hiçbir şey yapmaz.
  function kisaDinle(sonucFn){
    if(!TanimaSinifi) return;
    dinlemeyiDurdur();
    try{
      var r = new TanimaSinifi();
      r.lang = "tr-TR"; r.interimResults = false; r.continuous = false; r.maxAlternatives = 3;
      r.onresult = function(ev){
        var alt = [];
        try{ for(var a = 0; a < ev.results[0].length; a++) alt.push(ev.results[0][a].transcript); }catch(e){}
        dinlemeyiDurdur();
        sonucFn(alt);
      };
      r.onerror = function(){ dinlemeyiDurdur(); };
      r.onend = function(){ tanima = null; dinliyor = false; };
      tanima = r; dinliyor = true; r.start();
    }catch(e){ dinlemeyiDurdur(); }
  }

  // ============================================================
  // DURUM + EKRANLAR
  // ============================================================
  var D = null;          // {metin, tip, iskonto, firmaSorgu, musteri, firmaAdaylar, kalemler:[{adet,sorgu,duyulan,adaylar,secili}]}
  var kok = null;

  function kokHazirla(){
    if(kok) return kok;
    kok = document.createElement("div");
    kok.className = "ss-ortu";
    kok.id = "ssOrtu";
    kok.hidden = true;
    kok.addEventListener("click", function(ev){ if(ev.target === kok) kapat(); });
    document.body.appendChild(kok);
    return kok;
  }

  function kapat(){
    dinlemeyiDurdur(); sustur();
    sonucKapat();
    if(kok){ kok.hidden = true; kok.innerHTML = ""; }
    document.documentElement.classList.remove("ss-acik");
  }

  // orta = true → ekranın ortasında büyük popup (Dinliyorum); değilse alttan açılan panel.
  function goster(html, orta){
    kokHazirla();
    kok.className = "ss-ortu" + (orta ? " ss-ortu--orta" : "");
    kok.innerHTML = orta
      ? '<div class="ss-pop" role="dialog" aria-modal="true">' + html + '</div>'
      : '<div class="ss-alt" role="dialog" aria-modal="true"><div class="ss-tutac"></div>' + html + '</div>';
    kok.hidden = false;
    document.documentElement.classList.add("ss-acik");
  }

  // ---- 3) DİNLİYORUM — ortada büyük popup (13.12.2026, Abdullah onayı "A") ----
  // Konuşulanlar alt alta (her söz ayrı numaralı satır) yazılır; 2 saniye sessizlikte
  // kendiliğinden işleme geçilir. duzenle = true → satırlar elle düzeltilebilir yazı kutusunda.
  var SESSIZLIK_MS = 2000;
  var satirlar = [], gecici = "", sessizlikZaman = null;

  function dinleEkrani(baslangicMetni, kendiliginden, duzenle){
    dinlemeyiDurdur(); sustur();
    var destek = !!TanimaSinifi;
    if(!destek) duzenle = true;
    satirlar = String(baslangicMetni || "").split(/\s*,\s*|\n+/).map(function(x){ return x.trim(); }).filter(Boolean);
    gecici = "";
    goster(
      '<div class="ss-baslik ss-baslik--pop">🎤 SESLİ SİPARİŞ<span class="ss-rozet" id="ssKayitRozet" hidden>● KAYIT</span></div>'
      + '<div class="ss-pp-ust">'
      +   '<button type="button" class="ss-pp-mik" id="ssMikBtn" aria-label="Dinlemeyi başlat / durdur"><span>' + MIK_SVG + '</span></button>'
      +   '<div class="ss-pp-durum"><b id="ssDurum"></b><small id="ssAlt"></small>'
      +   '<div class="ss-dalga" id="ssDalga" hidden><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>'
      + '</div>'
      + '<div class="ss-pp-liste"><div class="ss-et">KONUŞULANLAR</div>'
      +   (duzenle
          ? '<textarea class="ss-canli" id="ssMetin" rows="6" placeholder="Her bilgiyi ayrı satıra yazın ya da klavyedeki 🎤 ile söyleyin. Örnek:&#10;Deneme firması&#10;Sipariş&#10;100 adet genel temizleyici&#10;Yüzde 50 iskonto">' + esc(satirlar.join("\n")) + '</textarea>'
          : '<div class="ss-pp-satirlar" id="ssSatirlar"></div>')
      + '</div>'
      + (duzenle
          ? '<div class="ss-pp-not ss-pp-not--mavi"><b>✎</b><span>Düzeltip <u>Bitir</u>’e basın.' + (destek ? ' Mikrofona dokunursanız eklemeye devam eder.' : ' Bu cihazda ses tanıma yok; klavyedeki mikrofonla yazdırabilirsiniz.') + '</span></div>'
          : '<div class="ss-pp-not"><b>⏱</b><span>Konuşma bitince (2 saniye sessizlik) <u>otomatik</u> işleme başlar — tuşa basmanız gerekmez.</span></div>')
      + '<div class="ss-tuslar ss-tuslar--pop"><button type="button" class="ss-t ss-t--gri" id="ssVazgec">Vazgeç</button><button type="button" class="ss-t ss-t--yesil" id="ssBitir">■ Bitir</button></div>',
      true
    );
    satirlariCiz();
    dinlemeGorunumu(false);
    document.getElementById("ssVazgec").onclick = kapat;
    document.getElementById("ssBitir").onclick = function(){ bitir(); };
    document.getElementById("ssMikBtn").onclick = function(){
      if(!destek) return;
      if(dinliyor){ dinlemeyiDurdur(); dinlemeGorunumu(false); } else dinlemeyeBasla();
    };
    if(duzenle){
      var ta = document.getElementById("ssMetin");
      if(!destek) setTimeout(function(){ try{ ta.focus(); }catch(e){} }, 150);
      if(destek && kendiliginden) dinlemeyeBasla();
      return;
    }
    if(kendiliginden) dinlemeyeBasla();
  }

  function metniAl(){
    var ta = document.getElementById("ssMetin");
    var l = ta ? ta.value.split(/\n+/) : satirlar.concat(gecici ? [gecici] : []);
    return l.map(function(x){ return x.trim(); }).filter(Boolean).join(", ");
  }

  function satirlariCiz(){
    var ta = document.getElementById("ssMetin");
    if(ta){
      // Düzenleme kutusunda: dinlenen yeni satırlar kutunun sonuna eklenir.
      ta.value = satirlar.join("\n") + (gecici ? (satirlar.length ? "\n" : "") + gecici : "");
      return;
    }
    var k = document.getElementById("ssSatirlar");
    if(!k) return;
    var h = satirlar.map(function(t, i){ return '<div class="ss-pp-sat"><i>' + (i + 1) + '</i><span>' + esc(t) + '</span></div>'; }).join("");
    if(gecici) h += '<div class="ss-pp-sat ss-pp-sat--canli"><i>' + (satirlar.length + 1) + '</i><span>' + esc(gecici) + '…</span></div>';
    if(!h) h = '<div class="ss-pp-bos">Örnek: “Deneme firması, sipariş, 100 adet genel temizleyici, yüzde 50 iskonto”</div>';
    k.innerHTML = h;
    k.scrollTop = k.scrollHeight;
  }

  function dinlemeGorunumu(acik, mesaj){
    var r = document.getElementById("ssKayitRozet"), d = document.getElementById("ssDalga");
    var s = document.getElementById("ssDurum"), a = document.getElementById("ssAlt");
    var m = document.getElementById("ssMikBtn");
    if(r) r.hidden = !acik;
    if(d) d.hidden = !acik;
    if(m) m.classList.toggle("ss-pp-mik--canli", !!acik);
    if(s) s.textContent = acik ? "Dinliyorum…" : (TanimaSinifi ? "Mikrofona dokunun" : "Klavyeyle söyleyin");
    if(a) a.textContent = mesaj || (acik ? "Konuşun; her söylediğiniz alt alta yazılır" : (TanimaSinifi ? "Dokununca dinlemeye başlar" : "Klavyedeki 🎤 ile yazdırabilirsiniz"));
  }

  function sessizlikKur(){
    if(sessizlikZaman) clearTimeout(sessizlikZaman);
    sessizlikZaman = null;
    if(!satirlar.length && !gecici) return;
    sessizlikZaman = setTimeout(function(){ sessizlikZaman = null; if(dinliyor) bitir(); }, SESSIZLIK_MS);
  }

  function bitir(){
    if(sessizlikZaman){ clearTimeout(sessizlikZaman); sessizlikZaman = null; }
    var ta = document.getElementById("ssMetin");
    if(!ta && gecici){ satirlar.push(gecici); gecici = ""; }
    var metin = metniAl();
    dinlemeyiDurdur();
    if(!metin){ dinlemeGorunumu(false, "Bir şey duyulmadı — mikrofona dokunup tekrar söyleyin"); return; }
    sonMetinIsle(metin);
  }

  function satirEkle(t){
    t = String(t || "").trim();
    if(!t) return;
    var son = satirlar[satirlar.length - 1];
    // Bazı Android sürümleri aynı sözü büyüyerek tekrar "kesin" verir — öncekini genişlet.
    if(son && katla(t).indexOf(katla(son)) === 0) satirlar[satirlar.length - 1] = t;
    else if(son !== t) satirlar.push(t);
  }

  function dinlemeyeBasla(){
    if(!TanimaSinifi) return;
    dinlemeyiDurdur(); sustur();
    var ta = document.getElementById("ssMetin");
    if(ta) satirlar = ta.value.split(/\n+/).map(function(x){ return x.trim(); }).filter(Boolean);
    gecici = "";
    try{
      var r = new TanimaSinifi();
      r.lang = "tr-TR"; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
      r.onresult = function(ev){
        var g = "";
        for(var i = ev.resultIndex; i < ev.results.length; i++){
          var t = ev.results[i][0].transcript;
          if(ev.results[i].isFinal) satirEkle(t);
          else g += t;
        }
        gecici = g.trim();
        satirlariCiz();
        sessizlikKur();
      };
      r.onerror = function(ev){
        var hata = ev && ev.error;
        if(hata === "no-speech" && (satirlar.length || gecici)) return;   // söylenen var: onend işler
        dinlemeyiDurdur();
        dinlemeGorunumu(false, hata === "not-allowed" || hata === "service-not-allowed"
          ? "Mikrofon izni yok — klavyedeki 🎤 ile söyleyin"
          : (hata === "no-speech" ? "Ses duyulmadı — mikrofona dokunup tekrar söyleyin" : "Dinleme durdu — mikrofona dokunun"));
      };
      r.onend = function(){
        // Tarayıcı dinlemeyi kendisi bitirdi (uzun sessizlik / süre): söylenen varsa işle.
        var vardi = dinliyor;
        tanima = null; dinliyor = false;
        if(vardi && (satirlar.length || gecici)) bitir();
        else dinlemeGorunumu(false);
      };
      tanima = r; dinliyor = true;
      r.start();
      dinlemeGorunumu(true);
    }catch(e){
      dinlemeyiDurdur();
      dinlemeGorunumu(false, "Ses tanıma başlatılamadı — klavyedeki 🎤 ile söyleyin");
    }
  }

  // Ana Sayfa'da ürün listesi yüklü değil: söylenen metin Sepet'e taşınır, orada işlenir.
  var METIN_KEY = "weiconv2_sesli_metin";
  function sonMetinIsle(metin){
    if(typeof ProductData !== "undefined" && typeof CartData !== "undefined" && document.getElementById("uaAramaBolumu")){
      anlaVeGoster(metin);
      return;
    }
    try{ localStorage.setItem(METIN_KEY, JSON.stringify({t: metin, z: Date.now()})); }catch(e){}
    goster('<div class="ss-baslik ss-baslik--pop">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Sepet açılıyor…</div>', true);
    window.location.href = "cart.html";
  }

  // ---- Veriler hazır mı? (katalog ve cari listesi Firebase'den gelir) ----
  function verilerHazir(){
    var u = (typeof ProductData !== "undefined" && ProductData.katalogUzunluk) ? ProductData.katalogUzunluk() : 0;
    return u > 0;
  }

  function anlaVeGoster(metin){
    metin = String(metin || "").trim();
    if(!metin){ dinleEkrani("", false, true); return; }
    if(!verilerHazir()){
      goster('<div class="ss-baslik">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Ürün listesi yükleniyor…</div>');
      var denendi = 0;
      var t = setInterval(function(){
        denendi++;
        if(verilerHazir()){ clearInterval(t); anlaVeGoster(metin); }
        else if(denendi > 40){ clearInterval(t); goster('<div class="ss-baslik">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Ürün listesi yüklenemedi. Bağlantıyı kontrol edip tekrar deneyin.</div><div class="ss-tuslar"><button type="button" class="ss-t ss-t--gri" id="ssVazgec">Kapat</button></div>'); document.getElementById("ssVazgec").onclick = kapat; }
      }, 250);
      return;
    }
    var c = cozumle(metin);
    var secili = (typeof CustomerData !== "undefined") ? CustomerData.seciliyiOku() : null;
    D = {metin: metin, tip: c.tip, iskonto: c.iskonto, firmaSorgu: c.firmaSorgu, musteri: null, firmaAdaylar: [], kalemler: []};
    if(c.firmaSorgu){
      D.firmaAdaylar = firmaAdaylari(c.firmaSorgu);
      if(D.firmaAdaylar.length === 1) D.musteri = D.firmaAdaylar[0];
    } else if(secili && secili.ad){
      D.musteri = secili; D.firmaHazir = true;
    }
    c.kalemler.forEach(function(k){
      var a = urunAdaylari(k.sorgu);
      D.kalemler.push({adet: k.adet, sorgu: k.sorgu, duyulanAd: k.duyulanAd, duyulan: k.duyulan, adaylar: a, secili: (a.length === 1 && !a.yakin) ? a[0] : null});
    });
    ozetEkrani(true);
  }

  function tipAdi(tip){
    try{ if(typeof TipEtiket !== "undefined" && TipEtiket.uzun[tip]) return TipEtiket.uzun[tip]; }catch(e){}
    return {siparis:"Sipariş", teklif:"Teklif", proforma:"Proforma", numune:"Numune"}[tip] || "";
  }

  function hesap(k){
    var liste = k.secili ? (k.secili.bilgi.fiyat || 0) : 0;
    var isk = D.iskonto || 0;
    var net = liste * (1 - isk / 100);
    return {liste: liste, isk: isk, net: net, toplam: net * k.adet};
  }

  function eksikler(){
    var e = [];
    if(D.firmaSorgu && !D.musteri) e.push("firma");
    D.kalemler.forEach(function(k){ if(!k.secili) e.push("urun"); });
    return e;
  }

  // ---- 4) ANLAŞILANLAR ----
  function ozetEkrani(sesliOku){
    dinlemeyiDurdur();
    var m = D.musteri;
    var firmaHtml;
    if(m){
      var konum = "";
      try{ konum = CustomerData.konumEtiket(m) || ""; }catch(e){}
      firmaHtml = '<div class="ss-msk"><span class="ss-kod">' + esc(m.id || "—") + '</span><div class="ss-msk-ad"><b>' + esc(m.ad) + '</b>' + (konum ? '<small>📍 ' + esc(konum) + '</small>' : '') + '</div><span class="ss-ok">' + (D.firmaHazir ? 'SEÇİLİ' : '✓ BULUNDU') + '</span></div>';
    } else if(D.firmaSorgu){
      var cok = D.firmaAdaylar.length > 1;
      firmaHtml = '<button type="button" class="ss-msk ss-msk--' + (cok ? 'sec' : 'yok') + '" id="ssFirmaSec"><div class="ss-msk-ad"><b>“' + esc(buyukBas(D.firmaSorgu)) + '”</b><small>' + (cok ? D.firmaAdaylar.length + ' firma uyuyor — dokunup seçin' : 'Bu adla firma bulunamadı') + '</small></div><span class="ss-ok">' + (cok ? 'SEÇ ›' : 'YOK') + '</span></button>';
    } else {
      firmaHtml = '<div class="ss-msk ss-msk--bos"><div class="ss-msk-ad"><b>Firma söylenmedi</b><small>Müşterisiz devam edilir (önizlemede seçilebilir)</small></div></div>';
    }
    var toplam = 0;
    var kalemHtml = D.kalemler.map(function(k, i){
      var h = hesap(k);
      if(k.secili) toplam += h.toplam;
      if(!k.secili){
        var cok = k.adaylar.length > 0, yakin = !!k.adaylar.yakin;
        return '<button type="button" class="ss-ur ss-ur--' + (cok ? 'sec' : 'yok') + '" data-i="' + i + '">'
          + '<div class="ss-ur-ust"><span class="ss-ur-duy-b">' + esc(k.adet) + ' ADET</span><span class="ss-d">' + (cok ? k.adaylar.length + (yakin ? ' YAKIN ÜRÜN' : ' ÜRÜN') + ' · SEÇ ›' : 'BULUNAMADI · ÇIKAR') + '</span></div>'
          + '<div class="ss-ur-ad">“' + esc(k.duyulanAd || k.sorgu || "—") + '”</div>'
          + '<div class="ss-ur-duy">' + (cok ? (yakin ? 'Tam eşleşme yok — dokunup en yakın ürünlerden seçin' : 'Birden çok ürün uyuyor — dokunup hangisi olduğunu seçin') : 'Ürün listesinde bulunamadı — dokununca listeden çıkar') + '</div></button>';
      }
      var b = k.secili.bilgi;
      return '<div class="ss-ur">'
        + '<div class="ss-ur-ust">' + (b.berta ? '<span class="ss-b">BERTA: ' + esc(b.berta) + '</span>' : '') + (b.abas ? '<span class="ss-a">ABAS: ' + esc(b.abas) + '</span>' : '') + '<span class="ss-d">✓ EŞLEŞTİ</span></div>'
        + '<div class="ss-ur-ad">' + esc(b.ad) + '</div>'
        + '<div class="ss-ur-duy">Duyulan: “' + esc(k.duyulan) + '”</div>'
        + '<div class="ss-hc"><div class="ss-h"><small>ADET</small>' + esc(k.adet) + '</div><div class="ss-h"><small>LİSTE €</small>' + fmt(h.liste) + '</div>'
        + '<div class="ss-h ss-h--r"><small>İSK</small>%' + esc(sesSayi(h.isk)) + '</div><div class="ss-h ss-h--n"><small>NET €</small>' + fmt(h.net) + '</div>'
        + '<div class="ss-h"><small>TOPLAM €</small>' + fmt(h.toplam) + '</div></div></div>';
    }).join("");
    if(!D.kalemler.length) kalemHtml = '<div class="ss-bos">Ürün anlaşılamadı. Ürünü “100 adet genel temizleyici” gibi adetiyle söyleyin.</div>';
    var eks = eksikler();
    var hazir = D.kalemler.length > 0 && eks.length === 0;
    goster(
      '<div class="ss-baslik">🎤 ANLAŞILANLAR</div>'
      + firmaHtml
      + '<div class="ss-rozetler"><div class="ss-rz ss-rz--k"><small>İŞLEM</small>' + esc(D.tip ? tipAdi(D.tip).toLocaleUpperCase("tr-TR") : "ÖNİZLEMEDE SEÇ") + '</div>'
      + '<div class="ss-rz ss-rz--t"><small>İSKONTO</small>%' + esc(sesSayi(D.iskonto || 0)) + '</div>'
      + '<div class="ss-rz ss-rz--m"><small>ÜRÜN</small>' + D.kalemler.length + ' kalem</div></div>'
      + '<div class="ss-uk">' + kalemHtml + '</div>'
      + '<div class="ss-top"><small>GENEL TOPLAM</small><b>' + fmt(toplam) + ' EURO</b></div>'
      + '<div class="ss-tuslar"><button type="button" class="ss-t ss-t--kirmizi" id="ssTekrar">🎤 Tekrar</button><button type="button" class="ss-t ss-t--mavi" id="ssDuzelt">✎ Düzelt</button>'
      + '<button type="button" class="ss-t ss-t--yesil ss-t--genis" id="ssGec"' + (hazir ? '' : ' disabled') + '>Önizlemeye Geç ›</button></div>'
    );
    document.getElementById("ssTekrar").onclick = function(){ dinleEkrani("", true); };
    document.getElementById("ssDuzelt").onclick = function(){ dinleEkrani(D.metin, false, true); };
    document.getElementById("ssGec").onclick = function(){ if(!this.disabled) onizlemeyeGec(); };
    var fs = document.getElementById("ssFirmaSec");
    if(fs) fs.onclick = function(){ if(D.firmaAdaylar.length > 1) firmaHangisi(); };
    kok.querySelectorAll(".ss-ur[data-i]").forEach(function(el){
      el.onclick = function(){
        var i = +el.getAttribute("data-i"), k = D.kalemler[i];
        if(k.adaylar.length > 0) urunHangisi(i);
        else { D.kalemler.splice(i, 1); ozetEkrani(false); }
      };
    });
    if(sesliOku) sonucPopup(toplam);
  }

  // ---- İŞLEM SONUCU popup'ı (14.12.2026, Abdullah onayı) ----
  // Sesli yanıt yerine: işlem bitince ekranın ortasında sonuç. Yeşil = hazır,
  // turuncu = seçim gerekiyor, kırmızı = firma/ürün bulunamadı.
  var sonucKok = null;
  function sonucKapat(){ if(sonucKok){ sonucKok.remove(); sonucKok = null; } }
  function snSatir(tur, baslik, alt){
    var sim = {ok:"✓", uy:"!", hata:"✕"}[tur];
    return '<div class="ss-sn-sat ss-sn-sat--' + tur + '"><i>' + sim + '</i><div>' + baslik + (alt ? '<small>' + alt + '</small>' : '') + '</div></div>';
  }
  function bekleyenVarMi(){
    if(D.firmaSorgu && !D.musteri && D.firmaAdaylar.length > 1) return true;
    return D.kalemler.some(function(k){ return !k.secili && k.adaylar.length > 0; });
  }
  function sonucPopup(toplam){
    sonucKapat();
    var m = D.musteri, satir = [], kirmizi = false, turuncu = false;
    var firmaYok = !!(D.firmaSorgu && !m && !D.firmaAdaylar.length);
    if(m){
      var konum = ""; try{ konum = CustomerData.konumEtiket(m) || ""; }catch(e){}
      satir.push(snSatir("ok", esc(m.ad), esc([m.id, konum].filter(Boolean).join(" · ")) + (D.firmaHazir ? (m.id || konum ? " · " : "") + "Seçili müşteri" : "")));
    } else if(D.firmaSorgu){
      if(D.firmaAdaylar.length > 1){ turuncu = true; satir.push(snSatir("uy", "“" + esc(buyukBas(D.firmaSorgu)) + "” — " + D.firmaAdaylar.length + " firma uyuyor", "Hangisi olduğunu seçin")); }
      else { kirmizi = true; satir.push(snSatir("hata", "“" + esc(buyukBas(D.firmaSorgu)) + "” — kayıtlı firma yok", "Tekrar söyleyin ya da listeden seçin")); }
    } else {
      satir.push(snSatir("ok", "Firma söylenmedi", "Müşterisiz devam edilir (önizlemede seçilebilir)"));
    }
    var tipIsk = [];
    if(D.tip) tipIsk.push(esc(tipAdi(D.tip)));
    tipIsk.push("İskonto %" + esc(sesSayi(D.iskonto || 0)));
    satir.push(snSatir("ok", tipIsk.join(" · "), D.tip ? "" : "İşlem türü önizlemede seçilir"));
    var esl = D.kalemler.filter(function(k){ return k.secili; });
    if(esl.length) satir.push(snSatir("ok", esl.length + " ürün eklendi", esl.map(function(k){ return esc(k.secili.bilgi.ad) + " × " + esc(k.adet); }).join("<br>")));
    D.kalemler.forEach(function(k){
      if(k.secili) return;
      var ad = "“" + esc(k.duyulanAd || k.sorgu || "—") + "”";
      if(k.adaylar.length){ turuncu = true; satir.push(snSatir("uy", ad + " — " + k.adaylar.length + (k.adaylar.yakin ? " yakın ürün" : " ürün uyuyor"), esc(k.adet) + " adet · hangisi olduğunu seçin")); }
      else { kirmizi = true; satir.push(snSatir("hata", ad + " — ürün bulunamadı", esc(k.adet) + " adet · Anlaşılanlar'da dokunup çıkarın")); }
    });
    if(!D.kalemler.length){ kirmizi = true; satir.push(snSatir("hata", "Ürün anlaşılamadı", "“100 adet genel temizleyici” gibi adetiyle söyleyin")); }

    var secimSay = (D.firmaSorgu && !m && D.firmaAdaylar.length > 1 ? 1 : 0) + D.kalemler.filter(function(k){ return !k.secili && k.adaylar.length; }).length;
    var durum, simge, baslik, alt, tuslar;
    if(firmaYok){
      durum = "k"; simge = "✕"; baslik = "Firma bulunamadı";
      alt = esl.length ? "Ürünler eklendi; firmayı seçmeniz gerekiyor." : "Firmayı seçmeniz gerekiyor.";
      tuslar = '<button type="button" class="ss-t ss-t--kirmizi" id="ssSnTekrar">🎤 Tekrar Söyle</button><button type="button" class="ss-t ss-t--mavi" id="ssSnFirma">Firma Seç ›</button>';
    } else if(!D.kalemler.length){
      durum = "k"; simge = "✕"; baslik = "Ürün anlaşılamadı"; alt = "Tekrar söyleyin ya da yazarak düzeltin.";
      tuslar = '<button type="button" class="ss-t ss-t--kirmizi" id="ssSnTekrar">🎤 Tekrar Söyle</button><button type="button" class="ss-t ss-t--mavi" id="ssSnDuzelt">✎ Düzelt</button>';
    } else if(turuncu){
      durum = "t"; simge = "!";
      baslik = (D.firmaSorgu && !m && secimSay === 1) ? "Firma seçimi gerekiyor" : (D.firmaSorgu && !m ? secimSay + " seçim gerekiyor" : secimSay + " ürün için seçim gerekiyor");
      alt = "Diğer bilgiler bulundu ve eklendi.";
      tuslar = '<button type="button" class="ss-t ss-t--gri" id="ssSnKapat">Sonra</button><button type="button" class="ss-t ss-t--turuncu" id="ssSnSec">Seçime Başla ›</button>';
    } else if(kirmizi){
      durum = "k"; simge = "✕"; baslik = "Bazı ürünler bulunamadı"; alt = "Bulunamayanları Anlaşılanlar'da dokunup çıkarın.";
      tuslar = '<button type="button" class="ss-t ss-t--kirmizi" id="ssSnTekrar">🎤 Tekrar Söyle</button><button type="button" class="ss-t ss-t--mavi" id="ssSnKapat">Kontrol Et</button>';
    } else {
      durum = "y"; simge = "✓"; baslik = (D.tip ? tipAdi(D.tip) : "Liste") + " hazır"; alt = "Söylediklerinizin hepsi bulundu.";
      tuslar = '<button type="button" class="ss-t ss-t--gri" id="ssSnKapat">Kontrol Et</button><button type="button" class="ss-t ss-t--yesil ss-t--genis" id="ssSnGec">Önizlemeye Geç ›</button>';
    }
    var topHtml = esl.length ? '<div class="ss-sn-top"><small>' + (turuncu || kirmizi ? "ŞİMDİLİK TOPLAM" : "GENEL TOPLAM") + '</small><b>' + fmt(toplam) + ' EURO</b></div>' : '';
    sonucKok = document.createElement("div");
    sonucKok.className = "ss-ortu ss-ortu--orta ss-ortu--sonuc";
    sonucKok.innerHTML = '<div class="ss-pop" role="dialog" aria-modal="true"><div class="ss-baslik ss-baslik--pop">ⓘ İŞLEM SONUCU</div>'
      + '<div class="ss-sn-ust"><div class="ss-sn-sim ss-sn-sim--' + durum + '">' + simge + '</div><div class="ss-sn-bas">' + esc(baslik) + '</div><div class="ss-sn-alt">' + esc(alt) + '</div></div>'
      + '<div class="ss-sn-liste">' + satir.join("") + '</div>' + topHtml
      + '<div class="ss-tuslar ss-tuslar--pop">' + tuslar + '</div></div>';
    sonucKok.addEventListener("click", function(ev){ if(ev.target === sonucKok) sonucKapat(); });
    document.body.appendChild(sonucKok);
    function bag(id, fn){ var el = document.getElementById(id); if(el) el.onclick = fn; }
    bag("ssSnKapat", sonucKapat);
    bag("ssSnGec", function(){ sonucKapat(); onizlemeyeGec(); });
    bag("ssSnTekrar", function(){ sonucKapat(); dinleEkrani("", true); });
    bag("ssSnDuzelt", function(){ sonucKapat(); dinleEkrani(D.metin, false, true); });
    bag("ssSnSec", function(){ sonucKapat(); D.sirali = true; siradakiSecim(); });
    bag("ssSnFirma", function(){ sonucKapat(); firmaAraEkrani(); });
  }

  // "Seçime Başla": bekleyen seçimler (önce firma, sonra ürünler) sırayla açılır;
  // hepsi bitince Anlaşılanlar ve yeniden İşlem Sonucu gösterilir.
  function siradakiSecim(){
    if(D.firmaSorgu && !D.musteri && D.firmaAdaylar.length > 1){ firmaHangisi(); return; }
    for(var i = 0; i < D.kalemler.length; i++){
      var k = D.kalemler[i];
      if(!k.secili && k.adaylar.length){ urunHangisi(i); return; }
    }
    D.sirali = false;
    ozetEkrani(true);
  }
  function secimSonrasi(){ if(D.sirali) siradakiSecim(); else ozetEkrani(false); }

  // ---- 5) HANGİSİ? ----
  function sayiyiBul(alt){
    var s = alt.join(" ");
    var t = belirtecle(s);
    for(var i = 0; i < t.length; i++){ if(/^\d+$/.test(t[i])) return parseInt(t[i], 10); }
    var sira = {birinci:1, ilk:1, ikinci:2, ucuncu:3, dorduncu:4, besinci:5, altinci:6, yedinci:7, sekizinci:8, dokuzuncu:9, onuncu:10};
    for(i = 0; i < t.length; i++){ if(sira[t[i]]) return sira[t[i]]; }
    var b = katla(s).trim(); if(b === "bir") return 1;
    return 0;
  }

  function hangisiEkrani(o){
    // o: {baslik, rozet, ses, satirlar:[html], secTus, cikarYazi, sec(i), cikar()}
    var secim = -1;
    goster(
      '<div class="ss-baslik">❓ ' + esc(o.baslik) + (o.rozet ? '<span class="ss-rozet ss-rozet--t">' + esc(o.rozet) + '</span>' : '') + '</div>'
      + '<div class="ss-ses">' + HOP_SVG + '<span>' + esc(o.ses) + '</span></div>'
      + '<div class="ss-adaylar">' + o.satirlar.map(function(h, i){ return '<button type="button" class="ss-aday" data-i="' + i + '"><span class="ss-no">' + (i + 1) + '</span>' + h + '</button>'; }).join("") + '</div>'
      + '<div class="ss-tuslar"><button type="button" class="ss-t ss-t--gri" id="ssCikar">' + esc(o.cikarYazi) + '</button><button type="button" class="ss-t ss-t--yesil" id="ssSec" disabled>Seç ✓</button></div>'
    );
    var secBtn = document.getElementById("ssSec");
    function isaretle(i){
      secim = i;
      kok.querySelectorAll(".ss-aday").forEach(function(el, n){ el.classList.toggle("ss-aday--on", n === i); });
      secBtn.disabled = false;
      var el = kok.querySelectorAll(".ss-aday")[i];
      if(el && el.scrollIntoView) try{ el.scrollIntoView({block:"nearest"}); }catch(e){}
    }
    kok.querySelectorAll(".ss-aday").forEach(function(el){ el.onclick = function(){ isaretle(+el.getAttribute("data-i")); }; });
    secBtn.onclick = function(){ if(secim >= 0){ dinlemeyiDurdur(); sustur(); o.sec(secim); } };
    document.getElementById("ssCikar").onclick = function(){ dinlemeyiDurdur(); sustur(); o.cikar(); };
    // Sesli geri bildirim YOK (14.12.2026, Abdullah): yalnız numara sesle söylenebilir.
    kisaDinle(function(alt){
      var n = sayiyiBul(alt);
      if(n >= 1 && n <= o.satirlar.length) isaretle(n - 1);
    });
  }

  function urunHangisi(i){
    var k = D.kalemler[i];
    var liste = k.adaylar.slice(0, 12);
    hangisiEkrani({
      baslik: "HANGİ ÜRÜN?", rozet: k.adet + " ADET",
      ses: (k.adaylar.yakin
          ? "“" + (k.duyulanAd || k.sorgu) + "” için tam eşleşme yok. En yakın " + k.adaylar.length + " ürün aşağıda; numarasını söyleyin ya da dokunun."
          : "“" + (k.duyulanAd || k.sorgu) + "” için " + k.adaylar.length + " ürün buldum. Numarasını söyleyin ya da dokunun.") + (k.adaylar.length > 12 ? " İlk 12 tanesi listede." : ""),
      satirlar: liste.map(function(a){
        var b = a.bilgi;
        return '<span class="ss-aday-ic"><span class="ss-aday-ad">' + esc(b.ad) + '</span><span class="ss-aday-kd">' + (b.berta ? '<span class="ss-b">BERTA: ' + esc(b.berta) + '</span>' : '') + (b.berta && b.abas ? ' · ' : '') + (b.abas ? '<span class="ss-a">ABAS: ' + esc(b.abas) + '</span>' : '') + '</span></span>'
          + '<span class="ss-aday-f"><small>LİSTE €</small>' + fmt(b.fiyat) + '</span>';
      }),
      cikarYazi: "Bu ürünü çıkar",
      sec: function(n){ k.secili = liste[n]; secimSonrasi(); },
      cikar: function(){ D.kalemler.splice(i, 1); secimSonrasi(); }
    });
  }

  function firmaHangisi(){
    var liste = D.firmaAdaylar.slice(0, 12);
    hangisiEkrani({
      baslik: "HANGİ FİRMA?", rozet: "",
      ses: buyukBas(D.firmaSorgu) + " için " + D.firmaAdaylar.length + " firma buldum. Numarasını söyleyin ya da dokunun.",
      satirlar: liste.map(function(m){
        var konum = ""; try{ konum = CustomerData.konumEtiket(m) || ""; }catch(e){}
        return '<span class="ss-aday-ic"><span class="ss-aday-ad">' + esc(m.ad) + '</span><span class="ss-aday-kd"><span class="ss-a">' + esc(m.id || "") + '</span>' + (konum ? ' · 📍 ' + esc(konum) : '') + '</span></span>';
      }),
      cikarYazi: "Vazgeç",
      sec: function(n){ D.musteri = liste[n]; secimSonrasi(); },
      cikar: function(){ D.sirali = false; ozetEkrani(false); }
    });
  }

  // Firma bulunamadığında "Firma Seç": kayıtlı firmalar içinde yazarak arama.
  function firmaAraEkrani(){
    dinlemeyiDurdur();
    goster(
      '<div class="ss-baslik">❓ FİRMA SEÇ</div>'
      + '<input type="search" class="ss-ara" id="ssFirmaAra" placeholder="Firma adı veya kodu yazın" autocomplete="off" value="' + esc(D.firmaSorgu ? buyukBas(D.firmaSorgu).split(" ")[0] : "") + '">'
      + '<div class="ss-adaylar" id="ssFirmaListe"></div>'
      + '<div class="ss-tuslar"><button type="button" class="ss-t ss-t--gri" id="ssCikar">Vazgeç</button></div>'
    );
    var giris = document.getElementById("ssFirmaAra"), kutu = document.getElementById("ssFirmaListe"), liste = [];
    function ciz(){
      var q = giris.value.trim();
      liste = (q ? firmaAdaylari(q) : []).slice(0, 12);
      if(q && !liste.length){ try{ liste = CustomerData.ara(q).slice(0, 12); }catch(e){} }
      kutu.innerHTML = liste.length ? liste.map(function(m, i){
        var konum = ""; try{ konum = CustomerData.konumEtiket(m) || ""; }catch(e){}
        return '<button type="button" class="ss-aday" data-i="' + i + '"><span class="ss-no">' + (i + 1) + '</span><span class="ss-aday-ic"><span class="ss-aday-ad">' + esc(m.ad) + '</span><span class="ss-aday-kd"><span class="ss-a">' + esc(m.id || "") + '</span>' + (konum ? ' · 📍 ' + esc(konum) : '') + '</span></span></button>';
      }).join("") : '<div class="ss-bos">' + (q ? "Bu adla kayıtlı firma yok." : "Aramak için firma adını yazın.") + '</div>';
      kutu.querySelectorAll(".ss-aday").forEach(function(el){
        el.onclick = function(){ D.musteri = liste[+el.getAttribute("data-i")]; D.firmaAdaylar = [D.musteri]; ozetEkrani(true); };
      });
    }
    giris.addEventListener("input", ciz);
    ciz();
    document.getElementById("ssCikar").onclick = function(){ ozetEkrani(false); };
  }

  // ============================================================
  // ÖNİZLEMEYE GEÇ — sepete işle, Sepet'in kendi ÖNİZLEME akışını çalıştır
  // ============================================================
  function onizlemeyeGec(){
    if(!D || eksikler().length || !D.kalemler.length) return;
    if(typeof CartData === "undefined" || typeof CustomerData === "undefined") return;
    dinlemeyiDurdur(); sustur();
    try{
      if(D.musteri && !D.firmaHazir){
        var onceki = CustomerData.seciliyiOku();
        var ayni = onceki && (onceki.id && D.musteri.id ? onceki.id === D.musteri.id : onceki.ad === D.musteri.ad);
        CustomerData.sec(D.musteri);
        try{ CustomerData.sonGoruntulendi(D.musteri.ad); }catch(e){}
        localStorage.setItem("weiconv2_sepet_musteri_baglantisi", "1");
        if(!ayni){ try{ localStorage.removeItem("weiconv2_secili_iletisim"); }catch(e){} }
      }
      var isk = D.iskonto || 0;
      D.kalemler.forEach(function(k){
        var b = k.secili.bilgi, idx = k.secili.idx;
        var liste = b.fiyat || 0, dip = CartData.dipFiyatOner(liste);
        var var_ = CartData.liste().some(function(u){ return u.idx === idx; });
        if(var_) CartData.hesaplandiIsaretle(idx, liste, dip, isk, k.adet, null);
        else CartData.ekle({idx: idx, ad: b.ad, berta: b.berta, abas: b.abas, listeFiyat: liste, dipFiyat: dip, iskonto: isk, adet: k.adet, hesaplandi: true});
      });
    }catch(e){
      goster('<div class="ss-baslik">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Sepete eklenemedi: ' + esc(e && e.message) + '</div><div class="ss-tuslar"><button type="button" class="ss-t ss-t--gri" id="ssVazgec">Kapat</button></div>');
      document.getElementById("ssVazgec").onclick = kapat;
      return;
    }
    var tip = D.tip;
    kapat();
    try{ if(typeof sayfayiCiz === "function") sayfayiCiz(); }catch(e){}
    var musteri = CustomerData.seciliyiOku();
    if(tip && musteri && typeof kaydetGercekIslem === "function" && typeof oncekiOnizlemeKaydiniTasi === "function"){
      secilenTip = tip; secilenTipBelli = true;
      try{ localStorage.setItem("weiconv2_onceden_secilen_tip", tip); }catch(e){}
      try{ if(typeof sayfayiCiz === "function") sayfayiCiz(); }catch(e){}
      oncekiOnizlemeKaydiniTasi(musteri, tip, function(){
        if(typeof kurTazeligeGetir === "function") kurTazeligeGetir(function(){ kaydetGercekIslem("gonder"); });
        else kaydetGercekIslem("gonder");
      });
      return;
    }
    if(tip && !musteri && typeof musterisizOnizlemeAc === "function"){
      musterisizWhatsappTip = tip;
      musterisizOnizlemeAc();
      return;
    }
    if(typeof kaydetTiklandi === "function") kaydetTiklandi("gonder");
  }

  // ============================================================
  // BAĞLAMA — Ana Sayfa tuşu ve Sepet mikrofonu
  // ============================================================
  function anaSayfaBagla(){
    var t = document.getElementById("ssAnaTus");
    if(!t) return;
    t.onclick = function(){ dinleEkrani("", true); };
  }

  function sepetBagla(){
    var satir = document.querySelector("#uaAramaBolumu .yeni-arama-satiri");
    if(!satir || document.getElementById("ssSepetMik")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "ssSepetMik"; b.className = "ss-sepet-mik";
    b.setAttribute("aria-label", "Sesli sipariş");
    b.innerHTML = MIK_SVG;
    b.onclick = function(){ dinleEkrani("", true); };
    satir.insertBefore(b, satir.firstChild);
    // Ana Sayfa'da söylenen metin: Sepet açılınca işlenir (2 dakikadan eskiyse yok sayılır).
    var k = null;
    try{ k = JSON.parse(localStorage.getItem(METIN_KEY) || "null"); localStorage.removeItem(METIN_KEY); }catch(e){}
    if(k && k.t && Date.now() - (k.z || 0) < 120000){
      setTimeout(function(){ anlaVeGoster(k.t); }, 300);
    }
  }

  function baslat(){
    anaSayfaBagla();
    sepetBagla();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat);
  else baslat();

  return {ac: function(){ dinleEkrani("", true); }, cozumle: cozumle, urunAdaylari: urunAdaylari, firmaAdaylari: firmaAdaylari, anla: anlaVeGoster};

})();
