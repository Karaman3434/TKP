/*
  islem-popup.js — TKP.21.11.26-21:35.1671 (YENİ DOSYA, 08.11.2026)
  ============================================================
  "İŞLEM YAP" YENİ ROTASI (Abdullah'ın yazdığı ve onayladığı rota):
    1) Müşteri ara, bul, seç          2) Müşteri işlem kartı (hızlı pencere) açılır
    3) İşlem Yap seçilir              4) Cari kart POPUP olarak açılır
    5) İşlemde kullanılacak seçenek VARSA: fatura adresi (tekli), teslimat
       adresi (tekli), yetkili kişi (tekli VEYA çoklu) burada seçilir
    6) Popup'taki İŞLEM SEÇ butonu → küçük açılır liste (Numune / Fiyat Teklifi /
       Proforma Fatura / Sipariş)
    7) Tip seçilince normal rota (açık belge kontrolü → cart.html) devam eder.

  TEK ÜST PANEL (30.11.2026, Abdullah onayı): popup artık üst barın hemen altında, kenardan kenara, ekranın ~%56'sına
  kadar açılan TEK paneldir. İçinde: müşteri başlığı · VADE (0-120 kaydırmalı tambur) · FATURA (TL/EURO) · KARGO
  (Bize ait/Müşteriye ait) · yetkili kişi (çoklu) · teslimat adresi (kırmızı çerçeve) · İŞLEM SEÇ. Açılışta
  vade/fatura/kargo müşteri kartındakiyle gelir; YALNIZ kullanıcı değiştirirse weiconv2_secili_iletisim'e
  vadeOzel / faturaOzel / kargoOzel yazılır. Bunlar send-data.js'te işlemin snapshot'ına (transactionCustomerInfo,
  ozelKosul) yazılır; Vade Takip o işlemin ödeme gününü snapshot'taki vadeden hesaplar. Müşteri kartı DEĞİŞMEZ.
  (Aşağıdaki "KONUM" paragrafı eski popup konumunu anlatır; artık geçerli değil.)

  - Kapat / Devam Et butonu YOK: popup'ın dışına dokunmak kapatır, tip seçmek
    rotayı kendiliğinden ilerletir. Alttan açılan pencere YOK (ortada popup,
    tip listesi İŞLEM SEÇ butonuna bağlı küçük açılır liste).
  - Bir alanda gerçek seçim yoksa (tek adres / tek yetkili) o alan hiç sorulmaz,
    otomatik ilk kayıt kullanılır — popup'ta sadece müşteri başlığı + İŞLEM SEÇ kalır.
  - Seçimler weiconv2_secili_iletisim'e {fatura, teslimat, yetkili, yetkililer}
    olarak yazılır (yetkili = ilk seçilen indeks, yetkililer = tüm seçilenler) —
    Sepet / Gönder / Belge Önizleme bunu zaten okuyor (bkz. cart-render.js
    adresleriBelirle). Gönder'deki "Değiştir" aynen duruyor.
  - TEK KAYNAK: customer-render.js, menu-cekmece.js ve belge-render.js'teki üç
    "İşlem Yap" girişi de bu modülü çağırır; tip seçildikten sonra ne olacağı
    (açık belge kontrolü, dönüş rotası bayrakları) her girişin kendi devam
    fonksiyonunda kalır.

  KONUM (11.11.2026, Abdullah onayı — "üstünde ama yan tarafında, yarı yarıya"): çağıran taraf
  açık olan işlem kartının (hızlı pencere) konumunu verir; kart EKRANDA KALIR, popup kartın
  sol yanına, yarısı kartın üstünde yarısı dışında binecek şekilde açılır (eski 08.11.2026
  "Tasarım 3": kart kaybolup popup aynı yere oturuyordu — kaldırıldı). İŞLEM SEÇ listesi popup'ın üstüne biner: yarısı popup'ın üstünde, yarısı dışında,
  üst kenarı popup ile aynı hizada (ekrana sığmazsa sağ kenara yaslanır). Popup kapanınca
  (dışına dokunma / tip seçme) yalnızca popup kapanır, kart yerinde kalır.

  DIŞA AÇILAN: IslemPopup.ac(musteri, tipSecilince(tip), {kart: <işlem kartı elemanı>})
*/
var IslemPopup = (function(){

  var TIPLER = [
    {tip:"numune",   ikon:"🧪", renk:"#b7601f", zemin:"#faeeda"},
    {tip:"teklif",   ikon:"💬", renk:"#0e6b34", zemin:"#eafaf0"},
    {tip:"proforma", ikon:"🧾", renk:"#8e44ad", zemin:"#f6f0fd"},
    {tip:"siparis",  ikon:"📦", renk:"#3569b8", zemin:"#f0f7ff"}
  ];

  var kok = null;

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];
    });
  }

  function stilEkle(){
    if(document.getElementById("ipStil")) return;
    var st = document.createElement("style");
    st.id = "ipStil";
    st.textContent =
      ".ip-arka{position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(10,25,50,.5);z-index:9500}"
    + ".ip-pop{position:fixed;left:14px;width:300px;max-width:calc(100vw - 28px);top:84px;margin:0;max-height:calc(100vh - 110px);display:flex;flex-direction:column;background:#fff;border:2px solid #073B70;border-radius:14px;box-shadow:0 8px 26px rgba(0,0,0,.35);z-index:9501;font-family:inherit}"
    + ".ip-baslik{flex:none;background:#e8eef7;border-radius:12px 12px 0 0;padding:9.6px 14.4px;border-bottom:1.5px solid #c9d6e8}"
    + ".ip-kod{color:#c0392b;font-weight:800;font-size:15.6px}"
    + ".ip-ad{color:#0a2f5c;font-weight:800;font-size:18px;line-height:1.25}"
    + ".ip-sehir{color:#556170;font-weight:600;font-size:14.4px}"
    + ".ip-icerik{flex:1 1 auto;min-height:0;overflow-y:auto;padding:2.4px 7.2px 0;-webkit-overflow-scrolling:touch}"
    + ".ip-etiket{display:flex;align-items:center;gap:9.6px;margin:9.6px 0 3.6px;color:#16a085;font-weight:800;font-size:14.4px;letter-spacing:.3px}"
    + ".ip-etiket small{font-weight:700;font-size:13.8px;color:#667085;letter-spacing:0}"
    + ".ip-satir{display:flex;align-items:center;gap:8.4px;padding:6px 7.2px;border-radius:8px;cursor:pointer;-webkit-tap-highlight-color:transparent}"
    + ".ip-satir--on{background:#e6f0fb}"
    + ".ip-isaret{flex:none;width:24px;height:24px;box-sizing:border-box;border:2px solid #9aa6b5;border-radius:50%;display:flex;align-items:center;justify-content:center}"
    + ".ip-isaret--kare{border-radius:6px}"
    + ".ip-satir--on .ip-isaret{border-color:#073B70}"
    + ".ip-satir--on .ip-isaret--daire::after{content:'';width:13.2px;height:13.2px;border-radius:50%;background:#073B70}"
    + ".ip-satir--on .ip-isaret--kare{background:#073B70}"
    + ".ip-satir--on .ip-isaret--kare::after{content:'';width:6px;height:12px;border:solid #fff;border-width:0 3px 3px 0;transform:rotate(45deg) translate(-1px,-1px)}"
    + ".ip-metin{min-width:0;flex:1 1 auto}"
    + ".ip-ana{font-size:15.6px;font-weight:600;color:#1a2a3a;line-height:1.25;word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}"
    + ".ip-alt{font-size:13.8px;color:#667085;word-break:break-word}"
    // 12.11.2026 (Abdullah): yetkili satırında isim (+görev) üstte, altında telefon + e-posta YAN YANA tek satırda.
    + ".ip-ana-satir{display:flex;align-items:baseline;gap:8px;min-width:0}"
    + ".ip-ana-satir .ip-ana{flex:0 1 auto;min-width:0}"
    + ".ip-ana-satir .ip-alt{flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}"
    + ".ip-iletisim{display:flex;align-items:center;gap:7px;margin-top:2px;font-size:11.5px;font-weight:600;color:#33475b;white-space:nowrap}"
    + ".ip-iletisim .ip-tel{flex:none}"
    + ".ip-iletisim .ip-mail{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;color:#1257c7}"
    + ".ip-not{padding:12px 4.8px 4.8px;font-size:15.6px;color:#556170}"
    + ".ip-alt-alan{flex:none;padding:9.6px 7.2px 9.6px;position:relative}"
    + ".ip-islem{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;height:52.8px;border:0;border-radius:10px;background:#073B70;color:#fff;font-family:inherit;font-weight:800;font-size:18px;line-height:1;letter-spacing:.6px;cursor:pointer}"
    + ".ip-islem svg{width:21.6px;height:21.6px}"
    + ".ip-tipler{position:fixed;z-index:9502;background:#fff;border:1.5px solid #073B70;border-radius:12px;padding:9.6px;box-shadow:0 6px 18px rgba(0,30,70,.32);box-sizing:border-box}"
    + ".ip-tipler[hidden]{display:none}"
    + ".ip-tipler-baslik{font-size:13.8px;font-weight:800;color:#556170;margin:2.4px 4.8px 7.2px}"
    + ".ip-tip{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;border:2px solid;border-radius:10px;padding:8.4px 12px;min-height:58.2px;margin:0 0 7.2px;font-family:inherit;font-weight:800;font-size:15.6px;line-height:1.2;cursor:pointer;text-align:left}"   // 12.11.2026: tüm tip kutuları PROFORMA FATURA (2 satır) kutusu boyunda — min-height 58.2px
    + ".ip-tip:last-child{margin-bottom:0}"
    + ".ip-tip:active{opacity:.8}"
    + ".ip-ok{position:absolute;width:16.8px;height:16.8px;background:#fff;transform:rotate(45deg)}"
    + ".ip-kok--anasayfa .ip-pop{max-height:calc(100vh - 16px);overflow:hidden;border:1.5px solid #b8c9df;border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.35)}"
    + ".ip-kok--anasayfa .ip-head{flex:none;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px 0 14px;background:linear-gradient(135deg,#1765bd,#073b78);color:#fff;font-size:15px;font-weight:800}"
    + ".ip-kok--anasayfa .ip-close{width:38px;height:38px;flex:0 0 38px;border:0;border-radius:10px;background:rgba(255,255,255,.14);color:#fff;font-size:25px;font-weight:700;cursor:pointer;touch-action:manipulation}"
    + ".ip-kok--anasayfa .ip-baslik{background:#eaf2fd;border-radius:0;padding:10px 12px;border-bottom:1px solid #d5e1f0}"
    + ".ip-kok--anasayfa .ip-satir{min-height:58px;padding:10px;margin:0 0 7px;border:1px solid #d5e1f0;border-radius:11px;background:#f5f8fd;box-sizing:border-box;touch-action:manipulation}"
    + ".ip-kok--anasayfa .ip-satir--on{background:#e6f0fb;border-color:#78a9e5}"
    + ".ip-kok--anasayfa .ip-tipler{width:min(248px,calc(100vw - 12px));max-height:calc(100vh - 16px);overflow-y:auto;border:1.5px solid #b8c9df;border-radius:15px;padding:0 8px 8px;box-shadow:0 10px 28px rgba(0,30,70,.36)}"
    + ".ip-kok--anasayfa .ip-tipler-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;margin:0 -8px 8px;padding:0 8px 0 13px;background:linear-gradient(135deg,#1765bd,#073b78);color:#fff;border-radius:13px 13px 0 0}"
    + ".ip-kok--anasayfa .ip-tipler-baslik{font-size:14px;font-weight:800;color:#fff;margin:0}"
    + ".ip-kok--anasayfa .ip-tipler-aciklama{font-size:13px;font-weight:700;color:#10264c;margin:4px 3px 8px}"
    + ".ip-kok--anasayfa .ip-tip{min-height:64px;padding:11px 12px;margin:0 0 7px;border-radius:11px;font-size:15px;touch-action:manipulation}"
    + ".ip-teslimat-wrap{border:2px solid #dc2626;border-radius:12px;background:#fff5f5;padding:6px;margin:8px 0 10px}"
    + ".ip-teslimat-wrap .ip-etiket{color:#dc2626;margin:3px 0 7px;font-size:15px}"
    + ".ip-teslimat-wrap .ip-satir{border:1px solid #f2a3a3;border-radius:10px;background:#fff;padding:10px;margin:0 0 6px;min-height:60px}"
    + ".ip-teslimat-wrap .ip-satir--on{background:#fee2e2;border-color:#dc2626}"
    + ".ip-teslimat-wrap .ip-isaret{border-color:#9ca3af}"
    + ".ip-teslimat-wrap .ip-satir--on .ip-isaret{background:#073B70;border-color:#073B70}"
    + ".ip-teslimat-wrap .ip-ana{font-size:15px;font-weight:700;color:#17365d}"
    + ".ip-teslimat-wrap .ip-alt{font-size:14px;color:#26364b}"
    // ============ 30.11.2026 (Abdullah onayı): TEK ÜST PANEL ============
    // Üst barın hemen altında, kenardan kenara, ekranın ~yarısı kadar. Vade tamburu + fatura + kargo, altında
    // yetkili/teslimat listesi, en altta İŞLEM SEÇ. Kapat/Devam butonu yok; dışına dokunmak kapatır.
    + "#ipKok .ip-pop{left:0;right:0;width:auto;max-width:none;border:0;border-bottom:3px solid #073B70;border-radius:0;box-shadow:0 8px 22px rgba(0,0,0,.3);overflow:hidden}"
    + "#ipKok .ip-baslik{display:flex;align-items:center;gap:8px;background:#fff;border-radius:0;padding:8px 12px 6px;border-bottom:1px solid #dfe6f1}"
    + "#ipKok .ip-kod{flex:none;font-size:12px;font-weight:700;color:#fff;background:#073B70;border-radius:5px;padding:2px 6px}"
    + "#ipKok .ip-ad{flex:1 1 auto;min-width:0;font-size:15px;font-weight:800;color:#073B70;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + "#ipKok .ip-sehir{flex:none;max-width:45%;font-size:12px;font-weight:600;color:#5b6b82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".ip-kosul{flex:none;display:grid;grid-template-columns:1.05fr 1fr 1fr;gap:8px;padding:8px 12px;border-bottom:1px solid #dfe6f1}"
    + ".ip-ket{display:flex;align-items:center;gap:4px;font-size:11px;font-weight:800;color:#073B70;margin-bottom:4px}"
    + ".ip-ket svg{width:14px;height:14px;stroke:#16a085;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".ip-tambur{position:relative;height:104px;border:1.5px solid #b8c9df;border-radius:10px;overflow:hidden;background:#fff}"
    + ".ip-tband{position:absolute;left:0;right:0;top:39px;height:26px;background:#e6efff;border-top:1.5px solid #3569b8;border-bottom:1.5px solid #3569b8;pointer-events:none}"
    + ".ip-tkay{position:absolute;left:0;right:0;top:0;bottom:0;overflow-y:auto;scroll-snap-type:y mandatory;padding:39px 0;box-sizing:border-box;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain}"
    + ".ip-tkay::-webkit-scrollbar{display:none}"
    + ".ip-tg{height:26px;line-height:26px;text-align:center;scroll-snap-align:center;font-size:16px;font-weight:700;color:#9aa7ba;padding-right:30px;cursor:pointer}"
    + ".ip-tg--on{color:#073B70;font-size:21px;font-weight:800}"
    + ".ip-tgun{position:absolute;right:6px;top:39px;height:26px;display:flex;align-items:center;font-size:12px;font-weight:700;color:#3569b8;pointer-events:none;z-index:2}"
    + ".ip-tambur:after{content:'';position:absolute;left:0;right:0;top:0;bottom:0;background:linear-gradient(#fff 0,rgba(255,255,255,0) 30%,rgba(255,255,255,0) 70%,#fff 100%);pointer-events:none;z-index:1}"
    + ".ip-sec{display:flex;flex-direction:column;gap:6px}"
    + ".ip-sb{height:48px;border:1.5px solid #b8c9df;border-radius:10px;background:#fff;color:#5b6b82;font-family:inherit;font-weight:800;font-size:13px;line-height:1.1;padding:0 4px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".ip-sb--on{background:#073B70;border-color:#073B70;color:#fff}"
    + "#ipKok .ip-icerik{padding:6px 12px 0}"
    + "#ipKok .ip-etiket{margin:4px 0 4px;font-size:11.5px;color:#073B70}"
    + "#ipKok .ip-satir{min-height:0;padding:6px 10px;margin:0 0 5px;border:1px solid #cfd8e6;border-radius:10px;background:#fff}"
    + "#ipKok .ip-satir--on{background:#eef4ff;border-color:#3569b8}"
    + "#ipKok .ip-teslimat-wrap{margin:4px 0 8px}"
    + "#ipKok .ip-teslimat-wrap .ip-satir{background:#fff;border-color:#f2a3a3}"
    + "#ipKok .ip-teslimat-wrap .ip-satir--on{background:#fee2e2;border-color:#dc2626}"
    + "#ipKok .ip-alt-alan{padding:8px 12px 10px;border-top:1px solid #dfe6f1}"
    + "#ipKok .ip-islem{height:44px;font-size:15px;border-radius:10px}"
    + "#ipKok .ip-islem svg{width:16px;height:16px}"
    + "#ipKok .ip-tipler{padding:6px 6px 0;border:1.5px solid #b8c9df;border-radius:12px;box-shadow:0 10px 26px rgba(0,0,0,.35);max-height:none;overflow:visible}"
    + "#ipKok .ip-tip{min-height:42px;padding:0 12px;margin:0 0 6px;border-radius:10px;font-size:15px}"
    + "#ipKok .ip-ok{width:14px;height:14px;border:solid #b8c9df;border-width:0 1.5px 1.5px 0}";
    document.head.appendChild(st);
  }

  var IKON = {
    fatura: "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#16a085' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M6 2h12v20l-3-2-3 2-3-2-3 2z'/><path d='M9 8h6M9 12h6'/></svg>",
    teslimat: "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#16a085' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M1 6h13v10H1zM14 9h5l3 3v4h-8'/><circle cx='6' cy='18' r='2'/><circle cx='17' cy='18' r='2'/></svg>",
    yetkili: "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#16a085' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'/></svg>"
  };

  // Müşteri kaydını mümkün olduğunda daima CustomerData'nın güncel listesinden,
  // öncelikle kalıcı cari ID ile çöz. Boş [] dizileri JavaScript'te truthy
  // olduğundan, yalnızca alanın varlığına bakarak kaydı "tam" kabul etme.
  function tamMusteri(m){
    if(!m) return {};
    try{
      if(typeof CustomerData !== "undefined" && CustomerData.ara){
        var l = CustomerData.ara("") || [];
        if(m.id){
          var idli = (typeof CustomerData.musteriIdIleBul === "function")
            ? CustomerData.musteriIdIleBul(m.id)
            : l.filter(function(x){ return x && x.id === m.id; })[0];
          if(idli) return idli;
        }else if(m.ad){
          var ad = String(m.ad).trim().toLocaleLowerCase("tr-TR");
          var eslesenler = l.filter(function(x){
            return x && String(x.ad || "").trim().toLocaleLowerCase("tr-TR") === ad;
          });
          if(eslesenler.length === 1) return eslesenler[0];
        }
      }
    }catch(e){ console.warn("Müşteri kaydı güncel listeden çözülemedi:", e); }
    return m;
  }

  var kartGeri = null;   // popup kapanınca işlem kartını geri getiren fonksiyon
  function kapat(){
    if(kok && kok.parentNode) kok.parentNode.removeChild(kok);
    kok = null;
    if(kartGeri){ var f = kartGeri; kartGeri = null; try{ f(); }catch(e){} }
  }

  // ---- İşleme özel koşul yardımcıları (30.11.2026) ----
  var FATURA_SECENEK = [{k:"TL", ad:"TL", deger:"TL fatura"}, {k:"EURO", ad:"EURO", deger:"EURO fatura"}];
  var KARGO_SECENEK  = [{k:"BIZ", ad:"Bize ait", deger:"Bize ait"}, {k:"MUSTERI", ad:"Müşteriye ait", deger:"Müşteriye ait"}];
  var IK_YOL = {
    vade:   "<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18M8 3v4M16 3v4'/>",
    fatura: "<path d='M6 2h9l4 4v16H6z'/><path d='M9 11h7M9 15h7M9 7h3'/>",
    kargo:  "<rect x='1' y='7' width='13' height='10'/><path d='M14 10h4l4 3.5V17h-8z'/><circle cx='6' cy='19' r='1.8'/><circle cx='17.5' cy='19' r='1.8'/>"
  };
  function ik(ad){ return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + IK_YOL[ad] + "</svg>"; }
  // Müşteri kartındaki serbest yazıyı (vade-takip-data.js ile aynı kural) gün sayısına çevirir; okunamazsa null.
  function vadeParse(v){
    var e = /^(\d{1,3})\s*(?:g[üu]n(?:l[üu]k)?)?\s*(?:vade)?$/i.exec(String(v == null ? "" : v).trim());
    return e ? parseInt(e[1], 10) : null;
  }
  function faturaAnahtar(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/eur|€/.test(v)) return "EURO";
    if(/(^|[^a-zçğıöşü])tl([^a-zçğıöşü]|$)|try|türk/.test(v)) return "TL";
    return null;
  }
  function kargoAnahtar(v){
    v = String(v || "").toLocaleLowerCase("tr-TR");
    if(/müşteri|musteri|alıcı|alici|ödemeli|odemeli/.test(v)) return "MUSTERI";
    if(/bize|bizden|ücretsiz|ucretsiz|satıcı|gönderici|firma/.test(v)) return "BIZ";
    return null;
  }

  function ac(musteriGelen, tipSecilince, secenek){
    kapat();
    stilEkle();
    var m = tamMusteri(musteriGelen);
    var fat = m.faturaAdresleri || [];
    var tes = m.teslimatAdresleri || [];
    var yet = m.iletisimler || [];
    var secim = { fatura: 0, teslimat: 0, yetkili: [0] };

    var bolumler = [];
    if(fat.length > 1) bolumler.push({alan:"fatura", etiket:"FATURA ADRESİ", ikon:IKON.fatura, kare:false, liste:fat,
      ana:function(k){ return k.adres || k.etiket || "(adres yok)"; }, alt:function(k){ return k.adres ? (k.etiket || "") : ""; }});
    if(tes.length >= 1) bolumler.push({alan:"teslimat", etiket:"TESLİMAT ADRESİ", ikon:"<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#dc2626' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M1 6h13v10H1zM14 9h5l3 3v4h-8'/><circle cx='6' cy='18' r='2'/><circle cx='17' cy='18' r='2'/></svg>", kare:true, liste:tes,
      ana:function(k){ return k.etiket || "Teslimat Adresi"; }, alt:function(k){ return k.adres || ""; }});
    if(yet.length >= 1) bolumler.push({alan:"yetkili", etiket:"YETKİLİ KİŞİ", ipucu: yet.length > 1 ? "çoklu" : "otomatik seçili", ikon:IKON.yetkili, kare:true, liste:yet,
      ana:function(k){ return k.isim || "(isimsiz)"; }, alt:function(k){ return k.gorev || ""; },
      iletisim:function(k){ return {tel: k.telefon || "", mail: k.eposta || ""}; }});

    // Sıra (onaylı tasarım): fatura adresi · yetkili kişi · teslimat adresi
    var SIRA = {fatura:0, yetkili:1, teslimat:2};
    bolumler.sort(function(a, b){ return SIRA[a.alan] - SIRA[b.alan]; });

    var el = document.createElement("div");
    el.id = "ipKok";
    var anaSayfaPopupMi = !!document.querySelector(".as-sayfa");
    if(anaSayfaPopupMi) el.classList.add("ip-kok--anasayfa");
    var icerikHtml = bolumler.map(function(b){
      var satirlarHtml = b.liste.map(function(k, i){
          var alt = b.alt(k);
          var ilt = b.iletisim ? b.iletisim(k) : null;
          var iltHtml = (ilt && (ilt.tel || ilt.mail))
            ? "<div class='ip-iletisim'>" + (ilt.tel ? "<span class='ip-tel'>" + esc(ilt.tel) + "</span>" : "")
              + (ilt.mail ? "<span class='ip-mail'>" + esc(ilt.mail) + "</span>" : "") + "</div>" : "";
          // yetkilide: isim + görev aynı satırda, altında telefon + e-posta; adreslerde eski düzen (ana / alt alt alta).
          var metinHtml = b.iletisim
            ? "<div class='ip-ana-satir'><div class='ip-ana'>" + esc(b.ana(k)) + "</div>" + (alt ? "<div class='ip-alt'>" + esc(alt) + "</div>" : "") + "</div>" + iltHtml
            : "<div class='ip-ana'>" + esc(b.ana(k)) + "</div>" + (alt ? "<div class='ip-alt'>" + esc(alt) + "</div>" : "");
          return "<div class='ip-satir' data-alan='" + b.alan + "' data-i='" + i + "'>"
            + "<span class='ip-isaret " + (b.kare ? "ip-isaret--kare" : "ip-isaret--daire") + "'></span>"
            + "<span class='ip-metin'>" + metinHtml + "</span></div>";
        }).join("");
      var etiketHtml = "<div class='ip-etiket'>" + b.ikon + esc(b.etiket) + (b.ipucu ? " <small>(" + esc(b.ipucu) + ")</small>" : "") + "</div>";
      return b.alan === "teslimat" ? "<div class='ip-teslimat-wrap'>" + etiketHtml + satirlarHtml + "</div>" : etiketHtml + satirlarHtml;
    }).join("");
    if(!bolumler.length){
      var otomatikAlanlar = [];
      if(fat.length === 1) otomatikAlanlar.push("tek fatura adresi");
      if(tes.length === 1) otomatikAlanlar.push("tek teslimat adresi");
      icerikHtml = otomatikAlanlar.length
        ? "<div class='ip-not'>" + esc(otomatikAlanlar.join(" ve ")) + " otomatik kullanılır.</div>"
        : "<div class='ip-not'>Kayıtlı ek adres veya yetkili bilgisi bulunmuyor.</div>";
    }

    // ---- İŞLEME ÖZEL KOŞUL: VADE (0-120 tambur) · FATURA · KARGO ----
    // Açılışta müşteri kartındaki değer seçili gelir. Yalnız kullanıcı DEĞİŞTİRİRSE işleme özel sayılır ve
    // weiconv2_secili_iletisim'e vadeOzel/faturaOzel/kargoOzel yazılır (müşteri kartı değişmez).
    var vadeKart = vadeParse(m.vade);
    var ilkFatura = faturaAnahtar(m.fatura), ilkKargo = kargoAnahtar(m.kargo);
    var kosul = {vadeKullanici:false, vadeDeger:(vadeKart != null ? Math.min(120, vadeKart) : 0), fatura:null, kargo:null};
    var tamburHtml = "";
    for(var g = 0; g <= 120; g++) tamburHtml += "<div class='ip-tg' data-g='" + g + "'>" + g + "</div>";
    function secenekHtml(ad, liste, ilk){
      return liste.map(function(o){
        return "<button type='button' class='ip-sb" + (o.k === ilk ? " ip-sb--on" : "") + "' data-kosul='" + ad + "' data-k='" + o.k + "'>" + esc(o.ad) + "</button>";
      }).join("");
    }
    var kosulHtml =
        "<div class='ip-kosul'>"
      +   "<div><div class='ip-ket'>" + ik("vade") + "VADE</div>"
      +     "<div class='ip-tambur'><div class='ip-tband'></div><div class='ip-tkay' id='ipTKay'>" + tamburHtml + "</div><div class='ip-tgun'>gün</div></div></div>"
      +   "<div><div class='ip-ket'>" + ik("fatura") + "FATURA</div><div class='ip-sec'>" + secenekHtml("fatura", FATURA_SECENEK, ilkFatura) + "</div></div>"
      +   "<div><div class='ip-ket'>" + ik("kargo") + "KARGO</div><div class='ip-sec'>" + secenekHtml("kargo", KARGO_SECENEK, ilkKargo) + "</div></div>"
      + "</div>";

    el.innerHTML =
        "<div class='ip-arka'></div>"
      + "<div class='ip-pop' role='dialog' aria-label='İşlem'>"
      +   "<div class='ip-baslik'>"
      +     "<div class='ip-kod'>" + esc(m.id || "") + "</div>"
      +     "<div class='ip-ad'>" + esc(m.ad || "") + "</div>"
      +     (m.sehir ? "<div class='ip-sehir'>" + esc(m.sehir) + "</div>" : "")
      +   "</div>"
      +   kosulHtml
      +   "<div class='ip-icerik'>" + icerikHtml + "</div>"
      +   "<div class='ip-alt-alan'>"
      +     "<button type='button' class='ip-islem' id='ipIslemSec'>İŞLEM SEÇ "
      +       "<svg viewBox='0 0 24 24' fill='none' stroke='#fff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'><path d='M5 9l7 7 7-7'/></svg></button>"
      +   "</div>"
      + "</div>"
      + "<div class='ip-tipler' id='ipTipler' hidden>"
      +   TIPLER.map(function(t){
            var ad = (typeof TipEtiket !== "undefined" && TipEtiket.uzun) ? TipEtiket.uzun[t.tip] : ({numune:"Numune",teklif:"Fiyat Teklifi",proforma:"Proforma Fatura",siparis:"Sipariş"}[t.tip] || t.tip);
            return "<button type='button' class='ip-tip' data-tip='" + t.tip + "' style='color:" + t.renk + ";background:" + t.zemin + ";border-color:" + t.renk + "'><span>" + t.ikon + "</span><span>" + esc(ad) + "</span></button>";
          }).join("")
      +   "<div class='ip-ok' id='ipOk'></div>"
      + "</div>";
    document.body.appendChild(el);
    kok = el;

    // TEK ÜST PANEL (30.11.2026): üst bar + sayfa şeridinin hemen altına, kenardan kenara yerleşir; yüksekliği
    // içeriğe göre, en çok ekranın ~%56'sı kadar (fazlası panel içinde kayar). Eski "kart yanında popup" konumu kaldırıldı.
    var pe = el.querySelector(".ip-pop");
    (function konumla(){
      var ust = 0;
      [".ub-bar", ".sayfa-rota-serit", ".rota-serit", ".rota-etiketi"].forEach(function(sel){
        var x = document.querySelector(sel);
        if(!x) return;
        var r = x.getBoundingClientRect();
        if(r.height > 0 && r.bottom > ust && r.bottom < window.innerHeight * 0.45) ust = r.bottom;
      });
      if(!ust) ust = 84;
      ust = Math.round(ust);
      pe.style.top = ust + "px";
      pe.style.maxHeight = Math.max(240, Math.min(Math.round(window.innerHeight * 0.56), window.innerHeight - ust - 12)) + "px";
    })();

    // VADE tamburu: kaydırarak seçilir (0-120). Başlangıç = müşteri kartındaki vade; yalnız kullanıcı
    // kaydırır/dokunursa "değişti" sayılır (kod ilk konumlamayı kendisi yaptığı için sayılmaz).
    var tkay = el.querySelector("#ipTKay");
    var SAT = 26;
    function tamburBoya(i){
      var eski = tkay.querySelector(".ip-tg--on");
      var yeni = tkay.children[i];
      if(eski === yeni) return;
      if(eski) eski.classList.remove("ip-tg--on");
      if(yeni) yeni.classList.add("ip-tg--on");
    }
    tkay.scrollTop = kosul.vadeDeger * SAT;
    tamburBoya(kosul.vadeDeger);
    ["touchstart", "mousedown", "wheel", "keydown"].forEach(function(ev){
      tkay.addEventListener(ev, function(){ kosul.vadeKullanici = true; }, {passive:true});
    });
    var tRaf = 0;
    tkay.addEventListener("scroll", function(){
      if(tRaf) return;
      tRaf = requestAnimationFrame(function(){
        tRaf = 0;
        var i = Math.max(0, Math.min(120, Math.round(tkay.scrollTop / SAT)));
        kosul.vadeDeger = i;
        tamburBoya(i);
      });
    });
    tkay.addEventListener("click", function(ev){
      var gEl = ev.target.closest ? ev.target.closest(".ip-tg") : null;
      if(!gEl) return;
      kosul.vadeKullanici = true;
      var gi = parseInt(gEl.getAttribute("data-g"), 10);
      try{ tkay.scrollTo({top: gi * SAT, behavior: "smooth"}); }catch(e){ tkay.scrollTop = gi * SAT; }
    });
    // FATURA / KARGO: tek seçim (radyo).
    el.querySelectorAll(".ip-sb").forEach(function(b){
      b.addEventListener("click", function(){
        var alan = this.getAttribute("data-kosul"), k = this.getAttribute("data-k");
        var liste = alan === "fatura" ? FATURA_SECENEK : KARGO_SECENEK;
        kosul[alan] = liste.filter(function(o){ return o.k === k; })[0] || null;
        el.querySelectorAll(".ip-sb[data-kosul='" + alan + "']").forEach(function(x){
          x.classList.toggle("ip-sb--on", x === b);
        });
      });
    });

    // Altındaki sayfanın "dışına dokununca kapat" dinleyicileri tetiklenmesin.
    ["click","touchstart","mousedown"].forEach(function(ev){
      el.addEventListener(ev, function(e){ e.stopPropagation(); });
    });

    function secimiBoya(){
      el.querySelectorAll(".ip-satir").forEach(function(s){
        var alan = s.getAttribute("data-alan"), i = parseInt(s.getAttribute("data-i"), 10);
        var acik = alan === "yetkili" ? secim.yetkili.indexOf(i) >= 0 : secim[alan] === i;
        s.classList.toggle("ip-satir--on", acik);
      });
    }
    secimiBoya();

    var tipler = el.querySelector("#ipTipler");
    function tiplerKapat(){ tipler.hidden = true; }
    function tiplerAc(){
      // 30.11.2026: İŞLEM SEÇ düğmesinin ÜSTÜNE, sağa yaslı küçük liste (sığmazsa altına); ok düğmeyi gösterir.
      var btn = el.querySelector("#ipIslemSec").getBoundingClientRect();
      var TW = Math.min(236, window.innerWidth - 12);
      tipler.hidden = false;
      tipler.style.width = TW + "px";
      tipler.style.position = "fixed";
      tipler.style.left = "0px";
      tipler.style.top = "0px";
      var alt = tipler.getBoundingClientRect();
      var left = Math.round(btn.right - TW);
      if(left + TW > window.innerWidth - 6) left = window.innerWidth - 6 - TW;
      if(left < 6) left = 6;
      var top = Math.round(btn.top - alt.height - 10), ustte = true;
      if(top < 6){ top = Math.round(btn.bottom + 10); ustte = false; }
      tipler.style.left = left + "px";
      tipler.style.top = top + "px";
      var ok = el.querySelector("#ipOk");
      if(ok){
        if(ustte){
          ok.style.display = "block"; ok.style.left = (TW - 54) + "px"; ok.style.top = "auto"; ok.style.bottom = "-8px";
        }else{
          ok.style.display = "none";
        }
      }
    }

    // Zemine dokunmak popup'ı kapatır. AMA dokunulan yerin ALTINDA üst bar/çekmece Geri-Kapat (✕)
    // düğmesi varsa o düğmeye basılmış sayılır (11.11.2026: ✕ = hepsini kapat, popup arkasında kalmasın).
    el.querySelector(".ip-arka").addEventListener("click", function(ev){
      try{
        var altlar = document.elementsFromPoint(ev.clientX, ev.clientY);
        for(var i = 0; i < altlar.length; i++){
          var b = altlar[i].closest ? altlar[i].closest("#btnAsMenuKapat, .ub-bar .ub-btn--kapat, .ub-bar .ub-btn--geri") : null;
          if(b && !b.disabled){ kapat(); b.click(); return; }
        }
      }catch(e){}
      kapat();
    });
    var ipKapatBtn = el.querySelector("#ipKapat");
    var ipTipKapatBtn = el.querySelector("#ipTipKapat");
    if(ipKapatBtn) ipKapatBtn.addEventListener("click", kapat);
    if(ipTipKapatBtn) ipTipKapatBtn.addEventListener("click", tiplerKapat);
    el.querySelector("#ipIslemSec").addEventListener("click", function(){
      if(tipler.hidden) tiplerAc(); else tiplerKapat();
    });
    // Açılır liste açıkken popup'ın başka yerine dokunmak önce listeyi kapatır.
    el.querySelector(".ip-pop").addEventListener("click", function(e){
      if(!tipler.hidden && !e.target.closest("#ipIslemSec")) tiplerKapat();
    });
    el.querySelectorAll(".ip-satir").forEach(function(s){
      s.addEventListener("click", function(){
        var alan = this.getAttribute("data-alan"), i = parseInt(this.getAttribute("data-i"), 10);
        if(alan === "yetkili"){
          var k = secim.yetkili.indexOf(i);
          if(k >= 0){ if(secim.yetkili.length > 1) secim.yetkili.splice(k, 1); }   // en az 1 kişi kalır
          else { secim.yetkili.push(i); secim.yetkili.sort(function(a,b){ return a-b; }); }
        } else if(alan === "teslimat"){
          // TESLİMAT ADRESİ İSTEĞE BAĞLI: seçili adres tekrar dokunulursa
          // -1 ile seçim kaldırılır; işlem yalnız fatura adresine gider.
          secim.teslimat = (secim.teslimat === i) ? -1 : i;
        } else { secim[alan] = i; }
        secimiBoya();
      });
    });
    el.querySelectorAll(".ip-tip").forEach(function(b){
      b.addEventListener("click", function(){
        var tip = this.getAttribute("data-tip");
        try{
          localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify({
            fatura: secim.fatura, teslimat: secim.teslimat,
            musteriId: m.id || null,   // 12.11.2026: Cari Kart, seçimi SADECE aynı müşteri için tohumlasın
            yetkili: secim.yetkili[0], yetkililer: secim.yetkili.slice(),
            // 12.11.2026: seçilen kişilerin ADLARI da yazılır — okuyan sayfalar önce ada bakar (sıra/indeks kayması mailde
            // başka kişinin çıkmasına yol açmasın); ad bulunamazsa eski indeks kullanılır.
            yetkiliIsimleri: secim.yetkili.map(function(ix){ return (yet[ix] && yet[ix].isim) || ""; })
          }));
          // İŞLEME ÖZEL KOŞUL (30.11.2026): yalnız müşteri kartındakinden FARKLI seçilenler yazılır.
          var yazilan = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim"));
          if(kosul.vadeKullanici && kosul.vadeDeger !== vadeKart) yazilan.vadeOzel = kosul.vadeDeger + " gün";
          if(kosul.fatura && kosul.fatura.k !== ilkFatura) yazilan.faturaOzel = kosul.fatura.deger;
          if(kosul.kargo && kosul.kargo.k !== ilkKargo) yazilan.kargoOzel = kosul.kargo.deger;
          localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify(yazilan));
        }catch(e){}
        kapat();
        if(typeof tipSecilince === "function") tipSecilince(tip);
      });
    });
  }

  // GERİ (‹) için: açık İşlem Seç popup'ında önce tip listesi, sonra popup kapanır. Açık değilse false.
  function ustKapat(){
    if(!kok) return false;
    var l = kok.querySelector("#ipTipler");
    if(l && !l.hidden){
      l.hidden = true;
      return true;
    }
    kapat();
    return true;
  }
  try{ if(window.Nav) Nav.kapaticiEkle(ustKapat); }catch(e){}

  return { ac: ac, kapat: kapat, ustKapat: ustKapat };
})();
