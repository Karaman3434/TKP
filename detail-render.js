/*
  detail-render.js — TKP.01.01.27-23:58.2010
  ================
  Seçili müşterinin bilgilerini, sipariş geçmişini (ReportsData.sonIslemler
  üzerinden filtrelenmiş) ve ziyaret geçmişini gösterir.
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

var TIP_ETIKET = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)

function fmtG(n){
  return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
}
var seciliMusteriAdi = null;
var seciliMusteriId = null;

function ustBilgiyiCiz(musteri){
  MusteriSeridi.uygula("detayMusteriSeridi", musteri);

  var ziyaretSayisi = (musteri.ziyaretGecmisi||[]).length;
  document.getElementById("badgeZiyaret").textContent = ziyaretSayisi;
  document.getElementById("temasAlt").textContent = ziyaretSayisi>0 ? (ziyaretSayisi + " kayıtlı temas") : "Henüz temas kaydı yok";
}

function ayniMusteriKaydiMi(kayitMusteriAdi, kayitMusteriId, seciliAd, seciliId){
  // Sadece isim birebir eşleşmesi YETERSİZ — müşteri ismi sonradan
  // düzenlenmiş (kısaltılmış/uzatılmış) olabilir, o zaman eski kayıtlar
  // görünmez olur. Önce Müşteri Kodu (ID) ile, o yoksa isimle, o da tam
  // eşleşmezse "biri diğerinin içinde geçiyor mu" kontrolüyle eşleştir.
  if(seciliId && kayitMusteriId) return kayitMusteriId === seciliId;
  var a = (kayitMusteriAdi||"").toLocaleLowerCase("tr-TR").trim();
  var b = (seciliAd||"").toLocaleLowerCase("tr-TR").trim();
  if(!a || !b) return false;
  if(a === b) return true;
  return a.indexOf(b) === 0 || b.indexOf(a) === 0;
}

// Tam liste artık ayrı bir sayfada (bkz. gecmis.html / gecmis-render.js —
// rota, filtre çipleri, en yeniden en eskiye sıralı renkli kartlar).
// Burada sadece "İşlem Geçmişi" kutucuğundaki sayaç/alt metin güncellenir.
function siparisGecmisiniCiz(){
  try{
    var seciliMusteri = CustomerData.musteriBul(seciliMusteriAdi);
    var seciliId = seciliMusteri ? seciliMusteri.id : null;
    var tumu = ReportsData.sonIslemler();
    var bunaAit = tumu.filter(function(k){ return ayniMusteriKaydiMi(k.musteri, k.musteriId, seciliMusteriAdi, seciliId); });

    document.getElementById("badgeGecmis").textContent = bunaAit.length;
    document.getElementById("gecmisAlt").textContent = bunaAit.length>0 ? (bunaAit.length + " kayıtlı işlem") : "Henüz kayıt yok";
  }catch(e){ hataGoster("Sipariş geçmişi sayacı güncellenemedi: " + e.message); }
}



// Bu sayfa artık kart değil, yalnızca Fatura Takip / Görevlerim / Ürün Geçmişi
// pencerelerinin barındırıcısı (08.11.2026). Pencere kapanınca arkada eski
// "İşlemler" kartı AÇILMAZ: geldiği yere (popover'ın açıldığı sayfaya) dönülür;
// geçmiş yoksa Ana Sayfa'ya (10.11.2026: müşteri penceresi artık yeniden açılmaz).

function tilelariBagla(){
  // Geri (‹): menu-cekmece.js'in genel "geldiğin yere dön" dinleyicisinden ÖNCE devreye girer.
  try{
    // 11.11.2026: Geri (‹) ortak Nav'da (açık pencere/form önce kapanır, sonra yoldaki bir önceki sayfa).
  }catch(e){}
  document.getElementById("tileTemas").onclick = function(){
    window.location.href = "customer-temas.html";
  };

  document.getElementById("tileGecmis").onclick = function(){
    window.location.href = "gecmis.html";
  };
  // "İşlem Yap" kutucuğu — artık doğrudan ürün aramaya gitmiyor, önce
  // Cari Kart'a gidip vade/fatura/kargo/adres/yetkili bilgilerini gözden
  // geçirme fırsatı veriyor. Cari Kart'ta "İşleme Devam Et" tuşu (sadece bu
  // akıştan gelindiyse görünür) tıklanınca belge türü seçimi açılır.
  document.getElementById("tileUrunBul").onclick = function(){
    CustomerData.sec(CustomerData.musteriBul(seciliMusteriAdi) || {ad:seciliMusteriAdi});
    localStorage.setItem("weiconv2_islem_yap_akisi", "1");
    window.location.href = "customer-cari-kart.html";
  };

  document.getElementById("tileUrunGecmisi").onclick = urunGecmisiniAc;
  // 07.12.2026: Ürün Geçmişi'nin alttaki Kapat ve "Ürün Listesine Dön" tuşları kalktı — üst bar ✕ (data-nav-sayfa).

  document.getElementById("tileFaturaTakip").onclick = function(){
    if(typeof OdemeVadeUI !== "undefined") OdemeVadeUI.fnIptal();
    document.getElementById("faturaTakipOverlay").hidden = false;
    faturaTakipCiz();
  };
  // (11.11.2026: alttaki "Kapat" tuşu kaldırıldı — sayfayı üst bardaki ✕ kapatır, bkz. ust-bar-davranis.js / data-nav-sayfa)
  if(typeof VadeTakipUI !== "undefined"){
    VadeTakipUI.baglaRozetler(document.getElementById("ftListe"), faturaTakipCiz);
  }
  // Faturaya dokun → açıklama (Kaydet = üst bar Kaydet, Kapat = üst bar ✕) — bağlam her çizimde faturaTakipCiz'de tazelenir.
}

// FATURA · VADE · ÖDEME TAKİBİ — bu müşterinin tüm siparişleri, en yeni
// üstte, ortak 2 satırlı satır görünümüyle (vade-takip-ui.js). Kutucuktaki
// rozet/alt metni de burada güncellenir.
function faturaTakipOzetiGuncelle(){
  try{
    if(typeof VadeTakip === "undefined") return;
    var musteri = CustomerData.musteriBul(seciliMusteriAdi);
    if(!musteri) return;
    var ogeler = VadeTakip.musteriIcin(musteri.id, musteri.ad);
    var acikTakipte = ogeler.filter(function(o){ return o.durum !== "vadesiz" && !o.odendi; });
    var gecti = acikTakipte.filter(function(o){ return o.durum === "gecti"; });
    var altEl = document.getElementById("faturaTakipAlt");
    var badgeEl = document.getElementById("badgeFaturaTakip");
    if(gecti.length > 0){
      altEl.textContent = "⚠ " + gecti.length + " fatura vadesi geçti";
      badgeEl.hidden = false; badgeEl.textContent = gecti.length;
    } else if(acikTakipte.length > 0){
      altEl.textContent = acikTakipte.length + " fatura takipte";
      badgeEl.hidden = false; badgeEl.textContent = acikTakipte.length;
    } else {
      altEl.textContent = ogeler.length > 0 ? (ogeler.length + " kayıtlı sipariş") : "Henüz sipariş yok";
      badgeEl.hidden = true;
    }
  }catch(e){ hataGoster("Fatura Takip özeti güncellenemedi: " + e.message); }
}

// TEK MERKEZ (10.11.2026, Abdullah isteği): fatura / ödeme / vade bilgisi hangi sayfadan
// değişirse değişsin (ödendi işareti, müşteri vadesi, ödeme planı) bu özet ve — pencere
// açıksa — liste ANINDA tazelenir (kaynak: ReportsData + CustomerData, tek veri).
function faturaTakipYenile(){
  faturaTakipOzetiGuncelle();
  var ov = document.getElementById("faturaTakipOverlay");
  if(ov && !ov.hidden) faturaTakipCiz();
}

function faturaTakipCiz(){
  try{
    if(typeof VadeTakip === "undefined" || typeof VadeTakipUI === "undefined") return;
    var musteri = CustomerData.musteriBul(seciliMusteriAdi);
    var kok = document.getElementById("ftListe");
    var bosEl = document.getElementById("ftBos");
    var kartEl = document.getElementById("ftMusteriKart");
    var sayiEl = document.getElementById("ftSayi");
    if(kartEl && typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart) kartEl.innerHTML = MusteriSeridi.kart(musteri || {ad: seciliMusteriAdi}, {});
    if(sayiEl) sayiEl.hidden = true;
    if(!musteri){ kok.innerHTML = ""; bosEl.hidden = false; return; }

    var ogeler = VadeTakip.musteriIcin(musteri.id, musteri.ad);
    if(sayiEl && ogeler.length){ sayiEl.textContent = ogeler.length + " fatura"; sayiEl.hidden = false; }
    if(!ogeler.length){
      kok.innerHTML = "";
      bosEl.hidden = false;
      faturaTakipOzetiGuncelle();
      return;
    }
    bosEl.hidden = true;

    // 11.11.2026 (Abdullah onayı — mockup): genel Fatura Vade Takip listesiyle AYNI düzen (KDV notu, özet satırı,
    // durum bölümleri) — tek kaynak odeme-vade-ui.js musteriSayfasiHTML. Eski kırmızı "Toplam vadesi geçmiş bakiye"
    // kutusu ve başlık/VADE rozeti kaldırıldı (vade günü not şeridinde, bakiye özet satırında).
    // Vade günü tanımsız müşteride (liste boş döner) eski düz liste kalır.
    var vadeGun = VadeTakip.vadeGunSayisi(musteri);
    kok.innerHTML = (typeof OdemeVadeUI !== "undefined" && OdemeVadeUI.musteriSayfasiHTML(ogeler, vadeGun))
      || ogeler.map(function(o){ return VadeTakipUI.satirHTML(o, {gosterMusteri:false}); }).join("");
    if(typeof OdemeVadeUI !== "undefined") OdemeVadeUI.faturaNotBagla(kok, musteri.id || null, musteri.ad, faturaTakipCiz, faturaTakipCiz);
    faturaTakipOzetiGuncelle();
  }catch(e){ hataGoster("Fatura Takip listesi çizilemedi: " + e.message); }
}

// ===== ÜRÜN GEÇMİŞİ (07.12.2026, Abdullah onayı — yeni tasarım) =====
// Liste: Tasarım A kartı. Ürüne dokununca ortak ÜRÜN BİLGİSİ penceresi (IslemListesi.pencereGoster) şu
// SAYFAYA ÖZEL kurallarla açılır: her satır bu ürünün BİR SATIŞI (ad yerine "tarih · tür"), kodlar üstteki
// ürün kartında; satıra dokununca o işlemin kendi ÜRÜN BİLGİSİ penceresi (Son İşlemler'deki) açılır;
// altta "Bu ürünü hesapla" Sepet'te Hesapla penceresini bu ürünle açar.
var UG_TIP_UZUN = {siparis:"SİPARİŞ", teklif:"TEKLİF", proforma:"PROFORMA", numune:"NUMUNE"};
var ugGruplar = [];
function ugTarihKisa(t){ return (t||"").split(" ").slice(0,3).join(" "); }
// SEPETE EKLE SEÇİMİ (09.12.2026, Abdullah onayı — taslak 1): ürün adına göre tutulur (arşiv tazelenince sıra değişebilir).
var ugSecili = {};
function ugSepeteEklenebilirMi(g){ var son = g.kayitlar[0] || {}; return !!(son.berta || son.abas); }
function ugSepetIzniVarMi(){
  return (typeof izinVarMi !== "function") || (izinVarMi("sepetHesaplaAc") && (typeof sayfaIzniVarMi !== "function" || sayfaIzniVarMi("sepet")));
}
// SATIR BAŞI İŞLEM KUTUSU (23.12.2026, Abdullah onayı): Son İşlemler'deki tür kutusu (SİP mavi / F.TEK yeşil /
// P.FAT turuncu / NUM pembe) satırın başında; dokununca ürünün işlem geçmişi penceresi açılır. Mor "KEZ" kutusu
// kalktı — sayı tarih satırına taşındı ("SON: 16 Kas 2026 · 1 KEZ"). Tik kutusu seçim için aynen duruyor.
var UG_TUR = {
  siparis:  {ad:"Sipariş",  zemin:"#1257C7"},
  teklif:   {ad:"Teklif",   zemin:"#15803D"},
  proforma: {ad:"Proforma", zemin:"#D9730B"},
  numune:   {ad:"Numune",   zemin:"#B51C70"}
};
// KART TASARIMI (01.01.2027, Abdullah onayı — "tüm tablolarda bu tasarım"): her ürün İşlem Önizleme'deki ürün kartıyla
// aynı (BERTA · ABAS, ürün adı, ADET · LİSTE · İSK · NET ≈ TL · TOPLAM); kutular SON işlemin değerleri. Kartın üstünde
// seçim kutusu + son işlem türü (dokununca ürünün işlem geçmişi) + "SON: tarih · N KEZ". Karta dokunmak yine geçmişi açar.
function ugKartHtml(g, i){
  var son = g.kayitlar[0] || {};
  var tur = UG_TUR[son.tip] || UG_TUR.siparis;
  var kisa = TIP_ETIKET[son.tip] || TIP_ETIKET.siparis || "SİP";
  var eklenebilir = ugSepeteEklenebilirMi(g), izin = ugSepetIzniVarMi();
  var secili = eklenebilir && !!ugSecili[g.ad];
  var kur = son.kur || 0;
  if(!kur) g.kayitlar.some(function(r){ if(r.kur){ kur = r.kur; return true; } return false; });
  if(!kur) kur = parseFloat(localStorage.getItem("weicon_kur")) || 0;
  var satir = { ad: g.ad, berta: son.berta || "", abas: son.abas || "", adet: son.adet, listeFiyat: son.listeFiyat,
    iskonto: son.iskonto, iskBirim: son.netFiyat, dipFiyat: son.dipFiyat || 0, ozelEtiket: son.ozelEtiket || "" };
  var tablo = (typeof HareketTablo !== "undefined")
    ? HareketTablo.urunTablosuHtml([satir], function(u){ return HareketTablo.kayitSatirDeger(u, u.adet, kur); }, "", false, true, kur || null, null, false)
    : "<div class='ug-ad'>" + htmlEsc(g.ad) + "</div>";
  return "<div class='ug-kart ug-kart--b" + (secili ? " ug-kart--secili" : "") + (izin && !eklenebilir ? " ug-kart--kodsuz" : "") + "' role='button' tabindex='0' data-urun-i='" + i + "'>"
    + "<div class='ugb-ust'>"
    +   (izin ? "<button type='button' class='ug-cb' data-cb-i='" + i + "'" + (eklenebilir ? "" : " disabled") + " aria-label='" + (eklenebilir ? "İşlem için seç" : "Kodu yok — işleme eklenemez") + "'><span>" + (secili ? "✓" : "") + "</span></button>" : "")
    +   "<button type='button' class='ugb-tur' style='background:" + tur.zemin + ";' aria-label='İşlem geçmişini aç'>" + htmlEsc(kisa) + "</button>"
    +   "<span class='ugb-son'>SON: " + htmlEsc(ugTarihKisa(son.tarih)) + " · <u>" + g.kayitlar.length + " KEZ</u></span>"
    +   (izin && !eklenebilir ? "<span class='ugb-kodsuz'>Kodu yok — işleme eklenemez</span>" : "")
    + "</div>"
    + "<div class='belge-kart belge-kart--urun-cerceveli'>" + tablo + "</div>"
    + "</div>";
}
function ugArsivKaydi(r){
  try{ return ReportsData.sonIslemler().find(function(k){ return k.ts === r.ts && k.tip === r.tip; }) || null; }catch(e){ return null; }
}
function ugPencereAc(g){
  if(typeof IslemListesi === "undefined" || !IslemListesi.pencereGoster || typeof HareketTablo === "undefined"){
    hataGoster("Ürün bilgisi penceresi yüklenemedi."); return;
  }
  var son = g.kayitlar[0] || {};
  var sonKur = 0;
  g.kayitlar.some(function(r){ if(r.kur){ sonKur = r.kur; return true; } return false; });
  if(!sonKur) sonKur = parseFloat(localStorage.getItem("weicon_kur")) || 0;
  var satirlar = g.kayitlar.map(function(r){
    return { ad: ugTarihKisa(r.tarih) + " · " + (UG_TIP_UZUN[r.tip] || TIP_ETIKET[r.tip] || ""), berta: "", abas: "",
      adet: r.adet, listeFiyat: r.listeFiyat, iskonto: r.iskonto, iskBirim: r.netFiyat, dipFiyat: r.dipFiyat || 0,
      ozelEtiket: r.ozelEtiket || "", _kur: r.kur || sonKur };
  });
  var toplamEuro = 0, primTl = 0;
  satirlar.forEach(function(u){
    var h = HareketTablo.kayitSatirDeger(u, u.adet, u._kur);
    toplamEuro += h.toplamEuro; if(h.prim > 0) primTl += h.primTl;
  });
  var musteri = CustomerData.musteriBul(seciliMusteriAdi) || {ad: seciliMusteriAdi};
  var kod = [son.berta ? "B " + htmlEsc(son.berta) : "", son.abas ? "A " + htmlEsc(son.abas) : ""].filter(Boolean).join(" · ");
  var govde = "<div class='ugp-kart'><div class='ugp-kutu'><b>" + g.kayitlar.length + "</b><i>KEZ</i></div>"
    + "<div class='ugp-ad'>" + htmlEsc(g.ad) + "<small>" + (kod ? kod + " · " : "") + htmlEsc(musteri.ad || "") + "</small></div></div>"
    + "<div class='belge-kart belge-kart--urun-cerceveli'>"
    + HareketTablo.urunTablosuHtml(satirlar, function(u){ return HareketTablo.kayitSatirDeger(u, u.adet, u._kur); }, "", false, false, sonKur, null, false)
    + "</div>"
    // Satırlar farklı kurlu işlemlerden geldiği için "Bu işlem kuru" kutusu gösterilmez (≈ TL son kurla)
    + HareketTablo.genelToplamHtml({ genelToplam: toplamEuro, kur: sonKur, kurPanelGizli: true, primTl: primTl > 0 ? primTl : null })
    + "<div class='ugp-not'>Satıra dokununca o işlemin ÜRÜN BİLGİSİ penceresi açılır</div>";
  var ekCss = ".ugp-kart{display:flex;gap:8px;align-items:center;background:#0d2f63;color:#fff;border-radius:12px;padding:10px 12px;margin:0 0 6px;}"
    + ".ugp-kutu{flex:0 0 52px;height:44px;border-radius:9px;background:#8e44ad;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;line-height:1;}"
    + ".ugp-kutu b{font-size:20px;}.ugp-kutu i{font-style:normal;font-size:9px;margin-top:2px;letter-spacing:.4px;}"
    + ".ugp-ad{font-weight:900;font-size:15px;min-width:0;}.ugp-ad small{display:block;font-size:11px;opacity:.8;margin-top:2px;font-weight:700;}"
    + ".il-pop .belge-urun-tablo tbody tr{cursor:pointer;}"
    + ".ugp-not{font-size:11px;font-weight:800;color:#5a6676;text-align:center;margin:6px 0 0;}";
  var butonlar = [];
  var izinVar = (typeof izinVarMi !== "function") || (izinVarMi("sepetHesaplaAc") && (typeof sayfaIzniVarMi !== "function" || sayfaIzniVarMi("sepet")));
  if(izinVar && (son.abas || son.berta)){
    butonlar.push({metin: "Bu ürünü hesapla ›", fn: function(){ window.location.href = "cart.html?ac=hesapla&kod=" + encodeURIComponent(son.abas || son.berta); }});
  }
  IslemListesi.pencereGoster({
    govde: govde, ekCss: ekCss, butonlar: butonlar,
    bagla: function(kok){
      // Satır başlığı tarih · tür; boş "B - · A -" kod satırı kaldırılır (kod üstteki kartta)
      Array.prototype.forEach.call(kok.querySelectorAll(".belge-td-urun-kod"), function(el){ el.parentNode.removeChild(el); });
      Array.prototype.forEach.call(kok.querySelectorAll(".belge-urun-tablo tbody tr"), function(tr, i){
        tr.addEventListener("click", function(){
          var k = ugArsivKaydi(g.kayitlar[i]);
          if(k) IslemListesi.urunPenceresiAc(k); else hataGoster("Bu işlem kaydı bulunamadı.");
        });
      });
    }
  });
}

function ugSeciliGruplar(){ return ugGruplar.filter(function(g){ return ugSecili[g.ad] && ugSepeteEklenebilirMi(g); }); }
function ugSecimSayaciniGuncelle(){
  var n = ugSeciliGruplar().length;
  var sayiEl = document.getElementById("urunGecmisiSayi");
  if(sayiEl) sayiEl.textContent = n > 0 ? (n + " seçili") : (ugGruplar.length + " ürün");
  var bar = document.getElementById("ugAltBar"), btn = document.getElementById("ugSepeteEkle");
  if(!bar || !btn) return;
  bar.hidden = !(n > 0 && ugSepetIzniVarMi());
  // 23.12.2026 (Abdullah onayı): "Seçilenleri sepete ekle" yerine "İşlem Yap" — müşteri penceresindeki İşlem Yap rotası.
  var ik = (typeof IkonSvg !== "undefined" && IkonSvg.PATH && IkonSvg.PATH.islemyap) ? "<svg viewBox='0 0 24 24' aria-hidden='true'>" + IkonSvg.PATH.islemyap + "</svg>" : "";
  btn.innerHTML = ik + "<span>İşlem Yap (" + n + ")</span>";
  btn.onclick = ugSecilenlerleIslemYap;
}
// İŞLEM YAP (23.12.2026, Abdullah onayı): seçilen ürünlerle bugünkü İşlem Yap rotası izlenir —
// müşteri penceresi (fatura/teslimat/yetkili + İŞLEM SEÇ) → açık teklif/proforma kontrolü (acik-belge-kontrol.js)
// → Sepet. Seçilen ürünler SON satıştaki iskonto + adetle "weiconv2_gecmisten_sepete" ile Sepet'e gider; güncel
// liste fiyatı Sepet'te katalogdan alınır (cart-render.js gecmistenGelenleriEkle), değiştiyse eski liste/net çizili.
// Yeni işlem = temiz sepet kuralı (acik-belge-kontrol.js sepetiYeniIslemIcinTemizle) aynen geçerli.
var UG_SURUM = "TKP.28.12.26-22:49.1951";
function ugBetikYukle(adimlar, tamam, hata){
  (function sira(i){
    if(i >= adimlar.length){ tamam(); return; }
    if(typeof window[adimlar[i][0]] !== "undefined"){ sira(i + 1); return; }
    var s = document.createElement("script");
    s.src = adimlar[i][1] + "?v=" + UG_SURUM;
    s.onload = function(){ sira(i + 1); };
    s.onerror = hata;
    document.body.appendChild(s);
  })(0);
}
function ugSecilenlerleIslemYap(){
  try{
    var secilenler = ugSeciliGruplar();
    if(!secilenler.length) return;
    var musteri = CustomerData.musteriBul(seciliMusteriAdi) || {ad: seciliMusteriAdi, id: seciliMusteriId};
    var urunler = secilenler.map(function(g){
      var k = g.kayitlar[0] || {};
      return {ad: g.ad, berta: k.berta || "", abas: k.abas || "", adet: parseFloat(k.adet) || 1,
        iskonto: parseFloat(k.iskonto) || 0, listeFiyat: parseFloat(k.listeFiyat) || 0, netFiyat: parseFloat(k.netFiyat) || 0,
        ozelEtiket: k.ozelEtiket || ""};
    });
    CustomerData.sec(musteri);
    // İŞLEM SEÇ'e basılınca (pencere kapatılırsa hiçbir şey yazılmaz)
    var devam = function(tip){
      try{
        localStorage.setItem("weiconv2_gecmisten_sepete", JSON.stringify({ts: Date.now(), musteriId: musteri.id || null, urunler: urunler}));
      }catch(e){ hataGoster("Seçilen ürünler aktarılamadı: " + e.message); return; }
      ugSecili = {};
      ugBetikYukle([["AcikBelgeKontrol", "acik-belge-kontrol.js"]], function(){
        AcikBelgeKontrol.tipSeciminiBaslat(musteri, tip);
      }, function(){ hataGoster("İşlem modülü yüklenemedi."); });
    };
    ugBetikYukle([["IkonSvg", "ikon-svg.js"], ["MusteriSeridi", "musteri-serit.js"], ["MusteriPencere", "musteri-pencere.js"]], function(){
      if(typeof IslemPopup === "undefined" || typeof IslemPopup.ac !== "function"){ hataGoster("Müşteri işlem penceresi yüklenemedi."); return; }
      IslemPopup.ac(musteri, devam, {});
    }, function(){ hataGoster("İşlem penceresi dosyası yüklenemedi."); });
  }catch(e){ hataGoster("İşlem başlatılamadı: " + e.message); }
}

function urunGecmisiniAc(){
  try{
    if(typeof ReportsData === "undefined" || typeof ReportsData.musteriUrunGecmisi !== "function"){
      hataGoster("Ürün geçmişi şu an yüklenemedi.");
      return;
    }
    var musteri = CustomerData.musteriBul(seciliMusteriAdi);
    ugGruplar = ReportsData.musteriUrunGecmisi(seciliMusteriAdi, musteri ? musteri.id : null);
    var listesiEl = document.getElementById("urunGecmisiListesi");
    document.getElementById("badgeUrunGecmisi").textContent = ugGruplar.length;
    var kartEl = document.getElementById("urunGecmisiMusteriKart");
    if(kartEl && typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart) kartEl.innerHTML = MusteriSeridi.kart(musteri || {ad: seciliMusteriAdi}, {});

    if(ugGruplar.length === 0){
      listesiEl.innerHTML = "<div class='ug-bos'>Bu müşteriye henüz sipariş/teklif olarak girilmiş bir ürün yok.</div>";
    } else {
      // Artık listede olmayan seçimler düşer
      var adlar = {}; ugGruplar.forEach(function(g){ adlar[g.ad] = 1; });
      Object.keys(ugSecili).forEach(function(a){ if(!adlar[a]) delete ugSecili[a]; });
      listesiEl.innerHTML = ugGruplar.map(ugKartHtml).join("");
      // Her kart tek ürünlük tablo: sıra numarası listedeki yerini göstersin.
      listesiEl.querySelectorAll(".ug-kart--b").forEach(function(k, n){
        k.querySelectorAll(".belge-td-sira, .bk-sira").forEach(function(el){ el.textContent = n + 1; });
      });
      listesiEl.querySelectorAll("[data-cb-i]").forEach(function(cb){
        cb.onclick = function(ev){
          ev.stopPropagation();
          var g = ugGruplar[parseInt(cb.getAttribute("data-cb-i"), 10)];
          if(!g || !ugSepeteEklenebilirMi(g)) return;
          if(ugSecili[g.ad]) delete ugSecili[g.ad]; else ugSecili[g.ad] = 1;
          var kart = cb.closest(".ug-kart");
          if(kart) kart.classList.toggle("ug-kart--secili", !!ugSecili[g.ad]);
          cb.querySelector("span").textContent = ugSecili[g.ad] ? "✓" : "";
          ugSecimSayaciniGuncelle();
        };
      });
      listesiEl.querySelectorAll("[data-urun-i]").forEach(function(el){
        var ac = function(){ ugPencereAc(ugGruplar[parseInt(el.getAttribute("data-urun-i"), 10)]); };
        el.onclick = ac;
        el.onkeydown = function(ev){ if(ev.key === "Enter" || ev.key === " "){ ev.preventDefault(); ac(); } };
      });
    }
    ugSecimSayaciniGuncelle();
    document.getElementById("urunGecmisiOverlay").hidden = false;
  }catch(e){ hataGoster("Ürün geçmişi açılamadı: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  tilelariBagla();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  var secili = CustomerData.seciliyiOku();
  if(!secili){
    hataGoster("Müşteri seçilmemiş, listeye dönülüyor.");
    setTimeout(function(){ window.location.href = "customer.html"; }, 1500);
    return;
  }
  seciliMusteriAdi = secili.ad;
  seciliMusteriId = secili.id || null;
  ustBilgiyiCiz(secili);

  CustomerData.listeDegistiginde(function(){
    var tazeMusteri = CustomerData.musteriBul(seciliMusteriAdi);
    if(tazeMusteri){
      ustBilgiyiCiz(tazeMusteri);
      faturaTakipYenile();
    }
  });
  ReportsData.arsivDegistiginde(siparisGecmisiniCiz);
  siparisGecmisiniCiz();
  ReportsData.arsivDegistiginde(faturaTakipYenile);
  faturaTakipOzetiGuncelle();
  // HATA DÜZELTME (09.10.2026, Abdullah'ın isteğiyle) — "Ürün Geçmişi"
  // paneli SADECE tıklanma anındaki arşiv verisiyle bir kerelik çiziliyordu.
  // Sayfa "?ac=urun" ile otomatik açıldığında (ya da kullanıcı panele erken
  // dokunduğunda) Firebase'den arşiv verisi henüz gelmemiş olabiliyor —
  // panel "henüz satılmış ürün yok" yazıp kalıyordu, veri birazdan gelse
  // bile kendini hiç yenilemiyordu (diğer panellerin hepsinde bu dinleyici
  // zaten vardı, sadece burada unutulmuştu). Panel açıkken ve kullanıcı bir
  // ürünün detayına girmemişken (liste görünümündeyken) arşiv güncellenince
  // otomatik tazeleniyor.
  ReportsData.arsivDegistiginde(function(){
    try{
      var overlay = document.getElementById("urunGecmisiOverlay");
      if(overlay && !overlay.hidden && !document.getElementById("ilUrunPencere")) urunGecmisiniAc();
    }catch(e){}
  });
  // Firebase müşteri listesi sayfa tam yüklenmeden önce gelmiş olabilir —
  // dinleyici bu ilk anlık görüntüyü kaçırmış olabilir. Zaten yüklenmişse
  // hemen taze veriyle güncelle.
  var tazeMusteriIlk = CustomerData.musteriBul(seciliMusteriAdi);
  if(tazeMusteriIlk) ustBilgiyiCiz(tazeMusteriIlk);

  // OTOMATİK AÇILIŞ (05.10.2026, Abdullah'ın isteğiyle) — Müşteri Bul'daki
  // hızlı pencereden "Fatura Takip"/"Görevlerim"/"Ürün Geçmişi" seçilince
  // buraya "?ac=fatura" / "?ac=urun" ile geliniyor; sayfa
  // kendi tuşuna tıklanmış gibi davranıp ilgili pencereyi/satırı HEMEN
  // açıyor. Panel/liste verisi yukarıdaki satırlarla zaten hazırlandığı
  // için burada sadece tuşun click'ini tetiklemek yeterli.
  try{
    var acParam = new URLSearchParams(window.location.search).get("ac");
    if(acParam === "fatura"){ document.getElementById("tileFaturaTakip").click(); }
    else if(acParam === "urun"){ document.getElementById("tileUrunGecmisi").click(); }
  }catch(e){ hataGoster("Otomatik açılış başarısız: " + e.message); }
});
