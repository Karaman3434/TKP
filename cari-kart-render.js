/*
  cari-kart-render.js — TKP.17.11.26-01:38.1655
  ====================
  Cari Kart v6 — ana sayfa TAMAMEN salt-görüntüleme (isim/şehir,
  Vade/Fatura/Kargo, Fatura Adresi/Yetkili Kişi/Teslimat Adresi/Not
  blokları — hiçbirinde buton yok). Tek eylem: "✏️ Bilgiyi Düzenle" →
  4 bölümlü AKORDİYON ekranı (CARİ BİLGİLERİ / YETKİLİ KİŞİ / TESLİMAT
  ADRESİ / NOT). Bir başlığa dokununca açılır/kapanır; açıkken içerik +
  Ekle/Düzenle/Sil butonları görünür.

  CARİ BİLGİLERİ özel bir bölüm: şehir/vade/fatura/kargo (tekil alanlar)
  + fatura adresi listesini bir arada gösterir.
    Ekle    → yeni fatura adresi ekleme formu
    Düzenle → "Temel Bilgileri Düzenle" mi yoksa hangi fatura adresi mi
              seçimi (birden fazla seçenek varsa picker açılır)
    Sil     → hangi fatura adresinin silineceğini sorar

  Müşteri ADI burada düzenlenemez (bkz. customer-cari-kart.html başındaki
  not — sipariş/rapor/görev/km kayıtları müşteri adını anahtar olarak
  kullanıyor).
*/

function hataGoster(mesaj){
  console.error(mesaj);
  if(typeof HataLog !== "undefined") HataLog.kaydet(mesaj);
  var kutu = document.createElement("div");
  kutu.textContent = "⚠️ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 8000);
}

// Açık Teklif Uyarısı (22.09.2026) için küçük yardımcılar.
function fmt(n){ return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2}); }
var TIP_ETIKET_B = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)

// EKLENDİ (27.10.2026, Abdullah onayı, mockup üzerinden onaylandı — "pat
// tablomuz açılsın" turu): "açık belge" uyarısındaki kod/tarih/tutar
// satırına dokununca, belgenin gerçek ürün tablosunu (Sepet/Gönder/Belge
// Önizleme ile BİREBİR aynı tasarım) #acikBelgeOnizlemeAlani içinde
// çizmek için gerekli iki küçük yardımcı — belge-render.js'teki
// belgeSatirDegerHesapla/belgeHesaplaAdaptoru ile AYNI formül (KASITLI
// OLARAK KOPYALANDI: bu belge-render.js, belge-onizleme.html'e ÖZEL bir
// dosya, buraya dahil edilmedi — gereksiz bağımlılık/çakışma riski almamak
// için formül burada kendi küçük, bağımsız kopyasıyla duruyor). Kayıtta
// zaten duran iskBirim/dipFiyat'tan okur (CartData.hesapla gibi güncel
// fiyat listesinden YENİDEN hesaplamaz) — çünkü bu KAYDEDİLMİŞ/tarihi bir
// belge, fiyat listesi sonradan değişse bile olduğu gibi gösterilmeli.
function belgeSatirDegerHesaplaCK(item, adet, kaydinKuru){
  var netBirimFiyat = item.iskBirim!==undefined ? item.iskBirim : (item.listeFiyat||0);
  var toplamEuro = netBirimFiyat * (adet||0);
  var mk = netBirimFiyat - (item.dipFiyat||0);
  var ozelFiyatMi = (item.iskonto||0) > 60;
  var satirPrim = ozelFiyatMi ? 0 : mk*(adet||0)*0.22;
  var satirPrimTl = Math.round(satirPrim * kaydinKuru);
  return { toplamEuro: toplamEuro, iskontoluFiyat: netBirimFiyat, prim: satirPrim, primTl: satirPrimTl, mudurPrimTL: satirPrimTl };
}
// HareketTablo.urunTablosuHtml/grupHtml'in beklediği "hesapla(u)" imzasında
// bir adaptör — belgeHesaplaAdaptoru ile AYNI mantık.
function belgeHesaplaAdaptoruCK(adetAlani, kaydinKuru){
  return function(item){ return belgeSatirDegerHesaplaCK(item, item[adetAlani], kaydinKuru); };
}
// Satıra dokununca/tekrar dokununca ürün tablosunu açar/kapatır. "kayit"
// ReportsData.sonIslemler()'den bulunan TAM kayıt (urunler dizisi dahil) —
// acikBelge nesnesi sadece {tip,ts,kod,tarih,tutar} taşıyor, urunler yok.
function acikBelgeOnizlemeAcKapat(kayit){
  var alan = document.getElementById("acikBelgeOnizlemeAlani");
  var okEl = document.getElementById("acikBelgeUyariKayitOk");
  if(!alan) return;
  if(!alan.hidden){
    alan.hidden = true;
    if(okEl) okEl.classList.remove("ck-belge-ok--acik");
    return;
  }
  if(!alan.innerHTML){
    if(typeof HareketTablo === "undefined" || !kayit){
      hataGoster("Belge tablosu yüklenemedi.");
      return;
    }
    var kaydinKuru = kayit.kur || (parseFloat(localStorage.getItem("weicon_kur"))||0);
    var hesapla = belgeHesaplaAdaptoruCK("adet", kaydinKuru);
    var tutar = 0;
    (kayit.urunler||[]).forEach(function(u){ tutar += belgeSatirDegerHesaplaCK(u, u.adet, kaydinKuru).toplamEuro; });
    var etiket = TIP_ETIKET_B ? TIP_ETIKET_B[kayit.tip] : kayit.tip;
    // NOT: seritKod BİLEREK verilmiyor — kod zaten üstteki tıklanabilir
    // satırda tam/kesintisiz görünüyor; üçünü (etiket+tarih+kod) birden
    // vermek dar ekranda (S22/360px) bu şeridi "..." ile kırpıyordu
    // (27.10.2026, Playwright ile tespit edildi) — sadece etiket+tarih
    // ile şerit rahatça sığıyor.
    alan.innerHTML = HareketTablo.grupHtml({
      urunler: kayit.urunler || [],
      hesapla: hesapla,
      seritEtiket: etiket || kayit.tip,
      seritTarih: kayit.tarih || "",
      genelToplam: tutar,
      kur: kaydinKuru,
      primGizli: false
    });
  }
  alan.hidden = false;
  if(okEl) okEl.classList.add("ck-belge-ok--acik");
}

var seciliMusteriAdi = null;
var musteriVerisi = null;

var TIP_META = {
  fatura:   {baslik:"Fatura Adresi",   tekil:"fatura adresi",   ikon:"🧾"},
  teslimat: {baslik:"Teslimat Adresi", tekil:"teslimat adresi", ikon:"🚚"},
  yetkili:  {baslik:"Yetkili Kişi",    tekil:"yetkili kişi",    ikon:"👤"},
  not:      {baslik:"Not",             tekil:"not",             ikon:"📝"}
};

// DARALTILMIŞ PANEL + ADET ROZETİ (12.10.2026, Abdullah onayı — mockup
// üzerinden): Fatura/Teslimat/Yetkili bloklarında en fazla KAYIT_LIMIT
// kadar kayıt eklenebilir; varsayılan olarak sadece ilk VARSAYILAN_GORUNUR
// kadarı görünür, fazlası etiketin yanındaki "N kayıt" rozetine
// dokununca açılır (bkz. anaSayfayiRenderEt / rozetTiklariniBagla).
var KAYIT_LIMIT = { fatura: 3, teslimat: 3, yetkili: null };
var VARSAYILAN_GORUNUR = 2;
var genisletilmis = { fatura: false, teslimat: false, yetkili: false };

var aktifTip = null, aktifEylem = null, aktifIndex = null;
var silTip = null, silIndex = null;

function escapeText(s){ var d = document.createElement("div"); d.textContent = s||""; return d.innerHTML; }

function kayitlariGetir(musteri, tip){
  if(tip === "fatura"){
    var faturaListesi = Array.isArray(musteri.faturaAdresleri) ? musteri.faturaAdresleri : [];
    // Geriye uyumluluk: fatura listesi boşsa ilk kayıt sırasında yazılmış acikAdres alanını görüntüleme için kullan.
    if(!faturaListesi.length && musteri.acikAdres && String(musteri.acikAdres).trim()){
      return [{etiket:"Fatura Adresi", adres:String(musteri.acikAdres).trim()}];
    }
    return faturaListesi;
  }
  if(tip === "teslimat") return musteri.teslimatAdresleri || [];
  if(tip === "yetkili") return musteri.iletisimler || [];
  // not: yeni "notlar" dizisi varsa onu kullan; yoksa eski tekil "not"
  // alanını tek elemanlı liste gibi göster (veri kaybı olmasın diye).
  if(musteri.notlar && musteri.notlar.length) return musteri.notlar;
  if(musteri.not && musteri.not.trim()) return [{baslik:"", metin: musteri.not.trim()}];
  return [];
}

function kayitBaslik(tip, kayit){
  if(tip === "yetkili") return kayit.isim || "(isimsiz)";
  if(tip === "not") return kayit.baslik || "Not";
  return kayit.etiket || TIP_META[tip].baslik;
}
function kayitAltMetin(tip, kayit){
  if(tip === "yetkili") return [kayit.gorev, kayit.telefon, kayit.eposta].filter(Boolean).join(" · ");
  if(tip === "not") return kayit.metin || "";
  var adres = kayit.adres || "";
  // DÜZELTME (29.09.2026, Abdullah'ın bildirdiği hata): Temel Bilgiler'deki
  // tek "ŞEHİR" (ilçe/il) alanı, cari bilginin GENEL/fatura konumu olarak
  // giriliyor — ama bu satır ESKİDEN fatura VE teslimat adreslerinin
  // İKİSİNE de körü körüne ekleniyordu. Teslimat adresi çoğu zaman BAMBAŞKA
  // bir ilçe/ildedir (örn. fatura İstanbul'da, teslimat Erzurum'da) — bu
  // yüzden şehir artık SADECE fatura adresine ekleniyor, teslimat adresi
  // ne yazıldıysa AYNEN öyle gösteriliyor.
  var sehir = (tip === "fatura" && musteriVerisi) ? (musteriVerisi.sehir || "") : "";
  return sehir && adres ? (adres + ", " + sehir) : adres;
}

// İŞLEM İÇİN SEÇİM (WG.090926.196): birden fazla fatura adresi/teslimat
// adresi/yetkili kişi varsa, hangisinin bu işlemde (sipariş/teklif/vb.)
// kullanılacağını burada işaretleyebilirsin. Tek kayıt varsa seçim
// göstermeye gerek yok, o zaten kullanılacak. "İşleme Devam Et"e
// basınca seçim localStorage'a yazılır; cart.html ve send.html bunu
// okuyup varsayılan ilk kayıt yerine SENİN işaretlediğini kullanır.
var secimler = {fatura:0, teslimat:0, yetkili:0};

// 12.11.2026 (Abdullah'ın bildirdiği hata — "tik koymadığım kişinin adı mailde çıkıyor"): Cari Kart seçim modunda açılınca
// eskiden hep ilk kayıtla (0) başlıyor ve "Bu Seçimlerle Devam Et" / Gönder'e dönüş, İşlem Yap penceresinde yapılan seçimi
// sessizce ilk kişiyle EZİYORDU. Artık aynı müşteri için kayıtlı seçim varsa ondan başlanır; yetkili değiştirilmediyse çoklu
// seçim + adlar aynen korunur, değiştirildiyse seçilen kişinin adı yazılır.
var secimTohum = null;
function secimiTohumla(m){
  if(secimTohum !== null || !m) return;
  secimTohum = {};
  try{
    var k = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim") || "{}");
    if(!k || !m.id || k.musteriId !== m.id) return;
    secimTohum = k;
    ["fatura","teslimat","yetkili"].forEach(function(a){ if(Number.isInteger(k[a]) && k[a] >= 0) secimler[a] = k[a]; });
  }catch(e){}
}
function secimKayitNesnesi(){
  var o = {fatura: secimler.fatura, teslimat: secimler.teslimat, yetkili: secimler.yetkili};
  var m = musteriVerisi;
  if(m && m.id) o.musteriId = m.id;
  // İşleme özel vade/fatura/kargo (İşlem Yap paneli) bu sayfadaki seçim yenilenince kaybolmasın (30.11.2026).
  try{
    var eskiSecim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim") || "{}");
    if(eskiSecim && m && m.id && eskiSecim.musteriId === m.id){
      ["vadeOzel","faturaOzel","kargoOzel"].forEach(function(a){ if(eskiSecim[a]) o[a] = eskiSecim[a]; });
    }
  }catch(e){}
  if(secimTohum && secimTohum.yetkili === secimler.yetkili && Array.isArray(secimTohum.yetkililer)){
    o.yetkililer = secimTohum.yetkililer.slice();
    if(Array.isArray(secimTohum.yetkiliIsimleri)) o.yetkiliIsimleri = secimTohum.yetkiliIsimleri.slice();
  } else if(m && m.iletisimler && m.iletisimler[secimler.yetkili] && m.iletisimler[secimler.yetkili].isim){
    o.yetkiliIsimleri = [m.iletisimler[secimler.yetkili].isim];
  }
  return o;
}

// DEĞİŞİKLİK (12.10.2026, Abdullah onayı): seçim tiki artık akıştan
// bağımsız HER ZAMAN görünür/tıklanabilir (eskiden SADECE "İşlem Yap"
// akışında görünüyordu, bkz. akistanGeldiMi). akistanGeldiMi hâlâ
// bölüm-eylem popup'ının (Ekle/Sil/Güncelle) gizlenmesi ve alt "İşleme
// Devam Et" butonu için kullanılıyor, DEĞİŞMEDİ.
var akistanGeldiMi = localStorage.getItem("weiconv2_islem_yap_akisi") === "1";

// YENİ MOD (27.10.2026, Abdullah onayı — "Yeni Rota" turu): "İşlem Yap"
// akışı artık Cari Kart'a UĞRAMADAN direkt cart.html'e gidiyor (bkz.
// acik-belge-kontrol.js) — Cari Kart artık o akışın durağı değil, cart.
// html'deki müşteri şeridine dokunarak İSTENİRSE açılan AYRI bir sayfa.
// Bu bayrak cart-render.js tarafından set ediliyor. akistanGeldiMi'den
// FARKI: tip zaten seçilmiş VE açık-belge kontrolü zaten yapılmış olarak
// buraya gelinir — burada sadece fatura/teslimat/yetkili seçimi (+ not
// ekleme) yapılıp cart.html'e GERİ dönülür, ileri bir tip seçimi olmaz.
// GÖNDER'DEN AÇILDI (03.11.2026, Abdullah onayı): Gönder (send.html) ekranında
// müşteri adına dokununca bu sayfa AYNI "seçim modu"nda açılır (fatura/
// teslimat/yetkili seçimi + not); "Bu Seçimlerle Devam Et" ve Kapat Sepet'e
// değil Gönder ekranına döner (Sepet'ten açılma kaldırıldı).
var gonderdenAcildiMi = localStorage.getItem("weiconv2_gonderden_cari_acildi") === "1";
var sepettenAcildiMi = gonderdenAcildiMi || localStorage.getItem("weiconv2_sepetten_cari_acildi") === "1";
var cariDonusSayfasi = gonderdenAcildiMi ? "send.html" : "cart.html";

function anaSayfayiRenderEt(){
  var m = musteriVerisi;
  secimiTohumla(m);
  ["fatura","teslimat","yetkili","not"].forEach(function(tip){
    var liste = kayitlariGetir(m, tip);
    var kapsayici = document.getElementById(tip + "Listesi");
    var rozetEl = document.getElementById(tip + "Rozet");
    if(liste.length === 0){
      kapsayici.innerHTML = "<div class='ck-kart-bos'>Henüz " + TIP_META[tip].tekil + " eklenmemiş.</div>";
      if(rozetEl) rozetEl.hidden = true;
      return;
    }

    // "Not" bloğu artık çerçeve İÇİNDE (customer-cari-kart.html, 19.10.2026
    // Abdullah onayı) ama kendi İÇ görünümü hâlâ eski .ck-kart (rozet/
    // daraltma yok) — bu DEĞİŞMEDİ, sadece dış konumu değişti.
    if(tip === "not"){
      kapsayici.innerHTML = liste.map(function(k){
        return "<div class='ck-kart'><div class='ck-kart-ust'>" + escapeText(kayitBaslik(tip,k)) + "</div><div class='ck-kart-alt'>" + escapeText(kayitAltMetin(tip,k)) + "</div></div>";
      }).join("");
      return;
    }

    if(secimler[tip] >= liste.length) secimler[tip] = 0;
    var acikMi = !!genisletilmis[tip];
    var tiklanabilirMi = liste.length > 1;

    if(rozetEl){
      if(liste.length > VARSAYILAN_GORUNUR){
        rozetEl.hidden = false;
        rozetEl.classList.toggle("ck-kayit-rozet--acik", acikMi);
        rozetEl.innerHTML = "<span>" + liste.length + " kayıt</span><span class='ck-kayit-rozet-ok'>▾</span>";
      } else {
        rozetEl.hidden = true;
        rozetEl.classList.remove("ck-kayit-rozet--acik");
      }
    }

    kapsayici.innerHTML = liste.map(function(k, i){
      var seciliMi = secimler[tip] === i;
      // BELGE ÖNİZLEME TASARIMI (05.11.2026, Abdullah isteği — "cari kartın
      // görüntülendiği HER yerde Belge Önizleme baz alınsın"): içerik artık
      // Belge Önizleme/Gönder ile AYNI görünümde — adres düz metin,
      // yetkili "İsim (görev) — 📞 · ✉". Tek kayıtta seçim tiki ve varsayılan
      // başlık ("Fatura Adresi") gösterilmez; birden fazla kayıtta tik + başlık
      // gösterilir (seçim/düzenleme işlevi AYNEN korundu).
      var gizliMi = !acikMi && i >= VARSAYILAN_GORUNUR;
      var classes = "ck-satir" + (tiklanabilirMi ? " ck-satir--secilebilir" : "") + (seciliMi ? " ck-satir--secili" : "") + (gizliMi ? " ck-satir--gizli" : "");
      var dataAttr = tiklanabilirMi ? " data-tip='" + tip + "' data-i='" + i + "'" : "";
      var tikHtml = tiklanabilirMi ? "<div class='ck-satir-tik" + (seciliMi ? " ck-satir-tik--secili" : "") + "'>" + (seciliMi ? "✓" : "") + "</div>" : "";
      var metinHtml;
      if(tip === "yetkili"){
        metinHtml = (typeof HareketTablo !== "undefined")
          ? HareketTablo.yetkiliSatiriHtml(k.isim || "(isimsiz)", k.telefon, k.eposta, k.gorev)
          : "<span class='ck-satir-detay'>" + escapeText(kayitBaslik(tip,k) + " — " + kayitAltMetin(tip,k)) + "</span>";
      } else {
        var ozelBaslikMi = kayitBaslik(tip,k) !== TIP_META[tip].baslik;
        metinHtml = ((tiklanabilirMi || ozelBaslikMi) ? "<span class='ck-satir-etiket'>" + escapeText(kayitBaslik(tip,k)) + "</span>" : "")
          + "<span class='ck-satir-detay'>" + escapeText(kayitAltMetin(tip,k)) + "</span>";
      }
      return "<div class='" + classes + "'" + dataAttr + ">"
        + tikHtml
        + "<div class='ck-satir-metin'>" + metinHtml + "</div>"
        + "</div>";
    }).join("");

    // Şirket telefonu/e-postası — listenin ALTINA, tek seferlik.
    if(tip === "fatura"){
      var ek = faturaIletisimSatiri();
      if(ek) kapsayici.innerHTML += ek;
    }
  });

  secimTiklariniBagla();
  rozetTiklariniBagla();
}

function secimTiklariniBagla(){
  // HATA DÜZELTME (19.10.2026, Abdullah'ın bildirdiği hata): ev.stopPropagation()
  // satırın tıklamasını üstteki ".ck-tiklanabilir-alan[data-bolum]" dinleyicisine
  // hiç ulaştırmıyordu — bir bölümde (örn. Yetkili) 2+ kayıt varsa satırlar
  // kutunun TAMAMINI kaplıyor, boş alan kalmıyor, bu yüzden Ekle/Düzenle/Sil
  // popup'ı asla açılamıyordu (sadece satırı "seçili" yapıp duruyordu).
  // stopPropagation kaldırıldı: artık satıra dokununca hem seçim güncelleniyor
  // hem de tıklama yukarı taşıp bölüm eylem popup'ını açıyor (tek dokunuşla iki iş).
  document.querySelectorAll(".ck-satir--secilebilir").forEach(function(el){
    el.onclick = function(ev){
      var tip = this.getAttribute("data-tip");
      var i = parseInt(this.getAttribute("data-i"), 10);
      secimler[tip] = i;
      anaSayfayiRenderEt();
    };
  });
}

function rozetTiklariniBagla(){
  document.querySelectorAll(".ck-kayit-rozet").forEach(function(el){
    el.onclick = function(ev){
      ev.stopPropagation();
      var tip = el.id.replace("Rozet", "").toLowerCase();
      // id "faturaRozet" -> "fatura" vb. — sadece bilinen 3 tip için anlamlı.
      if(genisletilmis[tip] === undefined) return;
      genisletilmis[tip] = !genisletilmis[tip];
      anaSayfayiRenderEt();
    };
  });
}

// ŞİRKET TELEFONU/E-POSTASI (01.10.2026, Abdullah'ın isteğiyle) — yeni
// müşteri eklenirken girilen telefon/eposta (yetkili kişiden AYRI, şirket
// seviyesinde) artık Fatura Adresi kutusunun altında gösteriliyor. İkisi
// de boşsa hiçbir şey eklenmez, kutu eskisi gibi kalır.
// TEK SATIR + SVG İKON (28.10.2026, Abdullah onayı — "ikon tasarımı" turu,
// mockup üzerinden onaylandı): telefon ve mail artık HER ZAMAN aynı satırda
// ("·" ayracıyla, hareket-tablo.js'teki faturaIletisimHtml ile BİREBİR aynı
// yapı), emoji yerine ikon-svg.js'teki düz SVG'ler kullanılıyor.
function faturaIletisimSatiri(){
  var m = musteriVerisi;
  if(!m) return "";
  var ikonVarMi = (typeof IkonSvg !== "undefined");
  var parcalar = [];
  if(m.telefon && m.telefon.trim()) parcalar.push("<span class='ck-iletisim-parca'><span class='ck-kart-iletisim-ikon'>" + (ikonVarMi ? IkonSvg.svg("telefon") : "📞") + "</span>" + escapeText(m.telefon.trim()) + "</span>");
  if(m.eposta && m.eposta.trim()) parcalar.push("<span class='ck-iletisim-parca'><span class='ck-kart-iletisim-ikon'>" + (ikonVarMi ? IkonSvg.svg("mail") : "✉️") + "</span>" + escapeText(m.eposta.trim()) + "</span>");
  if(parcalar.length === 0) return "";
  return "<div class='ck-kart-iletisim'>" + parcalar.join("<span class='ck-iletisim-ayrac'>·</span>") + "</div>";
}

function alanlariDoldur(musteri){
  musteriVerisi = musteri;
  genisletilmis = {fatura:false, teslimat:false, yetkili:false};
  MusteriSeridi.uygula("cariKartMusteriSeridi", musteri);

  document.getElementById("ozetVadeDeger").textContent = vadeGosterimMetni(musteri);
  document.getElementById("ozetFaturaDeger").textContent = musteri.fatura || "—";
  document.getElementById("ozetKargoDeger").textContent = musteri.kargo || "—";

  anaSayfayiRenderEt();
}

// VADE alanı artık sayı (gün) olarak girilir (21.09.2026). Eski
// müşterilerde hâlâ serbest metin olabilir ("45 gün" gibi) — sayı
// değilse OLDUĞU GİBİ gösterilir, rep Müşteri Kartı'ndan sayıya
// çevirene kadar Vade Takip'e girmez (bkz. vade-takip-data.js).
function vadeGosterimMetni(musteri){
  var gun = (typeof VadeTakip !== "undefined") ? VadeTakip.vadeGunSayisi(musteri) : null;
  if(gun !== null) return gun + " gün";
  return musteri.vade || "—";
}

// 10.11.2026 (Abdullah isteği): VADE kutusundan açılan Ödeme·Vade penceresi kaldırıldı;
// pencere artık yalnızca Belge Önizleme'deki ÖDEME GÜNÜ panelinden açılır (OdemeVadeUI.popupAc).
// Geciken fatura sayısı (kırmızı rozet) de artık ÖDEME GÜNÜ panelinde; VADE kutusu eski haline döndü.

var toastZamanlayici;
function toastGoster(msg){
  var t = document.getElementById("ckToast");
  t.textContent = msg;
  t.classList.add("gorunur");
  clearTimeout(toastZamanlayici);
  toastZamanlayici = setTimeout(function(){ t.classList.remove("gorunur"); }, 1800);
}

function ac(id){ document.getElementById(id).hidden = false; }
function kapat(id){ document.getElementById(id).hidden = true; }

// ---- Genel amaçlı picker (birden fazla kayıt arasından seçim) ----
function pickerGoster(baslikMetni, altMetni, ogeler){
  document.getElementById("pickerBaslik").textContent = baslikMetni;
  document.getElementById("pickerAlt").textContent = altMetni;
  document.getElementById("pickerListesi").innerHTML = ogeler.map(function(o, i){
    return "<button class='picker-item' data-idx='" + i + "'><div class='ust'>" + escapeText(o.baslik) + "</div>" + (o.alt ? "<div class='alt'>" + escapeText(o.alt) + "</div>" : "") + "</button>";
  }).join("");
  document.getElementById("pickerListesi").querySelectorAll(".picker-item").forEach(function(btn, i){
    btn.onclick = function(){ kapat("pickerOverlay"); ogeler[i].onSecim(); };
  });
  ac("pickerOverlay");
}

// ---- "Ekle/Düzenle/Sil" butonlarının eylem başlatıcısı ----
function eylemBaslat(bolumId, eylem){
  if(bolumId === "cari"){
    if(eylem === "ekle"){
      var mevcutFatura = kayitlariGetir(musteriVerisi, "fatura");
      if(mevcutFatura.length >= KAYIT_LIMIT.fatura){ toastGoster("En fazla " + KAYIT_LIMIT.fatura + " fatura adresi eklenebilir."); return; }
      formAc("fatura", "ekle"); return;
    }

    var faturaListesi = kayitlariGetir(musteriVerisi, "fatura");

    if(eylem === "duzenle"){
      // Artık ara bir "Ne düzenlemek istiyorsun?" seçim ekranı YOK —
      // doğrudan tüm cari bilgileri (müşteri adı dahil) tek formda açılır.
      formAc("cari-tam", "duzenle");
      return;
    }

    if(eylem === "sil"){
      if(faturaListesi.length === 0){ toastGoster("Henüz kayıtlı fatura adresi yok."); return; }
      if(faturaListesi.length === 1){ silSor("fatura", 0); return; }
      var silOgeler = faturaListesi.map(function(k, i){
        return {baslik: kayitBaslik("fatura",k), alt: kayitAltMetin("fatura",k), onSecim:function(){ silSor("fatura", i); }};
      });
      pickerGoster("🗑️ Hangi fatura adresini silmek istiyorsun?", "Fatura Adresi — bir kayıt seç", silOgeler);
      return;
    }
    return;
  }

  // yetkili / teslimat / not — ortak akış
  aktifTip = bolumId;
  aktifEylem = eylem;
  if(eylem === "ekle"){
    if(Number.isFinite(KAYIT_LIMIT[bolumId])){
      var mevcut = kayitlariGetir(musteriVerisi, bolumId);
      if(mevcut.length >= KAYIT_LIMIT[bolumId]){ toastGoster("En fazla " + KAYIT_LIMIT[bolumId] + " " + TIP_META[bolumId].tekil + " eklenebilir."); return; }
    }
    formAc(bolumId, "ekle"); return;
  }

  var liste = kayitlariGetir(musteriVerisi, bolumId);
  if(liste.length === 0){ toastGoster("Henüz kayıtlı " + TIP_META[bolumId].tekil + " yok."); return; }
  // DÜZELTME (05.10.2026, Abdullah'ın bildirdiği hata): eskiden Düzenle
  // her zaman doğrudan İLK kayda gidiyordu (ara seçim yoktu) — birden
  // fazla kayıt olduğunda (örn. 3-4 yetkili kişi) istenen kaydı
  // düzenlemek imkânsızdı, hep ilk kayıt açılıyordu. Artık Sil'de zaten
  // var olan "hangisini istiyorsun?" seçim ekranı Düzenle'de de kullanılıyor.
  if(eylem === "duzenle"){
    if(liste.length === 1){ formAc(bolumId, "duzenle", 0); return; }
    var duzenleOgeler = liste.map(function(k, i){
      return {baslik: kayitBaslik(bolumId,k), alt: kayitAltMetin(bolumId,k), onSecim:function(){ formAc(bolumId, "duzenle", i); }};
    });
    pickerGoster("✏️ Hangisini düzenlemek istiyorsun?", TIP_META[bolumId].baslik + " — bir kayıt seç", duzenleOgeler);
    return;
  }

  if(liste.length === 1){ silSor(bolumId, 0); return; }
  var ogeler2 = liste.map(function(k, i){
    return {baslik: kayitBaslik(bolumId,k), alt: kayitAltMetin(bolumId,k), onSecim:function(){ silSor(bolumId, i); }};
  });
  pickerGoster("🗑️ Hangisini silmek istiyorsun?", TIP_META[bolumId].baslik + " — bir kayıt seç", ogeler2);
}

function silSor(tip, i){
  silTip = tip; silIndex = i;
  var kayit = kayitlariGetir(musteriVerisi, tip)[i];
  document.getElementById("silOnayMetin").textContent = "\"" + kayitBaslik(tip, kayit) + "\" kalıcı olarak silinecek.";
  ac("silOnayOverlay");
}

function silOnayla(){
  var btn = document.getElementById("silOnaylaBtn");
  btn.disabled = true;
  function tamamla(basarili, err){
    btn.disabled = false;
    if(!basarili){ hataGoster("Silinemedi: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
    kapat("silOnayOverlay");
    toastGoster("Silindi.");
  }
  if(silTip === "fatura" || silTip === "teslimat"){
    CustomerData.musteriAdresSil(seciliMusteriAdi, silTip, silIndex, tamamla, musteriVerisi.id);
  } else if(silTip === "yetkili"){
    CustomerData.yetkiliSil(seciliMusteriAdi, silIndex, tamamla, musteriVerisi.id);
  } else if(silTip === "not"){
    if(musteriVerisi.notlar && musteriVerisi.notlar.length){
      CustomerData.notSil(seciliMusteriAdi, silIndex, tamamla, musteriVerisi.id);
    } else {
      CustomerData.musteriNotSil(seciliMusteriAdi, tamamla, musteriVerisi.id);
    }
  }
}

// ---- Ekle / Düzenle formu ----
// VADE artık sayısal (gün) giriş. Eski müşterilerde serbest metin olabilir
// ("45 gün" gibi) — number input bunu göstermez, o yüzden placeholder'a
// taşıyoruz ki rep eski değeri görüp doğru sayıyı girebilsin.
function vadeSayisalDeger(v){
  var n = parseInt(String(v||"").trim(), 10);
  return (!isNaN(n) && n >= 0 && String(n) === String(v||"").trim()) ? String(n) : "";
}
function vadePlaceholder(v){
  var eski = String(v||"").trim();
  var sayisalMi = eski === vadeSayisalDeger(v) && eski !== "";
  var metin = (eski && !sayisalMi) ? ("örn. 45 (önceki: " + eski + ")") : "örn. 45";
  return escapeText(metin).replace(/'/g, "&#39;");
}
// İLÇE + İL TEK KUTU (16.11.2026, Abdullah isteği): ayrı İL kutusu kaldırıldı; ilçe ve il
// tek kutuya "İlçe - İl" biçiminde birlikte yazılır (fotoğraf/kameradan okunan konum da
// aynı kutuya birlikte yazılır). Kayıtta metnin tamamı sehir alanında tutulur, il alanı boşaltılır.
// Eski müşteride ilçe ve il ayrı kayıtlıysa kutu ikisini birleştirip gösterir.
function konumTekKutuHtml(m){
  var deger = (typeof CustomerData !== "undefined" && CustomerData.konumTekKutuMetni) ? CustomerData.konumTekKutuMetni(m) : (m.sehir||"");
  return "<div class='form-etiket'>İLÇE - İL</div><input class='form-input' id='fSehir' placeholder='örn. Yakutiye - Erzurum' autocomplete='off' value=\"" + escapeText(deger) + "\">";
}
// VADE / FATURA / KARGO (16.11.2026, Abdullah isteği): tek satırda yan yana.
function vadeFaturaKargoSatiriHtml(m){
  return "<div class='form-satir-3'>"
    + "<div><div class='form-etiket'>VADE (gün)</div><input class='form-input' type='number' min='0' step='1' inputmode='numeric' id='fVade' placeholder='" + vadePlaceholder(m.vade) + "' value=\"" + escapeText(vadeSayisalDeger(m.vade)) + "\"></div>"
    + "<div><div class='form-etiket'>FATURA</div><input class='form-input' id='fFatura' placeholder='örn. EURO' value=\"" + escapeText(m.fatura||"") + "\"></div>"
    + "<div><div class='form-etiket'>KARGO</div><input class='form-input' id='fKargo' placeholder='örn. Ücretsiz' value=\"" + escapeText(m.kargo||"") + "\"></div>"
    + "</div>";
}
function formAlanlariHtml(tip){
  if(tip === "cari-tam"){
    var m = musteriVerisi;
    var ilkFatura = (kayitlariGetir(m,"fatura")[0]) || {};
    // MÜŞTERİ KODU (09.11.2026, Abdullah isteği): isim kutusundan önce, salt-okunur
    // ve DEĞİŞMEZ kod — isim değişse de aynı kod üzerinden devam edilir.
    return "<div class='musteri-kod-serit'><span class='musteri-kod-serit__etiket'>Müşteri kodu</span><span class='musteri-kod-serit__kod'>" + escapeText(m.id||"—") + "</span></div>"
      + "<div class='form-etiket'>MÜŞTERİ (TİCARİ) İSMİ</div><input class='form-input' id='fAd' placeholder='Müşteri ismi' value=\"" + escapeText(m.ad||"") + "\">"
      + "<p class='ck-not-aciklama' style='margin:-6px 0 10px'>Bu ismi değiştirirsen, geçmiş sipariş/teklif/görev kayıtları da otomatik olarak yeni isme taşınır.</p>"
      + konumTekKutuHtml(m)
      + vadeFaturaKargoSatiriHtml(m)
      + "<div class='form-etiket'>FATURA ADRESİ</div><textarea class='form-textarea' id='fDetay' rows='3' placeholder='Açık adres'>" + escapeText(ilkFatura.adres||"") + "</textarea>";
  }
  if(tip === "temel"){
    var m2 = musteriVerisi;
    return konumTekKutuHtml(m2) + vadeFaturaKargoSatiriHtml(m2);
  }
  if(tip === "fatura" || tip === "teslimat"){
    // TELEFON/E-POSTA (19.10.2026, Abdullah onayı — "7 fotoğraf" turu):
    // SADECE Fatura Adresi formunda — müşteri eklenirken girilen şirket
    // telefonu/e-postası (musteri.telefon/eposta, eskiden sadece Cari
    // Bilgi'de Fatura Adresi'nin altında gösteriliyor ve HİÇBİR yerden
    // düzenlenemiyordu) artık burada görülüp güncellenebiliyor; bu bilgi
    // Belge Önizleme/Gönder/Mail'de de Fatura Adresi ile birlikte gösterilir
    // (bkz. hareket-tablo.js cariKutulariHtml). Teslimat formu ETKİLENMEDİ.
    return "<button class='form-foto-doldur-btn' type='button' id='btnFormFotoDoldur'>📷 Fotoğraf/Ekran Görüntüsünden Doldur</button>"
      + "<div class='form-etiket'>ETİKET (ör. Fabrika 2 Fatura Adresi)</div><input class='form-input' id='fBaslik' placeholder='Etiket'>"
      + "<div class='form-etiket'>AÇIK ADRES</div><textarea class='form-textarea' id='fDetay' rows='3' placeholder='Açık adres'></textarea>"
      + (tip === "fatura" ? (
          "<div class='form-satir-2' style='margin-top:10px'>"
          + "<div><div class='form-etiket'>TELEFON</div><input class='form-input' id='fFaturaTel' placeholder='Telefon' type='tel'></div>"
          + "<div><div class='form-etiket'>E-POSTA</div><input class='form-input' id='fFaturaEposta' placeholder='E-posta' type='email'></div>"
          + "</div>"
        ) : "");
  }
  if(tip === "yetkili"){
    return "<button class='form-foto-doldur-btn' type='button' id='btnFormFotoDoldur'>📷 Fotoğraf/Ekran Görüntüsünden Doldur</button>"
      + "<div class='form-satir-2'>"
      + "<div><div class='form-etiket'>İSİM SOYİSİM</div><input class='form-input' id='fIsim' placeholder='İsim Soyisim'></div>"
      + "<div><div class='form-etiket'>GÖREV</div><input class='form-input' id='fGorev' placeholder='Görev'></div>"
      + "</div><div class='form-satir-2' style='margin-top:10px'>"
      + "<div><div class='form-etiket'>TELEFON</div><input class='form-input' id='fTel' placeholder='Telefon' type='tel'></div>"
      + "<div><div class='form-etiket'>E-POSTA</div><input class='form-input' id='fEposta' placeholder='E-posta' type='email'></div>"
      + "</div>";
  }
  // not — sadece metin, ayrı başlık alanı yok
  return "<div class='form-etiket'>NOT METNİ</div><textarea class='form-textarea' id='fDetay' rows='3' placeholder='Not metni'></textarea>";
}

// Sadece alan boşsa doldurur — kullanıcının elle yazdığı bir şeyin
// üzerine yazmaz.
function doldurBosIse(id, deger){
  if(!deger) return;
  var el = document.getElementById(id);
  if(el && !el.value.trim()) el.value = deger;
}

// FotoDoldur.ac()'tan dönen AI verisini, açık olan formun tipine göre
// (fatura/teslimat/yetkili) doğru alanlara dağıtır.
function formAlanlariniFotoIleDoldur(tip, veri){
  if(tip === "fatura"){
    doldurBosIse("fBaslik", "Fatura Adresi");
    var faturaAdres = veri.acikAdres || "";
    if(veri.vergiDairesi || veri.vergiNo){
      faturaAdres += (faturaAdres ? "\n" : "") + [veri.vergiDairesi, veri.vergiNo].filter(Boolean).join(" / ");
    }
    doldurBosIse("fDetay", faturaAdres);
  } else if(tip === "teslimat"){
    doldurBosIse("fBaslik", "Teslimat Adresi");
    doldurBosIse("fDetay", veri.teslimatAdresi || veri.acikAdres);
  } else if(tip === "yetkili"){
    doldurBosIse("fIsim", veri.yetkiliIsim);
    doldurBosIse("fGorev", veri.yetkiliGorev);
    doldurBosIse("fTel", veri.telefon);
    doldurBosIse("fEposta", veri.eposta);
  }
}

function formAc(tip, eylem, index){
  aktifTip = tip; aktifEylem = eylem; aktifIndex = (index===undefined?null:index);
  kapat("pickerOverlay");
  var baslikMetni = (tip === "temel" || tip === "cari-tam") ? "Cari Bilgileri" : TIP_META[tip].baslik;
  document.getElementById("formBaslik").textContent = (tip === "temel" ? "⚙️ Temel Bilgileri Düzenle" : (tip === "cari-tam" ? "✏️ Cari Bilgileri Düzenle" : (eylem==="ekle" ? "➕ Yeni " + baslikMetni + " Ekle" : "✏️ " + baslikMetni + " Düzenle")));
  document.getElementById("formIcerik").innerHTML = formAlanlariHtml(tip);

  // ŞİRKET TELEFONU/E-POSTASI ÖN DOLDURMA (19.10.2026, Abdullah onayı):
  // bu alan adres kaydına (ekle/düzenle) değil, müşterinin kendisine ait
  // (musteri.telefon/eposta) — bu yüzden "ekle" ile "düzenle" ayrımı
  // gözetmeksizin, her Fatura Adresi formunda mevcut değerle dolduruluyor.
  if(tip === "fatura"){
    var faturaTelEl = document.getElementById("fFaturaTel");
    var faturaEpostaEl = document.getElementById("fFaturaEposta");
    if(faturaTelEl) faturaTelEl.value = (musteriVerisi && musteriVerisi.telefon) || "";
    if(faturaEpostaEl) faturaEpostaEl.value = (musteriVerisi && musteriVerisi.eposta) || "";
  }

  // YENİ (15.10.2026, Abdullah'ın isteğiyle): "📷 Fotoğraf/Ekran
  // Görüntüsünden Doldur" — sadece fatura/teslimat/yetkili formlarında
  // var (bkz. formAlanlariHtml). Zaten doluysa üzerine yazmaz.
  var fotoBtn = document.getElementById("btnFormFotoDoldur");
  if(fotoBtn){
    fotoBtn.onclick = function(){
      FotoDoldur.ac(function(veri){ formAlanlariniFotoIleDoldur(tip, veri); });
    };
  }

  if(eylem === "duzenle" && tip !== "temel" && tip !== "cari-tam"){
    var kayit = kayitlariGetir(musteriVerisi, tip)[index];
    if(tip === "yetkili"){
      document.getElementById("fIsim").value = kayit.isim || "";
      document.getElementById("fGorev").value = kayit.gorev || "";
      document.getElementById("fTel").value = kayit.telefon || "";
      document.getElementById("fEposta").value = kayit.eposta || "";
    } else if(tip === "not"){
      document.getElementById("fDetay").value = kayit.metin || "";
    } else {
      document.getElementById("fBaslik").value = kayit.etiket || "";
      document.getElementById("fDetay").value = kayit.adres || "";
    }
  }
  ac("formOverlay");
}

function formKaydet(){
  var tip = aktifTip;
  var btn = document.getElementById("formKaydetBtn");

  function tamamla(basarili, err){
    btn.disabled = false;
    btn.textContent = "✓ Kaydet";
    if(!basarili){ hataGoster("Kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
    kapat("formOverlay");
    toastGoster(tip === "temel" || tip === "cari-tam" ? "Güncellendi." : (aktifEylem==="ekle" ? "Eklendi." : "Güncellendi."));
  }

  if(tip === "cari-tam"){
    var yeniAd = document.getElementById("fAd").value.trim();
    if(!yeniAd){ toastGoster("Müşteri ismi boş olamaz."); return; }
    var eskiAd = musteriVerisi.ad;
    var adres = document.getElementById("fDetay").value.trim();
    var guncelBilgi2 = {
      ad: yeniAd,
      sehir: document.getElementById("fSehir").value.trim(),
      il: "", // ilçe+il tek kutuda (fSehir) — bkz. konumTekKutuHtml
      vade: document.getElementById("fVade").value.trim(),
      fatura: document.getElementById("fFatura").value.trim(),
      kargo: document.getElementById("fKargo").value.trim()
    };
    btn.disabled = true; btn.textContent = "Kaydediliyor...";

    function temelVeAdresiKaydet(){
      CustomerData.musteriGuncelle(seciliMusteriAdi, guncelBilgi2, function(basarili3, err3){
        if(!basarili3){ tamamla(false, err3); return; }
        seciliMusteriAdi = yeniAd; // artık kayıtları bu isimle arayacağız
        // Yalnızca gerçek faturaAdresleri dizisi varsa mevcut adresi güncelle.
        // kayitlariGetir() eski acikAdres alanını da sanal kayıt olarak gösterdiğinden,
        // eski kayıtlar için index 0 güncellemesi "Adres bulunamadı" hatası verebilir.
        var ilkFaturaVarMi = Array.isArray(musteriVerisi.faturaAdresleri) && musteriVerisi.faturaAdresleri.length > 0;
        if(ilkFaturaVarMi){
          CustomerData.musteriAdresGuncelle(yeniAd, "fatura", 0, "Fatura Adresi", adres, tamamla, musteriVerisi.id);
        } else if(adres){
          CustomerData.musteriAdresEkle(yeniAd, "fatura", "Fatura Adresi", adres, tamamla, musteriVerisi.id);
        } else {
          tamamla(true);
        }
      }, musteriVerisi.id);
    }

    if(yeniAd !== eskiAd && typeof ReportsData !== "undefined"){
      // İsim değişti — önce geçmiş sipariş/teklif/proforma/numune ve görev
      // kayıtlarını yeni isme taşı (ReportsData.kayitlariBirlestir zaten
      // musteriId eşleşmesini de destekliyor), SONRA cari kaydın kendisini
      // güncelle. Bu sıra, taşıma sırasında eski kaydın "kaybolmuş" gibi
      // görünmesini engeller.
      ReportsData.kayitlariBirlestir(eskiAd, musteriVerisi.id||null, yeniAd, musteriVerisi.id||null, function(tasindiMi, tasimaErr){
        if(!tasindiMi){ tamamla(false, tasimaErr); return; }
        temelVeAdresiKaydet();
      });
    } else {
      temelVeAdresiKaydet();
    }
    return;
  }

  if(tip === "temel"){
    var guncelBilgi = {
      sehir: document.getElementById("fSehir").value.trim(),
      il: "", // ilçe+il tek kutuda (fSehir) — bkz. konumTekKutuHtml
      vade: document.getElementById("fVade").value.trim(),
      fatura: document.getElementById("fFatura").value.trim(),
      kargo: document.getElementById("fKargo").value.trim()
    };
    btn.disabled = true; btn.textContent = "Kaydediliyor...";
    CustomerData.musteriGuncelle(seciliMusteriAdi, guncelBilgi, tamamla, musteriVerisi.id);
    return;
  }

  if(tip === "yetkili"){
    var isim = document.getElementById("fIsim").value.trim();
    if(!isim){ toastGoster("İsim boş olamaz."); return; }
    var kisi = {
      isim: isim,
      gorev: document.getElementById("fGorev").value.trim(),
      telefon: document.getElementById("fTel").value.trim(),
      eposta: document.getElementById("fEposta").value.trim()
    };
    btn.disabled = true; btn.textContent = "Kaydediliyor...";
    if(aktifEylem === "ekle") CustomerData.yetkiliEkle(seciliMusteriAdi, kisi, tamamla, musteriVerisi.id);
    else CustomerData.yetkiliGuncelle(seciliMusteriAdi, aktifIndex, kisi, tamamla, musteriVerisi.id);
    return;
  }

  if(tip === "not"){
    var metin = document.getElementById("fDetay").value.trim();
    if(!metin){ toastGoster("Not metni boş olamaz."); return; }
    var notObj = {baslik: "", metin: metin};
    btn.disabled = true; btn.textContent = "Kaydediliyor...";
    if(aktifEylem === "ekle") CustomerData.notEkle(seciliMusteriAdi, notObj, tamamla, musteriVerisi.id);
    else CustomerData.notGuncelle(seciliMusteriAdi, aktifIndex, notObj, tamamla, musteriVerisi.id);
    return;
  }

  // fatura / teslimat
  var baslik = document.getElementById("fBaslik").value.trim();
  var detay = document.getElementById("fDetay").value.trim();
  if(!baslik){ toastGoster("Etiket boş olamaz."); return; }
  btn.disabled = true; btn.textContent = "Kaydediliyor...";

  function adresKaydini_yap(){
    if(aktifEylem === "ekle") CustomerData.musteriAdresEkle(seciliMusteriAdi, tip, baslik, detay, tamamla, musteriVerisi.id);
    else CustomerData.musteriAdresGuncelle(seciliMusteriAdi, tip, aktifIndex, baslik, detay, tamamla, musteriVerisi.id);
  }

  // ŞİRKET TELEFONU/E-POSTASI (19.10.2026, Abdullah onayı): SADECE Fatura
  // Adresi formunda — adres kaydından ÖNCE, musteri.telefon/eposta güncellenir.
  if(tip === "fatura"){
    var faturaTel = document.getElementById("fFaturaTel").value.trim();
    var faturaEposta = document.getElementById("fFaturaEposta").value.trim();
    CustomerData.musteriGuncelle(seciliMusteriAdi, {telefon: faturaTel, eposta: faturaEposta}, function(basarili4, err4){
      if(!basarili4){ tamamla(false, err4); return; }
      adresKaydini_yap();
    }, musteriVerisi.id);
  } else {
    adresKaydini_yap();
  }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

function tarihiGuncelle(){
  try{
    var el = document.getElementById("gunTarihi");
    if(!el) return;
    var gunler = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
    var aylar = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
    var d = new Date();
    el.textContent = gunler[d.getDay()] + ", " + d.getDate() + " " + aylar[d.getMonth()] + " " + d.getFullYear();
  }catch(e){}
}

// STATİK İKONLAR (28.10.2026, Abdullah onayı — "ikon tasarımı" turu):
// customer-cari-kart.html'deki VADE/FATURA/KARGO özet kutuları ve FATURA
// ADRESİ/TESLİMAT ADRESİ/YETKİLİ BİLGİSİ/NOT başlık etiketleri HTML'de
// sabit (dinamik render edilmiyor) — bu yüzden emoji yerine ikon-svg.js
// SVG'lerini tek seferlik burada basıyoruz. IkonSvg yüklenmemişse (script
// sırası bozulmuşsa) emoji aynen kalır, hata vermez.
function statikIkonlariDoldur(){
  if(typeof IkonSvg === "undefined") return;
  var eslesme = {
    ozetIkonVade: "vade", ozetIkonFatura: "fatura", ozetIkonKargo: "kargo",
    etiketIkonFatura: "dosya", etiketIkonTeslimat: "kargo",
    etiketIkonYetkili: "kisi", etiketIkonNot: "not"
  };
  Object.keys(eslesme).forEach(function(id){
    var el = document.getElementById(id);
    if(el) el.innerHTML = IkonSvg.svg(eslesme[id]);
  });
}

document.addEventListener("DOMContentLoaded", function(){
  statikIkonlariDoldur();
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  var secili = CustomerData.seciliyiOku();
  if(!secili){
    hataGoster("Müşteri seçilmemiş, listeye dönülüyor.");
    setTimeout(function(){ window.location.href = "customer.html"; }, 1500);
    return;
  }
  seciliMusteriAdi = secili.ad;
  alanlariDoldur(secili);
  // BELGE ÖNİZLEME "DÜZENLE" HAPI (09.11.2026, Abdullah isteği): Belge
  // Önizleme'deki müşteri şeridindeki DÜZENLE tuşu bu bayrağı bırakıp buraya
  // gelir — Cari Bilgileri Düzenle formu hemen açılır. Bayrak her halükarda
  // silinir; İşlem Yap / Sepet akışında (düzenleme kısıtlı) form AÇILMAZ.
  try{
    if(localStorage.getItem("weiconv2_cari_duzenle_ac") === "1"){
      localStorage.removeItem("weiconv2_cari_duzenle_ac");
      if(!akistanGeldiMi && !sepettenAcildiMi) eylemBaslat("cari", "duzenle");
    }
  }catch(e){}

  // YENİ TASARIM (WG.100926.196): başlık satırındaki "Bilgiyi Güncelle" /
  // 🗑️ kaldırıldı — artık bölümün İÇERİĞİNE dokununca bir popup açılıyor
  // (Bilgiyi Güncelle / Ekle / Sil / Kapat). "cari" (Temel Bilgiler)
  // eklenip silinemeyeceği için o bölümde sadece Güncelle+Kapat görünür.
  // EKLENDİ (29.10.2026, Abdullah onayı) — müşteri (ticari) ismine DOĞRUDAN
  // dokununca, "cari" bölümünün ara popup'ı (Bilgiyi Güncelle/Kapat) hiç
  // açılmadan, doğrudan "Cari Bilgileri Düzenle" formu (isim dahil) açılır.
  // Aynı akistanGeldiMi/sepettenAcildiMi kısıtı diğer bölümlerle TUTARLI —
  // İşlem Yap seçim akışındayken burada da düzenleme yapılamaz.
  // Cari düzenleme ve işlem ayrıntısı artık tek i menüsünde.
  var bilgiBtn = document.getElementById("btnCariBilgiMenu");
  var bilgiOverlay = document.getElementById("ckBilgiMenuOverlay");
  var bilgiMenu = document.getElementById("ckBilgiMenu");
  function cariBilgiMenuKapat(){ if(bilgiOverlay) bilgiOverlay.hidden = true; if(bilgiBtn) bilgiBtn.classList.remove("ub-bilgi-secili"); }
  if(bilgiBtn && bilgiOverlay && bilgiMenu){
    bilgiBtn.onclick = function(){
      if(!bilgiOverlay.hidden){ cariBilgiMenuKapat(); return; }
      bilgiOverlay.hidden = false;
      var r = bilgiBtn.getBoundingClientRect(), w = bilgiMenu.offsetWidth || 300;
      var left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
      bilgiMenu.style.top = (r.bottom + 8) + "px";
      bilgiMenu.style.left = left + "px";
      bilgiMenu.style.setProperty("--ck-bilgi-ok-x", Math.max(18, Math.min(w - 18, (r.left + r.width/2) - left)) + "px");
      bilgiBtn.classList.add("ub-bilgi-secili");
    };
    bilgiOverlay.addEventListener("click", function(ev){ if(ev.target === bilgiOverlay) cariBilgiMenuKapat(); });
    document.getElementById("btnCariDuzenleMenu").onclick = function(){ cariBilgiMenuKapat(); if(akistanGeldiMi || sepettenAcildiMi) return; eylemBaslat("cari", "duzenle"); };
    document.getElementById("btnCariIslemAyrintiMenu").onclick = function(){
      cariBilgiMenuKapat(); if(!musteriVerisi) return;
      try{ CustomerData.sec(musteriVerisi); CustomerData.sonGoruntulendi(musteriVerisi.ad); }catch(e){}
      window.location.href = "customer-detail.html";
    };
  }

  var acikBolumEylem = null;
  document.querySelectorAll(".ck-tiklanabilir-alan[data-bolum]").forEach(function(alan){
    alan.onclick = function(){
      var bolum = this.getAttribute("data-bolum");
      // İşlem Yap akışında (seçim modu) bu ekranda bilgi düzenlenmez,
      // sadece işlem için fatura/teslimat/yetkili seçimi yapılır. YENİ
      // (27.10.2026, Abdullah onayı — "Yeni Rota" turu): "sepetten açıldı"
      // modunda NOT bölümü bu kısıtın DIŞINDA — not eklenip düzenlenebilir,
      // sadece fatura/teslimat/yetkili/temel bilgi seçimle sınırlı kalır.
      if(akistanGeldiMi) return;
      if(sepettenAcildiMi && bolum !== "not") return;
      acikBolumEylem = bolum;
      var eklenipSilinebilir = acikBolumEylem !== "cari";
      document.getElementById("bolumEylemBaslik").textContent = (TIP_META[acikBolumEylem] ? TIP_META[acikBolumEylem].ikon + " " + TIP_META[acikBolumEylem].baslik : "Temel Bilgiler");
      document.getElementById("btnBolumEkle").hidden = !eklenipSilinebilir;
      document.getElementById("btnBolumSil").hidden = !eklenipSilinebilir;
      document.getElementById("bolumEylemOverlay").hidden = false;
    };
  });
  document.getElementById("btnBolumGuncelle").onclick = function(){
    document.getElementById("bolumEylemOverlay").hidden = true;
    if(acikBolumEylem === "cari"){ eylemBaslat("cari","duzenle"); return; }
    var liste = kayitlariGetir(musteriVerisi, acikBolumEylem);
    eylemBaslat(acikBolumEylem, liste.length === 0 ? "ekle" : "duzenle");
  };
  document.getElementById("btnBolumEkle").onclick = function(){
    document.getElementById("bolumEylemOverlay").hidden = true;
    eylemBaslat(acikBolumEylem, "ekle");
  };
  document.getElementById("btnBolumSil").onclick = function(){
    document.getElementById("bolumEylemOverlay").hidden = true;
    eylemBaslat(acikBolumEylem, "sil");
  };
  document.getElementById("btnBolumEylemKapat").onclick = function(){
    document.getElementById("bolumEylemOverlay").hidden = true;
  };

  // Form Kaydet + Sil Onayla
  document.getElementById("formKaydetBtn").onclick = formKaydet;
  document.getElementById("silOnaylaBtn").onclick = silOnayla;

  // Tüm overlay'lerin kapatma tuşları (dışarı tıklama + "Vazgeç" tuşları)
  document.querySelectorAll("[data-kapat]").forEach(function(el){
    el.onclick = function(){ kapat(this.getAttribute("data-kapat")); };
  });
  document.querySelectorAll(".overlay").forEach(function(ov){
    ov.addEventListener("click", function(ev){
      if(ev.target === ov) kapat(ov.id);
    });
  });

  // --- Alt buton (22.09.2026): artık SADECE "İşlem Yap" akışından (yeni
  // Numune/Teklif/Sipariş başlatmak için) geldiyse görünür ve
  // "▶️ İşleme Devam Et" olarak ürün seçimine götürür. Normal görüntülemede
  // (müşteri hub'ından "CARİ"ye girildiğinde) bu buton hiç yok — sadece
  // Kapat var, o da hub'a döner (customer-hub.html, HTML'de zaten ayarlı). ---
  var islemeDevamBtn = document.getElementById("btnIslemeDevam");
  if(akistanGeldiMi){
    islemeDevamBtn.hidden = false;
    islemeDevamBtn.textContent = "▶️ İşleme Devam Et";

    // TİP ÖN SEÇİMİ (15.10.2026, Abdullah onayı) — Müşteri Bul'daki hızlı
    // pencerenin yanındaki yeni panelden geldiyse (bkz. customer-render.js
    // cmTipMenuAc) tip ZATEN seçilmiş oluyor — bu sayfanın tam ekran
    // Numune/Teklif/Proforma/Sipariş ızgarasını BİR DAHA göstermiyoruz,
    // "İşleme Devam Et" doğrudan aynı açık-belge kontrolünü yapıp devam
    // ediyor. customer-detail.html'deki eski "İşlem Yap" kutucuğundan
    // (bu bayrak set edilmeden) gelindiğinde ızgara eskisi gibi açılıyor —
    // DEĞİŞMEDİ.
    var tipOncedenSecildiMi = localStorage.getItem("weiconv2_tip_oncesecim_hizli") === "1";

    function tipSeciminiDogrula(secilenTip){
      // Açık Teklif Uyarısı (22.09.2026): sadece "SİPARİŞ" seçilince ve
      // sadece bu müşteride henüz siparişe dönüşmemiş bir teklif/
      // proforma/numune varsa devreye girer.
      if(secilenTip === "siparis" && typeof ReportsData !== "undefined" && musteriVerisi){
        var acikBelge = ReportsData.musterininAcikBelgesi(musteriVerisi.ad);
        if(acikBelge){
          document.getElementById("tipSecimOverlay").hidden = true;
          acikBelgeUyariGoster(acikBelge);
          return;
        }
      }
      siparisAkisinaDevamEt(secilenTip);
    }

    if(tipOncedenSecildiMi){
      localStorage.removeItem("weiconv2_tip_oncesecim_hizli");
      islemeDevamBtn.onclick = function(){
        var secilenTip = localStorage.getItem("weiconv2_onceden_secilen_tip");
        tipSeciminiDogrula(secilenTip);
      };
    } else {
      islemeDevamBtn.onclick = function(){ document.getElementById("tipSecimOverlay").hidden = false; };
    }
    document.getElementById("btnTipSecimVazgec").onclick = function(){ document.getElementById("tipSecimOverlay").hidden = true; };
    document.getElementById("tipSecimOverlay").querySelectorAll(".tip-btn").forEach(function(btn2){
      btn2.onclick = function(){ tipSeciminiDogrula(this.getAttribute("data-tip")); };
    });
    document.getElementById("btnAcikBelgeYeniSiparis").onclick = function(){
      document.getElementById("acikBelgeUyariOverlay").hidden = true;
      siparisAkisinaDevamEt("siparis");
    };

    function siparisAkisinaDevamEt(secilenTip){
      localStorage.setItem("weiconv2_onceden_secilen_tip", secilenTip);
      localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify(secimKayitNesnesi()));
      localStorage.removeItem("weiconv2_islem_yap_akisi");
      // MÜŞTERİ SIZINTISI DÜZELTMESİ (27.10.2026, Abdullah'ın bildirdiği
      // kritik hata — bkz. cart-render.js sepetMusteriBaglantisiniDogrula):
      // cart.html'e SADECE gerçekten bir işlem başlatılırken (burada) bu
      // bayrak "1" yazılırsa müşteri gösterilir; Ana Sayfa > Ürün Bul gibi
      // bağımsız girişlerde önceden kalmış seçili müşteri artık sızmaz.
      localStorage.setItem("weiconv2_sepet_musteri_baglantisi", "1");
      // Birleşik Sayfa (02.10.2026): Ürün Bul artık cart.html'in içinde.
      window.location.href = "cart.html";
    }

    function acikBelgeUyariGoster(acikBelge){
      var etiket = TipEtiket.uzun[acikBelge.tip] || acikBelge.tip; // cümle içinde tam ad
      document.getElementById("acikBelgeUyariMetin").textContent =
        musteriVerisi.ad + " için, henüz siparişe dönüşmemiş bir " + (etiket||acikBelge.tip) + " bulundu:";
      document.getElementById("acikBelgeUyariKayitMetin").textContent =
        (acikBelge.kod||"") + " · " + (acikBelge.tarih||"") + " · " + fmt(acikBelge.tutar) + " EURO";
      // EKLENDİ (27.10.2026, Abdullah onayı): satıra dokununca, aynı pencere
      // içinde, belgenin gerçek ürün tablosu açılır — bkz.
      // acikBelgeOnizlemeAcKapat. Her yeni uyarı gösteriminde önizleme alanı
      // ve ok ikonu sıfırlanır (önceki müşteri/belgeden kalma içerik
      // kalmasın).
      var onizlemeAlani = document.getElementById("acikBelgeOnizlemeAlani");
      if(onizlemeAlani){ onizlemeAlani.hidden = true; onizlemeAlani.innerHTML = ""; }
      var okEl = document.getElementById("acikBelgeUyariKayitOk");
      if(okEl) okEl.classList.remove("ck-belge-ok--acik");
      var tamKayit = null;
      if(typeof ReportsData !== "undefined"){
        var tumu = ReportsData.sonIslemler();
        tamKayit = tumu.find(function(x){ return x.tip===acikBelge.tip && x.ts===acikBelge.ts; });
      }
      document.getElementById("acikBelgeUyariKayit").onclick = function(){
        acikBelgeOnizlemeAcKapat(tamKayit);
      };
      document.getElementById("btnAcikBelgeKullan").onclick = function(){
        document.getElementById("acikBelgeUyariOverlay").hidden = true;
        ilerletFonksiyonuCagir(acikBelge);
      };
      document.getElementById("acikBelgeUyariOverlay").hidden = false;
    }

    // Bildirimler sayfasındaki "İlerlet" ile BİREBİR aynı mekanizma: eski
    // belgeyi Sepet'e yükler, kaydedilince eski belge otomatik kapanır.
    function ilerletFonksiyonuCagir(acikBelge){
      var tumu = ReportsData.sonIslemler();
      var k = tumu.find(function(x){ return x.tip===acikBelge.tip && x.ts===acikBelge.ts; });
      if(!k){ hataGoster("Kayıt bulunamadı."); return; }
      ReportsData.revizeBaslat(k, "siparis");
    }
  } else if(sepettenAcildiMi){
    // YENİ MOD (27.10.2026, Abdullah onayı — "Yeni Rota" turu): tip zaten
    // seçilmiş ve açık-belge kontrolü zaten yapılmış durumda (bkz. acik-
    // belge-kontrol.js) — burada tek iş, yapılan seçimleri kaydedip
    // cart.html'e GERİ dönmek.
    islemeDevamBtn.hidden = false;
    islemeDevamBtn.textContent = "✓ Bu Seçimlerle Devam Et";
    islemeDevamBtn.onclick = function(){
      localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify(secimKayitNesnesi()));
      localStorage.removeItem("weiconv2_sepetten_cari_acildi");
      if(gonderdenAcildiMi){
        localStorage.removeItem("weiconv2_gonderden_cari_acildi");
        localStorage.setItem("weiconv2_gonderden_secim_uygula", "1");   // send-render.js seçimi belgeye işler
      }
      window.location.href = cariDonusSayfasi;
    };
  }

  // 09.11.2026 (Abdullah isteği): alttaki "Kapat" tuşu kaldırıldı — aynı
  // işi artık üst bardaki ✕ (btnUstKapat) yapıyor. Mantık AYNEN korundu;
  // eski <a href> yerine hedef değişkende tutuluyor.
  var cariKapatBtnEl = document.getElementById("btnUstKapat");
  var cariKapatHedef = "customer-hub.html";
  if(cariKapatBtnEl){
    cariKapatBtnEl.disabled = false;
    // "İşlem Yap" akışından gelindiyse Kapat eskisi gibi müşteri listesine
    // döner (hub'a değil) — o akışta hub'ın bir anlamı yok.
    // DÜZELTME (06.10.2026, Abdullah'ın bildirdiği hata): akistanGeldiMi
    // bayrağı, belge türü seçilir seçilmez (cart.html'e geçerken, bkz.
    // siparisAkisinaDevamEt) siliniyor — bu sayfaya GERİ dönüldüğünde
    // (taze yüklenince) bayrak artık yok diye Kapat yanlışlıkla eski
    // hub'a dönüyordu. Küçük pencereden girildiyse kalıcı olarak set
    // edilen "dönüş rotası" bayrağı (customer-render.js
    // cmDonusRotasiniKaydet) da burada ayrıca kontrol ediliyor.
    var donusRotasi = null;
    try{ donusRotasi = localStorage.getItem("weiconv2_musteri_donus_sayfa"); }catch(e){}
    // YENİ MOD (27.10.2026, Abdullah onayı — "Yeni Rota" turu): "sepetten
    // açıldı" modunda Kapat her zaman cart.html'e döner — diğer iki özel
    // durumla (akistanGeldiMi/dönüş rotası) AYNI önceliğe sahip.
    var kapatSabitHedefliMi = akistanGeldiMi || sepettenAcildiMi || donusRotasi === "customer.html";
    if(sepettenAcildiMi) cariKapatHedef = cariDonusSayfasi;
    else if(kapatSabitHedefliMi) cariKapatHedef = "customer.html";
    // KAPAT "ESKİ/YABANCI SAYFAYA GÖTÜRÜYOR" HATASI DÜZELTMESİ (27.10.2026,
    // Abdullah'ın bildirdiği hata): HTML'deki sabit varsayılan href
    // (customer-hub.html) SADECE customer-hub.html'in kendi "🏢 CARİ"
    // kutucuğundan gelindiğinde doğru — ama Ana Sayfa'daki (veya herhangi
    // bir sayfadaki) açılır menü > Müşteri mini-arama'dan "Cari" aksiyonuyla
    // DOĞRUDAN buraya gelindiğinde (bkz. menu-cekmece.js
    // mcMusteriAksiyonuUygula "cari" case) ne akistanGeldiMi ne de
    // "dönüş rotası" bayrağı set ediliyor — üstteki iki özel durumdan
    // hiçbirine girmeyen bu "varsayılan" durumda Kapat, kullanıcının hiç
    // uğramadığı customer-hub.html'e atıyordu.
    // Çözüm: cart-render.js'teki "Geri" butonuyla AYNI, zaten kanıtlanmış
    // kalıp — bu iki özel durum DIŞINDA, gerçek tarayıcı geçmişi varsa
    // (history.back()) GERÇEKTEN nereden gelindiyse oraya dönülür. Bu hem
    // customer-hub.html'in kendi CARİ kutucuğu akışını (oraya zaten geri
    // döner) HEM DE drawer'ın AÇILDIĞI HERHANGİ bir sayfayı (drawer 42
    // sayfanın hepsinde mevcut) doğru şekilde kapsar. Geçmiş yoksa (örn.
    // doğrudan URL ile girildiyse) HTML'deki sabit href yedek olarak kalır.
    // GERİ (08.11.2026): eskiden sabit customer.html'e (müşteri listesi) gidiyordu;
    // artık Kapat ile AYNI kuralı izler (geldiği yere / popover'a dön).
    // GERİ / KAPAT (11.11.2026): ortak Nav yönetiyor (ust-bar-davranis.js) — açık Ekle/Düzenle formu
    // gibi katmanlar önce kapanır; katman yoksa Geri = yolda bir önceki sayfa, Kapat = Ana Sayfa.
    // Sayfadan çıkarken akış bayrakları eskisi gibi temizlenir.
    if(window.Nav){
      Nav.kapaticiEkle(function(){
        var acikForm = document.getElementById("formOverlay");
        if(acikForm && !acikForm.hidden){ kapat("formOverlay"); return true; }
        return false;
      });
      Nav.ayrilirken(function(){
        try{
          localStorage.removeItem("weiconv2_islem_yap_akisi");
          localStorage.removeItem("weiconv2_sepetten_cari_acildi");
          localStorage.removeItem("weiconv2_gonderden_cari_acildi");
        }catch(e){}
      });
    }
  }

  // Firebase'den taze veri gelince ana sayfayı ve (açıksa) akordiyonu tazele.
  // HATA DÜZELTME (WG.080926.196): isim değişikliğinden hemen sonra bu
  // dinleyici eski isimle arama yapıp müşteriyi "bulamıyor" ve ekran
  // güncellenmeden kalıyordu (kayıt kendisi her zaman doğruydu). Artık
  // kalıcı ID ile aranıyor — isim ne olursa olsun doğru kayıt bulunur.
  CustomerData.listeDegistiginde(function(){
    var taze = (musteriVerisi && musteriVerisi.id)
      ? CustomerData.musteriIdIleBul(musteriVerisi.id)
      : CustomerData.musteriBul(seciliMusteriAdi);
    if(!taze) return;
    musteriVerisi = taze;
    seciliMusteriAdi = taze.ad;
    MusteriSeridi.uygula("cariKartMusteriSeridi", taze);
    document.getElementById("ozetVadeDeger").textContent = vadeGosterimMetni(taze);
    document.getElementById("ozetFaturaDeger").textContent = taze.fatura || "—";
    document.getElementById("ozetKargoDeger").textContent = taze.kargo || "—";
    anaSayfayiRenderEt();
  });
});
