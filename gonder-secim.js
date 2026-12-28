/*
  gonder-secim.js — TKP.28.12.26-12:55.1944
  ======================================
  📤 TEK GÖNDER PENCERESİ (07.12.2026, Abdullah onayı — "gonder-akis" taslağı onaylandı)

  Gönder'e basınca tek pencere açılır:
    (müşterisiz gönderimde) İŞLEM TÜRÜ: Sipariş / Fiyat Teklifi / Proforma / Numune
    1 · NE GÖNDERİLSİN?  🖼️ PNG Tablo · 📄 PDF · 📝 Metin
    2 · NE YAPILSIN?     💬 WhatsApp · ✉️ Mail · 📋 Kopyala
  08.12.2026 (Abdullah onayı — "Öneri A"): Kopyala artık belge türü DEĞİL, WhatsApp/Mail'in yanında
  üçüncü yol. PNG + Kopyala → tablo GÖRSELİ panoya; Metin + Kopyala → yazı panoya; PDF + Kopyala kapalı
  (telefonlar PDF dosyasını panoya alamıyor). Tuşa basınca sistem ilerler.
  Ne olacağı sayfaya aittir: GonderSecim.ac({..., uygula: function(secim){ secim.tip, secim.belge, secim.kanal, secim.kopyala }}).
  secim.kopyala === true ise secim.kanal null'dır. Görseli panoya almak için: GonderSecim.gorseliPanoya(blobSozu).

  İZİNLER (Yönetici paneli › Cihazlar ve Kullanıcılar › İzinler — kişiye göre, varsayılan açık):
    📨 Gönderim Kanalları       : whatsappGonder, mailGonder
    📦 Gönderilecek Belge Türleri: pngGonder, pdfGonder, metinGonder, kopyalaGonder
  Kapalı seçenek pencerede hiç görünmez.

  09.12.2026 (Abdullah onayı — "yeni rota" taslağı): Sepet'te tuş önce ÖNİZLEME, belge önizlemesi açılınca
  GÖNDER olur; Gönder penceresi artık SADECE "nereden" sorar → GonderSecim.ac({sadeceKanal:true, ...}):
  belge her zaman PNG tablo, PDF/Metin/Kopyala görünmez; yalnız WhatsApp / Mail. Müşterisizde işlem türü
  yine sorulur (tipSec) ama tipVarsayilan ile hazır seçili gelir (Fiyat Teklifi); değişince tipDegisti(tip).

  09.12.2026 (Abdullah onayı — "işlem türü Önizleme'de" taslağı): işlem türü artık rotanın başında değil,
  ÖNİZLEME tuşuna basınca sorulur → GonderSecim.turSec({tipler, varsayilan, sonKullanilan, sec(tip)}).
  Kare tuşlara (2×2) dokununca pencere kapanır ve sec(tip) çağrılır (ayrı onay tuşu yok).
  Gönder penceresi müşterili ve müşterisiz her iki durumda da yalnız WhatsApp / Mail sorar.

  10.12.2026 (Abdullah onayı — "ek dosya" taslağı): GonderSecim.ac({..., ekDosya:{anaAd:"SİPARİŞ tablosu"}})
  verilirse WhatsApp / Mail'in üstünde "GÖNDERİLECEK DOSYALAR" alanı çıkar: ilk satır otomatik giden işlem
  tablosu (PNG), altında "📎 Fotoğraf / PDF ekle" (galeri, kamera, dosyalar; çoklu seçim). Eklenenler ✕ ile
  çıkarılır, secim.ekler (File dizisi) olarak sayfaya verilir. Dosyalar hiçbir yere kaydedilmez; pencere
  her açılışta boş başlar (bir önceki işlemin eki taşınmaz).
*/
/*
  24.12.2026 (Abdullah onayı — "Tabloyu Kopyala" taslağı): GonderSecim.ac({..., mailKopya:true}) verilirse Mail'e
  dokununca hemen gönderilmez; altında "MAİL NASIL GÖNDERİLSİN?" kutusu açılır:
    📋 Tabloyu Kopyala → secim.mailKopya === true (kanal "mail"); sayfa GonderSecim.tabloKopyala(...) ile
       kopyalama ekranını açar (zincir maile yapıştırmak için, yeni mail açılmaz).
    ✉️ Yeni Mail Gönder → bugünkü akış (secim.kanal "mail").
  GonderSecim.tabloKopyala({blobSozu, dosyaAdi, bitti}): dokunuş anında panoya yazar; ekranda tablonun kendisi,
  yol tarifi, Tekrar Kopyala / Fotoğraflara Kaydet ve "Bitti" (bitti() → sayfa kaydı yapar). Pano izni
  verilmezse turuncu uyarı: görsele basılı tut → Kopyala (telefonun kendi menüsü) ya da Fotoğraflara Kaydet.
*/
var GonderSecim = (function(){
  var BELGELER = [
    {k:"png",     izin:"pngGonder",     ikon:"🖼️", ad:"PNG Tablo", alt:"ürün tablosu görseli"},
    {k:"pdf",     izin:"pdfGonder",     ikon:"📄", ad:"PDF",       alt:"A4 belge"},
    {k:"metin",   izin:"metinGonder",   ikon:"📝", ad:"Metin",     alt:"düz yazı mesajı"}
  ];
  var TIPLER = [["siparis","SİPARİŞ"],["teklif","FİYAT TEKLİFİ"],["proforma","PROFORMA"],["numune","NUMUNE"]];
  var SON_BELGE = "weiconv2_gonder_son_belge";

  function izin(k){ try{ return typeof izinVarMi !== "function" || izinVarMi(k); }catch(e){ return true; } }
  function kanalIzin(k){ try{ return typeof kanalIzniVarMi !== "function" || kanalIzniVarMi(k); }catch(e){ return true; } }
  function uyar(m){ if(typeof hataGoster === "function") hataGoster(m); else alert(m); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  // Kullanıcının görebileceği seçenekler (belge türü izni + en az bir yol: WhatsApp / Mail / Kopyala;
  // PDF kopyalanamaz → PDF için WhatsApp ya da Mail gerekir). Kopyala izni: kopyalaGonder (eski ad korunur).
  // 27.12.2026 (KM Kayıtları Gönder): o.belgeler verilirse pencere bu listeyi sorar (ör. Excel / PNG);
  // o.kopyalaYok → Kopyala yolu gösterilmez. o.notlar = {belgeKodu: "alt açıklama"}.
  function secenekler(o){
    o = o || {};
    var wa = kanalIzin("whatsapp"), mail = kanalIzin("mail"), kp = !o.kopyalaYok && izin("kopyalaGonder");
    if(o.belgeler) return {belgeler: o.belgeler.filter(function(b){ return (!b.izin || izin(b.izin)) && (wa || mail); }), wa: wa, mail: mail, kp: false};
    var belgeler = BELGELER.filter(function(b){ return izin(b.izin) && (wa || mail || (kp && b.k !== "pdf")); });
    return {belgeler: belgeler, wa: wa, mail: mail, kp: kp};
  }
  function herhangiVarMi(){ return secenekler().belgeler.length > 0; }

  var CSS = ""
    + "#gsDim{position:fixed;inset:0;z-index:100040;background:rgba(20,30,45,.55);display:flex;align-items:flex-start;justify-content:center;padding:64px 8px 8px;box-sizing:border-box;}"
    + "#gsPop{width:100%;max-width:520px;background:#fff;border-radius:18px;padding:10px;box-sizing:border-box;box-shadow:0 14px 40px rgba(0,0,0,.42);font-family:inherit;}"
    + ".gs-bas{display:flex;align-items:center;justify-content:space-between;background:#0d2f63;color:#fff;border-radius:12px;padding:9px 12px;font-weight:900;font-size:16px;}"
    + ".gs-bas-ad{display:inline-flex;align-items:center;gap:7px;}.gs-bas-ik{display:inline-block;width:20px;height:20px;font-style:normal;}"
    + ".gs-x{width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:17px;font-weight:900;cursor:pointer;}"
    + ".gs-adim{font-size:12px;font-weight:900;color:#5a6676;margin:11px 4px 6px;letter-spacing:.3px;}"
    + ".gs-adim span{font-weight:700;}"
    + ".gs-tip{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}"
    + ".gs-g{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    // Ek seçim anahtarı (27.12.2026 — KM: "✍️ İmzamı ekle"): aç/kapa kutusu, o.ekSecim ile.
    + ".gs-es{display:flex;align-items:center;gap:9px;width:100%;margin-top:7px;border:2px solid #cfdcf3;border-radius:12px;padding:8px 10px;background:#f6f9fd;color:#0d2f63;font-family:inherit;font-weight:900;font-size:14px;text-align:left;cursor:pointer;min-height:52px;box-sizing:border-box;}"
    + ".gs-es small{display:block;font-size:11px;font-weight:700;color:#5a6676;margin-top:1px;}"
    + ".gs-es span{flex:1;min-width:0;}"
    + ".gs-es i{flex:none;width:26px;height:26px;border-radius:8px;border:2px solid #9fb3d1;background:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16px;color:#fff;}"
    + ".gs-es.ac{border-color:#168a49;background:#eaf7ef;}.gs-es.ac i{background:#168a49;border-color:#168a49;}"
    + ".gs-es:disabled{opacity:.6;cursor:default;}"
    + ".gs-es--pasif{border-style:dashed;}.gs-es--pasif small{color:#1257c7;}"
    + ".gs-es-sar{position:relative;}.gs-es--dz{padding-right:104px;}"
    + ".gs-es-dzt{position:absolute;right:9px;top:50%;transform:translateY(-50%);margin-top:3.5px;border:2px solid #0d2f63;border-radius:10px;background:#fff;color:#0d2f63;font-family:inherit;font-weight:900;font-size:13.5px;padding:7px 9px;cursor:pointer;white-space:nowrap;}"
    + ".gs-b{border:2px solid #cfdcf3;border-radius:12px;padding:9px 8px;font-weight:900;font-size:14px;color:#0d2f63;background:#f6f9fd;display:flex;align-items:center;gap:7px;cursor:pointer;font-family:inherit;text-align:left;min-height:52px;}"
    + ".gs-b small{display:block;font-size:10.5px;color:#6b7686;font-weight:700;}"
    + ".gs-b.sec{border-color:#0d2f63;background:#0d2f63;color:#fff;}.gs-b.sec small{color:#cfe0ff;}"
    + ".gs-tip .gs-b{font-size:12px;padding:7px 4px;justify-content:center;text-align:center;min-height:46px;}"
    + ".gs-g{grid-template-columns:repeat(var(--gs-n,3),1fr);}"
    + ".gs-g .gs-b{padding:9px 6px;}"
    + ".gs-k{display:grid;grid-template-columns:repeat(var(--gs-n,3),1fr);gap:7px;}"
    + ".gs-k button{height:52px;border:0;border-radius:12px;color:#fff;font-weight:900;font-size:16px;cursor:pointer;font-family:inherit;}"
    + ".gs-k button{padding:0 4px;white-space:nowrap;}"
    + "@media (max-width:400px){.gs-k button{font-size:14.5px;}.gs-g .gs-b{font-size:13.5px;gap:5px;}}"
    + "@media (max-width:370px){.gs-k button{font-size:13.5px;}}"
    + ".gs-k button:disabled{opacity:.38;cursor:default;}"
    + ".gs-k button:only-child{grid-column:1/-1;}"
    + ".gs-not{font-size:11.5px;color:#5a6676;margin:8px 4px 2px;line-height:1.35;}"
    + ".gs-tur{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;}"
    + ".gs-tur .gs-b{position:relative;flex-direction:column;justify-content:center;text-align:center;gap:4px;min-height:84px;font-size:16px;border-radius:14px;}"
    + ".gs-tur .gs-b em{font-style:normal;font-size:26px;line-height:1;}"
    + ".gs-tur .gs-b:only-child{grid-column:1/-1;}"
    + ".gs-rozet{position:absolute;top:-9px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:9.5px;font-weight:900;background:#f2b33d;color:#3a2700;border-radius:8px;padding:1px 6px;letter-spacing:.2px;}"
    + "@media (min-width:600px){.gs-tur{grid-template-columns:repeat(4,1fr);}}"
    + ".gs-ek-list{display:flex;flex-direction:column;gap:6px;margin-bottom:8px;}"
    + ".gs-ek-sat{display:flex;align-items:center;gap:10px;padding:6px 8px;border:1px solid #d6e0ee;border-radius:10px;background:#fff;}"
    + ".gs-ek-th{width:42px;height:42px;border-radius:7px;flex:none;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:11px;color:#fff;background:#7a8ca8;overflow:hidden;}"
    + ".gs-ek-th img{width:100%;height:100%;object-fit:cover;}"
    + ".gs-ek-th.ana{background:#0b3a6e;}.gs-ek-th.pdf{background:#c8202a;}"
    + ".gs-ek-ad{flex:1;min-width:0;font-weight:800;font-size:13.5px;color:#14243a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}"
    + ".gs-ek-ad small{display:block;font-weight:700;font-size:11.5px;color:#6b7a90;}"
    + ".gs-ek-x{width:34px;height:34px;flex:none;border-radius:9px;border:1px solid #f0c5c8;background:#fff1f1;color:#c8202a;font-weight:900;font-size:16px;cursor:pointer;font-family:inherit;}"
    + ".gs-ek-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;padding:11px;border:2px dashed #9db4d6;border-radius:12px;background:#f3f7fd;color:#1a4f8f;font-weight:900;font-size:15px;cursor:pointer;font-family:inherit;text-align:left;}"
    + ".gs-ek-btn small{display:block;font-weight:700;font-size:11.5px;color:#5a6f8c;}"
    // 24.12.2026: Mail alt seçenekleri + Tabloyu Kopyala ekranı
    + ".gs-k button.gs-ms-sec{box-shadow:0 0 0 3px #fff,0 0 0 6px #1769aa;}.gs-k button.gs-ms-sonuk{opacity:.45;}"
    + ".gs-ms{margin-top:10px;border:2px solid #1769aa;border-radius:14px;background:#eef5fc;padding:8px;display:flex;flex-direction:column;gap:7px;position:relative;}"
    + ".gs-ms-bas{font-size:11.5px;font-weight:900;color:#1769aa;letter-spacing:.3px;margin:0 2px;}"
    + ".gs-ms-b{display:flex;align-items:center;gap:10px;border:0;border-radius:12px;padding:10px 12px;min-height:60px;text-align:left;font-family:inherit;cursor:pointer;color:#fff;width:100%;}"
    + ".gs-ms-b em{font-style:normal;font-size:24px;line-height:1;width:30px;text-align:center;flex:none;}"
    + ".gs-ms-b b{display:block;font-size:16px;font-weight:900;}.gs-ms-b small{display:block;font-size:11.5px;font-weight:700;opacity:.92;margin-top:2px;}"
    + ".gs-ms-b i{margin-left:auto;font-style:normal;font-size:22px;font-weight:900;flex:none;}"
    + ".gs-ms-b--kopya{background:#5b4bc4;}.gs-ms-b--yeni{background:#fff;color:#0d2f63;border:2px solid #cfdcf3;}.gs-ms-b--yeni small{color:#5a6676;}"
    + "#gsKDim{position:fixed;inset:0;z-index:100050;background:rgba(20,30,45,.55);display:flex;justify-content:center;padding:10px 8px;box-sizing:border-box;}"
    + "#gsKPop{width:100%;max-width:520px;background:#fff;border-radius:18px;padding:10px;box-sizing:border-box;display:flex;flex-direction:column;gap:9px;max-height:100%;font-family:inherit;box-shadow:0 14px 40px rgba(0,0,0,.42);}"
    + ".gs-kd{border-radius:12px;padding:10px 12px;font-weight:900;font-size:15px;display:flex;gap:9px;align-items:center;}"
    + ".gs-kd small{display:block;font-weight:700;font-size:12px;margin-top:2px;}.gs-kd em{font-style:normal;font-size:24px;flex:none;}"
    + ".gs-kd--ok{background:#e7f6ec;color:#0f6b35;border:2px solid #9fd8b4;}.gs-kd--hata{background:#fff6e5;color:#8a5300;border:2px solid #f2c26b;}.gs-kd--bekle{background:#f3f6fa;color:#0d2f63;border:2px solid #cfdcf3;}"
    + ".gs-ky{display:grid;gap:5px;background:#f6f9fd;border:1px solid #d6e0ee;border-radius:12px;padding:8px 10px;}"
    + ".gs-ky div{display:flex;gap:8px;align-items:flex-start;font-size:13px;font-weight:700;color:#14243a;line-height:1.3;}"
    + ".gs-ky b.n{flex:none;width:20px;height:20px;border-radius:50%;background:#0d2f63;color:#fff;font-size:11.5px;display:flex;align-items:center;justify-content:center;}"
    + ".gs-ky div.gs-ky-v b.n{background:#c86b00;}"
    + ".gs-kr{border:2px solid #cfdcf3;border-radius:12px;overflow:auto;flex:1;min-height:120px;background:#f3f6fa;-webkit-overflow-scrolling:touch;}"
    + ".gs-kr-ip{position:sticky;top:0;z-index:1;display:block;background:rgba(13,47,99,.88);color:#fff;font-size:11.5px;font-weight:800;text-align:center;padding:4px;}"
    + ".gs-kr img{width:100%;display:block;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;}"
    + ".gs-kr-bos{padding:40px 10px;text-align:center;font-weight:800;color:#5a6676;font-size:14px;}"
    + ".gs-kt{display:grid;grid-template-columns:1fr 1fr;gap:7px;}"
    + ".gs-kt button{height:50px;border:0;border-radius:12px;font-weight:900;font-size:14.5px;font-family:inherit;cursor:pointer;padding:0 6px;}"
    + ".gs-kt button:disabled{opacity:.45;cursor:default;}"
    + ".gs-kt-mor{background:#5b4bc4;color:#fff;}.gs-kt-gri{background:#e8edf5;color:#0d2f63;}"
    + ".gs-mk{border:2px solid #cfdcf3;border-radius:12px;background:#fff;overflow:hidden;flex:none;}"
    + ".gs-mk-b{display:flex;align-items:center;gap:8px;background:#eef3fa;padding:7px 10px;font-weight:900;color:#0d2f63;font-size:13.5px;}"
    + ".gs-mk-b b.n{flex:none;width:22px;height:22px;border-radius:50%;background:#1257c7;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;}"
    + ".gs-mk-b small{font-weight:700;color:#5a6676;font-size:11.5px;margin-left:auto;}"
    + ".gs-mk-m{padding:7px 10px 8px;font-size:13px;color:#1d2939;white-space:pre-line;line-height:1.35;max-height:62px;overflow:hidden;word-break:break-word;}"
    + ".gs-mk-g{color:#1257c7;font-weight:800;}"
    + ".gs-mk-t{display:flex;gap:8px;padding:0 10px 9px;}"
    + ".gs-mk-t button{flex:1;min-height:42px;border-radius:10px;font-weight:900;font-size:14px;border:0;font-family:inherit;cursor:pointer;color:#fff;}"
    + ".gs-mk-t button:disabled{opacity:.45;cursor:default;}"
    + ".gs-mk-mor{background:#5b4bc4;}.gs-mk-mavi{background:#1257c7;}"
    + "#gsKPop{overflow-y:auto;-webkit-overflow-scrolling:touch;}#gsKPop > *{flex-shrink:0;}#gsKPop > .gs-kr{flex-shrink:1;}"
    + ".gs-kbitti{height:52px;border:0;border-radius:12px;background:#168a49;color:#fff;font-weight:900;font-size:15.5px;font-family:inherit;cursor:pointer;}"
    + "@media (max-width:370px){.gs-kt button{font-size:13px;}.gs-kbitti{font-size:14px;}}";
  function stilEkle(){
    if(document.getElementById("gsStil")) return;
    var st = document.createElement("style"); st.id = "gsStil"; st.textContent = CSS; document.head.appendChild(st);
  }
  var kapaticiEklendi = false;
  function kapat(){
    var d = document.getElementById("gsDim");
    if(d){ d.parentNode.removeChild(d); return true; }
    return false;
  }

  // o: {tipSec: bool (müşterisiz: işlem türü sorulur), tip, uygula: function({tip, belge, kanal})}
  function ac(o){
    o = o || {};
    var s = secenekler(o);
    if(!s.belgeler.length){
      uyar("Gönderim bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler › Önizleme ve Gönderim ve Gönderilecek Belge Türleri bölümlerinden açabilir.");
      return;
    }
    kapat(); stilEkle();
    if(!kapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kapat); kapaticiEklendi = true; }
    var sade = !!o.sadeceKanal;
    if(sade){
      if(!s.belgeler.some(function(b){ return b.k === "png"; })){ uyar("PNG tablo gönderimi bu kullanıcı için kapalı. Yönetici, Cihazlar ve Kullanıcılar › İzinler bölümünden açabilir."); return; }
      if(!s.wa && !s.mail){ uyar("WhatsApp ve Mail gönderimi bu kullanıcı için kapalı."); return; }
      s = {belgeler: s.belgeler.filter(function(b){ return b.k === "png"; }), wa: s.wa, mail: s.mail, kp: false};
    }
    var tip = o.tipSec ? (o.tipVarsayilan || "") : (o.tip || "");
    var belge = sade ? "png" : "";
    if(!sade) try{ var son = localStorage.getItem(o.sonAnahtar || SON_BELGE); if(s.belgeler.some(function(b){ return b.k === son; })) belge = son; }catch(e){}
    if(o.belgeVarsayilan && s.belgeler.some(function(b){ return b.k === o.belgeVarsayilan; })) belge = o.belgeVarsayilan;
    if(!belge && s.belgeler.length === 1) belge = s.belgeler[0].k;
    var yolSayisi = (s.wa ? 1 : 0) + (s.mail ? 1 : 0) + (s.kp ? 1 : 0);

    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='Gönder'>"
      + "<div class='gs-bas'><span class='gs-bas-ad'><i class='gs-bas-ik' aria-hidden='true'>" + ((typeof IkonSvg !== "undefined") ? IkonSvg.svg("gonder") : "") + "</i>GÖNDER</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + (o.tipSec ? "<div class='gs-adim'>" + (sade ? "1 · " : "") + "İŞLEM TÜRÜ</div><div class='gs-tip'>"
          + TIPLER.map(function(t){ return "<button type='button' class='gs-b' data-gs-tip='" + t[0] + "'>" + t[1] + "</button>"; }).join("") + "</div>" : "")
      + (sade ? "" : "<div class='gs-adim'>" + (o.tipSec ? "1 · " : "") + "NE GÖNDERİLSİN?</div><div class='gs-g' style='--gs-n:" + Math.max(1, s.belgeler.length) + "'>"
      +   s.belgeler.map(function(b){ return "<button type='button' class='gs-b' data-gs-belge='" + b.k + "'>" + b.ikon + "<span>" + esc(b.ad) + "<small>" + esc(b.alt) + "</small></span></button>"; }).join("")
      + "</div>")
      + (o.ekSecim ? "<div class='gs-es-sar'><button type='button' class='gs-es" + (o.ekSecim.pasif ? " gs-es--pasif" : "") + (o.ekSecim.duzenle && !o.ekSecim.pasif ? " gs-es--dz" : "") + "' id='gsEkSecim'" + (o.ekSecim.pasif && !o.ekSecim.pasifTikla ? " disabled" : "") + "><i aria-hidden='true'>✓</i><span>" + esc(o.ekSecim.ad) + "<small>" + esc(o.ekSecim.pasif ? (o.ekSecim.pasifAlt || "") : (o.ekSecim.alt || "")) + "</small></span></button>"
        // İsteğe bağlı "✎ Düzenle" (28.12.2026): ek seçimin ayarını (ör. KM imzası) pencereden çıkmadan düzenlemek için.
        + (o.ekSecim.duzenle && !o.ekSecim.pasif ? "<button type='button' class='gs-es-dzt' id='gsEkDuzenle'>✎ Düzenle</button>" : "") + "</div>" : "")
      + (o.ekDosya ? "<div class='gs-adim'>GÖNDERİLECEK DOSYALAR</div><div class='gs-ek'><div class='gs-ek-list' id='gsEkList'></div>"
          + "<button type='button' class='gs-ek-btn' id='gsEkBtn'>📎 <span>Fotoğraf / PDF ekle<small>Galeri, kamera veya dosyalardan</small></span></button>"
          + "<input type='file' id='gsEkInput' accept='image/*,application/pdf' multiple hidden></div>" : "")
      + (yolSayisi ? "<div class='gs-adim'>" + (o.tipSec ? "2 · " : "") + (sade ? "NEREDEN GÖNDERİLSİN?" : "NE YAPILSIN?") + "</div><div class='gs-k' style='--gs-n:" + yolSayisi + "'>"
          + (s.wa ? "<button type='button' data-gs-kanal='whatsapp' style='background:#168a49'>💬 WhatsApp</button>" : "")
          + (s.mail ? "<button type='button' data-gs-kanal='mail' style='background:#1769aa'>✉️ Mail</button>" : "")
          + (s.kp ? "<button type='button' data-gs-kanal='kopyala' style='background:#5b4bc4'>📋 Kopyala</button>" : "")
          + "</div>" : "")
      + "<div class='gs-not' id='gsNot'></div>"
      + "</div>";
    document.body.appendChild(dim);

    function ciz(){
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-tip") === tip); });
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){ b.classList.toggle("sec", b.getAttribute("data-gs-belge") === belge); });
      var esB = dim.querySelector("#gsEkSecim"); if(esB){ esB.classList.toggle("ac", ekAcik); esB.setAttribute("aria-pressed", ekAcik ? "true" : "false"); }
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){
        b.disabled = !belge || (b.getAttribute("data-gs-kanal") === "kopyala" && belge === "pdf");
      });
      var not = dim.querySelector("#gsNot");
      not.textContent = (o.notlar && belge && o.notlar[belge]) ? o.notlar[belge]
        : (o.notlar && !belge && o.notlar[""]) ? o.notlar[""]
        : (o.tipSec && !tip) ? "Önce işlem türünü seç."
        : sade ? (o.tipSec ? "İşlem türünü istersen değiştir. " : "") + "Ürün tablosu PNG görseli olarak gönderilir."
        : !belge ? "Ne gönderileceğini seç, sonra WhatsApp, Mail" + (s.kp ? " veya Kopyala" : "") + "'ya dokun."
        : belge === "pdf" ? "PDF, telefonun paylaş ekranıyla gönderilir (orada WhatsApp / Mail'i seç)." + (s.kp ? " PDF panoya kopyalanamaz." : "")
        : belge === "png" ? "Görsel, paylaş ekranıyla gönderilir." + (s.kp ? " 📋 Kopyala: tablonun görseli panoya kopyalanır, istediğin yere yapıştır." : "")
        : "Metin önce görünür; düzeltip gönderebilirsin." + (s.kp ? " 📋 Kopyala: yazı panoya kopyalanır." : "");
    }
    function uygula(kanal){
      if(o.tipSec && !tip){ uyar("Önce işlem türünü seç."); return; }
      if(!belge){ uyar("Ne gönderileceğini seç."); return; }
      var kopya = kanal === "kopyala";
      if(kopya && belge === "pdf"){ uyar("PDF panoya kopyalanamaz — WhatsApp veya Mail ile gönder."); return; }
      if(!sade) try{ localStorage.setItem(o.sonAnahtar || SON_BELGE, belge); }catch(e){}
      var secim = {tip: tip || o.tip || "", belge: belge, kanal: kopya ? null : (kanal || null), kopyala: kopya, ekler: ekler.slice(), ekSecim: ekAcik};
      if(o.ekSecim && o.ekSecim.anahtar) try{ localStorage.setItem(o.ekSecim.anahtar, ekAcik ? "1" : "0"); }catch(e){}
      kapat();
      if(typeof o.uygula === "function") o.uygula(secim);
    }
    // Ek seçim anahtarı: son seçim hatırlanır (o.ekSecim.anahtar), pasifse kapalı.
    var ekAcik = false;
    if(o.ekSecim && !o.ekSecim.pasif){
      ekAcik = !!o.ekSecim.acik;
      if(o.ekSecim.anahtar) try{ var es0 = localStorage.getItem(o.ekSecim.anahtar); if(es0 === "1" || es0 === "0") ekAcik = es0 === "1"; }catch(e){}
      var esBtn = dim.querySelector("#gsEkSecim"); if(esBtn) esBtn.onclick = function(){ ekAcik = !ekAcik; ciz(); };
    }
    var esD = dim.querySelector("#gsEkDuzenle"); if(esD) esD.onclick = function(ev){ ev.stopPropagation(); kapat(); o.ekSecim.duzenle(belge); };
    if(o.ekSecim && o.ekSecim.pasif && o.ekSecim.pasifTikla){
      // Pasifken dokunulursa (ör. imza yüklü değil): pencere kapanır, eksik olan yerin açılması sayfaya bırakılır.
      var esP = dim.querySelector("#gsEkSecim"); if(esP) esP.onclick = function(){ kapat(); o.ekSecim.pasifTikla(belge); };
    }
    // EK DOSYALAR (10.12.2026): yalnız bu pencere açıkken bellekte tutulur.
    var ekler = [];
    function boyut(n){ return n >= 1048576 ? (n/1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n/1024)) + " KB"; }
    function ekCiz(){
      var l = dim.querySelector("#gsEkList"); if(!l) return;
      Array.prototype.forEach.call(l.querySelectorAll("img[data-url]"), function(im){ try{ URL.revokeObjectURL(im.getAttribute("data-url")); }catch(e){} });
      var ana = (o.ekDosya && o.ekDosya.anaAd) || "İşlem tablosu";
      l.innerHTML = "<div class='gs-ek-sat'><div class='gs-ek-th ana'>PNG</div><div class='gs-ek-ad'>" + esc(ana) + "<small>Otomatik · her zaman eklenir</small></div></div>"
        + ekler.map(function(f, i){
          var pdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name), resim = /^image\//i.test(f.type), url = "";
          if(resim){ try{ url = URL.createObjectURL(f); }catch(e){ url = ""; } }
          var uz = (String(f.name).split(".").pop() || "").toUpperCase().slice(0, 4);
          return "<div class='gs-ek-sat'><div class='gs-ek-th" + (pdf ? " pdf" : "") + "'>" + (url ? "<img alt='' src='" + url + "' data-url='" + url + "'>" : esc(pdf ? "PDF" : uz || "DOSYA")) + "</div>"
            + "<div class='gs-ek-ad'>" + esc(f.name) + "<small>" + (pdf ? "PDF" : resim ? "Fotoğraf" : "Dosya") + " · " + boyut(f.size) + "</small></div>"
            + "<button type='button' class='gs-ek-x' data-gs-ek-sil='" + i + "' aria-label='Eki çıkar'>✕</button></div>";
        }).join("");
      Array.prototype.forEach.call(l.querySelectorAll("[data-gs-ek-sil]"), function(b){
        b.onclick = function(){ ekler.splice(+b.getAttribute("data-gs-ek-sil"), 1); ekCiz(); };
      });
    }
    if(o.ekDosya){
      var ekInput = dim.querySelector("#gsEkInput");
      dim.querySelector("#gsEkBtn").onclick = function(){ ekInput.value = ""; ekInput.click(); };
      ekInput.onchange = function(){
        Array.prototype.forEach.call(ekInput.files || [], function(f){
          if(!/^image\//i.test(f.type) && !/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)){ uyar(f.name + ": yalnız fotoğraf veya PDF eklenebilir."); return; }
          ekler.push(f);
        });
        var top = ekler.reduce(function(t, f){ return t + (f.size || 0); }, 0);
        if(top > 20 * 1048576) uyar("Ekler toplam " + boyut(top) + " — mail uygulaman büyük ekleri göndermeyebilir.");
        ekCiz();
      };
      ekCiz();
    }
    ciz();
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tip]"), function(b){
      b.onclick = function(){
        tip = b.getAttribute("data-gs-tip"); ciz();
        if(typeof o.tipDegisti === "function"){ try{ o.tipDegisti(tip); }catch(e){} }
      };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-belge]"), function(b){
      b.onclick = function(){ belge = b.getAttribute("data-gs-belge"); ciz(); };
    });
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(b){
      b.onclick = function(){
        var k = b.getAttribute("data-gs-kanal");
        if(k === "mail" && o.mailKopya){ mailSecenekAc(b); return; }
        uygula(k);
      };
    });
    // 24.12.2026: Mail → Tabloyu Kopyala / Yeni Mail Gönder (ikinci dokunuşta kutu kapanır).
    function mailSecenekAc(mb){
      var var_ = dim.querySelector("#gsMailSec");
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(x){ x.classList.remove("gs-ms-sec", "gs-ms-sonuk"); });
      if(var_){ var_.parentNode.removeChild(var_); ciz(); return; }
      mb.classList.add("gs-ms-sec");
      Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-kanal]"), function(x){ if(x !== mb) x.classList.add("gs-ms-sonuk"); });
      var kutu = document.createElement("div"); kutu.className = "gs-ms"; kutu.id = "gsMailSec";
      kutu.innerHTML = "<div class='gs-ms-bas'>MAİL NASIL GÖNDERİLSİN?</div>"
        + "<button type='button' class='gs-ms-b gs-ms-b--kopya' id='gsMailKopya'><em>📋</em><span><b>Tabloyu Kopyala</b><small>Zincir maile yapıştırmak için · yeni mail açılmaz</small></span><i>›</i></button>"
        + "<button type='button' class='gs-ms-b gs-ms-b--yeni' id='gsMailYeni'><em>✉️</em><span><b>Yeni Mail Gönder</b><small>Bugünkü gibi: konu + mesaj + tablo ekli yeni mail</small></span><i>›</i></button>";
      var k = dim.querySelector(".gs-k"); k.parentNode.insertBefore(kutu, k.nextSibling);
      dim.querySelector("#gsNot").textContent = "Kopyalanan: cari kartı + ürünler + genel toplam (maile giden PNG’nin aynısı).";
      kutu.querySelector("#gsMailYeni").onclick = function(){ uygula("mail"); };
      // Panoya yazma dokunuşun içinde başlamalı (iPhone) → seçim hemen, aynı dokunuşta sayfaya verilir.
      kutu.querySelector("#gsMailKopya").onclick = function(){
        if(o.tipSec && !tip){ uyar("Önce işlem türünü seç."); return; }
        var secim = {tip: tip || o.tip || "", belge: "png", kanal: "mail", mailKopya: true, kopyala: false, ekler: []};
        kapat();
        if(typeof o.uygula === "function") o.uygula(secim);
      };
      try{ kutu.scrollIntoView({block: "nearest"}); }catch(e){}
    }
  }

  // İŞLEM TÜRÜ PENCERESİ (Önizleme'ye basınca). o: {tipler:[...] (yoksa dördü), varsayilan, sonKullanilan,
  // baslik, sec: function(tip)}. Kapatılırsa (✕ / dışarı dokunma) sec çağrılmaz.
  var TUR_IKON = {siparis:"📦", teklif:"💬", proforma:"🧾", numune:"🧪"};
  function turSec(o){
    o = o || {};
    var izinli = TIPLER.filter(function(t){ return !o.tipler || o.tipler.indexOf(t[0]) !== -1; });
    if(!izinli.length) return;
    kapat(); stilEkle();
    if(!kapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kapat); kapaticiEklendi = true; }
    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='İşlem türü'>"
      + "<div class='gs-bas'><span>" + esc(o.baslik || "👁 ÖNİZLEME") + "</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + "<div class='gs-adim'>BU İŞLEM NE OLARAK HAZIRLANSIN?</div>"
      + "<div class='gs-tur'>" + izinli.map(function(t){
          return "<button type='button' class='gs-b" + (t[0] === o.varsayilan ? " sec" : "") + "' data-gs-tur='" + t[0] + "'>"
            + (t[0] === o.sonKullanilan ? "<span class='gs-rozet'>SON KULLANILAN</span>" : "")
            + "<em>" + TUR_IKON[t[0]] + "</em>" + t[1] + "</button>";
        }).join("") + "</div>"
      + "<div class='gs-not'>Bir türe dokununca önizleme o türle açılır. Değiştirmek için Geri ile Sepet'e dönüp Önizleme'ye yeniden bas.</div>"
      + "</div>";
    document.body.appendChild(dim);
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    Array.prototype.forEach.call(dim.querySelectorAll("[data-gs-tur]"), function(b){
      b.onclick = function(){
        var tip = b.getAttribute("data-gs-tur");
        kapat();
        if(typeof o.sec === "function") o.sec(tip);
      };
    });
  }

  // Dosyayı (PNG/PDF) paylaş ekranıyla gönderir; paylaşım yoksa indirir.
  // 27.12.2026 (Abdullah: "Gönder WhatsApp Excel tablosu gönderimi hata verdi", Android): Android'deki Chrome paylaş ekranı
  // yalnız resim / PDF / metin / ses / video dosyalarını kabul ediyor; Excel (.xlsx) gibi dosyalarda "Paylaşım penceresi
  // kapatıldı" hatası veriyordu. Böyle bir dosyada (ya da paylaşım başka bir hatayla durursa) dosya telefona İNDİRİLİR ve
  // nasıl ekleneceğini anlatan pencere açılır. iPhone/iPad Safari Excel'i paylaşabildiği için orada paylaş ekranı açılır.
  var ANDROID_IZINLI = /\.(png|jpe?g|gif|webp|bmp|pdf|txt|csv|mp3|mp4|m4a|ogg|wav|webm)$/i;
  function androidMu(){ try{ return /Android/i.test(navigator.userAgent || ""); }catch(e){ return false; } }
  function indir(blob, ad){
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = ad; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
  }
  function indirildiPenceresi(ad, kanal, sebep){
    kapat(); stilEkle();
    var excel = /\.xlsx?$/i.test(ad), ne = excel ? "Excel dosyası" : "Dosya";
    var yer = kanal === "mail"
      ? "<div><b class='n'>1</b><span>Mail uygulamanı aç, yeni mail yaz.</span></div><div><b class='n'>2</b><span>📎 Ekle › Dosyalar › <b>İndirilenler</b>.</span></div><div><b class='n'>3</b><span><b>" + esc(ad) + "</b> dosyasını seç.</span></div>"
      : "<div><b class='n'>1</b><span>WhatsApp'ta kişiyi ya da grubu aç.</span></div><div><b class='n'>2</b><span>📎 › <b>Belge</b> › Dosyalara göz at › <b>İndirilenler</b>.</span></div><div><b class='n'>3</b><span><b>" + esc(ad) + "</b> dosyasını seç, gönder.</span></div>";
    var dim = document.createElement("div"); dim.id = "gsDim";
    dim.innerHTML = "<div id='gsPop' role='dialog' aria-modal='true' aria-label='Dosya indirildi'>"
      + "<div class='gs-bas'><span>📥 " + ne.toLocaleUpperCase("tr-TR") + " İNDİRİLDİ</span><button type='button' class='gs-x' id='gsKapat' aria-label='Kapat'>✕</button></div>"
      + "<div class='gs-kd gs-kd--hata' style='margin-top:9px'><em>ℹ️</em><span>" + esc(sebep) + "<small>Dosya telefonuna kaydedildi: " + esc(ad) + "</small></span></div>"
      + "<div class='gs-adim'>" + (kanal === "mail" ? "MAİLE EKLEMEK İÇİN" : "WHATSAPP'TA GÖNDERMEK İÇİN") + "</div>"
      + "<div class='gs-ky'>" + yer + "</div>"
      + (excel ? "<div class='gs-not'>Hemen göndermek istersen 🖼️ PNG Görsel seçeneği paylaş ekranıyla doğrudan gider.</div>" : "")
      + "<button type='button' class='gs-kbitti' id='gsTamam' style='width:100%;margin-top:10px'>Tamam</button>"
      + "</div>";
    document.body.appendChild(dim);
    dim.addEventListener("click", function(ev){ if(ev.target === dim) kapat(); });
    dim.querySelector("#gsKapat").onclick = kapat;
    dim.querySelector("#gsTamam").onclick = kapat;
  }
  // o: {kanal: "whatsapp" | "mail"} — yalnız indirme penceresinin yol tarifi için.
  function dosyaPaylas(blob, ad, tur, baslik, metin, bitti, o){
    o = o || {};
    if(androidMu() && !ANDROID_IZINLI.test(ad)){
      indir(blob, ad);
      indirildiPenceresi(ad, o.kanal, "Android paylaş ekranı " + (/\.xlsx?$/i.test(ad) ? "Excel" : "bu tür") + " dosyalarını kabul etmiyor.");
      if(bitti) bitti(false);
      return;
    }
    try{
      var dosya = new File([blob], ad, {type: tur});
      if(navigator.canShare && navigator.canShare({files:[dosya]})){
        var veri = {files:[dosya]};
        if(baslik) veri.title = baslik;
        if(metin) veri.text = metin;
        navigator.share(veri).then(function(){ if(bitti) bitti(true); }).catch(function(err){
          if(err && err.name === "AbortError") return;   // kullanıcı paylaş ekranını kendisi kapattı
          indir(blob, ad);
          indirildiPenceresi(ad, o.kanal, "Paylaş ekranı bu dosyayı gönderemedi" + (err && err.name ? " (" + err.name + ")" : "") + ".");
          if(bitti) bitti(false);
        });
        return;
      }
    }catch(e){}
    indir(blob, ad);
    indirildiPenceresi(ad, o.kanal, "Bu cihazda doğrudan paylaşım yok.");
    if(bitti) bitti(false);
  }

  // 08.12.2026: PNG tablo görselini panoya kopyalar. blobSozu: görselin Blob'unu veren Promise.
  // iPhone/iPad Safari panoya yazmayı yalnız dokunuşun içinde kabul eder; görsel ise sonradan hazırlanır →
  // ClipboardItem'a Blob yerine Promise verilir ve write() dokunuş anında çağrılır (Android Chrome da destekler).
  // Promise kabul etmeyen eski tarayıcıda görsel hazır olunca yeniden denenir.
  function gorseliPanoya(blobSozu, bitti){
    if(!navigator.clipboard || !navigator.clipboard.write || typeof window.ClipboardItem === "undefined"){
      uyar("Bu cihaz görseli panoya kopyalamayı desteklemiyor — WhatsApp veya Mail ile gönderebilirsin.");
      blobSozu.catch(function(){});
      return;
    }
    if(typeof bilgiGoster === "function") bilgiGoster("⏳ Tablo görseli hazırlanıyor…");
    var yaz;
    try{ yaz = navigator.clipboard.write([new ClipboardItem({"image/png": blobSozu})]); }
    catch(e){ yaz = Promise.reject(e); }
    yaz.catch(function(){
      return blobSozu.then(function(blob){ return navigator.clipboard.write([new ClipboardItem({"image/png": blob})]); });
    }).then(function(){
      if(typeof bilgiGoster === "function") bilgiGoster("✓ Tablo görseli kopyalandı — WhatsApp / Mail'e yapıştırabilirsin");
      if(bitti) bitti(true);
    }).catch(function(err){
      uyar("Görsel kopyalanamadı: " + (err && err.message ? err.message : "izin verilmedi") + ". WhatsApp veya Mail ile gönderebilirsin.");
      if(bitti) bitti(false);
    });
  }

  // 24.12.2026 (Abdullah onayı): 📋 TABLOYU KOPYALA ekranı — zincir maile yapıştırmak için.
  // o: {blobSozu: Promise<Blob>, dosyaAdi, bitti: function()}. Panoya yazma bu çağrının içinde (dokunuş anında)
  // başlar. ✕ / Geri kayıt yapmadan kapatır; "Bitti" o.bitti()'yi çağırır (sayfa "Mail" olarak kaydeder).
  var kKapaticiEklendi = false;
  function kopyaKapat(){
    var d = document.getElementById("gsKDim");
    if(!d) return false;
    var im = d.querySelector("img[data-url]");
    if(im){ try{ URL.revokeObjectURL(im.getAttribute("data-url")); }catch(e){} }
    d.parentNode.removeChild(d); return true;
  }
  function panoyaYaz(icerik){
    if(!navigator.clipboard || !navigator.clipboard.write || typeof window.ClipboardItem === "undefined")
      return Promise.reject(new Error("desteklenmiyor"));
    try{ return navigator.clipboard.write([new ClipboardItem({"image/png": icerik})]); }
    catch(e){ return Promise.reject(e); }
  }
  // MAİL METNİ + TABLO TEK SEFERDE (24.12.2026, Abdullah onayı — "zincir maile PNG tablo ile birlikte düz metin olarak
  // mail metnini ve konuyu aynı anda kopyalamak istiyorum"): panoya TEK öğe yazılır — text/html (metin paragrafları + tablo
  // görseli), text/plain (metin) ve image/png. Mail uygulaması yapıştırınca metin ve tablo birlikte gelir.
  function metniHtmle(metin){
    return String(metin || "").split(/\n/).map(function(l){ return "<div>" + (l.trim() ? esc(l) : "<br>") + "</div>"; }).join("");
  }
  function blobDataUrl(b){
    return new Promise(function(ok, hata){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = hata; r.readAsDataURL(b); });
  }
  function metinTabloYaz(metin, blobSozu){
    if(!metin || !String(metin).trim()) return panoyaYaz(blobSozu);
    if(!navigator.clipboard || !navigator.clipboard.write || typeof window.ClipboardItem === "undefined")
      return Promise.reject(new Error("desteklenmiyor"));
    var htmlSozu = Promise.resolve(blobSozu).then(function(b){ return blobDataUrl(b); }).then(function(u){
      return new Blob(["<div>" + metniHtmle(metin) + "<br><img src='" + u + "' alt='İşlem tablosu'></div>"], {type: "text/html"});
    });
    try{
      return navigator.clipboard.write([new ClipboardItem({
        "text/html": htmlSozu,
        "text/plain": new Blob([String(metin)], {type: "text/plain"}),
        "image/png": Promise.resolve(blobSozu)
      })]);
    }catch(e){ return Promise.reject(e); }
  }
  function metinKopyala(metin){
    if(navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(String(metin || ""));
    return new Promise(function(ok, hata){
      try{
        var ta = document.createElement("textarea"); ta.value = String(metin || ""); ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(ta); ta.select();
        var b = document.execCommand("copy"); document.body.removeChild(ta); b ? ok() : hata(new Error("kopyalanamadı"));
      }catch(e){ hata(e); }
    });
  }
  function tabloKopyala(o){
    o = o || {};
    var blobSozu = Promise.resolve(o.blobSozu);
    var metin = String(o.metin || "").trim(), konu = String(o.konu || "").trim();
    var yaz = metinTabloYaz(metin, blobSozu);           // dokunuş anında (Safari: Promise'li ClipboardItem)
    kopyaKapat(); stilEkle();
    if(!kKapaticiEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(kopyaKapat); kKapaticiEklendi = true; }
    var dim = document.createElement("div"); dim.id = "gsKDim";
    dim.innerHTML = "<div id='gsKPop' role='dialog' aria-modal='true' aria-label='Tabloyu Kopyala'>"
      + "<div class='gs-bas'><span>📋 TABLOYU KOPYALA</span><button type='button' class='gs-x' id='gsKKapat' aria-label='Kapat'>✕</button></div>"
      + "<div class='gs-kd gs-kd--bekle' id='gsKDurum'><em>⏳</em><span>Tablo hazırlanıyor…</span></div>"
      + (metin || konu
        ? (metin ? "<div class='gs-mk'><div class='gs-mk-b'><b class='n'>1</b>MAİL METNİ + TABLO<small>Yazı alanına yapıştır</small></div>"
            + "<div class='gs-mk-m'>" + esc(metin) + "\n<span class='gs-mk-g'>[ İşlem tablosu görseli ]</span></div>"
            + "<div class='gs-mk-t'><button type='button' class='gs-mk-mor' id='gsKMetin' disabled>📋 Metin + Tabloyu Kopyala</button></div></div>" : "")
          + (konu ? "<div class='gs-mk'><div class='gs-mk-b'><b class='n'>" + (metin ? 2 : 1) + "</b>KONU<small>Konu satırına yapıştır</small></div>"
            + "<div class='gs-mk-m'>" + esc(konu) + "</div>"
            + "<div class='gs-mk-t'><button type='button' class='gs-mk-mavi' id='gsKKonu'>📋 Konuyu Kopyala</button></div></div>" : "")
          + "<div class='gs-ky'><div class='gs-ky-v'><b class='n'>!</b><span>Mail uygulaması görseli yapıştırmazsa: <b>Yalnız Tabloyu Kopyala</b> ya da aşağıdaki görsele basılı tut → <b>Kopyala</b>, ya da <b>Fotoğraflara Kaydet</b>.</span></div></div>"
        : "<div class='gs-ky'>"
      +   "<div><b class='n'>1</b><span>Mail uygulamanda zincir maili aç, <b>Yanıtla</b>’ya dokun.</span></div>"
      +   "<div><b class='n'>2</b><span>Yazı alanına parmağını basılı tut → <b>Yapıştır</b>.</span></div>"
      +   "<div class='gs-ky-v'><b class='n'>!</b><span>Yapıştır çıkmazsa: aşağıdaki görsele basılı tut → <b>Kopyala</b>, ya da <b>Fotoğraflara Kaydet</b> ile mailde fotoğraf olarak ekle.</span></div>"
      + "</div>")
      + "<div class='gs-kr' id='gsKRes'><span class='gs-kr-ip'>☝️ Görsele basılı tutarak da kopyalayabilirsin</span><div class='gs-kr-bos'>⏳ Tablo hazırlanıyor…</div></div>"
      + "<div class='gs-kt'><button type='button' class='gs-kt-mor' id='gsKTekrar' disabled>📋 " + (metin ? "Yalnız Tabloyu Kopyala" : "Tekrar Kopyala") + "</button><button type='button' class='gs-kt-gri' id='gsKKaydet' disabled>⬇️ Fotoğraflara Kaydet</button></div>"
      + "<button type='button' class='gs-kbitti' id='gsKBitti'>✓ Bitti — Mail ile gönderildi olarak kaydet</button>"
      + "</div>";
    document.body.appendChild(dim);
    var durum = dim.querySelector("#gsKDurum"), blob = null;
    function durumYaz(tur, neKopyalandi){
      durum.className = "gs-kd gs-kd--" + tur;
      durum.innerHTML = tur === "ok"
        ? (neKopyalandi === "konu" ? "<em>✓</em><span>Konu panoya kopyalandı<small>Mailde konu satırına basılı tut → Yapıştır</small></span>"
          : (neKopyalandi !== "tablo" && metin) ? "<em>✓</em><span>Mail metni + tablo panoya kopyalandı<small>Zincir mailde Yanıtla → yazı alanına basılı tut → Yapıştır</small></span>"
          : "<em>✓</em><span>Tablo panoya kopyalandı<small>Cari kartı + ürünler + genel toplam</small></span>")
        : "<em>⚠️</em><span>Otomatik kopyalanamadı<small>Telefon izin vermedi. Aşağıdaki görsele parmağını basılı tut → <u>Kopyala</u>.</small></span>";
    }
    blobSozu.then(function(b){
      if(!b) throw new Error("Görsel oluşturulamadı");
      blob = b;
      var url = URL.createObjectURL(b), res = dim.querySelector("#gsKRes"), bos = res.querySelector(".gs-kr-bos");
      var im = document.createElement("img"); im.alt = "İşlem tablosu"; im.src = url; im.setAttribute("data-url", url);
      if(bos) res.replaceChild(im, bos); else res.appendChild(im);
      dim.querySelector("#gsKTekrar").disabled = false; dim.querySelector("#gsKKaydet").disabled = false;
      var mb = dim.querySelector("#gsKMetin"); if(mb) mb.disabled = false;
    }).catch(function(err){
      durum.className = "gs-kd gs-kd--hata";
      durum.innerHTML = "<em>⚠️</em><span>Tablo oluşturulamadı<small>" + esc(err && err.message ? err.message : "Bilinmeyen hata") + " — sayfayı yenileyip tekrar dene.</small></span>";
      var bos = dim.querySelector(".gs-kr-bos"); if(bos) bos.textContent = "Tablo oluşturulamadı.";
    });
    // Promise'li ClipboardItem desteklenmezse görsel hazır olunca bir kez daha dene.
    // Metin + tablo birlikte yazılamazsa (eski tarayıcı) önce yalnız görsel denenir.
    var neYazildi = metin ? "metin" : "tablo";
    yaz = yaz.catch(function(){ if(!metin) throw new Error("tekrar"); neYazildi = "tablo"; return panoyaYaz(blobSozu); });
    yaz.catch(function(){ return blobSozu.then(function(b){ return metin ? metinTabloYaz(metin, b).then(function(){ neYazildi = "metin"; }, function(){ neYazildi = "tablo"; return panoyaYaz(b); }) : panoyaYaz(b); }); })
      .then(function(){ durumYaz("ok", neYazildi); }, function(){ blobSozu.then(function(){ durumYaz("hata"); }, function(){}); });   // görsel hiç oluşmadıysa o hata kalır
    dim.querySelector("#gsKKapat").onclick = kopyaKapat;
    dim.querySelector("#gsKTekrar").onclick = function(){
      if(!blob) return;
      panoyaYaz(blob).then(function(){ durumYaz("ok", "tablo"); if(typeof bilgiGoster === "function") bilgiGoster("✓ Tablo kopyalandı"); }, function(){ durumYaz("hata"); });
    };
    var mBtn = dim.querySelector("#gsKMetin");
    if(mBtn) mBtn.onclick = function(){
      if(!blob) return;
      metinTabloYaz(metin, blob).then(function(){ durumYaz("ok", "metin"); if(typeof bilgiGoster === "function") bilgiGoster("✓ Mail metni + tablo kopyalandı"); }, function(){ durumYaz("hata"); });
    };
    var kBtn = dim.querySelector("#gsKKonu");
    if(kBtn) kBtn.onclick = function(){
      metinKopyala(konu).then(function(){ durumYaz("ok", "konu"); if(typeof bilgiGoster === "function") bilgiGoster("✓ Konu kopyalandı"); }, function(){ if(typeof hataGoster === "function") hataGoster("Konu kopyalanamadı."); });
    };
    dim.querySelector("#gsKKaydet").onclick = function(){
      if(!blob) return;
      dosyaPaylas(blob, o.dosyaAdi || "Islem_tablosu.png", "image/png", "", "");
    };
    dim.querySelector("#gsKBitti").onclick = function(){
      kopyaKapat();
      if(typeof o.bitti === "function") o.bitti();
    };
  }

  return {ac: ac, turSec: turSec, kapat: kapat, herhangiVarMi: herhangiVarMi, dosyaPaylas: dosyaPaylas, gorseliPanoya: gorseliPanoya,
    tabloKopyala: tabloKopyala, kopyaKapat: kopyaKapat, BELGELER: BELGELER};
})();
if(typeof module !== "undefined") module.exports = GonderSecim;
