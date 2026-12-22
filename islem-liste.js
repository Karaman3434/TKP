/*
  islem-liste.js — TKP.22.12.26-13:48.1872
  ==========================================================================
  ORTAK İŞLEM LİSTESİ (02.11.2026, Abdullah onayı — "tek tablo, tuş = hazır
  filtre" turu; mockup: Son İşlemler satır tasarımı + arama kutusu yanında
  filtre ikonu + açılır pencere, Tarih düğmesi yanda kalır).

  Son İşlemler, Bugün/Bu Ay Satışları, Ay Detay ve Kaçan Satışlar ekranları
  ARTIK kendi satır/gün bandı/süzme/toplama kodunu taşımaz — hepsi burada,
  TEK yerde. Satır tasarımı, gün bandı, filtre çubuğu, açılır pencere ve
  özet bir kez değişir, her sayfada görünür. "Hangi kayıtlar?" sorusunu da
  ReportsData.islemSorgula() cevaplar (reports-data.js) — burada süzme yok.

  KULLANIM (sayfanın kendi render.js dosyası, ~10 satır):
    IslemListesi.baslat({
      yerId: "islemListesiYeri",       // boş <div> — filtre çubuğu + liste burada kurulur
      taban: {tip:"siparis"},          // VERİ TAVANI (aşağıya bakın)
      hazir: ["bugun","bu_ay"],        // pencerede görünecek hazır tuşlar (id veya {id, etiket})
      baslangicHazir: "bu_ay",         // açılışta hangi hazır tuş uygulansın
      ...
    });

  VERİ TAVANI (taban) — GÜVENLİK KURALI: her sayfa kendi izin anahtarına
  (auth.js SAYFA_IZIN_ANAHTARI) bağlıdır; örn. Satış Listesi yalnızca
  SİPARİŞ gösterir. `taban` içindeki tip/durum/tarihBas/tarihBit değerleri
  her sorguya ZORLA uygulanır ve arayüzde o bölümler gizlenir — kullanıcı
  filtreleri yalnızca bu tavanın İÇİNDE daraltabilir, asla genişletemez.
  Böylece kısıtlı bir kullanıcı, izni olmayan bir veriyi hazır tuş/filtreyle
  göremez. Bu dosya auth.js'e DOKUNMAZ; sayfa erişimi aynen eskisi gibi
  auth.js tarafından denetlenir.

  seçenekler (opts):
    taban            : {tip, durum, tarihBas, tarihBit, ayAd, yil}
    tarihKilitli     : true ise Tarih düğmesi yok (Ay Detay: ay sabit)
    hazir            : ["son","bugun","bu_ay","bu_yil","kacan","bekleyen"] alt kümesi
    baslangicHazir   : yukarıdakilerden biri (varsayılan: hazir[0])
    limit            : en çok kaç kayıt (Son İşlemler: 100)
    siralama         : true ise pencerede "Yeni → Eski / Eski → Yeni" seçeneği
    beklemedeToggle  : true ise "Stok Bekleyenleri dahil et" anahtarı (Ay Detay);
                       kapalıyken stok bekleyen kayıtlar listede görünmez
    beklemedeAnahtar : bu anahtarın localStorage adı
    primFiltresi     : true ise pencerede "PRİM · Primli satışlar" anahtarı görünür (Satış Listesi)
    baslangicPrimli  : true ise liste açılışta sadece primli siparişlerle başlar (ana sayfa "<Ay> primi" dokunuşu)
    bosMesaj         : hiç kayıt yokken yazı
    musteriId / musteriAd : bir müşterinin kayıtlarıyla başlat (İşlem Geçmişi için)
    musteriSabit     : true ise müşteri filtresi KALICIDIR (müşteri İşlem Geçmişi sayfası, 07.12.2026):
                       "Müşteri ara" kutusu ve pencerede müşteri hapı gösterilmez, "Temizle" müşteriyi silmez
*/
var IslemListesi = (function(){

  // ---- Satır görünümü (Son İşlemler tasarımı — standart) ----------------
  var KANAL_HARF = {mail:"M", whatsapp:"W"};
  var KANAL_RENK = {mail:"#185fa5", whatsapp:"#128C7E"};
  var GUNLER = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
  var TIP_ETIKET = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)
  var TARIH_ETIKET = {bugun:"Bugün", bu_hafta:"Bu Hafta", bu_ay:"Bu Ay", bu_yil:"Bu Yıl", ozel:"Özel Aralık"};

  // ---- Hazır tuşlar = hazır filtre ayarları ------------------------------
  var HAZIR = {
    son:      {etiket:"Son İşlemler", tip:"", durum:"",         tarih:"tumu"},
    bugun:    {etiket:"Bugün",        tip:"", durum:"",         tarih:"bugun"},
    bu_ay:    {etiket:"Bu Ay",        tip:"", durum:"",         tarih:"bu_ay"},
    bu_yil:   {etiket:"Bu Yıl",       tip:"", durum:"",         tarih:"bu_yil"},
    kacan:    {etiket:"Kaçanlar",     tip:"", durum:"kacan",    tarih:"tumu"},
    bekleyen: {etiket:"Bekleyenler",  tip:"", durum:"bekleyen", tarih:"tumu"}
  };

  function htmlEsc(s){
    return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }
  function fmt(n){
    return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  }
  function hata(mesaj){
    console.error(mesaj);
    if(typeof HataLog !== "undefined") HataLog.kaydet(mesaj);
    var kutu = document.createElement("div");
    kutu.textContent = "⚠️ " + mesaj;
    kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;";
    document.body.appendChild(kutu);
    setTimeout(function(){ kutu.remove(); }, 8000);
  }

  function gunAnahtari(ts){
    var d = new Date(ts);
    return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  }
  function gunBasligi(ts){
    var d = new Date(ts);
    return String(d.getDate()).padStart(2,"0") + "." + String(d.getMonth()+1).padStart(2,"0") + "." + d.getFullYear() + " • " + GUNLER[d.getDay()];
  }
  // ---- SATIR TASARIMI v3 (03.11.2026, Abdullah onayı — mockup "iki satır,
  // rota toplama bitişik"): 1. satır "MÜŞTERİ - İlçe / İL" (tek satır, alt
  // satıra inmez), 2. satır sağa yaslı İŞLEM ROTASI + tutar: her aşama
  // "gg.aa KOD" olarak, en son (şimdiki) aşama en sağda ve vurgulu, hemen
  // ardından toplam tutar. Revize edilmiş kayıtta şimdiki aşamanın kutusuna
  // turuncu R / R2 / R3 etiketi eklenir (RVZ rozeti artık YOK — hangi
  // aşamanın revizesi olduğu kutudan okunur). Rota, kaydın "rota" alanından
  // (İlerlet ile taşınan aşamalar, bkz. send-data.js / reports-data.js)
  // okunur; rota yoksa sadece şimdiki aşama görünür.
  var AY_NO = {Oca:1,"Şub":2,Mar:3,Nis:4,"May":5,Haz:6,Tem:7,"Ağu":8,Eyl:9,Eki:10,Kas:11,Ara:12};
  function ikiHane(n){ return String(n).padStart(2,"0"); }
  // "15 Tem 2026 14:30" (tarihStr çıktısı) ya da ts (sayı) -> "15.07"
  function tarihGunAy(t){
    if(typeof t === "number" && t > 0){ var d = new Date(t); return ikiHane(d.getDate()) + "." + ikiHane(d.getMonth()+1); }
    var p = String(t||"").trim().split(/\s+/);
    if(p.length >= 2 && AY_NO[p[1]]) return ikiHane(parseInt(p[0],10)) + "." + ikiHane(AY_NO[p[1]]);
    return "";
  }
  // TL KARŞILIĞI (04.11.2026, Abdullah onayı — "Euro toplamın üst satırına
  // kırmızı TL"): 1. satırın sağında, Euro toplamın hemen üstünde. Kur =
  // kaydın KENDİ kuru (k._kur; revize edilmişse revize anındaki kur, kuru
  // olmayan eski kayıtta güncel kur — bkz. ReportsData.islemSorgula).
  // Euro yerine etiket çıkan (stok bekliyor) ve tutarı olmayan satırlarda TL
  // yazılmaz. Bakiyeli siparişte sevk edilen kısmın TL'si yazılır (08.11.2026).
  // Küsuratsız, ₺ ile.
  // GÜNCELLEME (11.11.2026, Abdullah onayı): kırmızı TL artık satırın sağ üstünde DEĞİL, 2. satırda
  // Euro toplamın hemen yanında, parantez içinde ve KDV DAHİL: "(17.771 ₺)". KDV oranı belgenin
  // kendi kaydından (k.kdv, yüzde) alınır; kaydında yoksa %20. Kur kuralları aynı (k._tl).
  function kdvOrani(k){
    var v = parseFloat(k.kdv);
    return isNaN(v) ? 20 : v;
  }
  // ---- SATIR TASARIMI A (06.12.2026, Abdullah onayı — "Tasarım A, kutucuklu"):
  //   solda BÜYÜK renkli tür kutusu (SİP / F.TEK / P.FAT / NUM, kaçan: KAÇTI), sağda 1. satır müşteri (+ küçük konum),
  //   2. satır kutucuklar EURO (mavi) | TL (kırmızı, işlemin kendi kuruyla) | PRİM (yeşil), 3. satır ROTA:
  //   aşamalar (tarih + kod) › … + REVİZE + B.BAK + gönderim kanalı (WhatsApp / Mail).
  //   Sınıflar korunur: .sr-satir (data-i) ve .sr-firma-h (dokununca ürün penceresi), .sr-tutar-h (eski stil kancaları).
  var YENI_TUR = {
    siparis:  {k:TipEtiket.kisa.siparis,  ad:"Sipariş",  renk:"#FFFFFF", zemin:"#1257C7"},
    teklif:   {k:TipEtiket.kisa.teklif,   ad:"Teklif",   renk:"#FFFFFF", zemin:"#15803D"},
    proforma: {k:TipEtiket.kisa.proforma, ad:"Proforma", renk:"#FFFFFF", zemin:"#D9730B"},
    numune:   {k:TipEtiket.kisa.numune,   ad:"Numune",   renk:"#FFFFFF", zemin:"#B51C70"}
  };
  var KANAL_AD = {whatsapp:"WhatsApp", mail:"Mail"};
  // olasi=true: teklif/proforma için siparişe dönerse alınacak OLASI prim (06.12.2026)
  function primTlHesapla(k, olasi){
    if(!k || k._beklemede) return 0;
    if(olasi ? (k.tip !== "teklif" && k.tip !== "proforma") : k.tip !== "siparis") return 0;
    var kur = Number(k._kur || k.kur || 0);
    if(!(kur > 0)) return 0;
    return (k.urunler||[]).reduce(function(toplam,u){
      var adet = u.adet || 0;
      var netBirim = u.iskBirim !== undefined ? u.iskBirim : (u.listeFiyat || 0);
      var mk = netBirim - (u.dipFiyat || 0);
      var prim = ((u.iskonto || 0) > 60) ? 0 : mk * adet * 0.22;
      var satirPrimTl = Math.round(prim * kur);
      return toplam + (satirPrimTl > 0 ? satirPrimTl : 0);
    },0);
  }
  // PRİM KUTUSU (06.12.2026, Abdullah onayı — öneri 1+2):
  //  Sipariş: prim varsa yeşil tutar, yoksa kırmızı ✕ (bu satışta prim yok).
  //  Teklif/Proforma (kaçmamış): siparişe dönerse alınacak OLASI prim, gri.
  //  Diğerleri (numune, kaçan, beklemede): gri çizgi.
  function primKutusuHTML(k, prim, kacanMi){
    if(k.tip === "siparis" && !k._beklemede)
      return "<div class='sr-kv sr-kv--prim'><span>PRİM</span>" + (prim > 0 ? "<b>" + prim.toLocaleString("tr-TR") + " TL</b>" : "<b class='sr-kv-yok sr-prim-yok' aria-label='Prim yok'>✕</b>") + "</div>";
    var olasi = kacanMi ? 0 : primTlHesapla(k, true);
    if(olasi > 0)
      return "<div class='sr-kv sr-kv--prim sr-kv--olasi'><span>OLASI PRİM</span><b>" + olasi.toLocaleString("tr-TR") + " TL</b></div>";
    return "<div class='sr-kv sr-kv--prim'><span>PRİM</span><b class='sr-kv-yok'>—</b></div>";
  }
  function tlDeger(k, kdvDahilGoster){
    if(k._beklemede || !(k._tutar > 0) || !(k._tl > 0)) return 0;
    return kdvDahilGoster === false ? k._tl : k._tl * (1 + kdvOrani(k) / 100);
  }
  function rotaHapHTML(tip, tarih){
    var m = YENI_TUR[tip] || YENI_TUR.siparis;
    return "<span class='sr-rh' style='color:" + m.renk + ";background:" + m.zemin + ";'>" + htmlEsc(m.k) + (tarih ? " " + tarih : "") + "</span>";
  }
  function yeniRotaHTML(k){
    var p = [];
    (k.rota || []).forEach(function(r){ if(r && YENI_TUR[r.tip]) p.push(rotaHapHTML(r.tip, tarihGunAy(r.tarih))); });
    var kacanMi = k.durum === "kacan";
    p.push(kacanMi ? "<span class='sr-rh sr-rh--kacan'>KAÇTI " + tarihGunAy(k.ts) + "</span>" : rotaHapHTML(k.tip, tarihGunAy(k.ts)));
    var h = p.join("<span class='sr-ro'>&#8250;</span>");
    if(!kacanMi && k.revizeZamani){
      var rs = Math.max(1, (k.revizeGecmisi || []).length);
      h += "<span class='sr-rh sr-rh--rvz'>REVİZE" + (rs > 1 ? " " + rs : "") + "</span>";
    }
    if(k._bakiye) h += "<span class='sr-rh sr-rh--bak' title='Bu siparişte bekleyen bakiye var'>📦 " + TipEtiket.kisa.bakiye + "</span>";
    if(k.kanal && KANAL_HARF[k.kanal]){
      h += "<span class='sr-ro'>·</span><span class='sr-kanal'><i style='background:" + KANAL_RENK[k.kanal] + ";'>" + KANAL_HARF[k.kanal] + "</i>" + KANAL_AD[k.kanal] + "</span>";
    }
    // GÖNDERİM DURUMU ROZETİ (10.12.2026, Abdullah onayı): gönderilmemiş (kanal yok) kayıtta kullanıcının seçtiği durum —
    // Müşteri onayladı / Zincir mail onayı / Beklemede. Seçilmemişse rozet yok. Bkz. gonderim-durumu.js
    else if(!kacanMi && typeof GonderimDurumu !== "undefined"){
      var gdRozet = GonderimDurumu.rozetHtml(k);
      if(gdRozet) h += "<span class='sr-ro'>·</span>" + gdRozet;
    }
    // GÜVENLİK PAKETİ (20.12.2026, Abdullah onayı): başka bir hesabın açtığı kayıtta turuncu 👤 ad etiketi.
    var benUid = window.ISTAKIP_KIMLIK && window.ISTAKIP_KIMLIK.uid;
    if(k.kaydeden && k.kaydeden.uid && benUid && k.kaydeden.uid !== benUid){
      h += "<span class='sr-ro'>·</span><span class='sr-kisi' style='display:inline-flex;align-items:center;gap:2px;font-weight:900;color:#c2410c;'>👤 " + String(k.kaydeden.ad || "Başka hesap").replace(/[&<>"']/g, "") + "</span>";
    }
    return "<div class='sr-rota-satir'><span class='sr-rota-et'>ROTA</span>" + h + "</div>";
  }
  function satirHTML(k, i, primSatiriGoster, kdvDahilGoster){
    var kacanMi = k.durum === "kacan";
    var m = YENI_TUR[k.tip] || YENI_TUR.siparis;
    var kutuRenk = kacanMi ? "#FFFFFF" : m.renk;
    var kutuZemin = kacanMi ? "#C81E2A" : m.zemin;   // 12.12.2026 (Madde 3/7, Kart A): tür kutusu açık zemin + renkli yazı
    var musteri = k.transactionCustomerInfo && k.transactionCustomerInfo.musteriAdi
      ? ((k.transactionCustomerInfo.musteriKodu||k.musteriId) ? "<b class='mk-kod'>" + htmlEsc(k.transactionCustomerInfo.musteriKodu||k.musteriId) + "</b> · " : "") + htmlEsc(k.transactionCustomerInfo.musteriAdi)
      : (typeof CustomerData !== "undefined" && CustomerData.kodAdHtml ? CustomerData.kodAdHtml(k.musteriId, k.musteri).replace("</b> - ", "</b> · ") : htmlEsc(k.musteri||""));
    var konum = k.transactionCustomerInfo ? [k.transactionCustomerInfo.ilce,k.transactionCustomerInfo.sehir].filter(Boolean).join(" / ") : (k.sehir||"");
    // 10.12.2026 (Abdullah isteği): ilçe-il isim ALTINDA, kesilmeden, "İLÇE - İL" biçiminde; cari kaydı varsa güncel bilgisi.
    try{
      if(typeof CustomerData !== "undefined" && CustomerData.konumEtiket){
        var cm = k.musteriId && CustomerData.musteriIdIleBul ? CustomerData.musteriIdIleBul(k.musteriId) : null;
        konum = cm ? (CustomerData.konumEtiket(cm) || konum) : konum;
      }
    }catch(e){}
    konum = String(konum || "").replace(/\s*\/\s*/g, " - ").toLocaleUpperCase("tr-TR");
    var euro;
    if(k._beklemede) euro = "<b class='sr-kv-yazi'>⏳ " + TipEtiket.kisa.stok + "</b>";
    else euro = k._tutar > 0 ? "<b>" + fmt(k._tutar) + (" " + PB_FS() + "</b>") : "<b class='sr-kv-yok'>—</b>";
    var tl = tlDeger(k, kdvDahilGoster);
    var prim = primTlHesapla(k);
    return "<div class='sr-satir sr-kart" + (k._beklemede ? " sr-satir--beklemede" : "") + (kacanMi ? " sr-kart--kacan" : "") + "' data-i='" + i + "'>"
      + "<div class='sr-tur' style='background:" + kutuZemin + ";color:" + kutuRenk + ";'>" + (kacanMi ? "KAÇTI<small>" + htmlEsc(m.k) + "</small>" : htmlEsc(m.k) + "<small>" + m.ad + "</small>") + "</div>"
      + "<div class='sr-govde'>"
      +   "<div class='sr-ad-satir'><span class='sr-firma-h'>" + musteri + "</span></div>"
      +   (konum ? "<div class='sr-konum-alt'>" + ((typeof IkonSvg !== "undefined") ? "<span class='sr-konum-ik' aria-hidden='true'>" + IkonSvg.svg("pin") + "</span>" : "") + htmlEsc(konum) + "</div>" : "")
      // 22.12.2026 (Abdullah onayı): ROTA satırı müşteri adı/konum ile EURO-TL-PRİM kutuları ARASINDA.
      +   yeniRotaHTML(k)
      +   "<div class='sr-kutular'>"
      +     ("<div class='sr-kv sr-kv--eur'><span>" + PB_FY() + "</span><div class='sr-tutar-h'>") + euro + "</div></div>"
      +     ("<div class='sr-kv sr-kv--tl'><span>" + PB_YY() + "</span>") + (tl > 0 ? "<b>" + Math.round(tl).toLocaleString("tr-TR") + (" " + PB_YY() + "</b>") : "<b class='sr-kv-yok'>—</b>") + "</div>"
      +     (primSatiriGoster ? primKutusuHTML(k, prim, kacanMi) : "")
      +   "</div>"
      + "</div>"
      + "</div>";
  }
  function gruplaHTML(kayitlar, toplamaBeklemedeDahil, primSatiriGoster, kdvDahilGoster){
    var gruplar = [], harita = {};
    kayitlar.forEach(function(k, i){
      var a = gunAnahtari(k.ts);
      if(!harita[a]){ harita[a] = {ts:k.ts, satirlar:[], toplam:0}; gruplar.push(harita[a]); }
      harita[a].satirlar.push(satirHTML(k, i, primSatiriGoster, kdvDahilGoster));
      if(!k._beklemede || toplamaBeklemedeDahil){ harita[a].toplam += k._tutar; harita[a].tl = (harita[a].tl||0) + tlDeger(k, kdvDahilGoster); }
    });
    return gruplar.map(function(g){
      // 06.12.2026 (Tasarım A): gün şeridinde işlem sayısı ve günün TL toplamı (her işlem kendi kuruyla)
      return "<div class='sr-grup-baslik'><span>" + gunBasligi(g.ts) + "<small class='sr-gun-say'>" + g.satirlar.length + " işlem</small></span><span class='sr-gun-top'>" + fmt(g.toplam) + (" " + PB_FS()) + (g.tl > 0 ? "<small class='sr-gun-tl'>" + Math.round(g.tl).toLocaleString("tr-TR") + (" " + PB_YY() + "</small>") : "") + "</span></div>"
        + "<div class='sr-liste-kutu'>" + g.satirlar.join("") + "</div>";
    }).join("");
  }

  // ---- ORTAK ÜRÜN BİLGİSİ PENCERESİ (04.12.2026, Abdullah onayı; 07.12.2026 modül seviyesine taşındı) ----
  // İçerik: Belge Önizleme'deki ORTAK ürün tablosu + GENEL TOPLAM kutusu (HareketTablo) ve alt tuş(lar).
  // Kapat tuşu yok (dışına dokun / Esc / üst bar ✕). Stiller sayfayı etkilemesin diye pencere Shadow DOM içinde
  // çizilir ve Belge Önizleme'nin tablo stil dosyalarını kendi içine alır.
  // Başka sayfalar IslemListesi.pencereGoster({...}) ile AYNI pencereyi kendi içeriğiyle açabilir
  // (ör. müşteri Ürün Geçmişi: bir ürünün satışları), IslemListesi.urunPenceresiAc(k) ile bir işlemin penceresini.
  function belgeyeGit(k){
    try{ localStorage.setItem("weiconv2_goruntulenen_belge", JSON.stringify({tip:k.tip, ts:k.ts})); }catch(e){}
    window.location.href = "belge-onizleme.html";
  }
  var POP_CSS = [
    "tasarim-sistemi.css?v=TKP.13.12.26-10:23.1858",
    "belge-style.css?v=TKP.13.12.26-10:23.1858",
    "islem-tablosu.css?v=TKP.13.12.26-10:23.1858",
    "belge-onizleme-style-v2.css?v=TKP.13.12.26-10:23.1858CARI-REF-02",
    "belge-sayisal-hucre-ortak.css?v=TKP.13.12.26-10:23.1858",
    "belge-urun-kart.css?v=TKP.22.12.26-13:42.1871",
    "islem-formu-ortak-style.css?v=TKP.13.12.26-10:23.1858",
    "onayli-panel-standardi.css?v=TKP.13.12.26-10:23.1858"
  ];
  var ustHtmlUret = null;   // listedeki gün şeridi + müşteri satırını tek kayıt için aynı kodla üretir (ciz() doldurur)
  var pencereKatmanEklendi = false;
  function urunPenceresiKapat(){
    var o = document.getElementById("ilUrunPencere");
    if(o && o.parentNode){ o.parentNode.removeChild(o); return true; }
    return false;
  }
  function urunPenceresiEsc(ev){ if(ev.key === "Escape"){ urunPenceresiKapat(); document.removeEventListener("keydown", urunPenceresiEsc); } }
  // o: { ustHtml: (ops.) listedeki satır görünümüyle üst kart (liste stilleriyle ayrı gölgede çizilir),
  //      govde: pencere gövdesi HTML (tablo + genel toplam), ekCss: (ops.) bu pencereye özel stil,
  //      butonlar: [{metin, fn}] (turuncu, alt alta), bagla: (ops.) function(icerikKoku) — satır dokunuşları vb. }
  function pencereGoster(o){
    urunPenceresiKapat();
    if(!pencereKatmanEklendi && window.Nav && Nav.kapaticiEkle){ Nav.kapaticiEkle(urunPenceresiKapat); pencereKatmanEklendi = true; }
    var dis = document.createElement("div");
    dis.id = "ilUrunPencere"; dis.className = "il-pop-dim";
    var kok = dis.attachShadow ? dis.attachShadow({mode:"open"}) : dis;
    var bekleyen = POP_CSS.length;
    var icerik = document.createElement("div");
    icerik.className = "belge-onizleme-sayfa il-pop-kap";
    icerik.style.visibility = "hidden";
    icerik.innerHTML = "<div class='il-pop' role='dialog' aria-modal='true'><div class='il-pop-ust'></div>" + (o.govde || "")
      + (o.butonlar || []).map(function(b, i){ return "<button type='button' class='il-pop-btn' data-pop-btn='" + i + "'>" + b.metin + "</button>"; }).join("")
      + "</div>";
    var ustKok = icerik.querySelector(".il-pop-ust");
    if(o.ustHtml && ustKok.attachShadow){
      var us = ustKok.attachShadow({mode:"open"});
      Array.prototype.forEach.call(document.querySelectorAll("link[rel=stylesheet],style"), function(n){
        if(n.tagName === "LINK"){ bekleyen++; var c = n.cloneNode(); c.onload = c.onerror = function(){ if(--bekleyen <= 0) goster(); }; us.appendChild(c); }
        else us.appendChild(n.cloneNode(true));
      });
      var ek = document.createElement("style");
      // 06.12.2026 (Abdullah): pencerede tutarlar zaten ürün tablosunda/GENEL TOPLAM'da var → üst kartta yalnız tür kutusu,
      // müşteri, rota (aşama + tarih) ve gün şeridinde tarih; EURO/TL/PRİM kutucukları ve "n işlem" gizli.
      ek.textContent = "#islemlerListesi .sr-kart .sr-kutular{display:none !important;} .sr-gun-say{display:none !important;} #islemlerListesi .sr-kart .sr-tur{flex-basis:56px !important;min-height:44px;} #islemlerListesi .sr-kart .sr-govde{justify-content:center;gap:5px !important;} .sr-grup-baslik{justify-content:center !important;text-align:center;} .sr-grup-baslik span:last-child{display:none !important;} .sr-ok-h{display:none !important;} #islemlerListesi .sr-satir{grid-template-columns:minmax(0,1fr) !important;cursor:default !important;} #islemlerListesi .sr-firma-h{cursor:default !important;} #islemlerListesi .sr-kart .sr-tur{cursor:default !important;} .si-liste-kutu{margin:0 !important;padding:0 !important;} .sr-liste-kutu{margin-bottom:0 !important;} #islemlerListesi{background:transparent;} :host{display:block;}";
      us.appendChild(ek);
      var kap = document.createElement("div"); kap.className = "si-liste-kutu";
      kap.innerHTML = "<div id='islemlerListesi'>" + o.ustHtml + "</div>";
      us.appendChild(kap);
    }
    function goster(){ icerik.style.visibility = "visible"; }
    var stil = document.createElement("style");
    stil.textContent = ILPOP_KENDI_CSS + (o.ekCss || "");
    kok.appendChild(stil);
    POP_CSS.forEach(function(h){
      var l = document.createElement("link");
      l.rel = "stylesheet"; l.href = h;
      l.onload = l.onerror = function(){ if(--bekleyen <= 0) goster(); };
      kok.appendChild(l);
    });
    setTimeout(goster, 1500);
    kok.appendChild(icerik);
    // Dışına dokununca kapanma yalnız tam ekran kapta (icerik) yakalanır: gölge DOM içindeki her dokunuş
    // dış kutuya "hedef = dis" diye ulaştığı için dis'te dinlemek, satırdan açılan YENİ pencereyi de kapatıyordu.
    icerik.addEventListener("click", function(ev){ if(ev.target === icerik) urunPenceresiKapat(); });
    Array.prototype.forEach.call(icerik.querySelectorAll("[data-pop-btn]"), function(btn){
      btn.addEventListener("click", function(){ var b = o.butonlar[parseInt(btn.getAttribute("data-pop-btn"), 10)]; if(b && b.fn) b.fn(); });
    });
    if(typeof o.bagla === "function"){ try{ o.bagla(icerik); }catch(e){} }
    document.body.appendChild(dis);
    document.removeEventListener("keydown", urunPenceresiEsc);
    document.addEventListener("keydown", urunPenceresiEsc);
    return icerik;
  }
  // Bir işlemin (arşiv kaydı) ÜRÜN BİLGİSİ penceresi — Son İşlemler'de soldaki işlem etiketine dokununca açılan.
  // ek.govdeOnce (11.12.2026): tablonun üstüne eklenecek HTML (ör. müşteri Fatura ve Ödeme Takip'ten vade şeridi).
  function urunPenceresiAc(k, ek){
    if(!k) return;
    var uret = ustHtmlUret || function(x){ return gruplaHTML([x], false, true, false); };
    pencereGoster({
      ustHtml: uret(k),
      govde: ((ek && ek.govdeOnce) || "") + ((k.urunler && k.urunler.length && typeof HareketTablo !== "undefined")
        ? HareketTablo.kayitliUrunBlokHtml(k)
        : "<div class='il-pop-bos'>Bu kayıtta ürün bilgisi yok.</div>"),
      butonlar: [{metin: "Ayrıntılar ›", fn: function(){ belgeyeGit(k); }}]
    });
  }
  var ILPOP_KENDI_CSS =
    ".il-pop-kap{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:6px;box-sizing:border-box;}"
    + ".il-pop{width:100%;max-width:560px;max-height:88vh;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.45);padding:6px;box-sizing:border-box;font-family:inherit;}"
    + ".il-pop .belge-kart--urun-cerceveli{margin:0 0 5.4px;}"
    // 04.12.2026 (Abdullah onayı): genel toplam kutusu içeriğe göre sıkı (alt boşluk yok), Ayrıntılar tuşu tamamen turuncu
    + ".il-pop .belge-gt-kutu{min-height:0 !important;margin-bottom:0 !important;}"
    + ".il-pop .belge-gt-satir{padding:2.7px 6px !important;}"
    + ".il-pop .belge-gt-prim-ic,.il-pop .belge-gt-kur-ic{padding:3.6px 6px !important;}"
    + ".il-pop-btn{display:block;width:100%;margin:8px 0 0 !important;padding:12px;border:0;border-radius:12px;cursor:pointer;background:#e8791d !important;color:#fff;font-size:16px;font-weight:900;font-family:inherit;-webkit-tap-highlight-color:transparent;}"
    // 07.12.2026: dar ekranda (≤380px) GENEL TOPLAM tutarları kutudan taşmasın
    + "@media (max-width:380px){.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-euro2{font-size:16px !important;}.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-tl2,.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-kdv2{font-size:11.5px !important;}"
    + ".il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-etiket2{font-size:10px !important;}.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-kur-deger,.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-prim-deger{font-size:11px !important;}.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-kur-etiket,.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-prim-etiket{font-size:9px !important;}"
    + ".il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-satir,.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-grup2{gap:4px !important;}.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-prim-ic,.il-pop-kap.belge-onizleme-sayfa .il-pop .belge-gt-kur-ic{padding:3.6px 5px !important;}}"
    + ".il-pop-bos{margin:10px;padding:14px;text-align:center;font-size:13px;font-weight:700;color:#667;border:2px dashed #cfd8e6;border-radius:10px;}";

  var FILTRE_IKONU = "<svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M3 5h18l-7 8.5V20l-4-2v-4.5z'/></svg>";

  function baslat(opts){
    opts = opts || {};
    var kok = document.getElementById(opts.yerId || "islemListesiYeri");
    if(!kok) return null;
    var taban = opts.taban || {};
    var hazirListe = (opts.hazir || []).map(function(h){
      var id = typeof h === "string" ? h : h.id;
      var tanim = HAZIR[id];
      if(!tanim) return null;
      return {id:id, etiket:(h && h.etiket) || tanim.etiket, tip:tanim.tip, durum:tanim.durum, tarih:tanim.tarih};
    }).filter(Boolean);

    var durum = {
      tip: taban.tip || "", durum: taban.durum || "",
      musteriId: opts.musteriId || "", musteriAd: opts.musteriAd || "",
      kanal: "", siralama: "yeni", beklemedeDahil: false,
      primli: !!opts.baslangicPrimli    // 13.11.2026: sadece primli siparişler (bkz. ReportsData.kayitPrimliMi)
    };
    if(opts.beklemedeToggle && opts.beklemedeAnahtar){
      try{ durum.beklemedeDahil = localStorage.getItem(opts.beklemedeAnahtar) === "1"; }catch(e){}
    }

    // ---- Çubuk + pencere + liste iskeleti --------------------------------
    kok.innerHTML =
      "<div class='islem-filtre-satiri il-filtre-satiri' id='ilFiltreSatiri'>"
      + "<input type='text' id='islemAra' placeholder='Müşteri ara' autocomplete='off'" + (opts.musteriSabit ? " hidden" : "") + ">"
      + (opts.musteriSabit ? "<div class='il-sabit-baslik'><b>İŞLEM GEÇMİŞİ</b><span id='ilSabitSayi'></span></div>" : "")
      + (opts.tarihKilitli ? "" : "<div id='tarihFiltreYeri' hidden></div>")   // 11.11.2026: ayrı Tarih düğmesi YOK — tarih seçimi Filtre penceresinde
      + "<button type='button' class='il-f-btn' id='ilFiltreBtn' aria-label='Filtreler' aria-expanded='false'>" + FILTRE_IKONU + "<b class='il-f-rozet' id='ilFiltreRozet' hidden></b></button>"
      + "</div>"
      + "<div class='il-dim' id='ilDim' hidden></div>"
      + "<div class='il-panel' id='ilPanel' hidden></div>"
      + "<div class='si-liste-kutu'><div id='islemlerListesi'></div><p class='bos-mesaj' id='islemlerBosMesaj' hidden></p></div>";

    var aramaEl = document.getElementById("islemAra");
    var rozetEl = document.getElementById("ilFiltreRozet");
    var btnEl = document.getElementById("ilFiltreBtn");
    var panelEl = document.getElementById("ilPanel");
    var dimEl = document.getElementById("ilDim");
    var listeEl = document.getElementById("islemlerListesi");
    var bosEl = document.getElementById("islemlerBosMesaj");
    var tarihKontrol = null;
    var sonSonuc = null;
    var panelAcik = false;

    function tarihSecimi(){ return tarihKontrol ? tarihKontrol.secim() : "tumu"; }

    function sorguHazirla(){
      var t = tarihKontrol ? tarihKontrol.aralik() : null;
      return {
        tip: taban.tip || durum.tip || "",
        durum: taban.durum || durum.durum || "",
        tarihBas: taban.tarihBas != null ? taban.tarihBas : (t ? t.bas : null),
        tarihBit: taban.tarihBit != null ? taban.tarihBit : (t ? t.bit : null),
        ayAd: taban.ayAd || "", yil: taban.yil || "",
        arama: aramaEl.value || "",
        musteriId: durum.musteriId, musteriAd: durum.musteriAd,
        kanal: durum.kanal, siralama: durum.siralama, limit: opts.limit || 0,
        primli: !!durum.primli,
        beklemedeHaric: !!opts.beklemedeToggle && !durum.beklemedeDahil,
        beklemedeToplamaDahil: !!opts.beklemedeToggle && durum.beklemedeDahil
      };
    }

    var ozelBas = "", ozelBit = "";   // Filtre penceresindeki özel aralık girişleri (yeniden çizimde korunur)
    function tarihStr(str){
      var p = (str || "").split("-"); if(p.length !== 3) return null;
      var d = new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10));
      return isNaN(d.getTime()) ? null : d;
    }
    function aktifFiltreSayisi(){
      var n = 0;
      if(tarihKontrol && taban.tarihBas == null && tarihSecimi() !== "tumu") n++;
      if(!taban.tip && durum.tip) n++;
      if(!taban.durum && durum.durum) n++;
      if(!opts.musteriSabit && (durum.musteriId || durum.musteriAd)) n++;
      if(durum.kanal) n++;
      if(durum.primli) n++;
      if(durum.siralama !== "yeni") n++;
      return n;
    }
    function filtreVarMi(){
      return aktifFiltreSayisi() > 0 || tarihSecimi() !== "tumu" || !!aramaEl.value.trim();
    }

    // 07.12.2026: ÜRÜN BİLGİSİ penceresi modül seviyesine taşındı (başka sayfalar da açabilsin — bkz. pencereGoster).
    function ciz(){
      try{
        var s = sorguHazirla();
        sonSonuc = ReportsData.islemSorgula(s);
        var kayitlar = sonSonuc.kayitlar;
        var sabitSayiEl = opts.musteriSabit ? document.getElementById("ilSabitSayi") : null;
        if(sabitSayiEl) sabitSayiEl.textContent = sonSonuc.ozet.eslesen + " işlem";
        var n = aktifFiltreSayisi();
        rozetEl.hidden = n === 0; rozetEl.textContent = n;
        btnEl.classList.toggle("il-f-btn--aktif", n > 0);
        if(!kayitlar.length){
          listeEl.innerHTML = "";
          bosEl.textContent = filtreVarMi() ? "Bu filtreyle eşleşen kayıt yok." : (opts.bosMesaj || "Henüz kayıt yok.");
          bosEl.hidden = false;
        } else {
          bosEl.hidden = true;
          var beklemeDahil = s.beklemedeToplamaDahil;
          ustHtmlUret = function(k){ return gruplaHTML([k], beklemeDahil, !!opts.primSatiriGoster, opts.tlKdvDahil); };
          listeEl.innerHTML = gruplaHTML(kayitlar, s.beklemedeToplamaDahil, !!opts.primSatiriGoster, opts.tlKdvDahil);
          // 04.12.2026 (Abdullah onayı): satırın başka hiçbir yerine dokunmak bir şey açmaz; işlem önizleme sayfası
          // pencerenin "Ayrıntılar" tuşundan açılır.
          // 06.12.2026 (Abdullah): ÜRÜN BİLGİSİ penceresi artık müşteri adına DEĞİL, soldaki işlem etiketi kutusuna dokununca açılır.
          listeEl.querySelectorAll(".sr-satir").forEach(function(el){
            el.onclick = null;
            var ad = el.querySelector(".sr-tur");
            if(ad){
              ad.setAttribute("role", "button");
              ad.setAttribute("tabindex", "0");
              ad.setAttribute("aria-label", "İşlem ön izlemesini aç");
              ad.onkeydown = function(ev){ if(ev.key === "Enter" || ev.key === " "){ ev.preventDefault(); ad.onclick(ev); } };
              ad.onclick = function(ev){
                ev.stopPropagation();
                urunPenceresiAc(kayitlar[parseInt(el.getAttribute("data-i"), 10)]);
              };
            }
          });
        }
        if(panelAcik) panelCiz();
      }catch(e){ hata("İşlemler çizilemedi: " + e.message); }
    }

    // ---- Açılır pencere --------------------------------------------------
    function ozetMetni(){
      var parcalar = [];
      var etkinTip = taban.tip || durum.tip;
      var etkinDurum = taban.durum || durum.durum;
      if(etkinTip) parcalar.push(TIP_ETIKET[etkinTip]);
      if(etkinDurum === "kacan") parcalar.push("Kaçanlar");
      if(etkinDurum === "bekleyen") parcalar.push(TipEtiket.kisa.stok + " ve " + TipEtiket.kisa.bakiye);
      if(taban.tarihBas == null && !taban.ayAd && tarihSecimi() !== "tumu") parcalar.push(TARIH_ETIKET[tarihSecimi()] || TarihFiltre.etiket(tarihSecimi()) || "Özel Aralık");
      if(durum.primli) parcalar.push("Primli satışlar");
      if(durum.kanal) parcalar.push(durum.kanal === "yok" ? "Kanal yok" : (durum.kanal === "mail" ? "Mail" : "WhatsApp"));
      return parcalar.length ? parcalar.join(" · ") : "Tüm işlemler";
    }
    function panelCiz(){
      var o = sonSonuc ? sonSonuc.ozet : {eslesen:0, gosterilen:0, toplamEuro:0, toplamTl:0};
      var etkinTip = taban.tip || durum.tip;
      var alt = o.eslesen + " kayıt" + (o.gosterilen < o.eslesen ? " · en yeni " + o.gosterilen + " gösteriliyor" : "");
      // Toplam SADECE tür "Sipariş" iken gösterilir — numune/teklif/proforma
      // tutarlarını sipariş toplamına katmak yanıltıcı olurdu.
      var toplam = etkinTip === "siparis"
        ? "<div class='il-oz-s'>" + fmt(o.toplamEuro) + (" " + PB_FS() + "<small>≈ ") + Math.round(o.toplamTl).toLocaleString("tr-TR") + (" " + PB_YY() + "</small></div>") : "";
      var h = "<div class='il-oz'><div class='il-oz-t'>" + htmlEsc(ozetMetni()) + "<small>" + alt + "</small></div>" + toplam
        + (filtreVarMi() ? "<button type='button' class='il-temizle' data-act='temizle'>✕ Temizle</button>" : "") + "</div>";

      if(hazirListe.length){
        var tarihS = tarihSecimi();
        var eslesen = null;
        hazirListe.forEach(function(p){
          if(eslesen) return;
          var tipTamam = taban.tip ? true : (p.tip||"") === durum.tip;
          var durumTamam = taban.durum ? true : (p.durum||"") === durum.durum;
          var tarihTamam = opts.tarihKilitli ? true : (p.tarih||"tumu") === tarihS;
          if(tipTamam && durumTamam && tarihTamam) eslesen = p.id;
        });
        h += "<h5>HAZIR TUŞLAR</h5><div class='il-r'>" + hazirListe.map(function(p){
          return "<button type='button' class='il-c" + (p.id === eslesen ? " il-c--on" : "") + "' data-act='hazir' data-id='" + p.id + "'>" + htmlEsc(p.etiket) + "</button>";
        }).join("") + "</div>";
      }
      if(tarihKontrol && taban.tarihBas == null){
        var ts = tarihSecimi();
        h += "<h5>TARİH</h5><div class='il-r'>" + [["bugun","Bugün"],["bu_hafta","Bu Hafta"],["bu_ay","Bu Ay"],["bu_yil","Bu Yıl"],["tumu","Tümü"]].map(function(t){
          return "<button type='button' class='il-c" + (ts === t[0] ? " il-c--on" : "") + "' data-act='tarih' data-v='" + t[0] + "'>" + t[1] + "</button>";
        }).join("") + "</div>"
          // YIL (06.12.2026, yıl geçişi): yıllar kendiliğinden oluşur — yeni yıla girilince kendisi eklenir.
          + "<div class='il-r'>" + TarihFiltre.yillar().map(function(y){
              var v = "yil:" + y;
              return "<button type='button' class='il-c" + (ts === v ? " il-c--on" : "") + "' data-act='tarih' data-v='" + v + "'>" + y + "</button>";
            }).join("") + "</div>"
          + "<div class='il-tarih-ozel'><input type='date' class='tarih-filtre-input' data-ozel='bas' value='" + ozelBas + "' aria-label='Başlangıç tarihi'>"
          + "<span>–</span><input type='date' class='tarih-filtre-input' data-ozel='bit' value='" + ozelBit + "' aria-label='Bitiş tarihi'></div>";
      }
      if(!taban.tip){
        h += "<h5>TÜR</h5><div class='il-r'><button type='button' class='il-c" + (!durum.tip ? " il-c--on" : "") + "' data-act='tip' data-v=''>Tümü</button>"
          + ["numune","teklif","proforma","siparis"].map(function(t){
              return "<button type='button' class='il-c il-c--" + t + (durum.tip === t ? " il-c--on il-c--tip-on" : "") + "' data-act='tip' data-v='" + t + "'>" + TIP_ETIKET[t] + "</button>";
            }).join("")
          // KÇS (11.11.2026, Abdullah onayı): "Kaçan Satışlar" sekmesi kaldırıldı; kaçan işaretli kayıtlar
          // artık TÜR satırında kısa kodla (KÇS) süzülür. Tür seçimiyle birleşir (ör. SİP + KÇS).
          + (taban.durum ? "" : "<button type='button' class='il-c il-c--kacan" + (durum.durum === "kacan" ? " il-c--on il-c--tip-on" : "") + "' data-act='kacan'>" + TipEtiket.kisa.kacan + "</button>")
          + "</div>";
      }
      if(opts.primFiltresi){
        h += "<h5>PRİM</h5><div class='il-r'><button type='button' class='il-c" + (durum.primli ? " il-c--on" : "") + "' data-act='primli'>Primli satışlar</button></div>";
      }
      if(!opts.musteriSabit && (durum.musteriId || durum.musteriAd)){
        h += "<h5>MÜŞTERİ</h5><div class='il-r'><span class='il-pill'>👤 " + (typeof CustomerData !== "undefined" && CustomerData.kodAdHtml && durum.musteriAd ? CustomerData.kodAdHtml(durum.musteriId, durum.musteriAd) : htmlEsc(durum.musteriAd || "Seçili müşteri")) + "<button type='button' data-act='musteri-kaldir' aria-label='Müşteri filtresini kaldır'>✕</button></span></div>";
      }
      if(opts.siralama){
        h += "<h5>SIRALAMA</h5><div class='il-r'>"
          + "<button type='button' class='il-c" + (durum.siralama === "yeni" ? " il-c--on" : "") + "' data-act='sira' data-v='yeni'>Yeni → Eski</button>"
          + "<button type='button' class='il-c" + (durum.siralama === "eski" ? " il-c--on" : "") + "' data-act='sira' data-v='eski'>Eski → Yeni</button></div>";
      }
      if(opts.beklemedeToggle){
        h += "<label class='il-secenek'><input type='checkbox' data-act='bekleme'" + (durum.beklemedeDahil ? " checked" : "") + "><span>⏳ "+TipEtiket.kisa.stok+" siparişleri dahil et</span></label>";
      }
      h += "<button type='button' class='il-goster' data-act='kapat'>" + o.eslesen + " kaydı göster</button>";
      panelEl.innerHTML = h;
    }
    function panelAc(){
      var satir = document.getElementById("ilFiltreSatiri").getBoundingClientRect();
      var ust = Math.round(satir.bottom + 6);
      panelEl.style.top = ust + "px";
      panelEl.style.maxHeight = "calc(100vh - " + (ust + 12) + "px)";
      dimEl.style.top = Math.round(satir.bottom) + "px";
      panelAcik = true;
      panelCiz();
      panelEl.hidden = false; dimEl.hidden = false;
      btnEl.setAttribute("aria-expanded", "true");
      document.documentElement.style.overflow = "hidden";
    }
    function panelKapat(){
      panelAcik = false;
      panelEl.hidden = true; dimEl.hidden = true;
      btnEl.setAttribute("aria-expanded", "false");
      document.documentElement.style.overflow = "";
    }

    function hazirUygula(id){
      var p = HAZIR[id];
      if(!p) return;
      if(!taban.tip) durum.tip = p.tip || "";
      if(!taban.durum) durum.durum = p.durum || "";
      if(tarihKontrol && taban.tarihBas == null) tarihKontrol.sec(p.tarih || "tumu");
    }
    function temizle(){
      durum.tip = taban.tip || ""; durum.durum = taban.durum || "";
      if(!opts.musteriSabit){ durum.musteriId = ""; durum.musteriAd = ""; }
      durum.kanal = ""; durum.siralama = "yeni"; durum.primli = false;
      aramaEl.value = "";
      if(tarihKontrol && taban.tarihBas == null) tarihKontrol.sec("tumu");
      ozelBas = ""; ozelBit = "";
    }

    panelEl.addEventListener("click", function(ev){
      var el = ev.target.closest("[data-act]");
      if(!el) return;
      var act = el.getAttribute("data-act");
      if(act === "kapat"){ panelKapat(); return; }
      if(act === "hazir") hazirUygula(el.getAttribute("data-id"));
      else if(act === "tip") durum.tip = el.getAttribute("data-v") || "";
      else if(act === "tarih"){ if(tarihKontrol){ tarihKontrol.sec(el.getAttribute("data-v") || "tumu"); ozelBas = ""; ozelBit = ""; } }
      else if(act === "kacan") durum.durum = (durum.durum === "kacan") ? "" : "kacan";
      else if(act === "primli") durum.primli = !durum.primli;
      else if(act === "sira") durum.siralama = el.getAttribute("data-v") || "yeni";
      else if(act === "musteri-kaldir"){ durum.musteriId = ""; durum.musteriAd = ""; }
      else if(act === "temizle") temizle();
      else if(act === "bekleme") return; // checkbox: change olayı işler
      ciz();
    });
    panelEl.addEventListener("change", function(ev){
      var el = ev.target;
      // Özel aralık: iki tarih de seçilince kendiliğinden uygulanır (Uygula düğmesi yok)
      if(el && el.getAttribute && el.getAttribute("data-ozel")){
        if(el.getAttribute("data-ozel") === "bas") ozelBas = el.value; else ozelBit = el.value;
        var b = tarihStr(ozelBas), t = tarihStr(ozelBit);
        if(b && t && tarihKontrol){
          if(b.getTime() > t.getTime()){ if(typeof hata === "function") hata("Başlangıç tarihi, bitiş tarihinden sonra olamaz."); return; }
          tarihKontrol.sec("ozel", b, t);
          ciz();
        }
        return;
      }
      if(el && el.getAttribute && el.getAttribute("data-act") === "bekleme"){
        durum.beklemedeDahil = !!el.checked;
        if(opts.beklemedeAnahtar){ try{ localStorage.setItem(opts.beklemedeAnahtar, durum.beklemedeDahil ? "1" : "0"); }catch(e){} }
        ciz();
      }
    });
    btnEl.addEventListener("click", function(ev){ ev.stopPropagation(); if(panelAcik) panelKapat(); else panelAc(); });
    dimEl.addEventListener("click", panelKapat);
    document.addEventListener("keydown", function(ev){ if(ev.key === "Escape" && panelAcik) panelKapat(); });
    aramaEl.addEventListener("input", ciz);

    // ---- Tarih düğmesi (paylaşılan TarihFiltre) + başlangıç --------------
    if(!opts.tarihKilitli){
      tarihKontrol = TarihFiltre.ekle("tarihFiltreYeri", { varsayilan: "tumu", degisti: ciz });
    }
    var ilk = opts.baslangicHazir || (hazirListe[0] && hazirListe[0].id);
    if(ilk) hazirUygula(ilk);

    if(opts.hataYakala !== false){
      window.addEventListener("error", function(ev){
        hata("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
      });
    }
    ReportsData.arsivDegistiginde(ciz);
    ciz();
    return { yenile: ciz, durum: durum, hazirUygula: function(id){ hazirUygula(id); ciz(); } };
  }

  return { baslat: baslat, HAZIR: HAZIR, pencereGoster: pencereGoster, urunPenceresiAc: urunPenceresiAc, pencereKapat: urunPenceresiKapat };
})();
