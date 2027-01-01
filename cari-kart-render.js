/*
  cari-kart-render.js — TKP.01.01.27-22:11.2006
  ====================
  01.12.2026 (Abdullah onayı): sayfa YALNIZ GÖRÜNTÜLER; tüm düzenleme üst bardaki BİM tuşundan açılan sekmeli panelde
  (cari-panel.js). Aşağıdaki eski "Bilgiyi Düzenle/akordiyon/form" anlatımı tarihçe olarak kaldı.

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

// (12.10.2026'daki 'N kayıt' rozeti / VARSAYILAN_GORUNUR daraltması 02.12.2026'da kalktı: tüm kayıtlar kartta görünür, 'Daha Fazla Göster' yalnız ayrıntıyı açar.)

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
// Adres HTML (11.12.2026, Abdullah isteği): açık adres + altında AYRI satırda, bölünmeden "İLÇE - İL".
// Fatura: ilçe-il müşterinin konumu; teslimat: adresin sonundaki "İlçe - İl" ayrılıp aynı biçimde basılır.
function adresHtml(kayit, tip){
  var adres = kayit.adres || "";
  if(!adres || typeof CustomerData === "undefined" || !CustomerData.adresParcala) return escapeText(adres);
  var p = CustomerData.adresParcala(adres, musteriVerisi || {}, tip);
  if(!p.konum) return escapeText(adres);
  return escapeText(p.acik) + "<b class='ckp-ilce-il'>" + escapeText(p.konum) + "</b>";
}
function faturaAdresHtml(kayit){ return adresHtml(kayit, "fatura"); }
function kayitAltMetin(tip, kayit, konumEkle){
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
  // 10.12.2026 (Abdullah isteği — 2. tur): çoklu müşteri listelerinde ilçe-il isim altında; müşteri SEÇİLDİKTEN
  // sonra (Cari Kart, işlem tablosu) ilçe-il fatura açık adresinin sonunda, isim altında tekrar yazılmaz.
  if(tip !== "fatura" || !musteriVerisi || !adres) return adres;
  var sehir = (typeof CustomerData !== "undefined" && CustomerData.konumMetni) ? CustomerData.konumMetni(musteriVerisi, " - ") : (musteriVerisi.sehir || "");
  if(!sehir || (typeof CustomerData !== "undefined" && CustomerData.adresKonumIceriyor && CustomerData.adresKonumIceriyor(adres, musteriVerisi))) return adres;
  return adres + ", " + sehir;
}

// İŞLEM İÇİN SEÇİM (WG.090926.196): birden fazla fatura adresi/teslimat
// adresi/yetkili kişi varsa, hangisinin bu işlemde (sipariş/teklif/vb.)
// kullanılacağını burada işaretleyebilirsin. Tek kayıt varsa seçim
// göstermeye gerek yok, o zaten kullanılacak. "İşleme Devam Et"e
// basınca seçim localStorage'a yazılır; cart.html ve send.html bunu
// okuyup varsayılan ilk kayıt yerine SENİN işaretlediğini kullanır.
// ÇOKLU YETKİLİ KURALI (aynen korunur): yetkili birden fazla seçilebilir (en az 1 kişi kalır; ilk seçilen "Ana Yetkili"),
// fatura adresi tek seçilir, teslimat İSTEĞE BAĞLIDIR (seçiliye tekrar dokunmak kaldırır → -1).
var secimler = {fatura:0, teslimat:0, yetkili:[0]};

// 12.11.2026 (Abdullah'ın bildirdiği hata — "tik koymadığım kişinin adı mailde çıkıyor"): Cari Kart seçim modunda açılınca
// eskiden hep ilk kayıtla başlıyor ve "Bu Seçimlerle Devam Et" / Gönder'e dönüş, İşlem Yap penceresinde yapılan seçimi
// sessizce ilkini kullanarak EZİYORDU. Artık aynı müşteri için kayıtlı seçim varsa ondan başlanır (02.12.2026: çoklu yetkili
// dahil; seçilen kişiler önce ADLARINA göre bulunur, bulunamazsa sıra numarasına bakılır).
var secimTohum = null;
function secimiTohumla(m){
  if(secimTohum !== null || !m) return;
  secimTohum = {};
  try{
    var k = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim") || "{}");
    if(!k || !m.id || k.musteriId !== m.id) return;
    secimTohum = k;
    if(Number.isInteger(k.fatura) && k.fatura >= 0) secimler.fatura = k.fatura;
    if(Number.isInteger(k.teslimat) && k.teslimat >= -1) secimler.teslimat = k.teslimat;
    var kisiler = m.iletisimler || [], sec = [];
    if(Array.isArray(k.yetkiliIsimleri) && k.yetkiliIsimleri.length){
      k.yetkiliIsimleri.forEach(function(ad){
        var ix = kisiler.findIndex(function(x){ return x && x.isim === ad; });
        if(ix >= 0 && sec.indexOf(ix) < 0) sec.push(ix);
      });
    }
    if(!sec.length){
      var idx = Array.isArray(k.yetkililer) && k.yetkililer.length ? k.yetkililer : (Number.isInteger(k.yetkili) ? [k.yetkili] : []);
      idx.forEach(function(ix){ if(Number.isInteger(ix) && ix >= 0 && ix < kisiler.length && sec.indexOf(ix) < 0) sec.push(ix); });
    }
    if(sec.length) secimler.yetkili = sec.sort(function(a, b){ return a - b; });
  }catch(e){}
}
function secimKayitNesnesi(){
  var m = musteriVerisi;
  var ys = secimler.yetkili.slice().sort(function(a, b){ return a - b; });
  var o = {fatura: secimler.fatura, teslimat: secimler.teslimat, yetkili: ys[0], yetkililer: ys};
  if(m && m.id) o.musteriId = m.id;
  if(m && m.iletisimler) o.yetkiliIsimleri = ys.map(function(ix){ return (m.iletisimler[ix] && m.iletisimler[ix].isim) || ""; });
  // İşleme özel vade/fatura/kargo (İşlem Yap paneli) bu sayfadaki seçim yenilenince kaybolmasın (30.11.2026).
  try{
    var eskiSecim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim") || "{}");
    if(eskiSecim && m && m.id && eskiSecim.musteriId === m.id){
      ["vadeOzel","faturaOzel","kargoOzel"].forEach(function(a){ if(eskiSecim[a]) o[a] = eskiSecim[a]; });
    }
  }catch(e){}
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

// ============================================================================================================
// CARİ KART PENCERESİ (02.12.2026, Abdullah'ın fotoğraflı tasarımı)
// Ana Sayfa menüsüyle aynı ölçüde (kenardan kenara, 452 px) tek pencere: lacivert başlık + kaydırılan gövde
//   müşteri kartı (M-kodu · ad · konum) · VADE/FATURA/KARGO kutuları (salt okunur) · Fatura · Teslimat · Yetkili · Not.
// İŞLEM SEÇ yok. Düzenleme (silme/değiştirme dahil) BİM panelinde; "+ Ekle" ve kalem tuşları BİM'i ilgili sekmede açar.
// Seçim kuralları: yukarıdaki secimler açıklaması. Kısıtlar aynen: İşlem Yap akışında (salt) hiçbir şey düzenlenmez,
// sepet/gönderden açıldıysa yalnız Not düzenlenir — o modlarda Ekle/kalem tuşları görünmez, Seç tuşları çalışır.
// ============================================================================================================
var CK_LIMIT = {fatura:3, teslimat:3};            // cari-panel.js LIMIT ile aynı
var ckDurum = {kapali:{fatura:false, teslimat:false, yetkili:false}, detay:{fatura:false, teslimat:false, yetkili:false}};
function ckIk(ad){ return (typeof IkonSvg !== "undefined") ? IkonSvg.svg(ad) : ""; }
function ckDuzenlenebilirMi(){ return !akistanGeldiMi && !sepettenAcildiMi; }
function ckNotDuzenlenebilirMi(){ return !akistanGeldiMi; }


// Müşteri kartı + VADE/FATURA/KARGO kutuları
function ckUstCiz(m){
  var el = document.getElementById("ckUst");
  if(!el || !m) return;
  var d = (typeof MusteriPencere !== "undefined") ? MusteriPencere.kosulDegerleri(m) : {vade:"—", fatura:"—", kargo:"—"};
  function kutu(sinif, ik, et, de){
    return "<div class='ckp-kt ckp-kt--" + sinif + "'><span class='ckp-kt-ik'>" + ckIk(ik) + "</span><span class='ckp-kt-ayrac'></span>"
      + "<span class='ckp-kt-metin'><span class='ckp-kt-et'>" + et + "</span><span class='ckp-kt-de" + (String(de).length > 8 ? " ckp-kt-de--uzun" : "") + "'>" + escapeText(de) + "</span></span></div>";
  }
  el.innerHTML =
      (typeof MusteriSeridi !== "undefined" ? MusteriSeridi.kart(m, {tikla: ckDuzenlenebilirMi(), konumGizle: kayitlariGetir(m, "fatura").length > 0}) : "")
    // 28.12.2026 (Abdullah): BÖLGE cari isim kartının hemen altında; ayrı ENGOMO-ABAS KODU paneli kaldırıldı — kod artık
    // isim kartının üst satırında ("Engomo Abas kodu …", musteri-serit.js). ckEakHtml yalnız eski çağrılar için duruyor.
    + ckBolgeHtml(m)
    + "<div class='ckp-kosul'>" + kutu("vade", "vade", "VADE", d.vade) + kutu("fatura", "fatura", "FATURA", d.fatura) + kutu("kargo", "kargo", "KARGO", d.kargo) + "</div>";
}
// BÖLGE (27.12.2026, Abdullah — ziyaret takibi, ilk taslak): Ayarlar › Bölgeler listesinden seçilir (yazılmaz).
// Düzenlenebilir modda satıra dokununca ortak Bölge Seç penceresi açılır; müşterinin adresine uyan bölge önerilir.
function ckBolgeHtml(m){
  if(typeof BolgeData === "undefined") return "";
  var g = m;
  try{ if(m && m.id && CustomerData.musteriIdIleBul) g = CustomerData.musteriIdIleBul(m.id) || m; }catch(e){}
  var b = String((g && g.bolge) || "").trim();
  var duz = ckDuzenlenebilirMi();
  if(!b && !duz) return "";
  var ic = "<span class='ck-bolge-et'>📍 BÖLGE</span><span class='ck-bolge-de" + (b ? "" : " ck-bolge-de--bos") + "'>" + escapeText(b || "Seçilmedi — dokunup seçin") + "</span>"
    + (b && !BolgeData.listedeMi(b) && BolgeData.liste().length ? "<span class='ck-bolge-uy'>listede yok</span>" : "")
    + (duz ? "<span class='ck-bolge-ok'>›</span>" : "");
  return duz ? "<button type='button' class='ck-bolge' data-ck-bolge='1'>" + ic + "</button>" : "<div class='ck-bolge'>" + ic + "</div>";
}
function ckBolgeSec(){
  var m = musteriVerisi;
  if(!m || typeof BolgeSec === "undefined") return;
  var g = m;
  try{ if(m.id && CustomerData.musteriIdIleBul) g = CustomerData.musteriIdIleBul(m.id) || m; }catch(e){}
  BolgeSec.ac({baslik: "Bölge Seç", alt: g.ad || "", secili: g.bolge ? [g.bolge] : [], musteri: g, tamam: function(ad){
    if((ad || "") === (g.bolge || "")) return;
    CustomerData.musteriGuncelle(g.ad, {bolge: ad || ""}, function(ok, e){
      if(ok === false) alert("Bölge kaydedilemedi: " + ((e && e.message) || ""));
    }, g.id);
  }});
}
// ENGOMO-ABAS KODU (10.12.2026, Abdullah'ın isteği): müşteriye daha önce girilmişse Cari Kart'ta açıkça görünür (salt okunur).
// Kod yalnız Gönder / Mail önizlemesindeki panelden girilir/değiştirilir (bkz. send-render.js mailEngomuPaneliHtml).
function ckEakHtml(m){
  var kod = "";
  try{
    var g = (m && m.id && typeof CustomerData !== "undefined" && CustomerData.musteriIdIleBul) ? CustomerData.musteriIdIleBul(m.id) : null;
    kod = String(((g || m) || {}).engomuKod || "").trim();
  }catch(e){ kod = String((m && m.engomuKod) || "").trim(); }
  if(!kod) return "";
  return "<div class='ckp-eak'><span class='ckp-eak-et'>ENGOMO-ABAS KODU</span><span class='ckp-eak-de'>" + escapeText(kod) + "</span></div>";
}

// Başlıktaki kalem: BİM'de ilgili sekmeyi açar (düzenle / sil / ekle orada). Akıştan ya da sepetten gelince görünmez.
// 24.12.2026 (Abdullah onayı): panellerdeki kalem tuşları kaldırıldı — tüm düzenlemeler yalnız üstteki Bilgi tuşundan.
function ckKalemDugmesi(tip){
  return false && ckDuzenlenebilirMi() ? "<button type='button' class='ckp-ikbtn' data-ck='duzenle' data-tip='" + tip + "' aria-label='Düzenle'>" + ckIk("kalem") + "</button>" : "";
}
function ckKartIskelet(tip, ik, baslik, rozet, govde, alt, ekDugme){
  var kapali = !!ckDurum.kapali[tip];
  var chev = (tip === "not") ? "" :
    // 24.12.2026 OK STANDARDI (ok-standardi.css .okk): kapalı = kırmızı aşağı ok, açık = dolu kırmızı kutu + beyaz yukarı ok.
    "<button type='button' class='okk" + (kapali ? "" : " okk--acik") + "' data-ck='kapat' data-tip='" + tip + "' aria-label='" + (kapali ? "Aç" : "Kapat") + "' aria-expanded='" + (kapali ? "false" : "true") + "'></button>";
  return "<section class='ckp-kart ckp-kart--" + tip + "'>"
    + "<div class='ckp-bas'><span class='ckp-bas-ik'>" + ckIk(ik) + "</span><span class='ckp-bas-ad'>" + baslik + "</span>"
    // 24.12.2026 (Abdullah onayı): "Toplam N" büyük etiket yerine başlığın hemen yanında zeminsiz küçük yazı.
    + (rozet ? "<span class='ckp-top-sade'>— " + rozet + "</span>" : "") + (ekDugme || "") + chev + "</div>"
    + (kapali ? "" : "<div class='ckp-govde-ic'>" + govde + "</div>" + (alt || "")) + "</section>";
}
function ckAltSira(tip, n, ekleMetni, dahaSayi, dahaAcik){
  // TEK GİRİŞ (11.12.2026, Abdullah isteği): kartın altındaki "+ … EKLE" satırı kaldırıldı — yeni kayıt, düzenleme ve
  // silme yalnız başlıktaki kalem tuşuyla açılan panelden yapılır (iki ayrı giriş yolu olmasın).
  var ekleVar = false;
  var dahaVar = dahaSayi > 0 || dahaAcik;
  if(!ekleVar && !dahaVar) return "";
  var ekle = ekleVar
    ? "<button type='button' class='ckp-ekle' data-ck='ekle' data-tip='" + tip + "'><span class='ckp-ekle-ik'>" + ckIk("arti") + "</span>" + ekleMetni + "</button>" : "<span></span>";
  var daha = dahaVar
    ? "<button type='button' class='ckp-daha' data-ck='daha' data-tip='" + tip + "'>" + (dahaAcik ? "Daha Az Göster" : "Daha Fazla Göster (" + dahaSayi + ")") + "<span class='okk okk--k" + (dahaAcik ? " okk--acik" : "") + "' aria-hidden='true'></span></button>" : "";
  return "<div class='ckp-alt-sira'>" + ekle + daha + "</div>";
}
// Satır listesi: ilk CK_GORUNUR satır + seçili olanlar her zaman görünür; kalanı "Daha Fazla Göster (N)" ile açılır
var CK_GORUNUR = 3;
function ckSatirlar(tip, liste, seciliMi){
  var acik = !!ckDurum.detay[tip], gizli = 0, html = "";
  liste.forEach(function(k, i){
    var sec = seciliMi(i);
    if(!acik && i >= CK_GORUNUR && !sec){ gizli++; return; }
    html += ckSatirHtml(tip, k, i, sec, "");
  });
  return {html:html, gizli:gizli, acik:acik && liste.length > CK_GORUNUR};
}
function ckBos(metin){ return "<div class='ckp-bos'>" + metin + "</div>"; }

function ckIletisimHtml(tel, eposta){
  var p = [];
  if(tel) p.push("<span class='ckp-il'><span class='ckp-il-ik'>" + ckIk("telefon") + "</span>" + escapeText(tel) + "</span>");
  if(eposta) p.push("<span class='ckp-il'><span class='ckp-il-ik'>" + ckIk("mail") + "</span><span class='ckp-eposta'><span>" + escapeText(eposta).replace("@", "</span><wbr><span>@") + "</span></span></span>");
  return p.length ? "<div class='ckp-iletisim'>" + p.join("<span class='ckp-il-ayrac'>|</span>") + "</div>" : "";
}

function ckFaturaHtml(m){
  var liste = kayitlariGetir(m, "fatura");
  if(secimler.fatura >= liste.length) secimler.fatura = 0;
  var detay = ckDurum.detay.fatura ? " ckp-detay" : "";
  var govde, sr = {gizli:0, acik:false};
  if(!liste.length) govde = ckBos("Henüz fatura adresi eklenmemiş.");
  else if(liste.length === 1) govde = "<div class='ckp-adres" + detay + "' data-ck='daha' data-tip='fatura'>" + faturaAdresHtml(liste[0]) + "</div>";
  else { sr = ckSatirlar("fatura", liste, function(i){ return secimler.fatura === i; }); govde = sr.html; }
  var ek = "";
  var tel = (m.telefon || "").trim(), ep = (m.eposta || "").trim();
  if(tel || ep) ek = "<div class='ckp-firma-il'>" + ckIletisimHtml(tel, ep) + "</div>";
  // 12.12.2026 (Abdullah isteği): Cari Kart fatura adresindeki kopyala tuşu da kaldırıldı (adres kutularında kopyala yok).
  var alt = ckAltSira("fatura", liste.length, "Fatura Adresi Ekle", sr.gizli, sr.acik);
  return ckKartIskelet("fatura", "dosya", "FATURA<span class='ckp-bas-ek'> ADRESİ</span>", liste.length > 1 ? "Toplam " + liste.length + " adres" : "", govde + ek, alt, ckKalemDugmesi("fatura"));
}

function ckSatirHtml(tip, k, i, seciliMi, detay){
  // 24.12.2026 (Abdullah onayı): numara yerine satır başında seçim kutusu; dokununca dolar (seçili). "Seç / Aktif / Ana Yetkili" kaldırıldı.
  var no = "<span class='ckp-kutu" + (seciliMi ? " ckp-kutu--on" : "") + "' role='checkbox' aria-checked='" + (seciliMi ? "true" : "false") + "'></span>";
  var ik = "<span class='ckp-satir-ik" + (tip === "teslimat" ? " ckp-satir-ik--kirmizi" : "") + "'>" + ckIk(tip === "yetkili" ? "kisi" : "pin") + "</span>";
  var metin, sag;
  if(tip === "yetkili"){
    metin = "<div class='ckp-baslik'>" + escapeText(k.isim || "(isimsiz)") + (k.gorev ? " <span class='ckp-gorev'>(" + escapeText(k.gorev) + ")</span>" : "") + "</div>"
      + ckIletisimHtml((k.telefon || "").trim(), (k.eposta || "").trim());
    var sira = secimler.yetkili.slice().sort(function(a, b){ return a - b; }).indexOf(i);
    sag = seciliMi ? "<span class='ckp-aktif" + (sira === 0 ? "" : " ckp-aktif--hafif") + "'>" + (sira === 0 ? "Ana Yetkili" : "Seçili ✓") + "</span>" : "<span class='ckp-btn'>Seç</span>";
  }else{
    var bas = kayitBaslik(tip, k);
    metin = "<div class='ckp-baslik'>" + escapeText(bas) + "</div><div class='ckp-alt'>" + adresHtml(k, tip) + "</div>";
    sag = seciliMi ? "<span class='ckp-aktif'>Aktif</span>" : "<span class='ckp-btn'>Seç</span>";
  }
  return "<div class='ckp-satir" + detay + (seciliMi ? " ckp-satir--secili" : "") + "' data-ck='sec' data-tip='" + tip + "' data-i='" + i + "'>"
    + no + ik + "<div class='ckp-metin'>" + metin + "</div></div>";
}

function ckListeKart(tip, m){
  var liste = kayitlariGetir(m, tip);
  var ad = tip === "teslimat" ? "TESLİMAT<span class='ckp-bas-ek'> ADRESİ</span>" : "YETKİLİ<span class='ckp-bas-ek'> BİLGİSİ</span>";
  var tekil = tip === "teslimat" ? "Adres" : "Yetkili";
  if(tip === "teslimat" && secimler.teslimat >= liste.length) secimler.teslimat = 0;
  if(tip === "yetkili"){
    secimler.yetkili = secimler.yetkili.filter(function(ix){ return ix < liste.length; });
    if(liste.length && !secimler.yetkili.length) secimler.yetkili = [0];
  }
  var sr = ckSatirlar(tip, liste, function(i){ return tip === "teslimat" ? secimler.teslimat === i : secimler.yetkili.indexOf(i) >= 0; });
  var govde = liste.length ? sr.html
    : ckBos("Henüz " + TIP_META[tip].tekil + " eklenmemiş.");
  return ckKartIskelet(tip, tip === "teslimat" ? "kargo" : "kisi", ad, liste.length > 1 ? "Toplam " + liste.length + " " + tekil.toLocaleLowerCase("tr-TR") : "", govde,
    ckAltSira(tip, liste.length, tip === "teslimat" ? "Teslimat Adresi Ekle" : "Yetkili Ekle", sr.gizli, sr.acik), ckKalemDugmesi(tip));
}

function ckNotHtml(m){
  var liste = kayitlariGetir(m, "not");
  var kalem = false && ckNotDuzenlenebilirMi()   // 24.12.2026: Not kalemi de kaldırıldı (Bilgi tuşu)
    ? "<button type='button' class='ckp-ikbtn' data-ck='not' aria-label='Notu düzenle'>" + ckIk("kalem") + "</button>" : "";
  var govde = liste.length
    ? liste.map(function(k){
        return "<div class='ckp-not'>" + (k.baslik ? "<div class='ckp-baslik'>" + escapeText(k.baslik) + "</div>" : "") + "<div class='ckp-not-metin'>" + escapeText(kayitAltMetin("not", k)) + "</div></div>";
      }).join("")
    : "<div class='ckp-not ckp-not--bos'>Henüz not eklenmemiş.</div>";
  return ckKartIskelet("not", "not", "NOT", "", govde, "", kalem);
}

function anaSayfayiRenderEt(){
  var m = musteriVerisi, el = document.getElementById("ckKartAlani");
  if(!m || !el) return;
  secimiTohumla(m);
  var ust = ckPencere && ckPencere.govde ? ckPencere.govde.scrollTop : 0;
  el.innerHTML = ckFaturaHtml(m) + ckListeKart("teslimat", m) + ckListeKart("yetkili", m) + ckNotHtml(m);
  if(ckPencere && ckPencere.govde) ckPencere.govde.scrollTop = ust;
}

function ckKopyala(){
  var m = musteriVerisi; if(!m) return;
  var liste = kayitlariGetir(m, "fatura"); if(!liste.length) return;
  var metin = kayitAltMetin("fatura", liste[Math.min(secimler.fatura, liste.length - 1)], true);
  function bitti(){ toastGoster("Adres kopyalandı"); }
  try{
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(metin).then(bitti, function(){ ckKopyalaYedek(metin, bitti); }); return; }
  }catch(e){}
  ckKopyalaYedek(metin, bitti);
}
function ckKopyalaYedek(metin, bitti){
  try{
    var ta = document.createElement("textarea"); ta.value = metin; ta.style.cssText = "position:fixed;left:-9999px;top:0;";
    document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); bitti();
  }catch(e){ toastGoster("Kopyalanamadı"); }
}

function ckKartAlaniOlaylari(el){
  el.addEventListener("click", function(ev){
    var t = ev.target.closest ? ev.target.closest("[data-ck]") : null;
    if(!t || !el.contains(t)) return;
    var eylem = t.getAttribute("data-ck"), tip = t.getAttribute("data-tip");
    var i = parseInt(t.getAttribute("data-i"), 10);
    if(eylem === "sec"){
      if(tip === "fatura") secimler.fatura = i;
      else if(tip === "teslimat") secimler.teslimat = (secimler.teslimat === i) ? -1 : i;     // teslimat isteğe bağlı
      else if(tip === "yetkili"){
        var q = secimler.yetkili.indexOf(i);
        if(q >= 0){ if(secimler.yetkili.length > 1) secimler.yetkili.splice(q, 1); }          // en az 1 kişi kalır
        else{ secimler.yetkili.push(i); secimler.yetkili.sort(function(a, b){ return a - b; }); }
      }
      anaSayfayiRenderEt();
    }else if(eylem === "kapat"){ ckDurum.kapali[tip] = !ckDurum.kapali[tip]; anaSayfayiRenderEt(); }
    else if(eylem === "daha"){ ckDurum.detay[tip] = !ckDurum.detay[tip]; anaSayfayiRenderEt(); }
    else if(eylem === "kopyala"){ ckKopyala(); }
    else if(eylem === "ekle"){ cariPaneliAc(tip, {eylem:"ekle", index:null}); }
    else if(eylem === "not"){ cariPaneliAc("not"); }
    else if(eylem === "duzenle"){ cariPaneliAc(tip); }
  });
}

// Pencere kabuğu (musteri-pencere.js): başlık "Cari Kart" + ✕ (= üst bardaki Kapat). Gövde kaydırılır.
var ckPencere = null;
function ckPencereKur(m){
  if(ckPencere || typeof MusteriPencere === "undefined") return;
  var kok = document.getElementById("ckPencereKok");
  if(!kok) return;
  var k = MusteriPencere.kabuk({
    baslik: "Cari Kart", ikon: "cari", musteri: m, sayfa: true, seritSiz: true,
    x: function(){ var b = document.getElementById("btnUstKapat"); if(b && !b.disabled) b.click(); }
  });
  k.govde.classList.add("ckp-govde");
  k.govde.innerHTML = "<div id='ckUst'></div><div id='ckKartAlani' class='ckp-d2'></div>";
  kok.appendChild(k.win);
  ckPencere = k;
  ckKartAlaniOlaylari(document.getElementById("ckKartAlani"));
  // Şerit dokununca BİM'de Cari sekmesi (ad / ilçe-il / vade-fatura-kargo düzenlenir) — yalnız düzenlenebilir modda
  var ckUstEl = document.getElementById("ckUst");
  if(ckUstEl) ckUstEl.addEventListener("click", function(ev){
    if(ev.target.closest && ev.target.closest("[data-ck-bolge]")){ ckBolgeSec(); return; }
    if(ev.target.closest && ev.target.closest("[data-ms-tikla]")) cariPaneliAc("cari");
  });
}
function ckSeritYaz(m){
  ckPencereKur(m);
  ckUstCiz(m);
}

function alanlariDoldur(musteri){
  musteriVerisi = musteri;
  ckDurum.detay = {fatura:false, teslimat:false, yetkili:false};
  ckSeritYaz(musteri);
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


// DÜZENLEME ARTIK BURADA YAPILMIYOR (01.12.2026, Abdullah onayı): bu sayfa yalnız görüntüler. Cari, Fatura Adresi,
// Teslimat Adresi, Yetkili ve Not düzenlemeleri üst bardaki BİM tuşundan açılan sekmeli panelde (cari-panel.js);
// eski alttan açılan form/seçici/silme pencereleri kaldırıldı.

// BİLGİ MENÜSÜ (08.12.2026, Abdullah onayı "B"): Bilgi tuşunun hemen altında (12px boşluk) iki seçenek.
var bilgiMenuEl = null;
function bilgiMenuKapat(){
  if(!bilgiMenuEl) return false;
  try{ bilgiMenuEl.remove(); }catch(e){}
  bilgiMenuEl = null;
  var b = document.getElementById("btnCariBilgiMenu");
  if(b && !(typeof CariPanel !== "undefined" && CariPanel.acikMi())) b.classList.remove("ub-bilgi-secili");
  return true;
}
function bilgiMenuAc(btn){
  bilgiMenuKapat();
  var r = btn.getBoundingClientRect();
  var d = document.createElement("div");
  d.id = "ckBilgiMenu";
  d.style.cssText = "position:fixed;left:0;right:0;bottom:0;top:" + Math.round(r.bottom) + "px;z-index:9000;background:rgba(10,25,50,.5);";
  var tus = function(k, ik, ad, alt, renk, zemin, cizgi){
    return "<button type='button' data-k='" + k + "' style='display:flex;align-items:center;gap:10px;width:100%;min-height:54px;padding:6px 12px;border-radius:11px;border:1.5px solid " + cizgi + ";background:" + zemin + ";color:" + renk + ";font-family:inherit;font-weight:900;font-size:15px;text-align:left;cursor:pointer;touch-action:manipulation'>"
      + "<span style='font-size:20px;line-height:1' aria-hidden='true'>" + ik + "</span><span>" + ad + "<small style='display:block;font-size:11px;font-weight:700;opacity:.75;margin-top:1px'>" + alt + "</small></span></button>";
  };
  d.innerHTML = "<div role='menu' style='position:absolute;top:12px;left:" + Math.round(r.left) + "px;width:" + Math.round(Math.max(r.width, 230)) + "px;max-width:calc(100% - " + Math.round(r.left) + "px - 8px);box-sizing:border-box;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:8px;display:flex;flex-direction:column;gap:7px'>"
    + tus("duzenle", "✏️", "Cari Düzenle", "cari, adres, yetkili, not", "#073B70", "#f3f8ff", "#a9c6f2")
    + tus("sil", "🗑️", "Müşteriyi Sil", "yalnız yönetici · onay sorulur", "#c8202a", "#fff5f5", "#e6a0a5")
    + "</div>";
  d.addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("button[data-k]") : null;
    var k = b ? b.getAttribute("data-k") : null;
    bilgiMenuKapat();
    if(k === "duzenle") cariPaneliAc("cari");
    else if(k === "sil") cariPaneliAc("cari", null, true);
  });
  document.body.appendChild(d);
  bilgiMenuEl = d;
  btn.classList.add("ub-bilgi-secili");
}

// BİM paneli (cari-panel.js). İşlem akışındaki eski kısıtlar aynen korunur: "İşlem Yap" akışında hiçbir şey
// düzenlenmez ("salt"); sepet/gönder'den açıldıysa yalnız Not düzenlenir ("notSadece").
function cariPaneliAc(sekme, form, musteriSil){
  if(typeof CariPanel === "undefined" || !musteriVerisi) return;
  var kisit = akistanGeldiMi ? "salt" : (sepettenAcildiMi ? "notSadece" : null);
  var btn = document.getElementById("btnCariBilgiMenu");
  CariPanel.ac({
    musteri: musteriVerisi, sekme: sekme || "cari", form: form || null, kisit: kisit, musteriSil: !!musteriSil,
    onDegisti: function(m){
      if(!m) return;
      musteriVerisi = m; seciliMusteriAdi = m.ad;
      ckSeritYaz(m);
      anaSayfayiRenderEt();
    },
    onKapat: function(){ if(btn) btn.classList.remove("ub-bilgi-secili"); },
    // 05.12.2026: müşteri silindi → kart artık yok; müşteri listesine dön (replace: Geri ile silinen karta dönülmez).
    onSilindi: function(){
      try{ localStorage.removeItem("weiconv2_islem_yap_akisi"); }catch(e){}
      setTimeout(function(){ window.location.replace("customer.html"); }, 900);
    }
  });
  if(btn) btn.classList.add("ub-bilgi-secili");
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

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
  // BELGE ÖNİZLEME "DÜZENLE" HAPI (09.11.2026, Abdullah isteği): Belge Önizleme'deki müşteri şeridindeki DÜZENLE tuşu bu
  // bayrağı bırakıp buraya gelir — Cari paneli (Cari sekmesi) hemen açılır. Bayrak her halükarda silinir; İşlem Yap
  // akışında (düzenleme kısıtlı) panel açılmaz.
  var bimBtn = document.getElementById("btnCariBilgiMenu");
  try{
    if(localStorage.getItem("weiconv2_cari_duzenle_ac") === "1"){
      localStorage.removeItem("weiconv2_cari_duzenle_ac");
      if(!akistanGeldiMi && !sepettenAcildiMi) cariPaneliAc("cari");
    }
  }catch(e){}

  // BİM TUŞU (01.12.2026, Abdullah onayı): üst barın altında sekmeli Cari paneli açar/kapatır (Cari · Fatura Adresi ·
  // Teslimat · Yetkili · Not). Dışına dokunmak kapatır. "İşlem Ayrıntı" artık panelin Cari sekmesinde.
  // 08.12.2026 (Abdullah onayı, "B"): yönetici hesabında (ve düzenleme serbestken) Bilgi önce küçük bir menü açar:
  // ✏️ Cari Düzenle · 🗑️ Müşteriyi Sil. Diğer hesaplarda tek seçenek olduğundan panel doğrudan açılır.
  if(bimBtn){
    bimBtn.onclick = function(){
      if(bilgiMenuKapat()) return;
      if(typeof CariPanel !== "undefined" && CariPanel.acikMi()){ CariPanel.kapat(); return; }
      var silebilir = !akistanGeldiMi && !sepettenAcildiMi && typeof CariPanel !== "undefined" && CariPanel.yoneticiMi && CariPanel.yoneticiMi();
      if(silebilir) bilgiMenuAc(bimBtn); else cariPaneliAc("cari");
    };
  }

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
      // 09.12.2026 (Abdullah onayı — "işlem türü Önizleme'de"): tam ekran tür ızgarası artık açılmaz; açık belge
      // varsa uyarı, yoksa doğrudan Sepet (tür Sepet'te ÖNİZLEME'de seçilir).
      try{ document.getElementById("btnAcikBelgeYeniSiparis").textContent = "Hayır, yeni bir işlem oluşturuyorum"; }catch(e){}
      islemeDevamBtn.onclick = function(){
        if(typeof ReportsData !== "undefined" && musteriVerisi){
          var acikBelge0 = ReportsData.musterininAcikBelgesi(musteriVerisi.ad);
          if(acikBelge0){ acikBelgeUyariGoster(acikBelge0); return; }
        }
        siparisAkisinaDevamEt(null);
      };
    }
    document.getElementById("btnTipSecimVazgec").onclick = function(){ document.getElementById("tipSecimOverlay").hidden = true; };
    document.getElementById("tipSecimOverlay").querySelectorAll(".tip-btn").forEach(function(btn2){
      btn2.onclick = function(){ tipSeciminiDogrula(this.getAttribute("data-tip")); };
    });
    document.getElementById("btnAcikBelgeYeniSiparis").onclick = function(){
      document.getElementById("acikBelgeUyariOverlay").hidden = true;
      siparisAkisinaDevamEt(tipOncedenSecildiMi ? "siparis" : null);
    };

    function siparisAkisinaDevamEt(secilenTip){
      if(secilenTip) localStorage.setItem("weiconv2_onceden_secilen_tip", secilenTip);
      else localStorage.removeItem("weiconv2_onceden_secilen_tip");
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
        (acikBelge.kod||"") + " · " + (acikBelge.tarih||"") + " · " + fmt(acikBelge.tutar) + (" " + PB_FY());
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
  // işi artık üst bardaki ✕ (btnUstKapat) yapıyor.
  // 05.12.2026 (kod temizliği): eski "Kapat hedefi" hesabı (cariKapatHedef /
  // dönüş rotası) 11.11.2026'dan beri hiçbir yerde kullanılmıyordu — kaldırıldı.
  var cariKapatBtnEl = document.getElementById("btnUstKapat");
  if(cariKapatBtnEl){
    cariKapatBtnEl.disabled = false;
    // GERİ / KAPAT (11.11.2026): ortak Nav yönetiyor (ust-bar-davranis.js) — açık Ekle/Düzenle formu
    // gibi katmanlar önce kapanır; katman yoksa Geri = yolda bir önceki sayfa, Kapat = Ana Sayfa.
    // Sayfadan çıkarken akış bayrakları eskisi gibi temizlenir.
    if(window.Nav){
      Nav.kapaticiEkle(function(){
        if(bilgiMenuKapat()) return true;
        if(typeof CariPanel !== "undefined" && CariPanel.acikMi()){ CariPanel.kapat(); return true; }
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
  if(typeof BolgeData !== "undefined") BolgeData.degisince(function(){ if(musteriVerisi) ckUstCiz(musteriVerisi); });
  CustomerData.listeDegistiginde(function(){
    var taze = (musteriVerisi && musteriVerisi.id)
      ? CustomerData.musteriIdIleBul(musteriVerisi.id)
      : CustomerData.musteriBul(seciliMusteriAdi);
    if(!taze) return;
    musteriVerisi = taze;
    seciliMusteriAdi = taze.ad;
    ckSeritYaz(taze);
    anaSayfayiRenderEt();
  });
});
