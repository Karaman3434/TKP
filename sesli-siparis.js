/* sesli-siparis.js — TKP.27.12.26-16:27.1920 (YENİ DOSYA, 13.12.2026)
  ============================================================
  SESLİ SİPARİŞ — CANLI (14.12.2026, Abdullah: "arama motoru gibi, söyledikçe eşleşsin; 1-2 harfte öneri;
  karışık söyleyeyim, gerekli yerleri tahmin etsin, doldursun").
    • Ana Sayfa logo satırındaki 🎤 ve Sepet'teki 🎤 aynı tek popup'ı açar; program konuşmaz.
    • Söylenen ya da yazılan metin her değişimde yeniden çözülür: firma, ürün, adet, iskonto, işlem türü
      sırası serbest. Adet söylenmezse 1 (turuncu), iskonto söylenmezse %0.
    • Tahmin yanlışsa öneri çiplerine dokunulur; eşleşmeyen son sözler için firma/ürün önerisi gösterilir.
    • "Önizlemeye Geç" ürünleri sepete işler ve Sepet'in kendi ÖNİZLEME akışını çalıştırır (Ana Sayfa'da
      plan Sepet'e taşınır). Mail/WhatsApp gönderimi kullanıcının elindedir; bu dosya hiçbir şey göndermez.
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
        if(saf && !kod.length) break;                           // kod sayıyla başlamaz: "60 w44t" → adet 60 + w44t
        if(saf && /\d[a-z]+$/.test(kod[kod.length - 1] || "")) break;   // tamamlanmış koddan sonra sayı: "w44t 500"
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
      return {idx: r.idx, item: r.item, bilgi: bilgi, ad: ad, sik: sikistir(ad), kelime: kelime.concat(ek), asil: kelime.length,
        kod: katla(String(bilgi.berta || "") + " " + String(bilgi.abas || ""))};
    });
    urunIndeksBoy = tum.length;
    return urunIndeks;
  }

  function tokenPuani(t, u){
    if(/^\d+$/.test(t)){
      if(u.kelime.indexOf(t) >= 0) return 1;
      if(t.length >= 5 && u.kod.replace(/[^0-9 ]/g, "").split(" ").some(function(k){ return k && k.indexOf(t) === 0; })) return 1.5;
      // Canlı yazım: söylenmekte/yazılmakta olan sayı ("72" → "7200") — zayıf öneri puanı
      if(t.length >= 2 && u.kelime.some(function(w){ return w.length > t.length && w.indexOf(t) === 0; })) return 0.5;
      return 0;
    }
    // 1-2 harf (canlı yazım): söz başlangıcı eşleşmesi zayıf puan alır — öneri listesi için
    if(t.length === 1) return u.kelime.indexOf(t) >= 0 ? 1 : (u.kelime.some(function(w){ return w.indexOf(t) === 0; }) ? 0.4 : 0);
    if(u.kelime.indexOf(t) >= 0) return 1;
    if(t.length === 2) return u.kelime.some(function(w){ return w.indexOf(t) === 0; }) ? 0.55 : 0;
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
    if(tanima){ try{ tanima.onend = null; tanima.onresult = null; tanima.onerror = null; tanima.abort(); }catch(e){} }
    tanima = null; dinliyor = false;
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
    kok.addEventListener("click", function(ev){ if(ev.target === kok && !(C && C.acik)) kapat(); });
    document.body.appendChild(kok);
    return kok;
  }

  function kapat(){
    dinlemeyiDurdur(); sustur();
    if(C){ C.acik = false; }
    canliDurdur();
    clearTimeout(hesapZaman);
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

  // ============================================================
  // CANLI SESLİ SİPARİŞ (14.12.2026, Abdullah: "arama motoru gibi… söyledikçe popup'ta hemen eşleşsin,
  // 1-2 harfte öneride bulunsun; karışık söyleyeyim, gerekli yerleri tahmin etsin, doldursun")
  //  • Söylenen/yazılan metin her değişimde yeniden çözülür; sıra önemli değil.
  //  • Her söz parçası hem firma listesinde hem ürün kataloğunda puanlanır, en iyi uyduğu yere konur.
  //  • Adet söylenmezse 1 yazılır (turuncu "ADET SÖYLENMEDİ"); iskonto söylenmezse %0.
  //  • Tahmin yanlışsa altındaki öneri çiplerine dokunulur; her dokunuş o ana kadarkini sabitler.
  // ============================================================
  var FIRMA_KELIME = /^(firma|firmasi|firmasina|firmaya|firmanin|firmasinin|firmamiz|sirket|sirketi|sirketine|sirketinin|musteri|musterisi|musteriye|musterimiz|cari|carisi|cariye|adina|kodlu)$/;
  var ISK_KELIME = /^(iskonto|iskontolu|iskontoyla|iskontoile|indirim|indirimli|indirimle)$/;
  var OLCU = /^(ml|l|g|kg|mm|cm|m|lt|gr)$/;

  function tipIskontoAyikla(tk, kul, s){
    for(var i = 0; i < tk.length; i++){
      var tp = tipBul(tk[i]);
      if(tp){ s.tip = tp; kul[i] = true; continue; }
      if(tk[i] === "yuzde" && sayiMi(tk[i+1] || "")){
        s.iskonto = sayiDeger(tk[i+1]); kul[i] = kul[i+1] = true;
        var k = i + 2;
        while(tk[k] && ISK_KELIME.test(tk[k])){ kul[k] = true; k++; }
        continue;
      }
      if(tk[i] === "yuzde"){ kul[i] = true; continue; }
      if(/^(iskonto|indirim)/.test(tk[i])){
        kul[i] = true;
        if(s.iskonto === null && sayiMi(tk[i+1] || "") && !BIRIM.test(tk[i+2] || "")){ s.iskonto = sayiDeger(tk[i+1]); kul[i+1] = true; }
        else if(s.iskonto === null && i > 0 && sayiMi(tk[i-1]) && !kul[i-1]){ s.iskonto = sayiDeger(tk[i-1]); kul[i-1] = true; }
      }
    }
    if(s.iskonto !== null && (s.iskonto < 0 || s.iskonto > 100)) s.iskonto = null;
  }

  // ---- Ürün puanı: söz başına tüm katalog dizisi bir kez hesaplanır (canlı yazımda hızlı) ----
  var tokenOnbellek = {}, onbellekIndeks = null;
  function urunTokenDizi(t){
    var ind = urunIndeksi();
    if(onbellekIndeks !== ind){ tokenOnbellek = {}; onbellekIndeks = ind; }
    if(!tokenOnbellek[t]){
      var a = new Float32Array(ind.length);
      for(var i = 0; i < ind.length; i++) a[i] = tokenPuani(t, ind[i]);
      tokenOnbellek[t] = a;
    }
    return tokenOnbellek[t];
  }
  // tokens: söz parçası → [{u, p, guclu}] en iyiden kötüye (her söz ürünün adında/kodunda bulunmalı)
  function urunParca(tokens){
    var ind = urunIndeksi();
    var q = tokens.map(vw);
    var diz = q.map(urunTokenDizi);
    var qSik = sikistir(q.join(""));
    var liste = [];
    for(var i = 0; i < ind.length; i++){
      var p = 0, ok = true, guclu = false;
      for(var k = 0; k < diz.length; k++){
        var v = diz[k][i];
        if(v <= 0){ ok = false; break; }
        p += v; if(v >= 0.75) guclu = true;
      }
      if(!ok) continue;
      if(qSik.length >= 4 && ind[i].sik.indexOf(qSik) >= 0) p += 0.5;
      // Eşitlikte adında kod aynen yazan ürün öne ("w44t" → "W44T Sprey", "W 44 T 1 L" değil)
      for(k = 0; k < q.length; k++){ var yer = ind[i].kelime.indexOf(q[k]); if(yer >= 0 && yer < ind[i].asil) p += 0.01; }
      liste.push({u: ind[i], p: p, guclu: guclu});
    }
    liste.sort(function(a, b){ return (b.p - a.p) || (a.u.bilgi.ad.length - b.u.bilgi.ad.length); });
    return liste;
  }

  // ---- Firma puanı ----
  var firmaIndeks = null, firmaIndeksBoy = -1;
  function firmaIndeksi(){
    if(typeof CustomerData === "undefined") return [];
    var tum = CustomerData.ara("") || [];
    if(firmaIndeks && firmaIndeksBoy === tum.length) return firmaIndeks;
    firmaIndeks = tum.map(function(m){
      var ad = katla(m.ad || "");
      return {m: m, kelime: ad.split(/[^a-z0-9]+/).filter(Boolean), sik: sikistir(ad), id: katla(m.id || "").replace(/[^0-9]/g, "")};
    });
    firmaIndeksBoy = tum.length;
    return firmaIndeks;
  }
  function firmaTokenPuani(t, f){
    if(/^\d+$/.test(t)) return (f.id && t.replace(/^0+/, "") && f.id.replace(/^0+/, "") === t.replace(/^0+/, "")) ? 1 : 0;
    if(f.kelime.indexOf(t) >= 0) return 1;
    var i, w;
    for(i = 0; i < f.kelime.length; i++){
      w = f.kelime[i];
      if(w.length > t.length && w.indexOf(t) === 0) return t.length >= 3 ? 0.85 : (t.length === 2 ? 0.6 : 0.35);
    }
    if(t.length >= 3 && f.sik.indexOf(t) >= 0) return 0.6;
    if(t.length >= 4){
      for(i = 0; i < f.kelime.length; i++){
        w = f.kelime[i];
        if(w.length >= 4 && mesafe(t, w) <= (t.length >= 8 ? 2 : 1)) return 0.8;
      }
    }
    return 0;
  }
  function firmaParca(tokens){
    var liste = [];
    firmaIndeksi().forEach(function(f){
      var p = 0, guclu = false;
      for(var k = 0; k < tokens.length; k++){
        var v = firmaTokenPuani(tokens[k], f);
        if(v <= 0) return;
        p += v; if(v >= 0.8) guclu = true;
      }
      liste.push({m: f.m, p: p, guclu: guclu});
    });
    liste.sort(function(a, b){ return (b.p - a.p) || String(a.m.ad).localeCompare(String(b.m.ad), "tr"); });
    return liste;
  }

  // Uzun parça bölünmüş parçalardan değerli: "w44t 500 ml" tek ürün, "w44t" + "500 ml" iki ürün değil.
  function parcaDegeri(p, uzunluk){ return p * (1 + 0.3 * (uzunluk - 1)) - 0.5; }

  // ---- Metni çöz: tür, iskonto, firma ve ürünler (sıra serbest) ----
  function canliCozumle(metin){
    var tk = belirtecle(metin);
    var kul = tk.map(function(){ return false; });
    var s = {tip: "", iskonto: null, firma: null, urunler: [], oneri: ""};
    tipIskontoAyikla(tk, kul, s);
    // Elemanlar: {tur:"tok", t} | {tur:"adet", n} | {tur:"sinir", firma}
    var el = [], parca = [];
    function bosalt(){
      if(parca.length){ urunSorgusuHazirla(parca).forEach(function(t){ el.push({tur: "tok", t: t}); }); parca = []; }
    }
    for(var i = 0; i < tk.length; i++){
      if(kul[i] || tk[i] === ","){ bosalt(); el.push({tur: "sinir"}); continue; }
      if(sayiMi(tk[i]) && BIRIM.test(tk[i+1] || "")){ bosalt(); el.push({tur: "adet", n: sayiDeger(tk[i])}); i++; continue; }
      if(FIRMA_KELIME.test(tk[i])){ bosalt(); el.push({tur: "sinir", firma: true}); continue; }
      if(BIRIM.test(tk[i])){ bosalt(); el.push({tur: "sinir"}); continue; }
      parca.push(tk[i]);
    }
    bosalt();

    // En iyi bölüşüm (dinamik programlama): her söz dizisi ürün mü, firma mı, boş mu?
    var N = el.length, YOK = -1e9;
    var en = [], geri = [];
    for(i = 0; i <= N; i++){ en.push([YOK, YOK]); geri.push([null, null]); }
    en[0][0] = 0;
    var urunOnb = {}, firmaOnb = {};
    function rahatla(j, f, deger, kayit){ if(deger > en[j][f] + 1e-9){ en[j][f] = deger; geri[j][f] = kayit; } }
    for(i = 0; i < N; i++){
      for(var f = 0; f < 2; f++){
        if(en[i][f] === YOK) continue;
        if(el[i].tur !== "tok"){ rahatla(i + 1, f, en[i][f], {i: i, f: f, tur: "gec"}); continue; }
        rahatla(i + 1, f, en[i][f] - 0.05, {i: i, f: f, tur: "atla"});
        var toks = [];
        for(var j = i + 1; j <= Math.min(N, i + 6); j++){
          if(el[j-1].tur !== "tok") break;
          toks.push(el[j-1].t);
          var anahtar = toks.join(" ");
          var hepSayi = toks.every(function(t){ return /^\d+$/.test(t); });
          var hepOlcu = toks.every(function(t){ return OLCU.test(t); });
          // Ürün: en az bir güçlü eşleşme; yalnız kısa sayı (adet olabilir) ya da yalnız birim ürün sayılmaz
          if(!hepOlcu && !(hepSayi && toks.every(function(t){ return t.length < 4; }))){
            if(!urunOnb.hasOwnProperty(anahtar)) urunOnb[anahtar] = urunParca(toks);
            var ul = urunOnb[anahtar];
            // Sonu kısa sayıyla biten parça ("plastik 60") çoğunlukla sonraki ürünün adetidir: düşük değer
            var sondaAdet = toks.length > 1 && /^\d{1,3}$/.test(toks[toks.length - 1]) ? 0.8 : 0;
            if(ul.length && ul[0].guclu) rahatla(j, f, en[i][f] + parcaDegeri(ul[0].p, toks.length) - sondaAdet, {i: i, f: f, tur: "urun", liste: ul, toks: toks.slice()});
          }
          if(f === 0 && !hepOlcu){
            if(!firmaOnb.hasOwnProperty(anahtar)) firmaOnb[anahtar] = firmaParca(toks);
            var fl = firmaOnb[anahtar];
            if(fl.length && fl[0].guclu){
              var bonus = (el[j] && el[j].tur === "sinir" && el[j].firma) ? 0.6 : 0;
              rahatla(j, 1, en[i][f] + parcaDegeri(fl[0].p, toks.length) + bonus, {i: i, f: f, tur: "firma", liste: fl, toks: toks.slice()});
            }
          }
        }
      }
    }
    var son = en[N][1] > en[N][0] ? 1 : 0;
    var dizi = [], konum = N, fs = son;
    while(konum > 0){
      var g = geri[konum][fs];
      if(!g) break;
      if(g.tur === "gec") dizi.unshift(el[g.i]);
      else if(g.tur === "atla") dizi.unshift({tur: /^\d+$/.test(el[g.i].t) ? "sayi" : "kalan", t: el[g.i].t});
      else dizi.unshift({tur: g.tur, liste: g.liste, toks: g.toks});
      konum = g.i; fs = g.f;
    }

    // Adetler: "60 adet w44t" → sonraki ürüne, "w44t 60 adet" → önceki ürüne. Her iki yanında ürün varsa
    // konuşmanın genel düzenine bakılır (ilk adet ilk üründen önce söylendiyse ileri).
    var ilkAdet = -1, ilkUrun = -1;
    dizi.forEach(function(d, n){
      if(d.tur === "adet" && ilkAdet < 0) ilkAdet = n;
      if(d.tur === "urun" && ilkUrun < 0) ilkUrun = n;
    });
    var ileri = ilkAdet >= 0 && (ilkUrun < 0 || ilkAdet < ilkUrun);
    function komsu(n, yon){
      for(var x = n + yon; x >= 0 && x < dizi.length; x += yon){
        var t = dizi[x].tur;
        if(t === "urun") return x;
        if(t === "kalan" && DOLGU.test(dizi[x].t)) continue;
        return -1;
      }
      return -1;
    }
    var adetIcin = {};
    dizi.forEach(function(d, n){
      if(d.tur !== "adet" && !(d.tur === "sayi" && +d.t > 0 && +d.t <= 100000)) return;
      var once = komsu(n, -1), sonra = komsu(n, 1);
      if(d.tur === "sayi"){ if(sonra >= 0 && !adetIcin.hasOwnProperty(sonra)) adetIcin[sonra] = +d.t; return; }
      var hedef = (sonra >= 0 && once < 0) ? sonra : (once >= 0 && sonra < 0) ? once : (sonra >= 0 ? (ileri ? sonra : once) : -1);
      if(hedef < 0){
        // Yanında ürün yok: düzene göre en yakın adetsiz ürün
        for(var x = n + (ileri ? 1 : -1); x >= 0 && x < dizi.length; x += (ileri ? 1 : -1)){
          if(dizi[x].tur === "urun" && !adetIcin.hasOwnProperty(x)){ hedef = x; break; }
        }
      }
      if(hedef >= 0 && !adetIcin.hasOwnProperty(hedef)) adetIcin[hedef] = d.n;
    });
    var urunler = [];
    dizi.forEach(function(d, n){
      if(d.tur === "urun"){
        var l = d.liste, en0 = l[0];
        var esit = l.filter(function(x){ return Math.abs(x.p - en0.p) < 1e-6; }).length;
        urunler.push({u: en0.u, alt: l.slice(1, 5).map(function(x){ return x.u; }), belirsiz: esit > 1, duyulan: d.toks.join(" "),
          adet: adetIcin.hasOwnProperty(n) ? adetIcin[n] : null});
      } else if(d.tur === "firma"){
        var fl0 = d.liste;
        s.firma = {m: fl0[0].m, alt: fl0.slice(1, 4).map(function(x){ return x.m; }), belirsiz: fl0.length > 1 && Math.abs(fl0[1].p - fl0[0].p) < 1e-6, duyulan: d.toks.join(" ")};
      }
    });
    urunler.forEach(function(k){ if(k.adet === null){ k.adet = 1; k.adetYok = true; } });
    s.urunler = urunler;
    // Öneri: sondaki eşleşmeyen sözler (yazılmakta/söylenmekte olan) — 1-2 harfte bile öneri
    var kalan = [];
    for(var z = dizi.length - 1; z >= 0; z--){
      if(dizi[z].tur === "kalan") kalan.unshift(dizi[z].t);
      else if(dizi[z].tur === "sayi" || dizi[z].tur === "sinir") continue;
      else break;
    }
    s.oneri = kalan.filter(function(t){ return !DOLGU.test(t) || t.length > 2; }).join(" ");
    return s;
  }

  // Öneri listeleri (1-2 harf de olabilir): ürünlerde söz başı/içinde, firmalarda ad başlangıcı
  function oneriBul(q){
    var toks = q.split(/\s+/).filter(Boolean);
    var u = toks.length ? urunParca(toks).slice(0, 5).map(function(x){ return x.u; }) : [];
    var f = toks.length ? firmaParca(toks).slice(0, 3).map(function(x){ return x.m; }) : [];
    return {urun: u, firma: f};
  }

  // ---- CANLI EKRAN ----
  var C = null;
  var canliTanima = null, canliIstek = false, hesapZaman = null;

  function bosSabit(){ return {firma: null, firmaYok: false, tip: "", iskonto: null, urunler: []}; }

  function birlesik(){
    var s = C.sonuc || {tip: "", iskonto: null, firma: null, urunler: [], oneri: ""};
    var firma = null, kaynak = "";
    if(C.sabit.firma){ firma = C.sabit.firma; kaynak = C.sabit.firmaKaynak || "secim"; }
    else if(s.firma && !C.sabit.firmaYok){ firma = s.firma; kaynak = "tahmin"; }
    else if(!C.sabit.firmaYok && C.secili){ firma = {m: C.secili, alt: []}; kaynak = "secili"; }
    return {
      firma: firma, firmaKaynak: kaynak,
      tip: s.tip || C.sabit.tip,
      iskonto: s.iskonto !== null ? s.iskonto : (C.sabit.iskonto !== null ? C.sabit.iskonto : 0),
      urunler: C.sabit.urunler.concat(s.urunler),
      oneri: s.oneri
    };
  }

  // Dokunulan her düzeltme o ana kadar anlaşılanı sabitler; metin kutusu boşalır, söylemeye devam edilir.
  function sabitle(){
    var b = birlesik();
    if(b.firma && !C.sabit.firma && b.firmaKaynak === "tahmin"){ C.sabit.firma = b.firma; C.sabit.firmaKaynak = "tahmin"; }
    C.sabit.tip = b.tip;
    C.sabit.iskonto = b.iskonto;
    C.sabit.urunler = b.urunler;
    C.metin = ""; C.taban = ""; C.sonuc = null;
    var ta = document.getElementById("ssCMetin");
    if(ta){ ta.value = ""; boyutla(ta); }
    if(canliIstek && canliTanima){ try{ canliTanima.abort(); }catch(e){} }   // onend yeniden başlatır (eski sonuçlar sıfırlanır)
  }

  function boyutla(ta){
    if(!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(Math.max(ta.scrollHeight, 54), 130) + "px";
  }

  function canliAc(){
    dinlemeyiDurdur();
    var secili = null;
    try{ secili = (typeof CustomerData !== "undefined") ? CustomerData.seciliyiOku() : null; }catch(e){}
    C = {acik: true, sabit: bosSabit(), metin: "", taban: "", sonuc: null, secili: (secili && secili.ad) ? secili : null, hata: ""};
    urunVerisiYukle();
    goster(
      '<div class="ss-baslik ss-baslik--pop">🎤 SESLİ SİPARİŞ<span class="ss-rozet" id="ssCRozet" hidden>● DİNLİYOR</span></div>'
      + '<div class="ss-c-gir"><button type="button" class="ss-c-mik" id="ssCMik" aria-label="Dinle / durdur"><span>' + MIK_SVG + '</span></button>'
      + '<textarea class="ss-c-kutu" id="ssCMetin" rows="1" placeholder="Söyleyin ya da yazın…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>'
      + '<div class="ss-c-ipucu" id="ssCIpucu"></div>'
      + '<div id="ssCGovde"></div>'
      + '<div class="ss-tuslar ss-tuslar--pop"><button type="button" class="ss-t ss-t--gri" id="ssCVazgec">Vazgeç</button><button type="button" class="ss-t ss-t--yesil ss-t--genis" id="ssCGec" disabled>Önizlemeye Geç ›</button></div>',
      true
    );
    kok.querySelector(".ss-pop").classList.add("ss-pop--canli");
    var ta = document.getElementById("ssCMetin");
    ta.addEventListener("focus", function(){ if(canliIstek) canliDurdur(); });
    ta.addEventListener("input", function(){ C.metin = ta.value; C.taban = ta.value; boyutla(ta); hesaplaGecikmeli(); });
    document.getElementById("ssCMik").onclick = function(){ if(canliIstek) canliDurdur(); else { ta.blur(); canliDinle(); } };
    document.getElementById("ssCVazgec").onclick = kapat;
    document.getElementById("ssCGec").onclick = function(){ if(!this.disabled) canliOnizleme(); };
    var gv = document.getElementById("ssCGovde");
    gv.addEventListener("click", govdeTik);
    gv.addEventListener("focusin", girisOdak);
    gv.addEventListener("input", girisYaz);
    gv.addEventListener("keydown", function(ev){ if(ev.key === "Enter" && ev.target.getAttribute && ev.target.getAttribute("data-g")){ ev.preventDefault(); ev.target.blur(); } });
    hesapla();
    if(TanimaSinifi) canliDinle();
    else { C.hata = "Bu tarayıcıda ses tanıma yok — yazın ya da klavyedeki 🎤 ile söyleyin."; durumCiz(); }
  }

  function durumCiz(){
    var r = document.getElementById("ssCRozet"), m = document.getElementById("ssCMik"), ip = document.getElementById("ssCIpucu");
    if(!r) return;
    var acik = !!(canliIstek && canliTanima);
    r.hidden = !acik;
    m.classList.toggle("ss-c-mik--canli", acik);
    m.classList.toggle("ss-c-mik--kapali", !acik);
    ip.textContent = C.hata || (acik ? "Karışık söyleyin — firma, ürün, adet ve iskonto kendiliğinden yerleşir."
      : "Mikrofona dokunup söyleyin ya da yazın — 1-2 harf yeter, sıra önemli değil.");
  }

  function canliDurdur(){
    canliIstek = false;
    var r = canliTanima; canliTanima = null;
    if(r){ try{ r.abort(); }catch(e){} }
    durumCiz();
  }

  // Android'de aynı söz büyüyerek tekrar "kesin" gelebilir: öncekinin devamıysa yerine konur.
  function sonucMetni(ev){
    var kesin = [], ara = "";
    for(var i = 0; i < ev.results.length; i++){
      var t = String(ev.results[i][0].transcript || "").trim();
      if(!t) continue;
      if(ev.results[i].isFinal){
        var son = kesin[kesin.length - 1];
        if(son && katla(t).indexOf(katla(son)) === 0) kesin[kesin.length - 1] = t;
        else if(son !== t) kesin.push(t);
      } else ara += " " + t;
    }
    return (kesin.join(" ") + ara).trim();
  }

  function canliDinle(){
    if(!TanimaSinifi || !C || !C.acik) return;
    var eski = canliTanima; canliTanima = null;
    if(eski){ try{ eski.abort(); }catch(e){} }
    C.hata = "";
    C.taban = C.metin;
    try{
      var r = new TanimaSinifi();
      r.lang = "tr-TR"; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
      r.onresult = function(ev){
        if(canliTanima !== r || !C) return;
        var yeni = sonucMetni(ev);
        C.metin = (C.taban ? C.taban + " " : "") + yeni;
        var ta = document.getElementById("ssCMetin");
        if(ta){ ta.value = C.metin; boyutla(ta); ta.scrollTop = ta.scrollHeight; }
        hesaplaGecikmeli();
      };
      r.onerror = function(ev){
        var h = ev && ev.error;
        if(h === "not-allowed" || h === "service-not-allowed"){ canliIstek = false; if(C) C.hata = "Mikrofon izni yok — yazın ya da klavyedeki 🎤 ile söyleyin."; }
      };
      r.onend = function(){
        if(canliTanima !== r) return;
        canliTanima = null;
        // Tarayıcı sessizlikte dinlemeyi kendisi bitirir: popup açıksa yeniden başlar (söylenenler korunur).
        if(canliIstek && C && C.acik) setTimeout(function(){ if(canliIstek && C && C.acik && !canliTanima) canliDinle(); }, 250);
        else durumCiz();
      };
      canliTanima = r; canliIstek = true;
      r.start();
    }catch(e){
      canliTanima = null; canliIstek = false;
      C.hata = "Ses tanıma başlatılamadı — yazın ya da klavyedeki 🎤 ile söyleyin.";
    }
    durumCiz();
  }

  function hesaplaGecikmeli(){
    clearTimeout(hesapZaman);
    hesapZaman = setTimeout(hesapla, 120);
  }

  function hesapla(){
    if(!C || !C.acik) return;
    if(!verilerHazir()){
      var g = document.getElementById("ssCGovde");
      if(g) g.innerHTML = '<div class="ss-bekle">Ürün listesi yükleniyor…</div>';
      clearTimeout(hesapZaman);
      hesapZaman = setTimeout(hesapla, 300);
      return;
    }
    C.sonuc = C.metin.trim() ? canliCozumle(C.metin) : null;
    canliCiz();
  }

  function isaretle(ad, q){
    // q'daki sözlerin ad içindeki başlangıçlarını sarıyla işaretler
    var h = esc(ad);
    if(!q) return h;
    var adK = katla(ad);
    var araliklar = [];
    q.split(/\s+/).filter(Boolean).forEach(function(t){
      var re = new RegExp("(^|[^a-z0-9])(" + t.replace(/[^a-z0-9]/g, "") + ")", "g"), m;
      if(!t.replace(/[^a-z0-9]/g, "")) return;
      while((m = re.exec(adK))){ araliklar.push([m.index + m[1].length, m.index + m[1].length + m[2].length]); if(re.lastIndex === m.index) re.lastIndex++; }
    });
    if(!araliklar.length || adK.length !== ad.length) return h;
    araliklar.sort(function(a, b){ return a[0] - b[0]; });
    var out = "", p = 0;
    araliklar.forEach(function(a){ if(a[0] < p) return; out += esc(ad.slice(p, a[0])) + "<mark>" + esc(ad.slice(a[0], a[1])) + "</mark>"; p = a[1]; });
    return out + esc(ad.slice(p));
  }

  function kodSatiri(b){
    return (b.berta ? '<span class="ss-b">BERTA: ' + esc(b.berta) + '</span>' : '') + (b.berta && b.abas ? ' · ' : '') + (b.abas ? '<span class="ss-a">ABAS: ' + esc(b.abas) + '</span>' : '');
  }
  function firmaAlt(m){
    var konum = ""; try{ konum = CustomerData.konumEtiket(m) || ""; }catch(e){}
    return '<span class="ss-a">' + esc(m.id || "") + '</span>' + (konum ? ' · 📍 ' + esc(konum) : '');
  }

  var TIPLER = ["siparis", "teklif", "proforma", "numune"];
  var TIP_KISA = {siparis: "Sipariş", teklif: "Teklif", proforma: "Proforma", numune: "Numune"};

  // 27.12.2026 (Abdullah): ÜRÜNLER bölümü bizim STANDART ÜRÜN KARTI — Sepet / Gönder / Belge Önizleme ile aynı kod
  // (HareketTablo.urunTablosuHtml + belge-urun-kart.css) ve aynı GENEL TOPLAM kutusu (HareketTablo.genelToplamHtml).
  // Ana Sayfa'da bu dosyalar yüklü değil: sesli pencere ilk açılışında yüklenir.
  var DIP_ORANI = 0.3635;   // cart-data.js DIP_FIYAT_ORANI ile aynı
  var tabloHazir = false, tabloYukleniyor = false;
  function tabloYukle(){
    if(tabloHazir || tabloYukleniyor) return;
    [["belge-style.css", "TKP.13.12.26-10:23.1858"], ["belge-urun-kart.css", "TKP.22.12.26-13:42.1871"], ["belge-sayisal-hucre-ortak.css", "TKP.13.12.26-10:23.1858"]].forEach(function(c){
      if(document.querySelector("link[href*='" + c[0] + "']")) return;
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = c[0] + "?v=" + c[1]; document.head.appendChild(l);
    });
    if(typeof HareketTablo !== "undefined"){ tabloHazir = true; return; }
    tabloYukleniyor = true;
    var sc = document.createElement("script"); sc.src = "hareket-tablo.js?v=TKP.26.12.26-23:06.1912";
    sc.onload = function(){ tabloHazir = true; tabloYukleniyor = false; if(C && C.acik) canliCiz(); };
    sc.onerror = function(){ tabloYukleniyor = false; };
    document.head.appendChild(sc);
  }
  function kurOku(){ var k = parseFloat(localStorage.getItem("weicon_kur")); return k > 0 ? k : 0; }
  function satirHesapla(u, kur){
    if(typeof CartData !== "undefined" && CartData.hesapla) return CartData.hesapla(u, kur, 20);
    var liste = +u.listeFiyat || 0, isk = +u.iskonto || 0, adet = +u.adet || 1, net = liste - liste * isk / 100;
    var prim = isk > 60 ? 0 : (net - (+u.dipFiyat || 0)) * adet * 0.22;
    return {iskontoluFiyat: net, toplamEuro: net * adet, mudurPrim: prim, mudurPrimTL: prim * kur};
  }

  function canliCiz(){
    var g = document.getElementById("ssCGovde");
    if(!g) return;
    var b = birlesik();
    C.son = b;
    var h = "";
    // FİRMA
    h += '<div class="ss-c-et">FİRMA</div>';
    if(b.firma){
      var rz = b.firmaKaynak === "secili" ? '<span class="ss-c-rz ss-c-rz--m">SEÇİLİ MÜŞTERİ</span>'
        : (b.firma.belirsiz ? '<span class="ss-c-rz ss-c-rz--t">BİRDEN ÇOK UYUYOR</span>' : '<span class="ss-c-rz">' + (b.firmaKaynak === "secim" ? "✓ SEÇİLDİ" : "✓ TAHMİN") + '</span>');
      h += '<div class="ss-c-kart ss-c-kart--on' + (b.firma.belirsiz ? ' ss-c-kart--t' : '') + '"><div class="ss-c-ic"><b>' + esc(b.firma.m.ad) + '</b><small>' + firmaAlt(b.firma.m) + '</small></div>' + rz
        + '<button type="button" class="ss-c-sil" data-e="firmaSil" aria-label="Firmayı kaldır">✕</button></div>';
      if(b.firma.alt && b.firma.alt.length) h += '<div class="ss-c-cipler">' + b.firma.alt.map(function(m, i){ return '<button type="button" class="ss-c-cip" data-e="firmaAlt" data-i="' + i + '">' + esc(m.ad) + '</button>'; }).join("") + '</div>';
    } else {
      h += '<div class="ss-c-kart ss-c-kart--bos"><div class="ss-c-ic"><b>Firma söylenmedi</b><small>Müşterisiz devam edilir (önizlemede seçilebilir)</small></div></div>';
    }
    // İŞLEM — altında ADET · İSKONTO elle giriş kutuları (27.12.2026, Abdullah)
    h += '<div class="ss-c-et">İŞLEM</div><div class="ss-c-tip">'
      + TIPLER.map(function(t){ return '<button type="button" class="ss-c-cip' + (b.tip === t ? ' ss-c-cip--on' : '') + '" data-e="tip" data-t="' + t + '">' + TIP_KISA[t] + '</button>'; }).join("")
      + '</div>';
    h += '<div class="ss-c-et">' + (b.urunler.length ? 'ADET · İSKONTO' : 'İSKONTO') + '<span>dokunup yazın</span></div><div class="ss-c-giris">'
      + b.urunler.map(function(k, i){
          return '<label class="ss-c-gk' + (k.adetYok ? ' ss-c-gk--t' : '') + '"><small>' + (b.urunler.length > 1 ? (i + 1) + '. ADET' : 'ADET') + '</small>'
            + '<input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-g="adet" data-i="' + i + '" value="' + esc(k.adetYok ? "" : sesSayi(k.adet)) + '" placeholder="' + esc(sesSayi(k.adet)) + '"></label>';
        }).join("")
      + '<label class="ss-c-gk ss-c-gk--isk"><small>İSK %</small><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-g="isk" value="' + esc(sesSayi(b.iskonto || 0)) + '"></label>'
      + '</div>';
    // ÖNERİLER (yazılan/söylenen son sözler için, 1-2 harften itibaren)
    if(b.oneri){
      var o = oneriBul(b.oneri);
      h += '<div class="ss-c-et">“' + esc(b.oneri) + '” İÇİN ÖNERİLER<span>dokunup seçin</span></div>';
      if(!o.urun.length && !o.firma.length) h += '<div class="ss-c-yok">Eşleşen firma ya da ürün yok — söylemeye/yazmaya devam edin.</div>';
      o.firma.forEach(function(m, i){
        h += '<button type="button" class="ss-c-kart ss-c-oneri" data-e="oneriFirma" data-i="' + i + '"><div class="ss-c-ic"><b>' + isaretle(m.ad, b.oneri) + '</b><small>' + firmaAlt(m) + '</small></div><span class="ss-c-rz ss-c-rz--m">FİRMA</span></button>';
      });
      o.urun.forEach(function(u, i){
        h += '<button type="button" class="ss-c-kart ss-c-oneri" data-e="oneriUrun" data-i="' + i + '"><div class="ss-c-ic"><b>' + isaretle(u.bilgi.ad, b.oneri) + '</b><small>' + kodSatiri(u.bilgi) + '</small></div><div class="ss-c-f"><small>LİSTE €</small>' + fmt(u.bilgi.fiyat) + '</div></button>';
      });
      C.oneriler = o;
    } else C.oneriler = null;
    h += '<div id="ssCUrunler">' + urunlerHtml(b) + '</div>';
    g.innerHTML = h;
    var gec = document.getElementById("ssCGec");
    gecGuncelle(b);
  }
  function gecGuncelle(b){
    var gec = document.getElementById("ssCGec");
    if(gec) gec.disabled = !b.urunler.some(function(k){ return k.onay; });
  }

  // ÜRÜNLER — standart ürün kartı (yanında duyulan söz, durum rozeti, ✕ ve alternatifler). Adet ve iskonto üstteki kutulardan.
  function urunlerHtml(b){
    var h = "";
    var toplam = 0, primTl = 0, kur = kurOku();
    if(b.urunler.length){
      tabloYukle();
      h += '<div class="ss-c-et">ÜRÜNLER (' + b.urunler.length + ')<span>yanlışsa alttaki önerilere dokunun</span></div>';
      b.urunler.forEach(function(k, i){
        var bi = k.u.bilgi, liste = bi.fiyat || 0;
        var su = {idx: k.u.idx, ad: bi.ad, berta: bi.berta || "", abas: bi.abas || "", listeFiyat: liste,
          dipFiyat: Math.round(liste * DIP_ORANI * 100) / 100, iskonto: b.iskonto || 0, adet: k.adet};
        var hs = satirHesapla(su, kur);
        // 27.12.2026 (Abdullah — seçenek A): GENEL TOPLAM yalnız SEPETE EKLE ile onaylanan ürünlerden.
        if(k.onay){
          toplam += hs.toplamEuro;
          if(hs.mudurPrim > 0) primTl += Math.round(hs.mudurPrimTL);
        }
        var uyari = k.adetYok ? "ADET SÖYLENMEDİ" : (k.belirsiz ? "BİRDEN ÇOK UYUYOR" : "");
        var kart = (tabloHazir && typeof HareketTablo !== "undefined")
          ? '<div class="ss-c-kart-std">' + HareketTablo.urunTablosuHtml([su], function(u){ return satirHesapla(u, kur); }, "", false, false, kur) + '</div>'
          : '<div class="ss-c-ad">' + esc(bi.ad) + '</div><div class="ss-c-kod">' + kodSatiri(bi) + '</div>';
        h += '<div class="ss-c-ur' + (uyari ? ' ss-c-ur--t' : '') + '">'
          + '<div class="ss-c-duy"><span>' + (k.duyulan ? 'Duyulan: “' + esc(k.duyulan) + '”' : 'Listeden seçildi') + '</span>'
          + '<span class="ss-c-rz' + (uyari ? ' ss-c-rz--t' : '') + '">' + (uyari || '✓ TAHMİN') + '</span>'
          + '<button type="button" class="ss-c-sil" data-e="urunSil" data-i="' + i + '" aria-label="Ürünü çıkar">✕</button></div>'
          + kart
          + '<button type="button" class="ss-c-ekle' + (k.onay ? ' ss-c-ekle--ok' : '') + '" data-e="onay" data-i="' + i + '">' + (k.onay ? '✓ SEPETTE · geri al' : '✓ SEPETE EKLE') + '</button>'
          + (k.alt && k.alt.length ? '<div class="ss-c-cipler">' + k.alt.map(function(a, n){ return '<button type="button" class="ss-c-cip" data-e="urunAlt" data-i="' + i + '" data-n="' + n + '">' + esc(a.bilgi.ad) + '</button>'; }).join("") + '</div>' : '')
          + '</div>';
      });
      var onayli = b.urunler.filter(function(k){ return k.onay; }).length;
      if(!onayli) h += '<div class="ss-c-yok ss-c-yok--gt">Doğru ürünlerde <b>✓ SEPETE EKLE</b>’ye dokunun — genel toplam ve önizleme yalnız sepete eklenenlerle yapılır.</div>';
      else h += (tabloHazir && typeof HareketTablo !== "undefined" && HareketTablo.genelToplamHtml)
        ? '<div class="ss-c-gt">' + HareketTablo.genelToplamHtml({genelToplam: toplam, kur: kur, primTl: primTl > 0 ? primTl : null}) + '</div>'
        : '<div class="ss-top ss-c-top"><small>GENEL TOPLAM</small><b>' + fmt(toplam) + ' EURO</b></div>';
    } else if(!b.oneri){
      h += '<div class="ss-c-et">ÜRÜNLER</div><div class="ss-c-yok">Örnek: “Hitit, 100 adet genel temizleyici, 60 adet W44T 500 ml, yüzde 50 iskonto, sipariş”</div>';
    }
    return h;
  }

  // ADET / İSK elle giriş: yazarken yalnız ürün kartları ve toplam yenilenir (kutu ve klavye yerinde kalır).
  function girisOdak(ev){
    var el = ev.target;
    if(!el || !el.getAttribute || !el.getAttribute("data-g") || !C) return;
    if(canliIstek) canliDurdur();
    if(C.sonuc) sabitle();
    try{ el.select(); }catch(e){}
  }
  function girisYaz(ev){
    var el = ev.target;
    if(!el || !el.getAttribute || !C) return;
    var tur = el.getAttribute("data-g");
    if(!tur) return;
    if(C.sonuc) sabitle();
    var n = parseFloat(String(el.value).replace(/\s/g, "").replace(",", "."));
    if(tur === "isk"){
      if(el.value.trim() === "") n = 0;
      if(isNaN(n) || n < 0 || n > 100) return;
      C.sabit.iskonto = n;
    } else {
      var k = C.sabit.urunler[+el.getAttribute("data-i")];
      if(!k || isNaN(n) || n <= 0) return;
      k.adet = n; k.adetYok = false;
      var lab = el.closest ? el.closest(".ss-c-gk") : null;
      if(lab) lab.classList.remove("ss-c-gk--t");
    }
    var b = birlesik(); C.son = b;
    var u = document.getElementById("ssCUrunler");
    if(u) u.innerHTML = urunlerHtml(b);
  }

  function govdeTik(ev){
    var el = ev.target.closest ? ev.target.closest("[data-e]") : null;
    if(!el || !C) return;
    var e = el.getAttribute("data-e"), i = +el.getAttribute("data-i");
    var b = C.son || birlesik();
    if(e === "oneriFirma" || e === "oneriUrun"){
      var o = C.oneriler;
      sabitle();
      if(e === "oneriFirma"){ C.sabit.firma = {m: o.firma[i], alt: []}; C.sabit.firmaKaynak = "secim"; C.sabit.firmaYok = false; }
      else C.sabit.urunler.push({u: o.urun[i], alt: [], adet: 1, adetYok: true, duyulan: ""});
      canliCiz(); return;
    }
    sabitle();
    var k = C.sabit.urunler[i];
    if(e === "firmaSil"){ C.sabit.firma = null; C.sabit.firmaYok = true; }
    else if(e === "firmaAlt"){ var f = b.firma, yeni = f.alt[i]; C.sabit.firma = {m: yeni, alt: [f.m].concat(f.alt.filter(function(x){ return x !== yeni; }))}; C.sabit.firmaKaynak = "secim"; C.sabit.firmaYok = false; }
    else if(e === "tip"){ var t = el.getAttribute("data-t"); C.sabit.tip = C.sabit.tip === t ? "" : t; }
    else if(e === "isk"){
      var v = window.prompt("İskonto (%)", sesSayi(C.sabit.iskonto || 0));
      if(v !== null){ var n = parseFloat(String(v).replace(",", ".")); if(!isNaN(n) && n >= 0 && n <= 100) C.sabit.iskonto = n; }
    }
    else if(e === "urunSil"){ C.sabit.urunler.splice(i, 1); }
    else if(e === "onay" && k){ k.onay = !k.onay; }
    else if(e === "urunAlt" && k){ var n2 = +el.getAttribute("data-n"), yeniU = k.alt[n2]; k.alt = [k.u].concat(k.alt.filter(function(x){ return x !== yeniU; })); k.u = yeniU; k.belirsiz = false; }
    else if((e === "eksi" || e === "arti") && k){ k.adet = Math.max(1, (k.adet || 1) + (e === "arti" ? 1 : -1)); k.adetYok = false; }
    else if(e === "adet" && k){
      var a = window.prompt("Adet", sesSayi(k.adet));
      if(a !== null){ var an = parseFloat(String(a).replace(",", ".")); if(!isNaN(an) && an > 0){ k.adet = an; k.adetYok = false; } }
    }
    canliCiz();
  }

  // ---- Önizlemeye Geç: Sepet'te doğrudan; Ana Sayfa'da plan Sepet'e taşınır ----
  var PLAN_KEY = "weiconv2_sesli_plan";
  function canliOnizleme(){
    var b = birlesik();
    var secilen = b.urunler.filter(function(k){ return k.onay; });   // yalnız SEPETE EKLE ile onaylananlar
    if(!secilen.length) return;
    canliDurdur();
    var musteri = b.firma ? b.firma.m : null;
    var plan = {musteri: musteri, firmaHazir: b.firmaKaynak === "secili", tip: b.tip, iskonto: b.iskonto || 0,
      kalemler: secilen.map(function(k){ return {adet: k.adet, idx: k.u.idx, berta: k.u.bilgi.berta || "", abas: k.u.bilgi.abas || "", ad: k.u.bilgi.ad}; })};
    if(typeof CartData !== "undefined" && document.getElementById("uaAramaBolumu")){ planUygula(plan); return; }
    try{ localStorage.setItem(PLAN_KEY, JSON.stringify(Object.assign({z: Date.now()}, plan))); }catch(e){}
    C.acik = false;
    goster('<div class="ss-baslik ss-baslik--pop">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Sepet açılıyor…</div>', true);
    window.location.href = "cart.html";
  }

  function planUygula(plan){
    var ind = urunIndeksi();
    var kalemler = [];
    plan.kalemler.forEach(function(p){
      var u = null;
      for(var i = 0; i < ind.length; i++){
        var bi = ind[i].bilgi;
        if(String(bi.berta || "") === p.berta && String(bi.abas || "") === p.abas && bi.ad === p.ad){ u = ind[i]; break; }
      }
      if(u) kalemler.push({adet: p.adet, secili: u});
    });
    if(!kalemler.length) return;
    D = {musteri: plan.musteri, firmaHazir: !!plan.firmaHazir, tip: plan.tip || "", iskonto: plan.iskonto || 0, firmaSorgu: "", kalemler: kalemler};
    onizlemeyeGec();
  }

  // Ana Sayfa'da ürün kataloğu yüklü değil: mikrofona basılınca product-data.js arkadan yüklenir.
  function urunVerisiYukle(){
    if(typeof ProductData !== "undefined" || document.getElementById("ssUrunJs")) return;
    var v = "";
    var ben = document.querySelector('script[src*="sesli-siparis.js"]');
    if(ben){ var m = (ben.getAttribute("src") || "").match(/\?v=.*$/); if(m) v = m[0]; }
    var s = document.createElement("script");
    s.id = "ssUrunJs"; s.src = "product-data.js" + v;
    document.head.appendChild(s);
  }
  // ---- Veriler hazır mı? (katalog ve cari listesi Firebase'den gelir) ----
  function verilerHazir(){
    var u = (typeof ProductData !== "undefined" && ProductData.katalogUzunluk) ? ProductData.katalogUzunluk() : 0;
    return u > 0;
  }

  function tipAdi(tip){
    try{ if(typeof TipEtiket !== "undefined" && TipEtiket.uzun[tip]) return TipEtiket.uzun[tip]; }catch(e){}
    return {siparis:"Sipariş", teklif:"Teklif", proforma:"Proforma", numune:"Numune"}[tip] || "";
  }

  function eksikler(){
    var e = [];
    if(D.firmaSorgu && !D.musteri) e.push("firma");
    D.kalemler.forEach(function(k){ if(!k.secili) e.push("urun"); });
    return e;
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
    // 24.12.2026: izinler ayrı — Kaydet izni yoksa doğrudan kaydetmez, Sepet'in kendi akışına bırakır (kaydetsiz önizleme).
    var kaydetIzni = (typeof cartKaydetIzniVarMi !== "function") || cartKaydetIzniVarMi();
    if(tip && musteri && kaydetIzni && typeof kaydetGercekIslem === "function" && typeof oncekiOnizlemeKaydiniTasi === "function"){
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
  // BAĞLAMA — Ana Sayfa logo satırındaki mikrofon ve Sepet mikrofonu
  // ============================================================
  function anaSayfaBagla(){
    var t = document.getElementById("ssAnaTus");
    if(!t) return;
    t.onclick = canliAc;
  }

  function sepetBagla(){
    var satir = document.querySelector("#uaAramaBolumu .yeni-arama-satiri");
    if(!satir || document.getElementById("ssSepetMik")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "ssSepetMik"; b.className = "ss-sepet-mik";
    b.setAttribute("aria-label", "Sesli sipariş");
    b.innerHTML = MIK_SVG;
    b.onclick = canliAc;
    satir.insertBefore(b, satir.firstChild);
    // Ana Sayfa'da hazırlanan plan: Sepet açılınca ürün listesi hazır olunca işlenir (5 dakikadan eskiyse yok sayılır).
    var plan = null;
    try{ plan = JSON.parse(localStorage.getItem(PLAN_KEY) || "null"); localStorage.removeItem(PLAN_KEY); }catch(e){}
    if(plan && plan.kalemler && Date.now() - (plan.z || 0) < 300000){
      goster('<div class="ss-baslik ss-baslik--pop">🎤 SESLİ SİPARİŞ</div><div class="ss-bekle">Sepet hazırlanıyor…</div>', true);
      var deneme = 0;
      (function bekle(){
        if(verilerHazir()){ planUygula(plan); return; }
        if(++deneme > 80){ kapat(); return; }
        setTimeout(bekle, 250);
      })();
    }
  }

  function baslat(){
    anaSayfaBagla();
    sepetBagla();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat);
  else baslat();

  return {ac: canliAc, cozumle: canliCozumle, oneri: oneriBul};

})();
