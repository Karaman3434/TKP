/*
  metin-belge.js — TKP.12.12.26-22:03.1855
  ======================================
  📝 METİN İLE GÖNDERİM (07.12.2026, Abdullah onayı — "B" düzeni + kapanış, akış görseli onaylandı)

  Sepetteki / işlemdeki ürünleri TABLO OLMADAN, alt alta düz metin olarak hazırlar:
    başlık (işlem türü · kod · tarih saat) → firma / adres / teslimat / yetkili / vade-fatura-kargo →
    her ürün ayrı blok (ad, Berta/Abas, adet, liste, iskonto, net, toplam) → ara toplam / KDV / genel toplam →
    (07.12.2026 Abdullah: kapanış/imza bölümü ve pencere seçim tuşları — Kodlar, Kapanış, TL, İmza — kaldırıldı;
     metin genel toplam çizgisiyle biter, kodlar her zaman yazılır.)
  Pencerede metin düzeltilebilir (yalnız o gönderim için). Alt tuşlar: Kopyala · WhatsApp (yazı mesajı) ·
  Mail (konu + gövde dolu) · PDF (onaylanan A4 tasarım: başlıkta yalnız işlem etiketi, sağda tarih + saat).

  PRİM ve DİP (maliyet) fiyatı bu metinde HİÇBİR ZAMAN yer almaz (müşteriye gidebilir).

  İZİNLER (Yönetici paneli › İzinler › 📨 Gönderim Kanalları — varsayılan açık):
    metinGonder    → bu özelliğin tamamı (tuşlar gizlenir, pencere açılmaz)
    whatsappGonder → penceredeki WhatsApp tuşu; mailGonder → Mail tuşu (ortak-yardimci.js kanalIzniVarMi)

  Kullanım: MetinBelge.ac({
    tip: "teklif"|"siparis"|"proforma"|"numune", kod, tarih (Date),
    musteri: {ad, kod} | null (müşterisiz hızlı gönderim: firma satırları yok),
    cari: {adres, teslimat, yetkili:{isim,telefon,eposta}, vade, fatura, kargo} | null,
    urunler: [...], kur, kdv, hesapla: function(u){ return {iskontoluFiyat, toplamEuro}; },
    telefon, eposta, mailKonu,
    kanal: "whatsapp"|"mail"   // (07.12.2026, tek Gönder penceresi) verilirse pencerede yalnız o kanalın gönder tuşu olur:
                               // metin görünür, düzeltilir, tek tuşla seçilen kanala gider (bkz. gonder-secim.js)
  })
*/
var MetinBelge = (function(){
  var TIP = {teklif:"FİYAT TEKLİFİ", siparis:"SİPARİŞ", proforma:"PROFORMA FATURA", numune:"NUMUNE"};
  var TIP_EN = {teklif:"QUOTATION", siparis:"ORDER", proforma:"PROFORMA INVOICE", numune:"SAMPLE"};
  var EN = false;
  function L(tr, en){ return EN ? en : tr; }
  function enAyarla(o){ EN = (typeof BelgeDil !== "undefined") && BelgeDil.en((o && o.musteri) || null); }
  var CIZGI = "----------------------------------------";

  function izinVar(){ try{ return typeof izinVarMi !== "function" || izinVarMi("metinGonder"); }catch(e){ return true; } }
  function kanalVar(k){ try{ return typeof kanalIzniVarMi !== "function" || kanalIzniVarMi(k); }catch(e){ return true; } }
  function uyar(m){ if(typeof hataGoster === "function") hataGoster(m); else alert(m); }
  function bilgi(m){ if(typeof bilgiGoster === "function") bilgiGoster(m); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function f2(n){ return (Math.round((n||0)*100)/100).toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2}); }
  function sayi(n){ var r = Math.round((parseFloat(n)||0)*100)/100; return (r % 1 === 0) ? String(r) : r.toLocaleString("tr-TR", {maximumFractionDigits:2}); }
  function iki(n){ return (n < 10 ? "0" : "") + n; }
  function tarihSaat(d){ d = d || new Date(); return iki(d.getDate()) + "." + iki(d.getMonth()+1) + "." + d.getFullYear() + " " + iki(d.getHours()) + ":" + iki(d.getMinutes()); }
  function etiket(et){ et = et + "            "; return et.slice(0, 12) + ": "; }   // "Liste fiyatı: " hizası

  // 07.12.2026: seçim tuşları kaldırıldı → sabit düzen (kodlar yazılır, satırlarda TL karşılığı yok)
  function secimOku(){ return {kodlar:true, tl:false}; }

  // ---- METİN ÜRETİMİ ----
  // sec: {kodlar, tl}; baslikSatiri: false ise ilk satır (işlem türü · kod · tarih) yazılmaz (PDF başlıkta gösterir)
  function metinUret(o, sec, baslikSatiri){
    sec = sec || secimOku();
    // MADDE 6c-2 (12.12.2026): belge dili İngilizce ise (dil.js BelgeDil, müşteri başına) metin İngilizce.
    enAyarla(o);
    function bt(v){ return EN ? BelgeDil.t(v, o.musteri || null) : v; }
    var s = [];
    var kur = parseFloat(o.kur) || 0, kdv = (o.kdv == null ? 20 : parseFloat(o.kdv)) || 0;
    if(baslikSatiri !== false){
      s.push(((EN ? TIP_EN : TIP)[o.tip] || L("FİYAT BİLGİSİ", "PRICE INFORMATION")) + (o.kod ? " – " + o.kod : "") + " – " + tarihSaat(o.tarih));
      s.push("");
    }
    var m = o.musteri, c = o.cari || {};
    if(m && m.ad){
      s.push(L("FİRMA     : ", "COMPANY   : ") + m.ad + (m.kod ? " (" + m.kod + ")" : ""));
      if(c.adres) s.push(L("ADRES     : ", "ADDRESS   : ") + c.adres);
      if(c.teslimat && c.teslimat !== c.adres) s.push(L("TESLİMAT  : ", "DELIVERY  : ") + c.teslimat);
      var y = c.yetkili;
      if(y && (y.isim || y.telefon || y.eposta)) s.push(L("YETKİLİ   : ", "CONTACT   : ") + [y.isim, y.telefon, y.eposta].filter(Boolean).join(" – "));
      var kosul = [];
      if(c.vade) kosul.push(L("VADE      : ", "TERM      : ") + bt(c.vade));
      if(c.fatura) kosul.push((kosul.length ? L("FATURA: ", "INVOICE: ") : L("FATURA    : ", "INVOICE   : ")) + bt(c.fatura));
      if(c.kargo) kosul.push((kosul.length ? L("KARGO: ", "SHIPPING: ") : L("KARGO     : ", "SHIPPING  : ")) + bt(c.kargo));
      if(kosul.length) s.push(kosul.join("   "));
      s.push("");
    }
    var ara = 0;
    s.push(CIZGI);
    (o.urunler || []).forEach(function(u, i){
      var h = (o.hesapla ? o.hesapla(u) : null) || {};
      var net = h.iskontoluFiyat != null ? h.iskontoluFiyat : (parseFloat(u.listeFiyat)||0) * (1 - (parseFloat(u.iskonto)||0)/100);
      var adet = parseFloat(u.adet) || 0;
      var bedelsiz = u.ozelEtiket === "bedelsiz";
      // Toplam, uygulamanın tablosuyla AYNI hesaptan (CartData.hesapla toplamEuro) — mail/WhatsApp tablosuyla kuruşu kuruşuna aynı
      var top = bedelsiz ? 0 : (h.toplamEuro != null ? h.toplamEuro : net * adet);
      ara += top;
      s.push((i+1) + ". " + (u.ad || L("Ürün", "Product")));
      if(sec.kodlar && (u.berta || u.abas)) s.push("   " + [u.berta ? (typeof FirmaAyar!=='undefined'?FirmaAyar.kod1Baslik():'Berta') + ": " + u.berta : "", u.abas ? (typeof FirmaAyar!=='undefined'?FirmaAyar.kod2Baslik():'Abas') + ": " + u.abas : ""].filter(Boolean).join("   "));
      s.push("   " + etiket(L("Adet", "Qty")) + sayi(adet));
      if(bedelsiz){
        s.push("   " + etiket(L("Toplam", "Total")) + L("BEDELSİZ (numune)", "FREE (sample)"));
      } else {
        s.push("   " + etiket(L("Liste fiyatı", "List price")) + f2(u.listeFiyat) + (" " + PB_FS()));
        if((parseFloat(u.iskonto)||0) > 0) s.push("   " + etiket(L("İskonto", "Discount")) + (EN ? sayi(u.iskonto) + "%" : "%" + sayi(u.iskonto)));
        s.push("   " + etiket(L("Net fiyat", "Net price")) + f2(net) + (" " + PB_FS()) + (sec.tl && kur ? "   (≈ " + f2(net * kur) + (" " + PB_YY() + ")") : ""));
        s.push("   " + etiket(L("Toplam", "Total")) + f2(top) + (" " + PB_FS()) + (sec.tl && kur ? "   (≈ " + f2(top * kur) + (" " + PB_YY() + ")") : ""));
      }
      s.push(CIZGI);
    });
    var kdvT = ara * kdv / 100, genel = ara + kdvT;
    s.push(L("ARA TOPLAM   : ", "SUBTOTAL     : ") + f2(ara) + (" " + PB_FS()));
    s.push(((EN ? "VAT (" + sayi(kdv) + "%)" : "KDV (%" + sayi(kdv) + ")") + "             ").slice(0, 13) + ": " + f2(kdvT) + (" " + PB_FS()));
    s.push(L("GENEL TOPLAM : ", "GRAND TOTAL  : ") + f2(genel) + (" " + PB_FS()) + (kur ? "   (≈ " + f2(genel * kur) + (" " + PB_YY() + L(" · kur ", " · rate ")) + f2(kur) + ")" : ""));
    s.push(CIZGI);
    return s.join("\n");
  }

  // ---- PENCERE ----
  var CSS = ""
    + "#mbDim{position:fixed;inset:0;z-index:100050;background:rgba(20,30,45,.55);display:flex;align-items:center;justify-content:center;padding:6px;box-sizing:border-box;}"
    + "#mbPop{width:100%;max-width:560px;max-height:96vh;display:flex;flex-direction:column;gap:7px;background:#fff;border-radius:16px;padding:8px;box-sizing:border-box;box-shadow:0 14px 40px rgba(0,0,0,.45);font-family:inherit;}"
    + ".mb-bas{display:flex;align-items:center;gap:10px;background:#0d2f63;color:#fff;border-radius:12px;padding:8px 10px;}"
    + ".mb-kutu{flex:0 0 50px;height:42px;border-radius:9px;background:#1257c7;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;font-size:16px;line-height:1;}"
    + ".mb-kutu i{font-style:normal;font-size:9px;margin-top:3px;letter-spacing:.3px;}"
    + ".mb-bas-yazi{flex:1;min-width:0;}.mb-bas-yazi b{display:block;font-size:14.5px;font-weight:900;}.mb-bas-yazi small{display:block;font-size:11px;font-weight:700;opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}"
    + ".mb-x{flex:0 0 34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:18px;font-weight:900;cursor:pointer;}"
    + "#mbMetin{flex:1;min-height:240px;height:52vh;width:100%;box-sizing:border-box;resize:none;background:#fbfcfe;border:1.5px solid #d7deea;border-radius:12px;padding:9px;font:12px/1.42 'DejaVu Sans Mono',Menlo,Consolas,monospace;color:#1a2b3c;white-space:pre;overflow:auto;}"
    + ".mb-not{font-size:11px;font-weight:800;color:#5a6676;text-align:center;}"
    + ".mb-tus{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    + ".mb-tus button{height:46px;border:0;border-radius:12px;color:#fff;font-weight:900;font-size:15px;cursor:pointer;font-family:inherit;}"
    + ".mb-tus button:disabled{opacity:.55;}"
    + ".mb-tus .mb-tus-tek{grid-column:1/-1;height:52px;font-size:17px;}"
    + "#mbPdfKaynak{position:fixed;left:-10000px;top:0;}"
    + ".mb-a4{width:794px;height:1123px;background:#fff;padding:52px 58px 40px;box-sizing:border-box;position:relative;font-family:Arial,Helvetica,sans-serif;color:#111;}"
    + ".mb-a4-ust{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid #0d2f63;padding-bottom:10px;margin-bottom:18px;}"
    + ".mb-a4-et{font-weight:900;font-size:30px;color:#0d2f63;letter-spacing:1px;}.mb-a4-tr{font-size:16px;font-weight:700;color:#0d2f63;}"
    + ".mb-a4 pre{margin:0;font:13px/1.42 'DejaVu Sans Mono',Menlo,Consolas,monospace;white-space:pre-wrap;color:#111;}"
    + ".mb-a4-alt{position:absolute;left:58px;right:58px;bottom:28px;border-top:1px solid #cfd8e6;padding-top:6px;font-size:11px;color:#7a8696;display:flex;justify-content:space-between;}";
  function stilEkle(){
    if(document.getElementById("mbStil")) return;
    var st = document.createElement("style"); st.id = "mbStil"; st.textContent = CSS; document.head.appendChild(st);
  }
  var acik = null;   // {o, sec}
  var kapaticiEklendi = false;
  function kapat(){
    var d = document.getElementById("mbDim");
    if(d){ d.parentNode.removeChild(d); acik = null; return true; }
    return false;
  }
  function ac(o){
    if(!izinVar()){ uyar("Metin ile gönderim bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Gönderilecek Belge Türleri bölümünden açabilir."); return; }
    if(!o || !(o.urunler || []).length){ uyar("Gönderilecek ürün yok."); return; }
    o.tarih = o.tarih || new Date();
    stilEkle(); kapat();
    if(!kapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kapat); kapaticiEklendi = true; }
    var sec = secimOku();
    acik = {o: o, sec: sec};
    var toplam = 0, kdv = (o.kdv == null ? 20 : parseFloat(o.kdv)) || 0;
    (o.urunler || []).forEach(function(u){ var h = (o.hesapla ? o.hesapla(u) : null) || {}; if(u.ozelEtiket !== "bedelsiz") toplam += (h.toplamEuro != null ? h.toplamEuro : (h.iskontoluFiyat||0) * (parseFloat(u.adet)||0)); });
    var dim = document.createElement("div"); dim.id = "mbDim";
    var waVar = kanalVar("whatsapp"), mailVar = kanalVar("mail");
    dim.innerHTML = "<div id='mbPop' role='dialog' aria-modal='true' aria-label='Metin ile gönder'>"
      + "<div class='mb-bas'><div class='mb-kutu'>📝<i>METİN</i></div><div class='mb-bas-yazi'><b>" + esc(TIP[o.tip] || "FİYAT BİLGİSİ") + " · METİN</b><small>"
      +   esc(((o.musteri && o.musteri.ad) ? o.musteri.ad + " · " : "") + o.urunler.length + " ürün · " + f2(toplam * (1 + kdv/100)) + (" " + PB_FS() + " KDV dahil")) + "</small></div>"
      +   "<button type='button' class='mb-x' id='mbKapat' aria-label='Kapat'>✕</button></div>"
      + "<textarea id='mbMetin' spellcheck='false' autocomplete='off'></textarea>"
      + "<div class='mb-not'>Metne dokunup düzeltebilirsin · düzeltme yalnız bu gönderim için</div>"
      + "<div class='mb-tus'>"
      +   (o.kanal === "whatsapp" ? (waVar ? "<button type='button' data-mb='whatsapp' class='mb-tus-tek' style='background:#168a49'>💬 WhatsApp'ta gönder</button>" : "")
         : o.kanal === "mail" ? (mailVar ? "<button type='button' data-mb='mail' class='mb-tus-tek' style='background:#1769aa'>✉️ Mail ile gönder</button>" : "")
         : "<button type='button' data-mb='kopyala' style='background:#5a6676'>📋 Kopyala</button>"
           + (waVar ? "<button type='button' data-mb='whatsapp' style='background:#168a49'>💬 WhatsApp</button>" : "")
           + (mailVar ? "<button type='button' data-mb='mail' style='background:#1769aa'>✉️ Mail</button>" : "")
           + "<button type='button' data-mb='pdf' style='background:#e8791d'>📄 PDF</button>")
      + "</div></div>";
    document.body.appendChild(dim);
    var ta = dim.querySelector("#mbMetin");
    function ciz(){
      ta.value = metinUret(o, sec, true);
    }
    ciz();
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#mbKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-mb]"), function(b){
      b.onclick = function(){
        var is = b.getAttribute("data-mb"), metin = ta.value;
        if(is === "kopyala") kopyala(metin);
        else if(is === "whatsapp") whatsappGonder(o, metin);
        else if(is === "mail") mailGonder(o, metin);
        else if(is === "pdf") pdfGonder(o, metin, b);
      };
    });
  }

  function kopyala(metin){
    function eski(){
      try{
        var t = document.createElement("textarea"); t.value = metin; t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t); t.select(); document.execCommand("copy"); document.body.removeChild(t); bilgi("✓ Metin kopyalandı");
      }catch(e){ uyar("Kopyalanamadı — metni elle seçip kopyalayabilirsin."); }
    }
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).then(function(){ bilgi("✓ Metin kopyalandı"); }).catch(eski);
    else eski();
  }
  function whatsappGonder(o, metin){
    if(!kanalVar("whatsapp")){ if(typeof kanalIzniVarMi === "function") kanalIzniVarMi("whatsapp", true); return; }
    // geçersiz numara → numarasız açılır, WhatsApp kişi seçtirir (ortak-yardimci.js whatsappNumarasi)
    var tel = typeof whatsappNumarasi === "function" ? whatsappNumarasi(o.telefon) : "";
    var url = tel ? "https://wa.me/" + tel + "?text=" + encodeURIComponent(metin) : "https://api.whatsapp.com/send?text=" + encodeURIComponent(metin);
    window.open(url, "_blank");
  }
  function mailGonder(o, metin){
    if(!kanalVar("mail")){ if(typeof kanalIzniVarMi === "function") kanalIzniVarMi("mail", true); return; }
    enAyarla(o); var konu = o.mailKonu || (((EN ? TIP_EN : TIP)[o.tip] || L("FİYAT BİLGİSİ", "PRICE INFORMATION")) + (o.musteri && o.musteri.ad ? " – " + o.musteri.ad : ""));
    // iOS Mail mailto gövdesindeki \n'i paragraf yapıyor — U+2028 aynı satır sonunu boşluksuz verir (send-render.js ile aynı)
    var govde = metin.replace(/\n/g, " ");
    window.location.href = "mailto:" + encodeURIComponent(o.eposta || "") + "?subject=" + encodeURIComponent(konu) + "&body=" + encodeURIComponent(govde);
  }

  // ---- PDF (onaylı tasarım) ----
  var yuklenen = {};
  function scriptYukle(globalAd, src, cb){
    if(window[globalAd]){ cb(true); return; }
    if(yuklenen[src]){ yuklenen[src].push(cb); return; }
    yuklenen[src] = [cb];
    var s = document.createElement("script"); s.src = src;
    s.onload = function(){ var l = yuklenen[src]; yuklenen[src] = null; l.forEach(function(f){ f(!!window[globalAd]); }); };
    s.onerror = function(){ var l = yuklenen[src]; yuklenen[src] = null; l.forEach(function(f){ f(false); }); };
    document.head.appendChild(s);
  }
  function dosyaAdi(o){
    enAyarla(o); var ad = ((EN ? TIP_EN : TIP)[o.tip] || L("BELGE", "DOCUMENT")) + "_" + ((o.musteri && o.musteri.ad) || (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON'));
    var tr = {"ç":"c","Ç":"C","ğ":"g","Ğ":"G","ı":"i","İ":"I","ö":"o","Ö":"O","ş":"s","Ş":"S","ü":"u","Ü":"U"};
    return ad.replace(/[çÇğĞıİöÖşŞüÜ]/g, function(c){ return tr[c]; }).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) + ".pdf";
  }
  var SATIR_SAYFA = 60;   // A4'te bir sayfaya sığan metin satırı (13px · 1.42)
  function pdfGonder(o, metin, btn){
    // PDF başlığı işlem etiketini ve tarihi zaten gösterir → metnin ilk satırı (başlık) ve ardındaki boşluk atlanır
    var satirlar = metin.split("\n");
    enAyarla(o); var ilk = (EN ? TIP_EN : TIP)[o.tip] || L("FİYAT BİLGİSİ", "PRICE INFORMATION");
    if(satirlar.length && satirlar[0].indexOf(ilk) === 0){ satirlar.shift(); if(satirlar.length && !satirlar[0].trim()) satirlar.shift(); }
    var sayfalar = [];
    for(var i = 0; i < satirlar.length; i += SATIR_SAYFA) sayfalar.push(satirlar.slice(i, i + SATIR_SAYFA).join("\n"));
    if(!sayfalar.length) sayfalar.push("");
    if(btn){ btn.disabled = true; btn.textContent = "⏳ PDF hazırlanıyor…"; }
    function bitti(){ if(btn){ btn.disabled = false; btn.textContent = "📄 PDF"; } }
    scriptYukle("html2canvas", "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js", function(ok1){
      scriptYukle("jspdf", "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", function(ok2){
        if(!ok1 || !ok2 || !window.jspdf || !window.jspdf.jsPDF){ bitti(); uyar("PDF oluşturulamadı: kütüphane yüklenemedi. İnternet bağlantınızı kontrol edin."); return; }
        var kap = document.createElement("div"); kap.id = "mbPdfKaynak"; document.body.appendChild(kap);
        var doc = new window.jspdf.jsPDF({unit:"mm", format:"a4"});
        var n = 0;
        function sonraki(){
          if(n >= sayfalar.length){
            kap.parentNode.removeChild(kap);
            paylas(doc.output("blob"), dosyaAdi(o)); bitti(); return;
          }
          kap.innerHTML = "<div class='mb-a4'><div class='mb-a4-ust'><div class='mb-a4-et'>" + esc(ilk) + "</div><div class='mb-a4-tr'>" + esc(tarihSaat(o.tarih).replace(" ", " · ")) + "</div></div>"
            + "<pre>" + esc(sayfalar[n]) + "</pre>"
            + "<div class='mb-a4-alt'><span>" + esc(o.kod || "") + "</span><span>Sayfa " + (n+1) + "/" + sayfalar.length + "</span></div></div>";
          window.html2canvas(kap.firstChild, {scale:2, backgroundColor:"#ffffff", useCORS:true, logging:false}).then(function(cv){
            if(n > 0) doc.addPage();
            doc.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
            n++; sonraki();
          }).catch(function(e){ if(kap.parentNode) kap.parentNode.removeChild(kap); bitti(); uyar("PDF oluşturulamadı: " + (e && e.message ? e.message : "görsel hatası")); });
        }
        sonraki();
      });
    });
  }
  function paylas(blob, ad){
    try{
      var dosya = new File([blob], ad, {type:"application/pdf"});
      if(navigator.canShare && navigator.canShare({files:[dosya]})){
        navigator.share({files:[dosya], title: ad}).catch(function(err){ if(err && err.name !== "AbortError") indir(blob, ad); });
        return;
      }
    }catch(e){}
    indir(blob, ad);
  }
  function indir(blob, ad){
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = ad; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
    bilgi("PDF indirildi");
  }

  // Tek Gönder penceresi (gonder-secim.js) için: pencere açmadan PDF paylaş / metni kopyala
  function pdf(o){ pdfGonder(o, metinUret(o, null, true), null); }
  function metniKopyala(o){ kopyala(metinUret(o, null, true)); }

  return {ac: ac, kapat: kapat, metinUret: metinUret, izinVar: izinVar, pdf: pdf, metniKopyala: metniKopyala, TIP: TIP};
})();
if(typeof module !== "undefined") module.exports = MetinBelge;
