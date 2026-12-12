/*
  send-render.js — TKP.12.12.26-20:14.1850
  GÜNCELLEME (04.11.2026, Abdullah onayı): İletişim artık Gönder tuşunun altında açılan
  tek sıra liste (iletisimPaneliKonumla/iletisimAcilirAc/Kapat, altKutuKonumla).
  27.10.2026 PERFORMANS KAZANIMI: html2canvas artık sayfa açılışında değil,
  görsel oluşturma/kopyalama özelliklerinden biri GERÇEKTEN kullanıldığında
  ilk kez indiriliyor (bkz. html2canvasYukle()). Davranış/çıktı değişmedi.
  ==============
  GÜNCELLEME (26.10.2026, Abdullah onayı — mockup üzerinden: "Okey tamam
  süper onaylıyorum kodlayalım"): hem WhatsApp hem Mail'e giden görselde
  (ve Gönder ekranının canlı önizlemesinde) tür/tarih paneli (SİPARİŞ/
  F.TEKLİFİ/... + tarih) artık EN ÜSTTE değil — müşteri bilgisi bloğunun
  HEMEN ALTINA, ürün tablosunun HEMEN ÜSTÜNE taşındı. Aralarındaki boşluk
  DEĞİŞMEDİ (.belge-kart{margin-bottom:1mm} / .belge-kart-ayrac — zaten
  1mm'di). Bkz. tamOnizlemeHtmlOlustur() ve belgeGorselHtmlOlustur().
  ==============
  ARTIK SADECE gönderme paneli — kaydetme işi cart.html'e taşındı. Sayfa
  açılışında "weiconv2_son_kaydedilen_belge" localStorage anahtarını okur
  (cart.html'in az önce yazdığı kayıt bağlamı); bu yoksa cart.html'e geri
  yönlendirir. "Formu Görüntüle" ile tam önizleme + "Geri" ile Sepet'e
  dönüp düzeltme imkânı sunar (aynı gün+müşteri+ürün seti eşleştiğinde
  SendData.kaydet zaten revize eder, yeni kayıt açmaz).
  26.10.2026 (Abdullah onayı): "?ac=iletisim" ile açılınca İletişim sheet'i
  (Mail/WhatsApp/Tablo/PDF) otomatik açılır — cart.html'deki tek tuş
  "📨 Önizleme İletişim" artık buraya böyle geliyor. Mail seçimi de
  WhatsApp'la simetrik hale getirildi: ikisi de önce kendi önizlemesini
  gösterir, altındaki "✓ Gönder" ile devam eder.
*/

// BİLGİ BALONU (07.10.2026, Abdullah'ın isteğiyle) — "Konu panoya
// kopyalandı" güvenlik ağı eskiden sessizce çalışıyordu, kullanıcı bunun
// farkında olmuyordu. Mail Gönder'e her basıldığında kısa süreliğine
// gösterilir (hataGoster ile AYNI konum/stil, sadece renk mavi/bilgi).
function bilgiGoster(mesaj){
  var kutu = document.createElement("div");
  kutu.textContent = "✓ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#0c5fb0;color:#fff;padding:10px;border-radius:8px;font-size:13px;z-index:99999;text-align:center;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 3000);
}


// 23.11.2026 — İşlemle birlikte arşivlenen özel mail notu.
var mailIslemNotu = "";
// Mail önizleme açıkken BİM ile girilen geçici not; kayıt/Firebase'e yazılmaz.
var mailOnizlemeBimNotu = null;
var mailOnizlemeBimModu = false;
function mailNotHtml(metin){
  var t = String(metin||"").trim();
  if(!t) return "";
  return "<div class='mail-not-giden' style=\"background:#fff8dc;border:1px solid #e7c34a;border-radius:12px;padding:10px 12px;margin:0 0 8px;color:#101820;font-family:Arial,sans-serif;font-size:15px;line-height:1.35;\"><span class='mail-not-giden-baslik' style=\"font-weight:800;color:#173a78;\">📝 NOT</span><span class='mail-not-giden-metin'>" + htmlEsc(t).replace(/\n/g,"<br>") + "</span></div>";
}
function mailNotPaneliniAc(){
  var preview=document.getElementById("mailOnizlemeOverlay"),tablo=document.getElementById("mailOnizlemeTablo");
  if(!preview||preview.hidden||!tablo)return;
  var old=document.getElementById("mailBimNotPopup");if(old){old.remove();return;}
  var bimBtn=document.querySelector(".ub-bar .ub-btn--bilgi");
  if(!bimBtn)return;
  var rect=bimBtn.getBoundingClientRect();
  var popup=document.createElement("div");popup.id="mailBimNotPopup";
  popup.style.cssText="position:fixed;z-index:100000;left:12px;right:12px;top:"+(Math.round(rect.bottom+8))+"px;margin:0;padding:12px;background:linear-gradient(180deg,#fffbe9 0%,#fff4cf 100%);border:2px solid #e7bd39;border-radius:15px;box-shadow:0 5px 18px rgba(0,0,0,.22);box-sizing:border-box;color:#142f59;font-family:Arial,sans-serif;";
  popup.innerHTML="<div style='display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;'><div style='font-weight:800;font-size:17px;color:#173a78;'>📝 NOT EKLE <span style='font-weight:500;font-size:14px;'>(Maile eklenecek not)</span></div><button type='button' id='mailBimNotPopupClose' aria-label='Kapat' style='border:0;background:transparent;color:#173a78;font-size:26px;font-weight:700;padding:0 5px;'>×</button></div><textarea id='mailBimNotPopupText' rows='3' placeholder='Maile eklenecek notu yazınız...' style='display:block;width:100%;min-height:76px;box-sizing:border-box;padding:10px;border:1.5px solid #9bb5d7;border-radius:11px;background:#fff;color:#17212c;font:16px Arial,sans-serif;resize:vertical;'></textarea><button type='button' id='mailBimNotMaileEkle' style='display:block;margin:9px 0 0 auto;min-width:160px;padding:12px 18px;border:0;border-radius:11px;background:linear-gradient(180deg,#2785ed 0%,#0d62c7 58%,#084a9b 100%);color:#fff;font-weight:800;font-size:16px;box-shadow:0 2px 4px rgba(0,0,0,.18);'>＋ Maile Ekle</button><div style='position:absolute;top:-11px;left:"+Math.max(16,Math.min(rect.left+rect.width/2-12,window.innerWidth-40))+"px;width:20px;height:20px;background:#fff8df;border-top:2px solid #e7bd39;border-left:2px solid #e7bd39;transform:rotate(45deg);'></div>";
  document.body.appendChild(popup);
  var ta=document.getElementById("mailBimNotPopupText");ta.value=mailOnizlemeBimNotu||"";
  document.getElementById("mailBimNotPopupClose").onclick=function(){popup.remove();};
  document.getElementById("mailBimNotMaileEkle").onclick=function(){
    var metin=ta.value.trim(),g=gonderBaglam;
    if(!g||!sonKaydedilenBelge||!sonKaydedilenBelge.kayit){hataGoster("İşlem kaydı bulunamadı; not arşive kaydedilemedi.");return;}
    var btn=this;btn.disabled=true;btn.textContent="Kaydediliyor...";
    SendData.alanlariGuncelle(g.tip,sonKaydedilenBelge.kayit.ts,{mailNot:metin||null},function(ok,err){
      btn.disabled=false;btn.textContent="＋ Maile Ekle";
      if(!ok){hataGoster("Not arşive kaydedilemedi: "+(err&&err.message||""));return;}
      mailOnizlemeBimNotu=metin;mailIslemNotu=metin;sonKaydedilenBelge.kayit.mailNot=metin||null;
      try{var b=JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge")||"null");if(b&&b.kayit){b.kayit.mailNot=metin||null;localStorage.setItem("weiconv2_son_kaydedilen_belge",JSON.stringify(b));}}catch(e){}
      if(tablo){tablo.innerHTML=tamOnizlemeHtmlOlustur(g.musteri,g.sepet,g.tip,g.kur,g.kdv,"mail",g.kod);kosulSatirlariniSigdir(tablo);}
      popup.remove();bilgiGoster(metin?"Not arşive kaydedildi ve mail tablosuna eklendi":"İşlem notu kaldırıldı");
    });
  };
}
function mailNotPaneliniKapat(){var o=document.getElementById("mailNotOverlay");if(o)o.hidden=true;}
function mailNotunuKaydet(){
  if(mailOnizlemeBimModu){
    var ta0=document.getElementById("mailNotMetni"),metin0=ta0?ta0.value.trim():"";
    var g0=gonderBaglam, kayit0=sonKaydedilenBelge&&sonKaydedilenBelge.kayit;
    if(!g0||!kayit0){hataGoster("İşlem kaydı bulunamadı; not arşive kaydedilemedi.");return;}
    var btn0=document.getElementById("mailNotKaydetBtn");if(btn0){btn0.disabled=true;btn0.textContent="Kaydediliyor...";}
    SendData.alanlariGuncelle(g0.tip,kayit0.ts,{mailNot:metin0||null},function(ok,err){
      if(btn0){btn0.disabled=false;btn0.textContent="Notu Kaydet";}
      if(!ok){hataGoster("İşlem notu kaydedilemedi: "+(err&&err.message||""));return;}
      mailOnizlemeBimNotu=metin0;mailIslemNotu=metin0;kayit0.mailNot=metin0||null;
      try{var b=JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge")||"null");if(b&&b.kayit){b.kayit.mailNot=metin0||null;localStorage.setItem("weiconv2_son_kaydedilen_belge",JSON.stringify(b));}}catch(e){}
      mailNotPaneliniKapat();var tablo0=document.getElementById("mailOnizlemeTablo");
      if(tablo0){tablo0.innerHTML=tamOnizlemeHtmlOlustur(g0.musteri,g0.sepet,g0.tip,g0.kur,g0.kdv,"mail",g0.kod);kosulSatirlariniSigdir(tablo0);}
      bilgiGoster(metin0?"Not arşive kaydedildi ve mail önizlemesine eklendi":"İşlem notu kaldırıldı");mailOnizlemeBimModu=false;
    });return;
  }
  if(!sonKaydedilenBelge||!sonKaydedilenBelge.kayit){hataGoster("İşlem kaydı bulunamadı.");return;}
  var ta=document.getElementById("mailNotMetni"), btn=document.getElementById("mailNotKaydetBtn");
  var metin=ta?ta.value.trim():""; if(btn){btn.disabled=true;btn.textContent="Kaydediliyor...";}
  SendData.alanlariGuncelle(gonderBaglam.tip,sonKaydedilenBelge.kayit.ts,{mailNot:metin||null},function(ok,err){
    if(btn){btn.disabled=false;btn.textContent="Notu Kaydet";}
    if(!ok){hataGoster("İşlem notu kaydedilemedi: "+(err&&err.message||""));return;}
    mailIslemNotu=metin; sonKaydedilenBelge.kayit.mailNot=metin||null;
    try{var b=JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge")||"null");if(b&&b.kayit){b.kayit.mailNot=metin||null;localStorage.setItem("weiconv2_son_kaydedilen_belge",JSON.stringify(b));}}catch(e){}
    mailNotPaneliniKapat(); bilgiGoster(metin?"İşlem notu kaydedildi":"İşlem notu kaldırıldı");
  });
}

// İŞLEM NOTU İŞLEME ÖZEL (10.12.2026, Abdullah: "bir sonraki işlemde bir önceki işlemin notu kalmamalı"):
// müşterinin Cari Kart'taki kalıcı notları işlem tablosunda (Gönder önizlemesi, Mail/WhatsApp görseli) gösterilmez;
// işleme ait not yalnız o kayda yazılan "📝 İşlem Notu" (mailNot) ile gösterilir ve her yeni işlem boş başlar.
function islemMusterisi(m){
  if(!m) return m;
  var k = {}; for(var a in m){ if(Object.prototype.hasOwnProperty.call(m, a)) k[a] = m[a]; }
  k.notlar = []; k.not = "";
  return k;
}
function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

var seciliAdresler = {};
var gonderBaglam = null;
var sonKaydedilenBelge = null;

function adresleriBelirle(musteri){
  seciliAdresler = {};
  // İŞLEM İÇİN SEÇİM (WG.090926.196): Cari Kart'ta işaretlenen fatura/
  // teslimat adresi indeksi varsa onu kullan; yoksa (kart üzerinden
  // gelinmediyse) ilk kayda düş — eski davranış.
  var secim = {};
  try{ secim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
  if(musteri.faturaAdresleri && musteri.faturaAdresleri.length){
    var fi = (secim.fatura!=null && musteri.faturaAdresleri[secim.fatura]) ? secim.fatura : 0;
    seciliAdresler.faturaAdresi = musteri.faturaAdresleri[fi];
  } else if(musteri.acikAdres && musteri.acikAdres.trim()){
    // Geriye dönük kural: ayrı bir fatura adresi hiç girilmemişse, müşteri
    // eklenirken girilen Açık Adres fatura adresi olarak kullanılır — eski
    // müşteri kayıtları için de "Girilmemiş" görünmesin diye.
    seciliAdresler.faturaAdresi = {etiket:"Fatura Adresi", adres: musteri.acikAdres.trim()};
  }
  if(musteri.teslimatAdresleri && musteri.teslimatAdresleri.length && secim.teslimat !== -1){
    var ti = (secim.teslimat!=null && musteri.teslimatAdresleri[secim.teslimat]) ? secim.teslimat : 0;
    seciliAdresler.teslimatAdresi = musteri.teslimatAdresleri[ti];
  }
}

// Mesaj metni TAMAMEN MANUEL (WG.210926.1531.584): Mesaj Ayarları'nda
// yazılan metin olduğu gibi döner — otomatik "Merhaba,", müşteri notu ekleme
// yok. TEK İSTİSNA (WG.210926.1603.585): metindeki HAREKET kelimesi işleme
// göre SİPARİŞ/FİYAT TEKLİFİ/PROFORMA FATURA/NUMUNE olur (bkz. mesaj-data.js).
// Mesaj metni TAMAMEN MANUEL: Mesaj Ayarları'nda yazılan metin olduğu gibi
// döner — otomatik "Merhaba," ekleme yok. HAREKET/BELGE yer tutucuları,
// gönderilen belge türüne göre değişir (bkz. mesaj-data.js — NUMUNE de
// 28.09.2026'dan itibaren aynı ortak "mail" şablonunu kullanıyor).
function mesajMetniOlustur(musteri, sepet, tip, kanal){
  // 26.11.2026 Abdullah onayı: WhatsApp mesajı için tek ve sabit metin.
  // Mail şablonlarına ve diğer kanallara müdahale edilmez.
  if(kanal === "whatsapp"){
    return "Merhaba,\nİstediğiniz ürün için FİYAT BİLGİSİ ektedir.";
  }
  return MesajData.uygula(MesajData.oku("mail", tip), tip);
}

// Gönder ekranı yeniden düzeni (WG.210926.1512.583): 1) Cari Bilgi üst şeridi
// artık SİPARİŞ/WEICON etiketi yerine ortalanmış "<TÜR> FORMU" başlığı;
// 2) VADE/FATURA/KARGO üç kutu yerine tek satır (etiket değerin başında).
// Yeni sınıflar SADECE bu dosyada kullanılır — belge-render.js (Belge
// Önizleme) eski .belge-kosul-grid / .belge-musteri-baslik yapısını korur.
// TEK TASARIM — KESİN KURAL (19.10.2026, Abdullah onayı): "FORMU" eki
// kaldırıldı — Belge Önizleme'nin TIP_ETIKET_BELGE'si ile BİREBİR aynı
// kelimeler (tek kelime haznesi, iki yerde farklı yazı YOK).
// KISALTMA — KESİN KURAL (19.10.2026, Abdullah onayı — "%20 büyüt" turu):
// TIP_ETIKET_BELGE (belge-render.js) ile BİREBİR aynı kısaltmalar.
// 08.11.2026 (Abdullah onayı): Gönder/Mail işlem hareket panelinde KISA KOD YOK —
// BÜYÜK HARF tam ad (SİPARİŞ / PROFORMA FATURA / NUMUNE / FİYAT TEKLİFİ), tek kaynak tip-etiketleri.js.
var FORM_BASLIK = {
  siparis: TipEtiket.buyukAl("siparis"), teklif: TipEtiket.buyukAl("teklif"),
  proforma: TipEtiket.buyukAl("proforma"), numune: TipEtiket.buyukAl("numune"),
  kacan: TipEtiket.buyukAl("kacan")
};
// TÜRE ÖZEL RENK (12.10.2026, Abdullah onayı): "tip-<tip>" sınıfı eklendi —
// gerçek renk belge-style.css'teki .belge-form-baslik.tip-* kurallarından
// geliyor, bu şerit artık belgenin tek renkli göstergesi.
// TEK TASARIM (18.10.2026, Abdullah onayı): bu kutu artık Belge Önizleme'nin
// ".belge-musteri-baslik" kutusuyla BİREBİR aynı — metin solda, WEICON
// rozeti sağda (bkz. belge-style.css .belge-form-baslik).
// 14.11.2026 (Abdullah onayı): ürün tablosu üzerindeki eski tarih-saat
// bilgisi kaldırılır; belge türü etiketi kalır ve işlem türüne göre renklenir.
// ÇOKLU YETKİLİ (08.11.2026): popup'ta birden fazla yetkili seçildiyse hepsi, yoksa tek seçili.
function seciliYetkililerDizisi(yetkililer, secim, tek){
  // 12.11.2026: çözüm tek kaynakta (CustomerData.seciliYetkilileriCoz) — önce ada göre, sonra indeks.
  var d = CustomerData.seciliYetkilileriCoz({iletisimler: yetkililer}, secim);
  return d.length ? d : (tek ? [tek] : []);
}
function formBaslikHtml(tip, tarihMetni, kodMetni){
  return "<div class='belge-form-baslik tip-" + (tip||"siparis") + "'><span class='belge-form-baslik-etiket'>" + (FORM_BASLIK[tip]||FORM_BASLIK.siparis) + "</span>"
    + (tarihMetni ? "<span class='belge-form-baslik-tarih'>" + htmlEsc(tarihMetni) + "</span>" : "")
    + (kodMetni ? "<span class='belge-form-baslik-kod'>" + htmlEsc(kodMetni) + "</span>" : "")
    + "</div>";
}
// VADE artık Müşteri Kartı'nda SAYI (gün) olarak tutuluyor (21.09.2026);
// burada okunaklı gösterim için "45" -> "45 gün" biçimine çevrilir. Eski
// serbest metin kayıtlarda (henüz sayıya çevrilmemiş müşteriler) olduğu
// gibi gösterilir.
function vadeGosterimMetni(v){
  var s = String(v||"").trim();
  if(s === "") return "";
  var n = parseInt(s, 10);
  return (!isNaN(n) && n >= 0 && String(n) === s) ? (n + " gün") : s;
}

function kosulSatiriHtml(vade, faturaTuru, kargo){
  return "<div class='belge-kosul-satir'>"
    + "<span class='kl'>VADE :</span> " + htmlEsc(vade||"-")
    + " <span class='ks'>-</span> <span class='kl'>FATURA :</span> " + htmlEsc(faturaTuru||"-")
    + " <span class='ks'>-</span> <span class='kl'>KARGO :</span> " + htmlEsc(kargo||"-")
    + "</div>";
}
// Tek satıra sığmazsa yazı satır atlamaz, küçülür (en fazla 7px'e kadar).
function kosulSatirlariniSigdir(kok){
  try{
    var satirlar = (kok||document).querySelectorAll(".belge-kosul-satir");
    for(var i=0;i<satirlar.length;i++){
      var el = satirlar[i]; el.style.fontSize = "";
      var boyut = 11;
      while(el.scrollWidth > el.clientWidth + 1 && boyut > 7){ boyut -= 0.5; el.style.fontSize = boyut + "px"; }
    }
  }catch(e){}
}

// STANDART CARİ KART (27.09.2026, Abdullah'ın isteğiyle — minimal/kurumsal
// tasarım): Cari Bilgi sayfası, Sepet'in "Formu Görüntüle"si ve Mail/
// TEK CARİ KUTUSU (14.10.2026, Abdullah'ın isteğiyle): bu fonksiyon artık
// burada değil — Belge Önizleme (belge-render.js) de AYNI tasarımı
// kullansın diye hareket-tablo.js'e taşındı (bkz. HareketTablo.cariKutulariHtml).
// Mailde/gönderimde tek bir seçili yetkili gösterilir; program içindeki
// seçim tiki (yeşil ✓) SADECE Cari Kart'ın kendi "İşlem Yap" akışında
// görünür. Fatura/Teslimat/Yetkili seçim mantığı (adresleriBelirle/
// seciliAdresler, weiconv2_secili_iletisim) DEĞİŞMEDİ.

// Belge türü etiketi (14.11.2026): Gönder/Mail önizlemesinde ve giden
// görselde işlem türü etiketi korunur; ürün tablosu üzerindeki eski
// tarih-saat satırı artık gösterilmez. Üst sipariş tarih alanı ayrı kalır.
function tarihSaatStr(orijinalTarih){
  if(orijinalTarih) return orijinalTarih;
  var simdi = new Date();
  var aylarKisa = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  return simdi.getDate() + " " + aylarKisa[simdi.getMonth()] + " " + simdi.getFullYear() + " " + ("0"+simdi.getHours()).slice(-2) + ":" + ("0"+simdi.getMinutes()).slice(-2);
}

function mailOnizlemeTarihSaatHtml(){
  var d = new Date();
  var tarih = d.toLocaleDateString("tr-TR", {day:"numeric", month:"long", year:"numeric"});
  var saat = ("0"+d.getHours()).slice(-2) + ":" + ("0"+d.getMinutes()).slice(-2);
  return "<div class='mail-onizleme-tarih-saat'>"
    + "<span class='mail-onizleme-tarih-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><rect x='3' y='5' width='18' height='16' rx='2'></rect><path d='M16 3v4M8 3v4M3 10h18M8 14l2 2 5-5'></path></svg><span>Tarih: " + htmlEsc(tarih) + "</span></span>"
    + "<span class='mail-onizleme-tarih-ayrac' aria-hidden='true'></span>"
    + "<span class='mail-onizleme-saat-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='12' cy='12' r='9'></circle><path d='M12 7v5l3 2'></path></svg><span>" + saat + "</span></span>"
    + "</div>";
}

// WHATSAPP GÖRSELİ: işlem türü etiketi + kaydın gerçek tarih/saat bilgisi.
function whatsappGidenTarihSaatHtml(tarihMetni){
  var ham = String(tarihMetni || "").trim();
  var tarih = ham, saat = "";
  var iso = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(ham);
  if(iso){
    var d = new Date(ham);
    if(!isNaN(d.getTime())){
      tarih = d.toLocaleDateString("tr-TR", {day:"numeric", month:"long", year:"numeric"});
      saat = ("0"+d.getHours()).slice(-2) + ":" + ("0"+d.getMinutes()).slice(-2);
    }
  } else {
    var parca = /^(.*?)[\sT]+(\d{1,2}:\d{2})(?::\d{2})?$/.exec(ham);
    if(parca){ tarih = parca[1].trim(); saat = parca[2]; }
  }
  return "<div class='whatsapp-giden-tarih-saat'>"
    + "<span class='whatsapp-giden-tarih-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><rect x='3' y='5' width='18' height='16' rx='2'></rect><path d='M16 3v4M8 3v4M3 10h18'></path></svg><span>Tarih: " + htmlEsc(tarih) + "</span></span>"
    + (saat ? "<span class='whatsapp-giden-tarih-ayrac' aria-hidden='true'></span><span class='whatsapp-giden-saat-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='12' cy='12' r='9'></circle><path d='M12 7v5l3 2'></path></svg><span>" + htmlEsc(saat) + "</span></span>" : "")
    + "</div>";
}

// ============================================================================
// MAİL İÇİN İSTEĞE BAĞLI "ENGOMO-ABAS KODU" (03.12.2026, Abdullah onayı — mockup 10/11, Seçenek A)
// Şirket sistemindeki müşteri kodu. SADECE Mail önizlemesinde elle girilir; girilirse YALNIZ mail PNG'sinde müşteri
// isminin üst satırında küçük/beyaz basılır. Müşteri kaydına, Cari Karta, Firebase'e veya başka hiçbir yere YAZILMAZ,
// programın başka yerinde kullanılmaz. Aynı işlemde Cari Kart'a gidip dönülürse kaybolmasın diye sadece bu sekmenin
// geçici belleğinde (sessionStorage), işlem koduna bağlı tutulur — başka işleme/müşteriye geçmez.
// ============================================================================
// ENGOMO-ABAS KODU (03.12.2026, Abdullah onayı — mockup 15, Seçenek 1-4)
// Şirket sistemindeki müşteri kodu. Girileceği TEK YER bu Gönder / Mail önizleme paneli: kodu yaz → "Ekle". Eklenen kod
// müşterinin kaydına (engomuKod) bir kez yazılır; sonraki işlemlerde panel dolu gelir. Şeritlerde M-kodunun altında küçük
// "E.A.K <kod>" kutusu, Mail PNG'sinde ise müşteri isminin başında kırmızı "ENGOMO-ABAS KODU" kutusu olarak görünür.
// WhatsApp'a girmez. Filtre/sıralama/rota hiçbir yerde bu kodu kullanmaz — cari kodu (M-0061) aynen kalır.
// ============================================================================
var mailEngomuEklenen = null;      // bu sayfada "Ekle" ile eklenen değer; null = müşteri kaydındaki geçerli
function mailEngomuMusteri(){
  var m = null;
  try{ m = (sonKaydedilenBelge && sonKaydedilenBelge.musteri) || (gonderBaglam && gonderBaglam.musteri) || null; }catch(e){}
  return m;
}
function mailEngomuKayitliKod(){
  var m = mailEngomuMusteri(); if(!m) return "";
  try{
    var taze = (m.id && typeof CustomerData !== "undefined" && CustomerData.musteriIdIleBul) ? CustomerData.musteriIdIleBul(m.id) : null;
    return String((taze || m).engomuKod || "");
  }catch(e){ return String(m.engomuKod || ""); }
}
function mailEngomuKodunuOku(){
  return mailEngomuEklenen !== null ? mailEngomuEklenen : mailEngomuKayitliKod();
}
// Mail önizlemesindeki ince giriş paneli (tarih/tür satırı ile müşteri şeridi arasında). PNG'ye GİRMEZ (PNG ayrı üretilir).
// KİLİT (10.12.2026, Abdullah'ın isteği): müşteriye daha önce kod girildiyse alan PASİF (gri, kilitli) gelir — her işlemde yeniden
// istenmez, kodun zaten kayıtlı olduğu görülür. Yanlışsa "✎ Değiştir" ile açılır; boşaltıp "Kaldır" ile silinebilir.
var mailEngomuDuzenleniyor = false;
function mailEngomuKilitliMi(){ return !!mailEngomuKodunuOku() && !mailEngomuDuzenleniyor; }
function mailEngomuPaneliHtml(){
  // Aynı panel hem ana Gönder önizlemesinde hem Mail önizleme penceresinde olabilir → id kullanılmaz, sınıfla bulunur.
  var d = mailEngomuKodunuOku();
  var kilit = mailEngomuKilitliMi();
  return "<div class='eak-panel" + (kilit ? " eak-panel--kilitli" : "") + "'><label class='eak-etiket'>ENGOMO-ABAS KODU:"
    + "<input type='text' class='eak-giris' maxlength='30' autocomplete='off' autocapitalize='characters' spellcheck='false'" + (kilit ? " readonly tabindex='-1'" : "") + " value=\"" + htmlEsc(d).replace(/"/g, "&quot;") + "\"></label>"
    + "<button type='button' class='eak-ekle'" + (kilit ? " data-eak='degistir'>\u270E De\u011fi\u015ftir" : " disabled>" + (d ? "\u2713 Eklendi" : "Ekle")) + "</button></div>";
}
// Düğme durumu: kilitli → ✎ Değiştir · boş+kayıt yok → Ekle (pasif) · farklı → Ekle · aynı → ✓ Eklendi (pasif) · boşaltılmış+kayıt var → Kaldır
function mailEngomuDugmeleriniGuncelle(){
  var cur = mailEngomuKodunuOku();
  var kilit = mailEngomuKilitliMi();
  document.querySelectorAll(".eak-panel").forEach(function(pn){
    var gir = pn.querySelector(".eak-giris"), btn = pn.querySelector(".eak-ekle");
    if(!gir || !btn) return;
    pn.classList.toggle("eak-panel--kilitli", kilit);
    if(kilit){ gir.readOnly = true; gir.tabIndex = -1; gir.value = cur; btn.setAttribute("data-eak", "degistir"); btn.textContent = "\u270E Değiştir"; btn.disabled = false; return; }
    gir.readOnly = false; gir.removeAttribute("tabindex"); btn.removeAttribute("data-eak");
    var v = gir.value.trim();
    if(v && v === cur){ btn.textContent = "✓ Eklendi"; btn.disabled = true; }
    else if(!v && cur){ btn.textContent = "Kaldır"; btn.disabled = false; }
    else if(!v){ btn.textContent = "Ekle"; btn.disabled = true; }
    else { btn.textContent = "Ekle"; btn.disabled = false; }
  });
}
// Şeritler yeniden çizilmeden (sayfa ve kaydırma bozulmasın) yalnız müşteri şeridi tazelenir.
function mailEngomuSeritleriniYenile(){
  var m = mailEngomuMusteri(); if(!m || typeof MusteriSeridi === "undefined") return;
  var kod = mailEngomuKodunuOku();
  document.querySelectorAll("#tamOnizlemeAlani .ms-kart, #mailOnizlemeTablo .ms-kart").forEach(function(k){
    var gecici = document.createElement("div");
    // Gönder canlı önizlemesi program görünümü (M-kodu + E.A.K); Mail penceresi gönderilecek PNG ile aynı (M-kodu yok, büyük kutu)
    var mailMi = !!(k.closest && k.closest("#mailOnizlemeTablo"));
    gecici.innerHTML = MusteriSeridi.html(m, {koduGizle: mailMi, islemTablosu: true, ustKod: kod});
    if(gecici.firstChild) k.replaceWith(gecici.firstChild);
  });
}
function mailEngomuEkle(v){
  v = String(v || "").trim().slice(0, 30);
  mailEngomuEklenen = v;
  mailEngomuDuzenleniyor = false;   // eklenince alan yeniden kilitlenir
  document.querySelectorAll(".eak-giris").forEach(function(o){ o.value = v; });
  mailEngomuSeritleriniYenile();
  mailEngomuDugmeleriniGuncelle();
  var m = mailEngomuMusteri();
  try{
    CustomerData.musteriEngomuKodKaydet(m.ad, v, function(ok, err){
      if(!ok){ try{ hataGoster("Engomo-Abas Kodu müşteriye kaydedilemedi: " + (err && err.message ? err.message : err)); }catch(e){} }
    }, m.id);
  }catch(e){}
}
document.addEventListener("input", function(ev){
  try{
    var h = ev.target;
    if(!h || !h.classList || !h.classList.contains("eak-giris")) return;
    document.querySelectorAll(".eak-giris").forEach(function(o){ if(o !== h) o.value = h.value; });
    mailEngomuDugmeleriniGuncelle();
  }catch(e){}
});
document.addEventListener("click", function(ev){
  try{
    var b = ev.target.closest && ev.target.closest(".eak-ekle");
    if(!b || b.disabled) return;
    if(b.getAttribute("data-eak") === "degistir"){
      mailEngomuDuzenleniyor = true;
      mailEngomuDugmeleriniGuncelle();
      var g0 = b.parentNode.querySelector(".eak-giris");
      if(g0){ g0.focus(); try{ g0.select(); }catch(e){} }
      return;
    }
    var h = b.parentNode.querySelector(".eak-giris");
    if(h) mailEngomuEkle(h.value);
  }catch(e){}
});
document.addEventListener("keydown", function(ev){
  try{
    if(ev.key !== "Enter" || !ev.target || !ev.target.classList || !ev.target.classList.contains("eak-giris")) return;
    ev.preventDefault();
    var b = ev.target.parentNode.parentNode.querySelector(".eak-ekle");
    if(b && !b.disabled) mailEngomuEkle(ev.target.value);
    ev.target.blur();
  }catch(e){}
});

function tamOnizlemeHtmlOlustur(musteri, sepet, tip, kur, kdv, kanal, kod){
  var basit = kanal === "whatsapp";
  var vade = vadeGosterimMetni(musteri.vade);
  var faturaTuru = musteri.fatura || "";
  var kargo = musteri.kargo || "";
  var faturaAdr = seciliAdresler.faturaAdresi ? (seciliAdresler.faturaAdresi.adres||"") : "";
  var teslimatAdr = seciliAdresler.teslimatAdresi ? (seciliAdresler.teslimatAdresi.adres||"") : "";
  // İŞLEM İÇİN SEÇİM (WG.090926.196): tabloda/mailde artık TÜM yetkililer
  // değil, Cari Kart'ta işaretlenen TEK yetkili gösterilir.
  var yetkililer = musteri.iletisimler || [];
  var yetkiliSecim = {};
  try{ yetkiliSecim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
  var seciliYetkili = CustomerData.seciliYetkilileriCoz({iletisimler: yetkililer}, yetkiliSecim)[0] || yetkililer[0];
  var seciliYetkiliDizi = seciliYetkililerDizisi(yetkililer, yetkiliSecim, seciliYetkili);
  var tToplamEuro = 0;
  (sepet||[]).forEach(function(u){ var h = CartData.hesapla(u, kur, kdv); if(h && h.toplamEuro!=null) tToplamEuro += h.toplamEuro; });

  var musteriBlokHtml;
  var html;
  // SIRA DEĞİŞİKLİĞİ (26.10.2026, Abdullah onayı — mockup onaylı): tür/tarih
  // paneli (formBaslikHtml) artık müşteri bilgisinin ÜSTÜNDE değil, ALTINDA
  // — ürün tablosunun hemen üstüne taşındı.
  if(basit){
    musteriBlokHtml =
      "<div class='belge-musteri-ad belge-musteri-ad--sade'>" + htmlEsc(musteri.ad) + "</div>"
      + (musteri.sehir ? "<div class='belge-musteri-sehir'>" + htmlEsc(musteri.sehir) + "</div>" : "");
    html = "<div class='belge-kart'>"
      + "<div class='belge-musteri-govde'>"
      + musteriBlokHtml
      + "</div>"
      + formBaslikHtml(tip, null, null)
      + "</div><div class='belge-kart-ayrac'></div>"
      + "<div class='belge-kart'>";
  } else {
    // BİRLEŞİK CARİ KUTUSU (27.09.2026): artık Cari Bilgi sayfasıyla aynı
    // renkli-kutu tasarımı — bkz. cariKutulariHtml().
    // TESLİMAT ADRESİ BOŞSA GİZLE (28.10.2026, Abdullah onayı — "her yerde"
    // turu, mockup üzerinden onaylandı): son parametre (true) teslimat
    // adresi girilmemişse bu canlı önizlemede de bloğu hiç göstermez; cari
    // kodu (koduGizle=false) eskisi gibi görünmeye devam eder.
    musteriBlokHtml = HareketTablo.cariKutulariHtml(islemMusterisi(musteri), vade, faturaTuru, kargo, faturaAdr, teslimatAdr, seciliYetkiliDizi, (kanal === "mail" || kanal === "whatsapp"), true, true, null, true, kanal !== "whatsapp" ? mailEngomuKodunuOku() : "");
    // 15.11.2026 (Abdullah isteği): İşlem hareket etiketi + tarih/saat paneli
    // artık Gönder canlı önizlemesinde de (kanal yok) Mail önizleme ve maile
    // giden görselle AYNI: müşteri cari isminin ÜST satırında.
    html = HareketTablo.islemHareketHtml(tip, new Date())
      + (kanal !== "whatsapp" ? mailEngomuPaneliHtml() : "<div class='belge-kart-ayrac'></div>")
      + musteriBlokHtml
      + (typeof HareketTablo !== "undefined" && HareketTablo.urunAyracHtml ? HareketTablo.urunAyracHtml(tip) : "<div class='belge-kart-ayrac'></div>")   // 10.12.2026: sade ürün ayracı
      + "<div class='belge-kart belge-kart--urun-cerceveli'>";
  }

  // TEK RENK KURALI (12.10.2026, Abdullah onayı): üründe TÜR · TARİH SAAT
  // etiketi artık tabloya yapışık olarak TEKRAR gösterilmiyor — üstteki
  // FORM_BASLIK'ta zaten bir kere var (GÜNCELLEME 19.10.2026: gerçek işlem
  // kodu artık ayrı bir kutuda değil, bu başlığın YANINDA — bkz.
  // formBaslikHtml). Bu yüzden grupHtml'e artık etiket geçilmiyor.
  var grupSonucHtml = HareketTablo.grupHtml({
    urunler: sepet,
    hesapla: function(u){ return CartData.hesapla(u, kur, kdv); },
    genelToplam: tToplamEuro,
    kanal: kanal,
    primGizli: false,
    kur: kur,
    kurPanelGizli: false
  });
  // "7. BELGE" TASARIMI (14.10.2026, Abdullah onayı): GENEL TOPLAM artık
  // tablo kartına yapışık değil, bağımsız/kendi köşeleri yuvarlak bir kutu
  // (bkz. belge-style.css .belge-gt-kutu). grupHtml() tablo+GENEL TOPLAM'ı
  // TEK bir string olarak döndürüyor (Sepet'te de kullanılan paylaşılan
  // fonksiyon, DEĞİŞTİRİLMEDİ) — burada ".belge-gt-kutu" başlangıcından
  // ikiye bölünüyor: tablo kısmı ÜSTTEKİ ".belge-kart" İÇİNDE kapanıyor,
  // GENEL TOPLAM kartın DIŞINDA bağımsız kalıyor (box-in-box olmasın diye).
  var gtIndex = grupSonucHtml.indexOf("<div class='belge-gt-kutu");
  var tabloKismiHtml = gtIndex === -1 ? grupSonucHtml : grupSonucHtml.slice(0, gtIndex);
  var gtKismiHtml = gtIndex === -1 ? "" : grupSonucHtml.slice(gtIndex);
  html += tabloKismiHtml + "</div>" + gtKismiHtml;
  // Kalıcı işlem notu: ana Gönder formu ve Mail tablosunda aynı arşiv notu gösterilir.
  if(kanal !== "whatsapp" && mailIslemNotu){
    var urunKartIndex=html.indexOf("<div class='belge-kart belge-kart--urun-cerceveli'>");
    if(urunKartIndex!==-1) html=html.slice(0,urunKartIndex)+mailNotHtml(mailIslemNotu)+html.slice(urunKartIndex);
  }
  // Mail kanalında onaylanan yeni form CSS'sinin kullandığı wrapper, canlı önizleme HTML'sinde de olmalı.
  if(kanal === "mail") html="<div class='mail-giden-yeni-form-tasarim'>"+html+"</div>";
  return html;
}

// Mail/WhatsApp metin kutusu artık sabit yükseklikte değil — içeriği
// kadar büyüyüp küçülüyor (27.09.2026, Abdullah'ın isteğiyle).
function metinKutusuBoyutlandir(el){
  if(!el) return;
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}

function gonderKutusunuGoster(musteri, sepet, tip, kur, kdv, kod){
  try{
    gonderBaglam = {musteri:musteri, sepet:sepet, tip:tip, kur:kur, kdv:kdv, kod:kod};
    var metinKutusu = document.getElementById("gonderMetin");
    var konuEtiketleri={numune:"NUMUNE",teklif:"FİYAT TEKLİFİ",proforma:"PROFORMA FATURA",siparis:"SİPARİŞ",kacan:"KAÇAN İŞLEM"};
    var gonderKonuMetni="*** "+(konuEtiketleri[tip]||"SİPARİŞ")+" *** "+musteri.ad+(musteri.sehir?" - "+musteri.sehir:"");
    var konuGorunum=document.getElementById("gonderKonuMetni");if(konuGorunum) konuGorunum.textContent=gonderKonuMetni;
    var konuKopyaBtn=document.getElementById("gonderKonuKopyala");if(konuKopyaBtn) konuKopyaBtn.onclick=function(){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(gonderKonuMetni).then(function(){bilgiGoster("Mail konusu panoya kopyalandı");}).catch(function(){hataGoster("Konu panoya kopyalanamadı");});}else{var tmp=document.createElement("textarea");tmp.value=gonderKonuMetni;document.body.appendChild(tmp);tmp.select();try{document.execCommand("copy");bilgiGoster("Mail konusu panoya kopyalandı");}catch(e){hataGoster("Konu kopyalanamadı");}tmp.remove();}};
    metinKutusu.value = mesajMetniOlustur(musteri, sepet, tip, null);
    metinKutusuBoyutlandir(metinKutusu);
    // Başka cihazda (S22/iPhone/iPad) Mesaj Ayarları'nda yapılan son kayıt
    // varsa getir — ama bu ekranda elle yazmaya başlanmışsa metne dokunma.
    var elleDegisti = false;
    metinKutusu.addEventListener("input", function(){ elleDegisti = true; metinKutusuBoyutlandir(this); });
    MesajData.tazele(function(){
      if(!elleDegisti){ metinKutusu.value = mesajMetniOlustur(musteri, sepet, tip, null); metinKutusuBoyutlandir(metinKutusu); }
    });

    // İŞLEM İÇİN SEÇİM (WG.090926.196): Yetkili kişi artık burada
    // seçilmiyor — Cari Kart ekranında işaretlenen kişi kullanılır.
    // Kart üzerinden gelinmediyse (seçim kaydı yoksa) ilk kayda düşülür.
    var kisiler = musteri.iletisimler || [];
    var secim = {};
    try{ secim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
    var kisi0 = CustomerData.seciliYetkilileriCoz({iletisimler: kisiler}, secim)[0] || kisiler[0];   // 12.11.2026: önce ada göre
    kisiAlanlariniDoldur(kisi0 || {});
  }catch(e){ hataGoster("Gönderim alanı hazırlanamadı: " + e.message); }
}

function kisiAlanlariniDoldur(kisi){
  document.getElementById("gonderTelefon").value = (kisi && kisi.telefon) || "";
  document.getElementById("gonderEposta").value = (kisi && kisi.eposta) || "";
}


var TIP_ETIKET_BELGE_G = TipEtiket.kisa;

function fmtG2(n){
  return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
}
// KURAL (23.09.2026): 1000 ve üzeri sayılarda (Türkçe binler ayracı "."
// olduğu için sayının içinde "." varsa) otomatik olarak biraz küçük
// yazılır — büyük tutarlar sütun çizgisine yapışmasın/taşmasın diye.
function sayiDivHtml(sayiStr, birim){
  var buyukMu = String(sayiStr).indexOf(".") > -1;
  return "<div class='belge-td-sayi" + (buyukMu ? " belge-td-sayi--buyuk" : "") + "'>" + sayiStr + "</div><div class='belge-td-birim'>" + birim + "</div>";
}

function belgeGorselHtmlOlustur(musteri, sepet, tip, kur, kdv, kod, kanal, orijinalTarih){
  var basit = kanal === "whatsapp"; // WhatsApp'a giden görsel: ürün tablosunda LİSTE/İSK/SIRA yok (Cari Bilgi her iki kanalda da TAM gösterilir)
  // TEK TABLO (14.10.2026, Abdullah'ın isteğiyle — "tüm tabloları aynı tablo
  // yap"): bu satırlar eskiden burada AYRI/kopya bir döngüyle elle
  // üretiliyordu (farklı sütun genişlikleri, "AD" yerine "ADET" gibi küçük
  // farklarla) — artık Sepet/Gönder/Belge Önizleme ile BİREBİR AYNI, tek
  // paylaşılan fonksiyon (HareketTablo.satirlarHtml) çağrılıyor. primGizli
  // her zaman true (giden görselde PRİM sütunu hiç yok); kur BİLEREK null
  // geçiliyor ki NET altında "≈ TL" satırı eklenmesin (gönderilen görselde
  // sadece EURO tutarları kalır — önceki davranış korunuyor).
  var hesaplaFn = function(u){ return CartData.hesapla(u, kur, kdv); };
  // TEK TABLO (19.10.2026, Abdullah onayı — "cari kart ve ürün bilgi
  // tablosu tek tasarım, tek yerden kontrol" isteği): thead+tbody üretimi
  // artık elle değil, hareket-tablo.js'teki paylaşılan HareketTablo.
  // urunTablosuHtml() üzerinden — "belge-urun-tablo--giden" (table-layout:
  // fixed) sınıfı ekSinif parametresiyle korunuyor, sütun başlık/genişlik
  // çıktısı değişmedi.
  // Mail çıktısında NET altındaki TL karşılığı korunur; WhatsApp görünümü eski davranışını sürdürür.
  var tabloKuru = kanal === "mail" ? kur : null;
  var urunTablosuHtmlStr = HareketTablo.urunTablosuHtml(sepet, hesaplaFn, "", basit, true, tabloKuru, "belge-urun-tablo--giden");
  // 24.11.2026 — Mail PNG: gizli PRİM nedeniyle boş kalan SR başlığını görünür yap.
  if(kanal === "mail") urunTablosuHtmlStr = urunTablosuHtmlStr.replace("<th style='width:2.5%;'></th>", "<th style='width:2.5%;'>SR</th>");
  var netEuro = sepet.reduce(function(s, u){ var h = hesaplaFn(u); return s + (h.toplamEuro||0); }, 0);

  // Yeni kaydedilen bir belge gönderiliyorsa "şu an" doğrudur (kayıt az
  // önce oluşturuldu). Ama Geçmişten "Gönder" ile tekrar paylaşılıyorsa,
  // orijinalTarih (kaydın kendi tarihi) gönderilir — görsel her seferinde
  // "şu an" göstermez, kaydın GERÇEK tarih/saatini gösterir.
  var tarihStr = tarihSaatStr(orijinalTarih);

  var vade = vadeGosterimMetni(musteri.vade);
  var faturaTuru = musteri.fatura || "";
  var kargo = musteri.kargo || "";
  var faturaAdr = seciliAdresler.faturaAdresi ? (seciliAdresler.faturaAdresi.adres||"") : "";
  var teslimatAdr = seciliAdresler.teslimatAdresi ? (seciliAdresler.teslimatAdresi.adres||"") : "";
  // İŞLEM İÇİN SEÇİM (WG.090926.196): tabloda/mailde artık TÜM yetkililer
  // değil, Cari Kart'ta işaretlenen TEK yetkili gösterilir.
  var yetkililer = musteri.iletisimler || [];
  var yetkiliSecim = {};
  try{ yetkiliSecim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
  var seciliYetkili = CustomerData.seciliYetkilileriCoz({iletisimler: yetkililer}, yetkiliSecim)[0] || yetkililer[0];
  var seciliYetkiliDizi = seciliYetkililerDizisi(yetkililer, yetkiliSecim, seciliYetkili);

  // Giden görselde dahili işlem kısa kodu (FT001... gibi) GÖSTERİLMEZ —
  // sadece tarih. HATA DÜZELTME (20.10.2026, Abdullah'ın bildirdiği hata —
  // WhatsApp ekran görüntüsüyle doğrulandı): 19.10.2026'daki "başlığın
  // yanına taşı" güncellemesinde formBaslikHtml çağrılarına yanlışlıkla
  // `kod` DEĞİŞKENİ geçiriliyordu, bu yüzden bu kural burada BOZULMUŞTU —
  // kısa kod müşteriye/merkeze giden gerçek görselde (belgeGorselHtmlOlustur,
  // html2canvas ile yakalanan asıl paylaşılan resim) görünüyordu. Aşağıdaki
  // iki formBaslikHtml çağrısına artık BİLEREK null geçiliyor — kısa kod
  // SADECE programın kendi içinde (Belge Önizleme, Gönder'in canlı
  // önizlemesi/Mail-WhatsApp önizleme sheet'leri — hepsi ayrı fonksiyonlar)
  // gösterilir, gerçekten gönderilen/kopyalanan görselde asla basılmaz.

  // Cari Bilgi bloğu — WhatsApp'ta SADECE müşteri adı ve şehir gösterilir
  // (vade, fatura, kargo, adresler, yetkili bilgisi YOK). Mail'de hâlâ TAM
  // gösterilir. Ürün tablosunun sütun sayısı ("basit" modda LİSTE/İSK
  // olmadan) ayrı bir tercih, aynı "basit" bayrağını paylaşıyor.
  // SIRA DEĞİŞİKLİĞİ (26.10.2026, Abdullah onayı — mockup onaylı): tür/tarih
  // paneli (formBaslikHtml) artık müşteri bilgisinin ÜSTÜNDE değil, ALTINDA
  // — ürün tablosunun hemen üstüne taşındı. Değişken adları (cariBaslikHtml/
  // cariGovdeHtml) ve en alttaki birleştirme sırası (return cariBaslikHtml +
  // cariGovdeHtml + ...) BİLEREK aynı bırakıldı, sadece İÇERİKLERİ değişti.
  var cariBaslikHtml, cariGovdeHtml;
  if(basit){
    // WHATSAPP GÖRSELİ — ABDULLAH ONAYLI YENİ STANDART (15.11.2026):
    // Müşteri adı/şehir bloğu kaldırıldı. Ürün tablosunun hemen üstünde
    // yalnızca büyük, ortalı işlem türü etiketi ve tarih-saat şeridi bulunur.
    // Mail kolu ve ürün tablosunun yapısı/hesaplamaları değiştirilmedi.
    cariBaslikHtml = "<div class='whatsapp-giden-hareket-baslik'>"
      + "<div class='whatsapp-giden-tek-panel'><span class='whatsapp-giden-fiyat-teklifi'>FİYAT TEKLİFİ</span>"
      + whatsappGidenTarihSaatHtml(tarihStr)
      + "</div></div>"
      // 03.12.2026 (Abdullah onayı): müşteri seçiliyse tarih/saat panelinin ALTINDA, tablonun üstünde müşteri ismi paneli.
      // Yalnız ad + ilçe/il: M-kodu ve Engomo-Abas kodu WhatsApp'a girmez (koduGizle=true, açık kod verilmiyor).
      // Müşterisiz hızlı gönderim (cart.html) bu fonksiyonu kullanmaz, orada panel hiç olmaz.
      + ((musteri && musteri.ad && typeof MusteriSeridi !== "undefined")
          ? "<div class='whatsapp-giden-musteri'>" + MusteriSeridi.html(musteri, {koduGizle: true, ustKod: ""}) + "</div>" : "");
    cariGovdeHtml = "";
  } else {
    // BİRLEŞİK CARİ KUTUSU (27.09.2026): giden görsel de artık Cari Bilgi
    // sayfasıyla aynı renkli-kutu tasarımını kullanıyor — bkz. cariKutulariHtml().
    // CARİ KODU GİZLİ (18.10.2026, Abdullah onayı): Mail/WhatsApp'a giden bu
    // GERÇEK görselde müşteri cari kodu ("M-0017") HİÇ basılmaz — son
    // parametre (true) SADECE burada verilir, programın başka hiçbir yerinde
    // (Cari Kart, Sepet, Gönder'in canlı önizlemesi, Belge Önizleme) yok.
    // TESLİMAT ADRESİ BOŞSA GİZLE (28.10.2026, Abdullah onayı — mockup
    // üzerinden): 9. parametre (true) de SADECE burada verilir — teslimat
    // adresi girilmemişse bu gerçek Mail/WhatsApp görselinde TESLİMAT
    // ADRESİ bloğu hiç görünmez. Diğer hiçbir çağrı (Cari Kart, Sepet,
    // Gönder'in canlı önizlemesi, Belge Önizleme) bunu geçmediği için
    // hepsi eskisi gibi boşsa "Girilmemiş" göstermeye devam eder.
    if(kanal === "mail"){
      // E-postaya eklenen görselde de canlı Mail Önizleme ile aynı üst başlık.
      // Eski işlem paneli müşteri kartının altından kaldırılır.
      cariBaslikHtml = HareketTablo.islemHareketHtml(tip, tarihStr)
        + "<div class='belge-kart-ayrac'></div>"
        + HareketTablo.cariKutulariHtml(islemMusterisi(musteri), vade, faturaTuru, kargo, faturaAdr, teslimatAdr, seciliYetkiliDizi, true, true, true, null, true, mailEngomuKodunuOku());
      cariGovdeHtml = "";
    } else {
      cariBaslikHtml = HareketTablo.cariKutulariHtml(islemMusterisi(musteri), vade, faturaTuru, kargo, faturaAdr, teslimatAdr, seciliYetkiliDizi, true, true, true);
      cariGovdeHtml = "<div class='belge-kart-ayrac'></div>"
        + "<div class='whatsapp-giden-hareket-baslik'>"
        + formBaslikHtml(tip, null, null)
        + whatsappGidenTarihSaatHtml(tarihStr)
        + "</div>";
    }
  }

  // "7. BELGE" TASARIMI (14.10.2026, Abdullah onayı — v5 mockup, program
  // genelinde TEK standart): şerit + tablo + GENEL TOPLAM artık TEK bir
  // ".belge-kart" içinde YAPIŞIK DEĞİL — belge-render.js'teki belgeyiCiz()
  // ile BİREBİR aynı yapı: baslik-serit bağımsız, tablo kendi kartında,
  // GENEL TOPLAM bağımsız (margin'ler artık inline değil, paylaşılan
  // belge-style.css'ten geliyor).
  // Mail çıktısında prim gösterilmez. TASARIM 4 (11.12.2026, Abdullah onayı): "Bu işlem kuru" kutusu mailde de solda
  // görünür (eskiden gizliydi); TL/KDV karşılıkları işlem kurundan hesaplanmaya devam eder.
  var genelToplamGorselHtml = kanal === "mail"
    ? HareketTablo.genelToplamHtml({genelToplam:netEuro, kur:kur, primTl:null, kurPanelGizli:false})
    : "<div class='belge-genel-toplam-serit'>"
      + "<span class='belge-gt-etiket-deger-grup'>"
      + "<span class='belge-gt-etiket'>GENEL TOPLAM</span>"
      + "<span class='belge-gt-deger'>" + fmtG2(netEuro) + (" " + PB_FY() + "</span>")
      + "</span></div>";
  // Mail'e kopyalanan görselde Mail Önizleme'nin aynı CSS hedefi/yerleşimi
  // kullanılsın diye içerik aynı #mailOnizlemeTablo sarmalayıcısına alınır.
  // Bilgi/mahremiyet kuralları (cari kodu gizleme, boş teslimatı gizleme vb.)
  // ve giden görselin içerik üretimi aynen korunur.
  return (kanal === "mail" ? "<div class='mail-giden-yeni-form-tasarim'><div id='mailOnizlemeTablo'>" : "")
    + cariBaslikHtml
    + cariGovdeHtml
    + (kanal === "mail" ? mailNotHtml(mailOnizlemeBimNotu !== null ? mailOnizlemeBimNotu : mailIslemNotu) : "")
    + (typeof HareketTablo !== "undefined" && HareketTablo.urunAyracHtml ? HareketTablo.urunAyracHtml(tip) : "<div class='belge-kart-ayrac'></div>")   // 10.12.2026: sade ürün ayracı
    + "<div class='belge-kart belge-kart--urun-cerceveli'>"
    + urunTablosuHtmlStr
    + (typeof HareketTablo !== "undefined" ? HareketTablo.bakiyeNotuHtml(sepet) : "")
    + "</div>"
    + genelToplamGorselHtml
    + (kanal === "mail" ? "</div></div>" : "");
}

// PERFORMANS KAZANIMI (27.10.2026): html2canvas (büyük, nadiren kullanılan
// bir kütüphane) artık bu sayfada EN BAŞTA yüklenmiyor — sadece görsel
// oluşturma/kopyalama özelliklerinden biri GERÇEKTEN tıklandığında ilk kez
// indiriliyor. Aynı yükleme AYNI oturumda tekrar istenirse kütüphane zaten
// mevcut olduğundan hiçbir ağ isteği tekrarlanmaz.
var h2cYukleniyor = false, h2cBekleyenler = [];
function html2canvasYukle(hazirOlunca){
  if(typeof html2canvas !== "undefined"){ hazirOlunca(); return; }
  h2cBekleyenler.push(hazirOlunca);
  if(h2cYukleniyor) return;
  h2cYukleniyor = true;
  var s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
  s.onload = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  s.onerror = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  document.head.appendChild(s);
}
// 06.12.2026 (Abdullah: "alt ve üst boşluk aynı ölçü"): WhatsApp görselinde görünen boşluk üstte ve altta TAM hedef px olsun.
// İçerideki ilk/son panelin kendi kenar payı (ör. GENEL TOPLAM kutusunun 1mm alt margin'i) ölçülüp padding'den düşülür.
function gorselBoslukEsitle(el, hedef){
  try{
    el.style.setProperty("padding-top", hedef + "px", "important");
    el.style.setProperty("padding-bottom", hedef + "px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var fazlaUst = (ust - A.top) - hedef, fazlaAlt = (A.bottom - alt) - hedef;
    if(fazlaUst > 0.5) el.style.setProperty("padding-top", Math.max(0, hedef - fazlaUst) + "px", "important");
    if(fazlaAlt > 0.5) el.style.setProperty("padding-bottom", Math.max(0, hedef - fazlaAlt) + "px", "important");
  }catch(e){}
}
// Klonda içeriği verilen tuval yüksekliği içinde dikey ortalar (üst ve alt boşluk birebir eşit).
function gorselDikeyOrtala(el, tuvalY){
  try{
    el.style.setProperty("padding-top", "0px", "important");
    el.style.setProperty("padding-bottom", "0px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var icerik = alt - ust, ustFazla = ust - A.top, altFazla = A.bottom - alt;
    var bosluk = Math.max(0, (tuvalY - icerik) / 2);
    el.style.setProperty("padding-top", Math.max(0, bosluk - ustFazla) + "px", "important");
    el.style.setProperty("padding-bottom", Math.max(0, bosluk - altFazla) + "px", "important");
  }catch(e){}
}
function belgeGorseliniOlustur(kanal, callback){
  try{
    html2canvasYukle(function(){
      try{
        if(typeof html2canvas === "undefined"){ callback(null); return; }
        var g = gonderBaglam;
        var alan = document.getElementById("belgeGorselAlani");
        var kayitliKod = (sonKaydedilenBelge&&sonKaydedilenBelge.kayit) ? sonKaydedilenBelge.kayit.kod : "";
        var kayitliTarih = (sonKaydedilenBelge&&sonKaydedilenBelge.kayit) ? sonKaydedilenBelge.kayit.tarih : "";
        alan.innerHTML = belgeGorselHtmlOlustur(g.musteri, g.sepet, g.tip, g.kur, g.kdv, kayitliKod, kanal, kayitliTarih);
        kosulSatirlariniSigdir(alan);

        // DÜZELTME: kaynak alan ekranın -9999px dışında durduğu için Android
        // html2canvas bazı cihazlarda alanın yalnızca kesişen bölümünü
        // yakalayabiliyordu. Aynı HTML/CSS'yi geçici bir yakalama kopyasına
        // alıp viewport içine taşıyoruz; gerçek sayfa ve kaynak alan kalıcı
        // olarak değiştirilmez.
        var kaynakId = alan.id;
        var yakalama = alan.cloneNode(true);
        alan.id = kaynakId + "-kaynak";
        yakalama.id = kaynakId;
        yakalama.style.position = "fixed";
        yakalama.style.left = "0px";
        yakalama.style.top = "0px";
        yakalama.style.right = "auto";
        yakalama.style.bottom = "auto";
        // 26.11.2026 — PNG yakalama alanı: cihazın kullanılabilir genişliği,
        // yalnızca her kenarda 1 CSS px boşluk bırakacak şekilde ölçülür.
        // İç wrapper'ın padding'i onclone içinde sıfırlanarak çift boşluk önlenir.
        var pngEkranGenisligi = Math.max(document.documentElement.clientWidth - 2, 320);
        yakalama.style.width = pngEkranGenisligi + "px";
        yakalama.style.height = "auto";
        yakalama.style.margin = "0 1px";
        yakalama.style.zIndex = "2147483647";
        yakalama.style.opacity = "0.001";
        yakalama.style.pointerEvents = "none";
        yakalama.style.backgroundColor = "#ffffff";
        // 03.12.2026 (Abdullah isteği): WhatsApp görselinde en üstteki FİYAT TEKLİFİ paneli ve en alttaki GENEL TOPLAM paneli görselin kenarında
        // kesik duruyordu — üst ve alta küçük boşluk (yanlar aynı, 1px).
        if(kanal === "whatsapp"){ yakalama.style.boxSizing = "border-box"; yakalama.style.padding = "8px 4px"; }
        document.body.appendChild(yakalama);
        if(kanal === "whatsapp"){
          // 06.12.2026: html2canvas tuval boyunu BU kopyadan alır — klondaki iç sıfırlamalar burada da yapılır ki ölçü aynı olsun
          // (yoksa alt kenar 1-2px kırpılıyordu); sonra üst = alt = 8px.
          [".mail-giden-yeni-form-tasarim", "#mailOnizlemeTablo"].forEach(function(s){
            var e = yakalama.querySelector(s); if(e){ e.style.width="100%"; e.style.maxWidth="none"; e.style.margin="0"; e.style.padding="0"; e.style.boxSizing="border-box"; }
          });
          var tb = yakalama.querySelector("table.belge-urun-tablo--giden");
          if(tb){ tb.style.width="100%"; tb.style.maxWidth="100%"; tb.style.margin="0"; tb.style.boxSizing="border-box"; }
          gorselBoslukEsitle(yakalama, 8);
        }

        function yakalamayiTemizle(){
          if(yakalama.parentNode) yakalama.parentNode.removeChild(yakalama);
          alan.id = kaynakId;
        }
        setTimeout(function(){
          var yakalamaGenislik = Math.max(yakalama.scrollWidth, yakalama.offsetWidth, 320);
          var yakalamaYukseklik = Math.max(yakalama.scrollHeight, yakalama.offsetHeight, 1);
          // 06.12.2026: tuval yüksekliği burada sabitlenir, ama klon ~1px farklı çıkabiliyor (alt kenar kırpılıyor / fazla boşluk
          // kalıyordu) → onclone'da içerik tuvalin içinde dikey ORTALANIR: üst boşluk = alt boşluk (≈ 8px).
          if(kanal === "whatsapp") yakalamaYukseklik = Math.round(yakalama.getBoundingClientRect().height) + 2;
          if(typeof HareketTablo !== "undefined" && HareketTablo.teslimatKenariCiz) HareketTablo.teslimatKenariCiz(yakalama);
          html2canvas(yakalama, {
            backgroundColor:"#ffffff",
            scale:2,
            useCORS:true,
            width:yakalamaGenislik,
            height:yakalamaYukseklik,
            windowWidth:Math.max(document.documentElement.clientWidth, yakalamaGenislik),
            windowHeight:Math.max(document.documentElement.clientHeight, yakalamaYukseklik),
            scrollX:0,
            scrollY:0,
            onclone:function(clonedDoc){
              var clonedArea = clonedDoc.getElementById(kaynakId);
              if(clonedArea){
                clonedArea.style.left = "0px";
                clonedArea.style.top = "0px";
                clonedArea.style.opacity = "1";
                clonedArea.style.position = "fixed";
                clonedArea.style.width = pngEkranGenisligi + "px";
                clonedArea.style.margin = "0 1px";
                clonedArea.style.padding = kanal === "whatsapp" ? "8px 4px" : "0";   // WhatsApp: üst/alt nefes payı clone'da da korunur
                clonedArea.style.boxSizing = "border-box";
                var formWrap = clonedArea.querySelector(".mail-giden-yeni-form-tasarim");
                if(formWrap){formWrap.style.width="100%";formWrap.style.maxWidth="none";formWrap.style.margin="0";formWrap.style.padding="0";formWrap.style.boxSizing="border-box";}
                var inner = clonedArea.querySelector("#mailOnizlemeTablo");
                if(inner){inner.style.width="100%";inner.style.maxWidth="none";inner.style.margin="0";inner.style.padding="0";inner.style.boxSizing="border-box";}
                var table = clonedArea.querySelector("table.belge-urun-tablo--giden");
                if(table){table.style.width="100%";table.style.maxWidth="100%";table.style.margin="0";table.style.boxSizing="border-box";}
                if(kanal === "whatsapp") gorselDikeyOrtala(clonedArea, yakalamaYukseklik);   // 06.12.2026: üst boşluk = alt boşluk
              }
            }
          }).then(function(canvas){
            yakalamayiTemizle();
            callback(canvas);
          }).catch(function(){
            yakalamayiTemizle();
            callback(null);
          });
        }, 120);
      }catch(e){ callback(null); }
    });
  }catch(e){ callback(null); }
}

// "Tabloyu Resim Olarak Kopyala" — devam eden bir mail/WhatsApp sohbetine
// yapıştırılabilsin diye görseli doğrudan SİSTEM PANOSUNA kopyalar (yeni bir
// paylaşım/gönderim açmaz, sadece kopyalar).
function tabloyuPanoyaKopyala(kanal, btnEl){
  var eskiMetin = btnEl.textContent;
  btnEl.textContent = "⏳ Hazırlanıyor...";
  btnEl.disabled = true;
  function eskiHaleDon(){ btnEl.textContent = eskiMetin; btnEl.disabled = false; }
  belgeGorseliniOlustur(kanal, function(canvas){
    if(!canvas){ eskiHaleDon(); alert("Görsel oluşturulamadı."); return; }
    if(!navigator.clipboard || typeof window.ClipboardItem === "undefined"){
      eskiHaleDon();
      alert("Bu tarayıcı doğrudan panoya kopyalamayı desteklemiyor. Bunun yerine aşağıdaki Gönder butonuyla paylaşabilirsin.");
      return;
    }
    canvas.toBlob(function(blob){
      if(!blob){ eskiHaleDon(); alert("Görsel oluşturulamadı."); return; }
      navigator.clipboard.write([new ClipboardItem({"image/png": blob})]).then(function(){
        btnEl.textContent = "✓ Kopyalandı! Mail/Sohbete yapıştırabilirsin";
        // 02.11.2026: görsel panoya kopyalanıp mail/WhatsApp sohbetine elle
        // yapıştırılıyor — bu da bir gönderim, kanal (W/M) kayda yazılmalı.
        gonderimKanaliniKaydet(kanal);
        // KÖK NEDEN DÜZELTMESİ (16.09.2026): buton "Kopyala VE Kaydet" diyordu
        // ama sadece kopyalıyordu — sepet/müşteri seçimi hiç temizlenmiyordu,
        // bu yüzden az sonra Ana Sayfa/Menü'ye basınca "Yarım Kalan İşlem"
        // uyarısı çıkıyordu. Artık kopyalama bittiğinde işlem de bitmiş
        // sayılıyor — aynı "gönderiliyor" ekranına geçiliyor.
        setTimeout(function(){ basariEkraninaGit("panoya"); }, 900);
      }).catch(function(err){
        eskiHaleDon();
        alert("Kopyalanamadı: " + (err && err.message ? err.message : "izin verilmedi"));
      });
    }, "image/png");
  });
}

// YENİ (04.10.2026) — konu metni tek yerden hesaplanıyor: hem mailOnizlemeAc
// (26.10.2026'dan beri "Yeni mail"in TEK akışı, bkz. aşağısı) hem de
// mailOnizlemeGonderBtn.onclick bunu kullanıyor.
function mailKonuOlustur(){
  var g = gonderBaglam;
  var TIP_ETIKET5 = {numune:"NUMUNE", teklif:"FİYAT TEKLİFİ", proforma:"PROFORMA FATURA", siparis:"SİPARİŞ"};
  var sehirEk = (g.musteri.sehir && g.musteri.sehir.trim()) ? (" - " + g.musteri.sehir.trim()) : "";
  return "*** " + TIP_ETIKET5[g.tip] + " *** " + g.musteri.ad + sehirEk;
}

// Mail önizlemesindeki Kaydet: zaten arşivlenmiş işlem kaydını,
// mail/WhatsApp gönderimi olmadan tamamlar. Arşiv kaydına dokunmaz.
// KAYDET → GÖNDERİM DURUMU (10.12.2026, Abdullah onayı): göndermeden kaydederken önce durum sorulur
// (Müşteri kendi onayladı / Zincir mail ile onay / Beklemede) ve kayda gonderimDurumu olarak yazılır;
// listelerde rozet olarak görünür. Pencere dışına dokunmak / ✕ vazgeçer (sayfada kalınır).
function sendIslemiKaydet(){
  var kayit=sonKaydedilenBelge&&sonKaydedilenBelge.kayit;
  if(!kayit || !kayit.ts){ hataGoster("İşlem arşiv kaydı doğrulanamadı. Kayıt tamamlanmadı."); return; }
  if(typeof GonderimDurumu === "undefined"){ sendIslemiKaydetUygula(); return; }
  var overlay=document.getElementById("mailOnizlemeOverlay");
  if(overlay) overlay.hidden=true;
  var tip=(typeof gonderBaglam!=="undefined" && gonderBaglam && gonderBaglam.tip) || kayit.tip || kayit.mod;
  GonderimDurumu.sec({
    secili: kayit.gonderimDurumu || "",
    serit: {ust:((typeof TipEtiket!=="undefined" && TipEtiket.uzun[tip]) || "Belge") + (kayit.kod ? " · " + kayit.kod : ""), alt:(sonKaydedilenBelge.musteri && sonKaydedilenBelge.musteri.ad) || kayit.musteri || ""},
    sec: function(d){
      SendData.alanlariGuncelle(tip, kayit.ts, {gonderimDurumu:d}, function(ok, err){
        if(!ok){ hataGoster("Gönderim durumu kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
        kayit.gonderimDurumu = d;
        sendIslemiKaydetUygula();
      });
    }
  });
}
function sendIslemiKaydetUygula(){
  try{
    var kayit=sonKaydedilenBelge&&sonKaydedilenBelge.kayit;
    if(!kayit || !kayit.ts){
      hataGoster("İşlem arşiv kaydı doğrulanamadı. Kayıt tamamlanmadı.");return;
    }
    var btn=document.getElementById("mailOnizlemeKaydetBtn");
    if(btn){btn.disabled=true;btn.textContent="✓ Kaydediliyor";}
    var overlay=document.getElementById("mailOnizlemeOverlay");
    if(overlay) overlay.hidden=true;
    try{
      localStorage.setItem("weiconv2_sepet","[]");
      localStorage.setItem("weiconv2_sepet_temizlendi_zamani",String(Date.now()));
      localStorage.removeItem("weiconv2_sepet_kur_override");
      localStorage.removeItem("weicon_secili_musteri");
      localStorage.removeItem("weiconv2_secili_iletisim");
      localStorage.removeItem("weiconv2_onceden_secilen_tip");
      localStorage.removeItem("weiconv2_son_kaydedilen_belge");
      localStorage.removeItem("weiconv2_sepet_musteri_baglantisi");
    }catch(e){}
    bilgiGoster("İşlem arşivde korundu. Mail/WhatsApp gönderilmeden tamamlandı.");
    window.location.href="home.html";
  }catch(e){
    var btn2=document.getElementById("mailOnizlemeKaydetBtn");
    if(btn2){btn2.disabled=false;btn2.textContent="✓ Kaydet (mail göndermeden)";}
    hataGoster("Mail göndermeden kayıt tamamlanamadı: "+e.message);
  }
}

function mailOnizlemeAc(){
  if(typeof kanalIzniVarMi === "function" && !kanalIzniVarMi("mail", true)) return;
  try{
    var g = gonderBaglam;
    var konu = mailKonuOlustur();
    document.getElementById("mailOnizlemeKonu").value = konu;
    document.getElementById("mailOnizlemeMetin").textContent = mesajMetniOlustur(g.musteri, g.sepet, g.tip, "mail");
    var mailNotOnceki = mailIslemNotu; if(mailOnizlemeBimNotu!==null) mailIslemNotu=mailOnizlemeBimNotu;
    document.getElementById("mailOnizlemeTablo").innerHTML = tamOnizlemeHtmlOlustur(g.musteri, g.sepet, g.tip, g.kur, g.kdv, "mail", g.kod);
    mailIslemNotu=mailNotOnceki;
    document.getElementById("mailOnizlemeOverlay").hidden = false;
    kosulSatirlariniSigdir(document.getElementById("mailOnizlemeTablo"));
    mailEngomuDugmeleriniGuncelle();
  }catch(e){ hataGoster("Mail önizleme açılamadı: " + e.message); }
}

function whatsappOnizlemeAc(){
  if(typeof kanalIzniVarMi === "function" && !kanalIzniVarMi("whatsapp", true)) return;
  try{
    var g = gonderBaglam;
    document.getElementById("whatsappOnizlemeAlici").value = document.getElementById("gonderTelefon").value.trim() || "(telefon girilmemiş)";
    document.getElementById("whatsappOnizlemeMetin").value = mesajMetniOlustur(g.musteri, g.sepet, g.tip, "whatsapp");
    document.getElementById("whatsappOnizlemeTablo").innerHTML = tamOnizlemeHtmlOlustur(g.musteri, g.sepet, g.tip, g.kur, g.kdv, "whatsapp", g.kod);
    document.getElementById("whatsappOnizlemeOverlay").hidden = false;
    kosulSatirlariniSigdir(document.getElementById("whatsappOnizlemeTablo"));
  }catch(e){ hataGoster("WhatsApp önizleme açılamadı: " + e.message); }
}

// "Sadece Tablo" önizlemesi (14.09.2026) — cari bilgi/mesaj metni OLMADAN,
// SADECE ürün tablosu (adet/liste/isk/net/toplam) + genel toplam. Devam eden
// bir mail zincirine yapıştırmak için — gönderim değil, salt kopyalama.
function tabloSadeceOnizlemeAc(){
  try{
    var g = gonderBaglam;
    var hesapla = function(u){ return CartData.hesapla(u, g.kur, g.kdv); };
    var toplam = 0;
    (g.sepet||[]).forEach(function(u){ var h = hesapla(u); if(h && h.toplamEuro!=null) toplam += h.toplamEuro; });
    document.getElementById("tabloSadeceAlan").innerHTML = HareketTablo.grupHtml({
      urunler: g.sepet, hesapla: hesapla, genelToplam: toplam, kur: g.kur,
      primGizli: true, kurPanelGizli: true
    });
    document.getElementById("tabloSadeceOverlay").hidden = false;
  }catch(e){ hataGoster("Tablo önizleme açılamadı: " + e.message); }
}
function tabloSadeceKopyala(btnEl){
  var eskiMetin = btnEl.textContent;
  btnEl.textContent = "⏳ Hazırlanıyor...";
  btnEl.disabled = true;
  var alan = document.getElementById("tabloSadeceAlan");
  function eskiHaleDon(){ btnEl.textContent = eskiMetin; btnEl.disabled = false; alan.classList.remove("net-tl-gizle"); }
  html2canvasYukle(function(){
    if(typeof html2canvas === "undefined"){ eskiHaleDon(); alert("Görsel oluşturulamadı."); return; }
    // NET TL SATIRI (01.10.2026, Abdullah'ın isteğiyle): ekranda görünen TL
    // karşılığı, ofise/mail'e giden bu kopyada OLMAMALI — sadece EURO kalır.
    // Kopyalama bitince (başarılı ya da başarısız fark etmez) ekrana geri
    // getiriliyor.
    alan.classList.add("net-tl-gizle");
    if(typeof HareketTablo !== "undefined" && HareketTablo.teslimatKenariCiz) HareketTablo.teslimatKenariCiz(alan);
    html2canvas(alan, {backgroundColor:"#ffffff", scale:2}).then(function(canvas){
      canvas.toBlob(function(blob){
        if(!blob || !navigator.clipboard || typeof window.ClipboardItem === "undefined"){
          eskiHaleDon(); alert("Bu tarayıcı doğrudan panoya kopyalamayı desteklemiyor.");
          return;
        }
        navigator.clipboard.write([new ClipboardItem({"image/png": blob})]).then(function(){
          btnEl.textContent = "✓ Kopyalandı! Mail/Sohbete yapıştırabilirsin";
          alan.classList.remove("net-tl-gizle");
          setTimeout(eskiHaleDon, 2200);
        }).catch(function(err){
          eskiHaleDon();
          alert("Kopyalanamadı: " + (err && err.message ? err.message : "izin verilmedi"));
        });
      }, "image/png");
    }).catch(function(){ eskiHaleDon(); alert("Görsel oluşturulamadı."); });
  });
}

// Kısa süreli yeşil başarı bildirimi (01.10.2026) — hataGoster ile aynı
// mantık, sadece başarı rengiyle; Zinciri Cevapla tek dokunuşluk kopyalama
// sonrası ekran değişmeden önce kısa bir onay göstermek için.
function basariBildirimGoster(mesaj){
  var kutu = document.createElement("div");
  kutu.textContent = "✓ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#1e8e5a;color:#fff;padding:10px;border-radius:8px;font-size:13px;font-weight:700;text-align:center;z-index:99999;";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 1700);
}

// ZİNCİRİ CEVAPLA (01.10.2026, Abdullah'ın isteğiyle) — "Mail" tuşunun
// açtığı seçim kutusundaki ikinci seçenek. Hiçbir önizleme ekranı AÇMAZ,
// hiçbir mail/paylaşım penceresi TETİKLEMEZ (bir web sayfası telefonun
// mail uygulamasını gelen kutusuna/zincire açacak şekilde başlatamıyor —
// platform kısıtı). DÜZELTME (01.10.2026, 3. tur): "text/html" + ayrı
// resim gömme denemesi Abdullah'ın gerçek cihazında (Outlook/Android)
// TEST EDİLDİ ve işe yaramadı — Outlook panodaki metni/HTML'i yok sayıp
// direkt resmi aldı, yani metin+tablo yine TEK görsel olarak geldi. Bu,
// "zengin biçim yapıştırma" ihtimalinin bu uygulamada gerçekleşmediğini
// KANITLADI; aynı yöntemi başka varyasyonlarla denemek artık kanıta değil
// varsayıma dayanır. Bu yüzden EN GÜVENİLİR/ÇALIŞTIĞI DOĞRULANMIŞ yönteme
// dönüldü: KONU (kalın üst satır) + mesaj metni + cari bilgi + ürün
// tablosunun TAMAMI TEK bir görsel olarak panoya kopyalanır. KONU metni
// AYRICA düz metin olarak da panoya ekleniyor — resim kabul etmeyen, sade
// düz metin alan bir kutuya (ör. Konu kutusu) yapıştırılırsa oraya otomatik
// düz metin gelir; bu kısım platform kısıtına takılmıyor çünkü iki farklı
// alan türü arasında seçimi uygulamanın kendisi yapıyor, biz zorlamıyoruz.
//
// YENİ DENEME (01.10.2026, 4. tur, Abdullah'ın "mutlaka bir çözüm bul"
// isteğiyle): Android'de bir web sayfasının bir uygulamayı YENİ BİR TASLAK
// AÇMADAN, sadece o uygulamanın kendi ana ekranını açacak şekilde
// başlatmasını sağlayan "intent://" bağlantı türü var — mailto: ile KARIŞTIRILMAMALI,
// mailto: her zaman yeni taslak açar, intent:// ise uygulamayı paket adıyla
// doğrudan (compose değil, normal açılışıyla) başlatır. Bu, Abdullah'ın en
// başta istediği "mail uygulamasını aç, yeni mail sayfası değil" isteğiyle
// birebir örtüşüyor. SADECE Android'de çalışır (iOS/Apple buna izin
// vermiyor — platform kısıtı burada da geçerli) ve hedef uygulamanın
// (Outlook) cihazda kurulu olmasına bağlıdır. Daha önce denenmemiş, test
// edilmesi gerekiyor — kopyalama bitince kısa bir gecikmeyle deneniyor;
// başarısız olursa (iOS'ta, Outlook kurulu değilse veya tarayıcı
// desteklemiyorsa) sessizce hiçbir şey olmaz, kullanıcı sayfada kalır ve
// panodaki içerik zaten kopyalanmış durumda — zarar vermez.
// iOS/iPadOS TESPİTİ (30.10.2026, Abdullah'ın iPad 9'da bildirdiği hata —
// ekran görüntüsüyle doğrulandı, "Konu: Merhaba," hâlâ çıkıyordu): 28.10.2026
// tarihli düzeltme SADECE /iPhone|iPad|iPod/ için navigator.userAgent'a
// bakıyordu — ama iPadOS 13'ten beri Safari'nin VARSAYILAN User-Agent'ı
// "iPad" YAZMIYOR, bir Mac masaüstü gibi görünüyor (Apple'ın kendi, bilinen
// davranışı — "isteğe bağlı masaüstü sitesi" kapalıyken bile). Bu yüzden
// iPhone'da düzelen "Konu: Merhaba," hatası iPad'de HİÇ düzelmemiş —
// koşul hiç true olmuyordu. Artık UA kontrolüne EK olarak, Apple'ın kendi
// önerdiği gerçek-iPad tespiti de var: navigator.platform "MacIntel" VE
// dokunmatik ekran (maxTouchPoints>1) — gerçek Mac'lerde (fare/trackpad)
// maxTouchPoints 0'dır, iPad'de >1'dir.
function iosCihazMi(){
  try{
    var ua = navigator.userAgent || "";
    if(/iPhone|iPad|iPod/i.test(ua)) return true;
    return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  }catch(e){ return false; }
}
function mailUygulamasiniAcmayiDene(){
  try{
    var ua = navigator.userAgent || "";
    if(!/Android/i.test(ua)) return;
    window.location.href = "intent://#Intent;package=com.microsoft.office.outlook;category=android.intent.category.LAUNCHER;action=android.intent.action.MAIN;end";
  }catch(e){}
}
function zinciriCevaplaKopyala(){
  if(typeof kanalIzniVarMi === "function" && !kanalIzniVarMi("mail", true)) return;
  try{
    html2canvasYukle(function(){
      try{
        if(typeof html2canvas === "undefined"){ alert("Görsel oluşturulamadı."); return; }
        var g = gonderBaglam;
        var kayitliKod = (sonKaydedilenBelge&&sonKaydedilenBelge.kayit) ? sonKaydedilenBelge.kayit.kod : "";
        var kayitliTarih = (sonKaydedilenBelge&&sonKaydedilenBelge.kayit) ? sonKaydedilenBelge.kayit.tarih : "";
        var alan = document.getElementById("belgeGorselAlani");
        // DÜZELTME (12.10.2026, Abdullah'ın isteğiyle): KONU satırı artık
        // kopyalanan görsele HİÇ eklenmiyor — Konu'yu kendisi elle girecek.
        // DÜZELTME (08.11.2026, Abdullah'ın isteğiyle): mesaj METNİ de görsele
        // artık HİÇ eklenmiyor — Outlook panodaki metni yok sayıp sadece resmi
        // aldığı için metin zincire resmin içinde (okunaksız/istenmeyen) geliyordu.
        // Kopyalanan görselde SADECE müşteri cari kartı + işlem (ürün) tablosu var;
        // zincir mailin metnini kendisi yazıyor.
        var mailCopyNotOnceki=mailIslemNotu; if(mailOnizlemeBimNotu!==null) mailIslemNotu=mailOnizlemeBimNotu;
        alan.innerHTML = belgeGorselHtmlOlustur(g.musteri, g.sepet, g.tip, g.kur, g.kdv, kayitliKod, "mail", kayitliTarih);
        mailIslemNotu=mailCopyNotOnceki;
        kosulSatirlariniSigdir(alan);
        setTimeout(function(){
          if(typeof HareketTablo !== "undefined" && HareketTablo.teslimatKenariCiz) HareketTablo.teslimatKenariCiz(alan);
          html2canvas(alan, {backgroundColor:"#ffffff", scale:2}).then(function(canvas){
            canvas.toBlob(function(blob){
              if(!blob || !navigator.clipboard || typeof window.ClipboardItem === "undefined"){
                alert("Bu tarayıcı doğrudan panoya kopyalamayı desteklemiyor.");
                return;
              }
              // DÜZELTME (01.10.2026, Abdullah'ın isteğiyle): artık KONU metni
              // panoya ayrıca düz metin olarak eklenmiyor — konuyu kendisi elle
              // yazacak. Sadece görsel (cari kart + işlem tablosu) kopyalanıyor.
              var panoOgesi = new ClipboardItem({"image/png": blob});
              navigator.clipboard.write([panoOgesi]).then(function(){
                gonderimKanaliniKaydet("mail");
                // 25.11.2026 — ZİNCİR MAIL: PNG panoya kopyalandıktan sonra
                // paylaşım/compose penceresi açılmaz. Android'in mail uygulaması
                // ana ekranı (gelen kutusu) hedeflenir; kullanıcı mevcut zinciri seçer.
                // Android intent desteği cihaz/app bazında değişebilir.
                basariBildirimGoster("İşlem formu kopyalandı. Mail gelen kutusu açılıyor; ilgili zincire yapıştırabilirsiniz.");
                var ua = navigator.userAgent || "";
                if(/Android/i.test(ua)){
                  try{
                    window.location.href = "intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_EMAIL;end";
                  }catch(e){
                    setTimeout(function(){ mailUygulamasiniAcmayiDene(); }, 350);
                  }
                }
                setTimeout(function(){ basariEkraninaGit("panoya"); }, 1800);
              }).catch(function(err){
                alert("Kopyalanamadı: " + (err && err.message ? err.message : "izin verilmedi"));
              });
            }, "image/png");
          }).catch(function(){ alert("Görsel oluşturulamadı."); });
        }, 60);
      }catch(e){ hataGoster("Zincir kopyalama hatası: " + e.message); }
    });
  }catch(e){ hataGoster("Zincir kopyalama hatası: " + e.message); }
}

function gonderimKanaliniKaydet(kanal){
  try{
    if(!sonKaydedilenBelge || !sonKaydedilenBelge.kayit || !gonderBaglam) return;
    // 02.11.2026 DÜZELTME: eskiden ReportsData.kaydiAlanGuncelle çağrılıyordu
    // ama ReportsData bu sayfada yüklü DEĞİL — hata sessizce yutuluyor, kanal
    // (W/M harfi) kayda hiç yazılmıyordu. Bkz. send-data.js kanalKaydet().
    SendData.kanalKaydet(gonderBaglam.tip, sonKaydedilenBelge.kayit.ts, kanal, function(basarili, err){
      if(!basarili) console.error("Gönderim kanalı kaydedilemedi:", err);
    });
  }catch(e){ console.error("Gönderim kanalı kaydedilemedi:", e); }
}

// 07.12.2026 (Abdullah isteği): panelde kapatılan kanalın (Gönderim Kanalları izni) tuşu iletişim
// panelinde gizlenir; izinler sayfa açılışından sonra çözülebildiği için panel her açılışta yeniden bakar.
function kanalTuslariniGuncelle(){
  var mt = document.getElementById("btnUstMetin");
  if(mt) mt.style.display = (typeof MetinBelge !== "undefined" && MetinBelge.izinVar()) ? "" : "none";
  var iz = function(k){ return typeof izinVarMi !== "function" || izinVarMi(k); };
  var pd = document.getElementById("btnUstPdf");
  if(pd) (pd.closest(".iletisim-secenek-pdf-sarmal") || pd).style.display = iz("pdfGonder") ? "" : "none";
  if(typeof kanalIzniVarMi !== "function") return;
  var wa = document.getElementById("btnUstWhatsapp"), mb = document.getElementById("btnUstMail");
  if(wa) wa.style.display = (kanalIzniVarMi("whatsapp") && iz("pngGonder")) ? "" : "none";   // WhatsApp tuşu PNG tablo gönderir
  if(mb) (mb.closest(".iletisim-secenek-mail-sarmal") || mb).style.display = kanalIzniVarMi("mail") ? "" : "none";
}
// 📝 METİN İLE GÖNDERİM (07.12.2026, Abdullah onayı): Gönder bağlamından (müşteri, cari koşullar, seçili adres
// ve yetkili, sepet) düz metin belgesi penceresi — bkz. metin-belge.js.
function metinPenceresiAc(kanal){
  var o = metinBelgeVerisi();
  if(!o) return;
  if(kanal) o.kanal = kanal;   // tek Gönder penceresinden: yalnız seçilen kanalın gönder tuşu
  MetinBelge.ac(o);
}
function metinBelgeVerisi(){
  if(typeof MetinBelge === "undefined"){ hataGoster("Metin modülü yüklenemedi."); return null; }
  var g = gonderBaglam;
  if(!g){ hataGoster("Paylaşım içeriği hazır değil."); return null; }
  var m = g.musteri || {};
  var yetkililer = m.iletisimler || [];
  var secim = {};
  try{ secim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
  var y = seciliYetkililerDizisi(yetkililer, secim, yetkililer[0])[0] || null;
  function adresMetni(a){ return a ? [a.adres || "", ""].join("").trim() : ""; }
  var ilce = [m.sehir, m.il].filter(function(x){ return x && String(x).trim(); }).join(" / ");
  var fAdr = adresMetni(seciliAdresler.faturaAdresi);
  var tAdr = adresMetni(seciliAdresler.teslimatAdresi);
  var telEl = document.getElementById("gonderTelefon"), epEl = document.getElementById("gonderEposta");
  return {
    tip: g.tip, kod: g.kod || "", tarih: new Date(),
    musteri: {ad: m.ad || "", kod: m.musteriKodu || m.id || ""},
    cari: {
      adres: [fAdr, ilce].filter(Boolean).join(fAdr && ilce ? ", " : ""),
      teslimat: tAdr,
      yetkili: y ? {isim: y.isim || "", telefon: y.telefon || "", eposta: y.eposta || ""} : null,
      vade: vadeGosterimMetni(m.vade), fatura: m.fatura || "", kargo: m.kargo || ""
    },
    urunler: g.sepet || [], kur: g.kur, kdv: g.kdv,
    hesapla: function(u){ return CartData.hesapla(u, g.kur, g.kdv); },
    telefon: (telEl && telEl.value.trim()) || (y && y.telefon) || "",
    eposta: (epEl && epEl.value.trim()) || (y && y.eposta) || "",
    mailKonu: (typeof mailKonuOlustur === "function") ? mailKonuOlustur() : ""
  };
}

// 📤 TEK GÖNDER PENCERESİ (07.12.2026, Abdullah onayı): Gönder → ne gönderilsin (PNG Tablo / PDF / Metin)
// → ne yapılsın (WhatsApp / Mail / Kopyala). Seçime göre mevcut akışlar çalışır — bkz. gonder-secim.js.
function gonderSecimUygula(secim){
  var kanal = secim.kanal;
  // 08.12.2026 (Abdullah onayı — Öneri A): Kopyala artık bir yol — Metin → yazı, PNG → tablo görseli panoya.
  if(secim.kopyala){
    if(secim.belge === "metin"){ var ok = metinBelgeVerisi(); if(ok) MetinBelge.metniKopyala(ok); return; }
    if(secim.belge === "png"){
      GonderSecim.gorseliPanoya(new Promise(function(coz, reddet){
        belgeGorseliniOlustur("whatsapp", function(canvas){
          if(!canvas){ reddet(new Error("Görsel oluşturulamadı")); return; }
          canvas.toBlob(function(blob){ if(blob) coz(blob); else reddet(new Error("Görsel oluşturulamadı")); }, "image/png");
        });
      }));
    }
    return;
  }
  if(secim.belge === "metin"){ metinPenceresiAc(kanal); return; }
  // 09.12.2026 (Abdullah onayı — "yeni rota"): bu sayfa artık belgenin ÖNİZLEMESİ (Sepet'te "Önizleme" ile
  // açılır); Gönder penceresi yalnız WhatsApp / Mail sorar. Mail → konu + mesaj otomatik, mail uygulaması
  // doğrudan açılır (ayrı Mail Önizleme adımı yok — belge zaten bu sayfada görüldü).
  // 10.12.2026 (Abdullah onayı): Gönder penceresinde eklenen fotoğraf / PDF'ler (secim.ekler) tabloyla birlikte paylaşılır.
  if(secim.belge === "png"){ if(kanal === "mail") gonderTiklandi("mail", mailKonuOlustur(), secim.ekler); else gonderTiklandi("whatsapp", null, secim.ekler); return; }
  if(secim.belge === "pdf") belgePdfGonder(kanal);
}
// PDF: Gönder ekranının tablolu PDF'i (teklif-pdf.js, müşteriye giden: müşteri kodu ve prim gizli) paylaş ekranıyla.
function belgePdfGonder(kanal){
  if(typeof kanalIzniVarMi === "function" && !kanalIzniVarMi(kanal, true)) return;
  if(!sonKaydedilenBelge || !sonKaydedilenBelge.kayit){ hataGoster("PDF oluşturulamadı: kayıt bulunamadı."); return; }
  if(typeof TeklifPdf === "undefined" || typeof TeklifPdf.olustur !== "function"){ hataGoster("PDF oluşturulamadı: PDF modülü yüklenemedi. İnternet bağlantını kontrol et."); return; }
  var konu = mailKonuOlustur();
  if(kanal === "mail" && navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(konu).then(function(){ bilgiGoster("Mail konusu panoya kopyalandı"); }).catch(function(){});
  }
  TeklifPdf.olustur(sonKaydedilenBelge.kayit, sonKaydedilenBelge.musteri, {musteriKoduGizli: true, primGizli: true}).then(function(doc){
    var ad = (sonKaydedilenBelge.kayit.kod || "Teklif") + ".pdf";
    gonderimKanaliniKaydet(kanal);
    GonderSecim.dosyaPaylas(doc.output("blob"), ad, "application/pdf", kanal === "mail" ? konu : "", "", function(paylasildi){ if(paylasildi) basariEkraninaGit(kanal); });
  }).catch(function(err){ hataGoster("PDF oluşturulamadı: " + (err && err.message ? err.message : "bilinmeyen hata")); });
}
function gonderTiklandi(kanal, ozelKonu, ekler){
  ekler = (ekler && ekler.length) ? ekler : [];
  if(typeof kanalIzniVarMi === "function" && !kanalIzniVarMi(kanal, true)) return;   // 07.12.2026: panel izni
  try{
    gonderimKanaliniKaydet(kanal);
    // Gönderim tetiklenince artık HİÇBİR ŞEY silinmiyor — mail/WhatsApp
    // uygulaması açılırken veya sonrasında kullanıcı geri gelip
    // düzeltme yapmak isteyebilir. Sepet/müşteri sadece "✓ Gönderimi
    // Bitir"e basılınca veya Ana Sayfa/Menü'ye gidilince temizlenir
    // (bkz. İletişim - Gönder popup'ındaki "Kaydet çık" ve yarim-kalan-uyari.js).
    var metin = kanal === "whatsapp" ? "Merhaba,\nİstediğiniz ürün için FİYAT BİLGİSİ ektedir." : document.getElementById("gonderMetin").value;
    var g = gonderBaglam;
    var TIP_ETIKET4 = {numune:"NUMUNE", teklif:"FİYAT TEKLİFİ", proforma:"PROFORMA FATURA", siparis:"SİPARİŞ"};

    var dosyaAdi = TIP_ETIKET4[g.tip].replace(/\s/g,"_") + "_" + g.musteri.ad.replace(/[^a-zA-Z0-9]+/g,"_") + ".png";
    var konuMetni = ozelKonu || ("*** " + TIP_ETIKET4[g.tip] + " *** " + g.musteri.ad + (g.musteri.sehir ? " - " + g.musteri.sehir : ""));
    // Mail gönderiminde ekrana gösterilen otomatik konu metnini panoya kopyala.
    if(kanal === "mail" && navigator.clipboard && navigator.clipboard.writeText){navigator.clipboard.writeText(konuMetni).then(function(){bilgiGoster("Mail konusu panoya kopyalandı");}).catch(function(){hataGoster("Mail konusu panoya kopyalanamadı");});}

    belgeGorseliniOlustur(kanal, function(canvas){
      if(!canvas){
        metinTabanliGonder(kanal, konuMetni);
        return;
      }
      canvas.toBlob(function(blob){
        if(!blob){ metinTabanliGonder(kanal, konuMetni); return; }
        var dosya = new File([blob], dosyaAdi, {type:"image/png"});
        // Madde 1 (22.09.2026): mail'e konu (title) zaten ayrı alanla
        // gidiyor — gövdeye (text) bir daha eklenmiyordu ama burada ikinci
        // kez ekleniyordu, mail gövdesinde konu satırı tekrar çıkıyordu.
        // Artık gövde SADECE metin, kanal ne olursa olsun.
        // DUZELTME (28.09.2026, Abdullah'in bildirdigi hata): burada mail
        // metnine de U+2028 uygulaniyordu - bu SADECE metinTabanliGonder()
        // icindeki mailto: linki icin (iOS Mail'in mailto govdesinde \n'i
        // fazladan paragraf bosluğu yapmasi) gerekliydi. navigator.share
        // (asil kullanilan yol, resim EKI ile giden) icin U+2028 bircok
        // Android mail uygulamasinda (Gmail/Outlook) HIC satir atlamiyor -
        // Merhaba, ile devami bitisik gorunuyordu. navigator.share'e giden
        // metin artik normal \n ile, oldugu gibi gidiyor.
        //
        // DÜZELTME (05.10.2026, Abdullah'ın iPad 9'da bildirdiği hata —
        // ekran görüntüsüyle doğrulandı): iOS'ta bazı mail uygulamaları
        // navigator.share()'deki "title"ı yok sayıp Konu alanını "text"in
        // İLK SATIRIYLA dolduruyor (bilinen bir iOS Web Share API kısıtı —
        // Apple henüz düzeltmedi) — bu yüzden Konu kutusunda hesaplanan
        // konuMetni yerine mesajın ilk satırı ("Merhaba,") görünüyordu. O
        // zaman çözüm olarak SADECE mail kanalında, gövdenin (text) İLK
        // SATIRI olarak konuMetni de eklenmişti.
        // GERİ ALINDI (06.10.2026, Abdullah'ın bildirdiği hata — Outlook
        // ekran görüntüsüyle doğrulandı): KONU metni zaten ayrıca panoya
        // düz metin olarak kopyalanıyor (bkz. yukarıdaki
        // navigator.clipboard.writeText(konu) çağrıları) — gövdeye bir de
        // burada eklenince mail gövdesinde KONU metni İKİ KEZ görünüyordu.
        // Gövde artık kanal farketmeksizin SADECE mesaj metni.
        //
        // DÜZELTME (20.10.2026, Abdullah'ın iPhone'da bildirdiği hata, Mail
        // ekran görüntüsüyle doğrulandı): "Merhaba," satırı ile devamı
        // arasında olması gerekenden çok daha büyük bir boşluk çıkıyordu.
        // Sebep yukarıdaki 28.09.2026 notuyla aynı kökten: iOS Mail,
        // paylaşım sayfasından gelen metindeki her normal satır sonunu ayrı
        // bir PARAGRAF gibi işleyip aralarına ekstra boşluk ekliyor (mailto
        // gövdesindeki aynı sorunun navigator.share sürümü). 28.09.2026'da
        // bu, mail kanalı dahil TÜM paylaşımlar için özel bir satır-ayırıcı
        // karaktere çevrilmeye çalışılmış ama o zaman Android'deki
        // Gmail/Outlook satırı hiç atlamaz hale gelmiş, o yüzden geri
        // alınmıştı. Artık sadece iOS cihazlarda (iPhone/iPad), ve sadece
        // mail kanalında, aynı özel karakter kullanılıyor; Android'de (S22)
        // ve WhatsApp'ta hiçbir şey değişmedi, davranışları eskisi gibi.
        var paylasimMetni = metin;
        if(kanal === "mail" && iosCihazMi()){
          var satirAyiriciOzelKarakter = String.fromCharCode(8232);
          // DÜZELTME (28.10.2026, Abdullah onayı — "Konu: Merhaba," hatası,
          // mockup üzerinden onaylandı — Seçenek A): yukarıdaki 05.10.2026
          // notunda açıklanan iOS kısıtı yüzünden bazı Mail uygulamaları
          // Konu kutusunu "title" yerine gövdenin (text) İLK SATIRIYLA
          // dolduruyordu — mesaj şablonları "Merhaba," ile başladığından
          // Konu'da "Merhaba," görünüyordu. Gövdenin elimizdeki TEK
          // kaldıraç olması nedeniyle (Web Share API'de Konu/gövde ayrı
          // taşınmıyor), gövdenin ilk satırı artık SADECE mail+iOS'ta tek
          // bir "." oluyor: "title"ı doğru okuyan uygulamalarda Konu zaten
          // doğru gelir, gövde üstünde fazladan bir "." satırı görünür;
          // "title"ı yok sayan uygulamalarda ise Konu'da "Merhaba," yerine
          // "." görünür. WhatsApp ve Android hiç etkilenmez.
          paylasimMetni = "." + satirAyiriciOzelKarakter + metin.split("\n").join(satirAyiriciOzelKarakter);
        }

        // WhatsApp Android dosya paylaşımında caption/text alanını bazı sürümlerde taşımıyor.
        // Metni önceden panoya kopyala; kullanıcı WhatsApp açıklama alanına yapıştırabilir.
        if(kanal === "whatsapp" && navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(paylasimMetni).then(function(){bilgiGoster("WhatsApp mesaj metni kopyalandı; WhatsApp açıklama alanına yapıştırabilirsiniz.");}).catch(function(){});
        }
        // 10.12.2026: ek dosyalar (müşteri onay belgesi vb.) tablonun ardından aynı paylaşıma eklenir.
        var dosyalar = [dosya].concat(ekler);
        if(ekler.length && navigator.canShare && !navigator.canShare({files:dosyalar}) && navigator.canShare({files:[dosya]})){
          if(!confirm("Bu cihaz eklediğin dosyaları tabloyla birlikte paylaşamıyor. Yalnız işlem tablosu gönderilsin mi?")) return;
          dosyalar = [dosya];
        }
        if(navigator.canShare && navigator.canShare({files:dosyalar})){
          navigator.share({files:dosyalar, title:konuMetni, text:paylasimMetni}).then(function(){
            basariEkraninaGit(kanal);
          }).catch(function(err){
            if(err && err.name!=="AbortError") hataGoster("Paylaşım penceresi kapatıldı.");
          });
        } else {
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url; a.download = dosyaAdi;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          URL.revokeObjectURL(url);
          alert("Bu cihazda direkt paylaşım desteklenmiyor — belge görseli indirildi. Şimdi " + (kanal==="whatsapp"?"WhatsApp":"Mail") + " açılacak, resmi elle ekleyebilirsin.");
          metinTabanliGonder(kanal);
        }
      }, "image/png");
    });
  }catch(e){ hataGoster("Gönderim başlatılamadı: " + e.message); }
}

function basariEkraninaGit(kanal){
  try{
    localStorage.setItem("weiconv2_gonderim_kanali", JSON.stringify({
      kanal: kanal,
      musteriAd: (gonderBaglam && gonderBaglam.musteri && gonderBaglam.musteri.ad) || ""
    }));
  }catch(e){}
  window.location.href = "gonderim-basarili.html";
}

// KURAL (25.09.2026, Abdullah'in istegiyle ESKI DUZENE DONULDU): Mail
// artik mailto: DEGIL, tekrar navigator.share (dosya paylasimi)
// kullaniyor — gonderTiklandi("mail", konu) WhatsApp ile birebir ayni
// yolu izliyor. Sebep: mailto hicbir istemcide gercek dosya EKI
// desteklemiyordu (sadece panoya kopyala + elle yapistir), Abdullah
// bunu istemedi. navigator.share ile belge gorseli GERCEK EK olarak
// gidiyor, konu (title) ve mesaj (text) otomatik doluyor — tek elle
// yapilan sey KIME adresini Mail uygulamasinda yazmak (Web Share
// API'de zaten hicbir zaman bir "kime" alani yoktu, bu JS'ten
// doldurulamaz — platform kisiti, oncesinde de hep elle giriliyordu).
var VARSAYILAN_OFIS_EPOSTA = "ofis@weicon.com.tr";

function metinTabanliGonder(kanal, ozelKonu){
  var metin = document.getElementById("gonderMetin").value;
  if(kanal === "whatsapp"){
    var telefon = typeof whatsappNumarasi === "function" ? whatsappNumarasi(document.getElementById("gonderTelefon").value) : "";
    var url = telefon ? ("https://wa.me/"+telefon+"?text="+encodeURIComponent(metin)) : ("https://api.whatsapp.com/send?text="+encodeURIComponent(metin));
    window.open(url, "_blank");
  } else {
    var eposta = document.getElementById("gonderEposta").value.trim();
    var konu = ozelKonu || (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON');
    // Madde 7 (22.09.2026): iOS/iPadOS Mail, mailto: gövdesindeki her \n'i
    // ayrı bir paragraf gibi işleyip aralarına fazladan boşluk ekliyor.
    // Unicode Line Separator (U+2028) bunu önlüyor — aynı görünür satır
    // sonu, paragraf boşluğu olmadan.
    var govde = metin.replace(/\n/g, "\u2028");
    var url2 = "mailto:"+encodeURIComponent(eposta)+"?subject="+encodeURIComponent(konu)+"&body="+encodeURIComponent(govde);
    window.open(url2, "_blank");
  }
  // Gönderim tetiklendikten sonra artık aynı önizleme/paylaşım ekranları
  // tekrar tekrar açık kalmıyor — sade bir "gönderiliyor" ekranına geçiliyor
  // (14.09.2026, Abdullah'ın onayladığı tasarım).
  basariEkraninaGit(kanal);
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();

  // MAIL ÖNİZLEME İ MENÜSÜ (14.11.2026): Cari Kart ve Belge Önizleme'deki
  // ortak İ menüsü burada da aynı iki işlemi sunar. Mevcut gönderim akışına
  // ve mail içeriğine müdahale etmez.
  var mailBilgiBtn = document.getElementById("btnMailOnizlemeBilgi");
  var mailBilgiOverlay = document.getElementById("mailBilgiMenuOverlay");
  var mailBilgiMenu = document.getElementById("mailBilgiMenu");
  function mailBilgiMenuKapat(){
    if(mailBilgiOverlay) mailBilgiOverlay.hidden = true;
    if(mailBilgiBtn) mailBilgiBtn.classList.remove("ub-bilgi-secili");
  }
  function mailBilgiMenuAc(){
    if(!mailBilgiBtn || !mailBilgiOverlay || !mailBilgiMenu) return;
    mailBilgiOverlay.hidden = false;
    // YATAY PENCERE (03.12.2026, Abdullah onayı): görünüm/konum islem-pencere.js (Belge Önizleme ile aynı)
    var g0 = gonderBaglam || {};
    var tur0 = (g0.tip && typeof TipEtiket !== "undefined" && TipEtiket.uzun[g0.tip]) ? TipEtiket.uzun[g0.tip] : "";
    IslemPencere.hazirla(mailBilgiMenu, {baslik:"Cari ve İşlem", ikon:"cari", serit: (g0.musteri ? {ust: tur0 || g0.musteri.ad, alt: tur0 ? g0.musteri.ad : ""} : null), kapat: mailBilgiMenuKapat});
    mailBilgiBtn.classList.add("ub-bilgi-secili");
  }
  if(mailBilgiBtn && mailBilgiOverlay && mailBilgiMenu){
    mailBilgiBtn.onclick = function(){
      if(!mailBilgiOverlay.hidden){ mailBilgiMenuKapat(); return; }
      mailBilgiMenuAc();
    };
    mailBilgiOverlay.addEventListener("click", function(ev){
      if(ev.target === mailBilgiOverlay) mailBilgiMenuKapat();
    });
    document.getElementById("btnMailCariDuzenle").onclick = function(){
      mailBilgiMenuKapat();
      var m = gonderBaglam && gonderBaglam.musteri;
      if(!m){ hataGoster("Müşteri bilgisi henüz hazır değil."); return; }
      try{ CustomerData.sec(m); CustomerData.sonGoruntulendi(m.ad); }catch(e){}
      try{ localStorage.setItem("weiconv2_cari_duzenle_ac", "1"); }catch(e){}
      window.location.href = "customer-cari-kart.html";
    };
    document.getElementById("btnMailIslemAyrinti").onclick = function(){
      mailBilgiMenuKapat();
      var m = gonderBaglam && gonderBaglam.musteri;
      if(!m){ hataGoster("Müşteri bilgisi henüz hazır değil."); return; }
      try{ CustomerData.sec(m); CustomerData.sonGoruntulendi(m.ad); }catch(e){}
      window.location.href = "customer-detail.html";
    };
    window.addEventListener("resize", function(){
      if(mailBilgiOverlay && !mailBilgiOverlay.hidden) mailBilgiMenuAc();
    });
  }
  // Menü butonu artık yarim-kalan-uyari.js tarafından yönetiliyor (sepette
  // ürün + seçili müşteri varsa uyarıp sonra temizleyip gidiyor).

  // cart.html'in az önce yazdığı kayıt bağlamını oku — yoksa (örn. sayfaya
  // doğrudan URL ile girildiyse) Sepet'e geri gönder.
  var kayitliBaglam = null;
  try{ kayitliBaglam = JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge")||"null"); }catch(e){}
  if(!kayitliBaglam || !kayitliBaglam.musteri || !kayitliBaglam.sepet){
    window.location.href = "cart.html";
    return;
  }
  sonKaydedilenBelge = {kayit: kayitliBaglam.kayit, musteri: kayitliBaglam.musteri};
  mailIslemNotu=String((kayitliBaglam.kayit&&kayitliBaglam.kayit.mailNot)||"");

  // GÜNCEL MÜŞTERİ VERİSİ (WG.090926.196): sipariş kaydedildikten SONRA
  // Cari Kart'a eklenen/değiştirilen yetkili kişi, fatura/teslimat adresi
  // vb. bilgiler burada eski (kayıt anındaki) görünmesin diye, müşteri
  // kaydı ID'siyle Firebase'den bir kez tazelenir. Tek seferlik — sonradan
  // kullanıcının MESAJ kutusuna yazdıklarını ezmez.
  var musteriTazelendiMi = false;
  function musteriSnapshotGorunumuneUygula(musteri, kayit){
    var s = kayit && kayit.transactionCustomerInfo;
    if(!s || !musteri) return musteri;
    // İşlem kaydındaki Cari snapshot, gönderim/önizleme için master veriden önceliklidir.
    var gorunum = Object.assign({}, musteri, {
      id: s.musteriKodu || musteri.id,
      ad: s.musteriAdi || musteri.ad,
      sehir: s.ilce || musteri.sehir,
      il: s.sehir || musteri.il,
      vade: s.vade,
      fatura: s.fatura,
      kargo: s.kargo,
      acikAdres: s.faturaAdresi || musteri.acikAdres
    });
    // Snapshot mevcutsa adres listeleri de snapshot\u0027a kilitlenir. Boş teslimat
    // adresi master Cari\u0027deki sonradan eklenen adreslerden doldurulamaz.
    gorunum.faturaAdresleri = s.faturaAdresi ? [{etiket:"Fatura Adresi", adres:s.faturaAdresi}] : [];
    gorunum.teslimatAdresleri = s.teslimatAdresi ? [{etiket:"Teslimat Adresi", adres:s.teslimatAdresi}] : [];
    if(Array.isArray(s.yetkililer)) gorunum.iletisimler = s.yetkililer;
    return gorunum;
  }
  function musteriyleDevamEt(musteri){
    musteri = musteriSnapshotGorunumuneUygula(musteri, kayitliBaglam.kayit);
    sonKaydedilenBelge.musteri = musteri;
    kayitliBaglam.musteri = musteri;
    adresleriBelirle(musteri);
    // "Kaydedildi" başlığı (#gonderBaslikYazi) 19.10.2026'da Abdullah onayıyla
    // kaldırıldı — eleman artık DOM'da yok, bu yüzden var/null kontrolüyle
    // güvenli hale getirildi (revize uyarısı artık sadece konsola/HataLog'a
    // değil, hiçbir yere yazılmıyor; görsel uyarı istenirse ayrı ele alınır).
    if(kayitliBaglam.revizeMi){
      var baslikEl = document.getElementById("gonderBaslikYazi");
      if(baslikEl) baslikEl.textContent = "🔄 Aynı ürünlerle mevcut kayıt bulundu — REVİZE olarak güncellendi.";
    }
    gonderKutusunuGoster(musteri, kayitliBaglam.sepet, kayitliBaglam.tip, kayitliBaglam.kur, kayitliBaglam.kdv, kayitliBaglam.kayit && kayitliBaglam.kayit.kod);
    // DÜZELTME (07.10.2026, Abdullah'ın bildirdiği hata — bu ekranda birkaç
    // defadır tekrarlanmış): "Kaydedildi" özetindeki VADE/FATURA/KARGO
    // kutuları eskiden SADECE sayfa ilk açılırken, Firebase'den taze müşteri
    // verisi gelmeden ÖNCE bir kez çiziliyordu ve bir daha YENİDEN
    // ÇİZİLMİYORDU — bu yüzden müşteri kartında bu bilgiler dolu olsa bile
    // ekranda "-" takılı kalabiliyordu (mail/WhatsApp görseli gönderim
    // anında yeniden hesaplandığı için orada doğru çıkıyordu). Artık taze
    // veri her geldiğinde bu özet de yeniden çiziliyor.
    tamOnizlemeyiCiz();
  }
  if(kayitliBaglam.musteri.id && typeof CustomerData !== "undefined"){
    CustomerData.listeDegistiginde(function(){
      if(musteriTazelendiMi) return;
      var taze = CustomerData.musteriIdIleBul(kayitliBaglam.musteri.id);
      if(!taze) return;
      musteriTazelendiMi = true;
      kayitliBaglam.musteri = taze;
      musteriyleDevamEt(taze);
    });
  }
  // Taze veri gelene kadar (veya hiç gelmezse) eldeki bilgiyle göster —
  // taze veri gelince yukarıdaki dinleyici tekrar çizer.
  musteriyleDevamEt(kayitliBaglam.musteri);

  // Form artık HER ZAMAN açık — ayrı bir "Formu Görüntüle/Gizle" adımı,
  // MAIL GÖNDER/WHATSAPP GÖNDER kutucukları ve "Ana Sayfa'ya Dön" butonu
  // kaldırıldı (14.09.2026, Abdullah'ın onayladığı sade tasarım). Tüm
  // gönderme/çıkış eylemleri artık tek yerde: "📧💬 İletişim - Gönder" popup'ı.
  // DÜZELTME (07.10.2026): artık tek seferlik bir IIFE değil, adlandırılmış
  // bir fonksiyon — musteriyleDevamEt() taze müşteri verisi geldiğinde bunu
  // tekrar çağırıyor (yukarıdaki yorum).
  function tamOnizlemeyiCiz(){
    var g = gonderBaglam;
    document.getElementById("tamOnizlemeAlani").innerHTML = tamOnizlemeHtmlOlustur(g.musteri, g.sepet, g.tip, g.kur, g.kdv, null, g.kod);
    kosulSatirlariniSigdir(document.getElementById("tamOnizlemeAlani"));
    secimDegistirmeyiKur();
    mailEngomuDugmeleriniGuncelle();
  }

  // 10.12.2026 (Abdullah'ın isteği): önizlemedeki "Türü değiştir" etiketi KALDIRILDI. Tür değiştirmek için Geri ile
  // Sepet'e dönüp Önizleme'de başka tür seçilir — az önceki kayıt aynı numarayla yeni türe taşınır
  // (cart-render.js oncekiOnizlemeKaydiniTasi → SendData.turDegistir).

  // YETKİLİ / TESLİMAT "DEĞİŞTİR" (03.11.2026, Abdullah onayı — mockup
  // "Seçenek 1"): 27.10.2026'da Cari Kart ara adımı akıştan kalktığı için
  // Gönder'e gelen işlemde yetkili ve teslimat adresi hep İLK kayıt oluyordu,
  // değiştirmenin yolu yoktu. Artık canlı önizlemedeki YETKİLİ ve TESLİMAT
  // ADRESİ başlıklarında (birden fazla kayıt varsa) "Değiştir" tuşu çıkıyor;
  // dokununca liste AYNI yerde açılır (alttan pencere yok), seçim:
  //  1) weiconv2_secili_iletisim'e yazılır (mail/WhatsApp görseli, tablo,
  //     PDF hep bunu okur — tek kaynak),
  //  2) kayıtlı belgeye işlenir (Belge Önizleme/geçmiş aynı seçimi gösterir),
  //  3) önizleme ve WhatsApp telefon/e-posta alanları yenilenir.
  // Müşterinin tek yetkilisi/teslimat adresi varsa tuş hiç görünmez.
  function secimDegistirmeyiKur(){
    try{
      var g = gonderBaglam;
      if(!g || !g.musteri) return;
      var alan = document.getElementById("tamOnizlemeAlani");
      var KEY = "weiconv2_secili_iletisim";
      var secim = {};
      try{ secim = JSON.parse(localStorage.getItem(KEY)||"{}"); }catch(e){}

      var bolumler = [
        { sinif:"cb-bas--yetkili", alanAdi:"yetkili", liste:g.musteri.iletisimler || [],
          satir:function(k){ return {ad:(k.isim||"(isimsiz)"), alt:(k.telefon||k.eposta||"")}; } },
        { sinif:"cb-bas--teslimat", alanAdi:"teslimat", liste:g.musteri.teslimatAdresleri || [],
          satir:function(k){ return {ad:(k.etiket||"Teslimat Adresi"), alt:(k.adres||"")}; } }
      ];

      bolumler.forEach(function(b){
        if(b.liste.length < 2) return;
        var etiket = alan.querySelector("." + b.sinif);
        if(!etiket) return;
        var blok = etiket.nextElementSibling;           // .cb-govde (mevcut seçili değer)
        var secili = (secim[b.alanAdi] != null && b.liste[secim[b.alanAdi]]) ? secim[b.alanAdi] : 0;
        if(b.alanAdi === "yetkili"){   // 12.11.2026: vurgulanan kişi, gerçekte kullanılan (ada göre çözülen) kişi olsun
          var cozulen = CustomerData.seciliYetkilileriCoz({iletisimler: b.liste}, secim)[0];
          if(cozulen) secili = b.liste.indexOf(cozulen);
        }

        var tus = document.createElement("button");
        tus.type = "button";
        tus.className = "gs-degistir-tus";
        tus.textContent = "Değiştir ▾";
        tus.setAttribute("aria-expanded", "false");
        etiket.appendChild(tus);

        var kutu = document.createElement("div");
        kutu.className = "gs-secim-liste";
        kutu.hidden = true;
        kutu.innerHTML = b.liste.map(function(k, i){
          var s = b.satir(k);
          return "<button type='button' class='gs-secim-satir" + (i === secili ? " gs-secim-satir--secili" : "") + "' data-i='" + i + "'>"
            + "<span class='gs-secim-radyo'></span>"
            + "<span class='gs-secim-ad'>" + htmlEsc(s.ad) + "</span>"
            + (s.alt ? "<span class='gs-secim-alt'>" + htmlEsc(s.alt) + "</span>" : "")
            + "</button>";
        }).join("");
        if(blok && blok.parentNode) blok.parentNode.insertBefore(kutu, blok.nextSibling);

        tus.onclick = function(){
          var acik = kutu.hidden;
          kutu.hidden = !acik;
          tus.textContent = acik ? "Değiştir ▴" : "Değiştir ▾";
          tus.setAttribute("aria-expanded", acik ? "true" : "false");
        };
        kutu.querySelectorAll(".gs-secim-satir").forEach(function(btn){
          btn.onclick = function(){
            var i = parseInt(this.getAttribute("data-i"), 10);
            secimUygula(b.alanAdi, i);
          };
        });
      });
    }catch(e){ console.error("Seçim alanı kurulamadı:", e); }
  }

  function secimUygula(alanAdi, i){
    try{
      var g = gonderBaglam;
      var KEY = "weiconv2_secili_iletisim";
      var secim = {};
      try{ secim = JSON.parse(localStorage.getItem(KEY)||"{}"); }catch(e){}
      secim[alanAdi] = i;
      if(alanAdi === "yetkili"){ delete secim.yetkililer; delete secim.yetkiliIsimleri; }   // Değiştir ile tek kişi seçildi — çoklu seçim ve ad kaydı geçersiz
      localStorage.setItem(KEY, JSON.stringify(secim));
      adresleriBelirle(g.musteri);

      var kayitAlanlari = null;
      if(alanAdi === "yetkili"){
        var kisi = (g.musteri.iletisimler || [])[i] || {};
        kisiAlanlariniDoldur(kisi);
        kayitAlanlari = { gorunecekYetkililer: kisi.isim ? [kisi.isim] : null };
      } else if(alanAdi === "teslimat"){
        kayitAlanlari = { teslimatAdresi: (g.musteri.teslimatAdresleri || [])[i] || null };      } else if(alanAdi === "fatura"){
        kayitAlanlari = { faturaAdresi: (g.musteri.faturaAdresleri || [])[i] || null };
      }
      if(kayitAlanlari && sonKaydedilenBelge && sonKaydedilenBelge.kayit && sonKaydedilenBelge.kayit.ts){
        SendData.alanlariGuncelle(g.tip, sonKaydedilenBelge.kayit.ts, kayitAlanlari, function(basarili, err){
          if(!basarili) console.error("Seçim kayda işlenemedi:", err);
        });
      }
      tamOnizlemeyiCiz();
    }catch(e){ hataGoster("Seçim uygulanamadı: " + e.message); }
  }
  tamOnizlemeyiCiz();

  // CARİ KARTTAN DÖNÜŞ (03.11.2026, Abdullah onayı): Gönder ekranında müşteri
  // adına dokununca Cari Kart açılır (aşağıdaki tıklama bağlaması); orada
  // "Bu Seçimlerle Devam Et" denince buraya dönülür. Seçilen yetkili/teslimat/
  // fatura indeksleri (weiconv2_secili_iletisim) önizlemeye ve kayıtlı belgeye
  // işlenir, daha önce açık olan Mail/WhatsApp önizlemesi yeniden açılır.
  try{
    if(localStorage.getItem("weiconv2_gonderden_secim_uygula") === "1"){
      localStorage.removeItem("weiconv2_gonderden_secim_uygula");
      var dSecim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}");
      ["fatura","yetkili","teslimat"].forEach(function(a){
        if(dSecim[a] != null) secimUygula(a, dSecim[a]);
      });
    }
    var acikKanal = localStorage.getItem("weiconv2_gonder_kanal_acik");
    localStorage.removeItem("weiconv2_gonder_kanal_acik");
    localStorage.removeItem("weiconv2_gonderden_cari_acildi");
    if(acikKanal === "mail") mailOnizlemeAc();
    else if(acikKanal === "whatsapp") whatsappOnizlemeAc();
  }catch(e){ console.error("Cari Kart dönüşü işlenemedi:", e); }

  // MÜŞTERİ ADINA DOKUN → CARİ KART (03.11.2026): canlı önizlemede, Mail ve
  // WhatsApp önizlemesinde müşteri adı/şeridine dokununca Cari Kart seçim
  // modunda açılır; yetkili kişi + teslimat adresi (ve fatura adresi) orada
  // seçilir. Görsel ipucu yok (Sepet'teki eski davranışla aynı).
  document.addEventListener("click", function(ev){
    try{
      var hedef = ev.target.closest && ev.target.closest("#tamOnizlemeAlani .ms-kart, #mailOnizlemeTablo .ms-kart, #whatsappOnizlemeTablo .belge-musteri-ad");
      if(!hedef) return;
      var mailAcik = !document.getElementById("mailOnizlemeOverlay").hidden;
      var waAcik = !document.getElementById("whatsappOnizlemeOverlay").hidden;
      var m = gonderBaglam && gonderBaglam.musteri;
      if(m && !localStorage.getItem("weicon_secili_musteri")){
        localStorage.setItem("weicon_secili_musteri", JSON.stringify({ad:m.ad, sehir:m.sehir||"", id:m.id||null}));
      }
      localStorage.setItem("weiconv2_gonderden_cari_acildi", "1");
      localStorage.setItem("weiconv2_gonder_kanal_acik", mailAcik ? "mail" : (waAcik ? "whatsapp" : ""));
      window.location.href = "customer-cari-kart.html";
    }catch(e){ console.error("Cari Kart açılamadı:", e); }
  });

  // BİM NOT PANELİ (24.11.2026 onayı): Send sayfasında önizleme dışında da
  // işlem notu düzenlenebilir; mevcut arşiv alanı mailNot ile kaydedilir.
  function sendSayfasiBimNotAc(){
    if(document.getElementById("sendBimNotPopup")){document.getElementById("sendBimNotPopup").remove();return;}
    var g=gonderBaglam, kayit=sonKaydedilenBelge&&sonKaydedilenBelge.kayit;
    if(!g||!kayit){hataGoster("İşlem kaydı bulunamadı.");return;}
    var btn=document.querySelector(".ub-bar .ub-btn--bilgi");
    var rect=btn?btn.getBoundingClientRect():{bottom:54};
    var pop=document.createElement("div");pop.id="sendBimNotPopup";
    pop.style.cssText="position:fixed;z-index:100000;left:12px;right:12px;top:"+(Math.round(rect.bottom+8))+"px;padding:12px;background:#fff8dc;border:2px solid #e7c34a;border-radius:14px;box-shadow:0 5px 18px rgba(0,0,0,.22);box-sizing:border-box;color:#142f59;font-family:Arial,sans-serif;";
    pop.innerHTML="<div style='display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-weight:800;font-size:17px;'><span>📝 İŞLEM NOTU</span><button id='sendBimNotKapat' style='border:0;background:transparent;font-size:25px;'>×</button></div><textarea id='sendBimNotText' rows='4' placeholder='İşlem notunu yazınız...' style='width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #9bb5d7;border-radius:10px;font:16px Arial;'></textarea><button id='sendBimNotKaydet' style='margin-top:9px;display:block;margin-left:auto;padding:11px 18px;border:0;border-radius:10px;background:#1769c2;color:#fff;font-weight:800;'>Notu Kaydet</button>";
    document.body.appendChild(pop);
    var ta=document.getElementById("sendBimNotText");ta.value=mailIslemNotu||kayit.mailNot||"";
    document.getElementById("sendBimNotKapat").onclick=function(){pop.remove();};
    document.getElementById("sendBimNotKaydet").onclick=function(){
      var txt=ta.value.trim(),b=this;b.disabled=true;b.textContent="Kaydediliyor...";
      SendData.alanlariGuncelle(g.tip,kayit.ts,{mailNot:txt||null},function(ok,err){
        b.disabled=false;b.textContent="Notu Kaydet";
        if(!ok){hataGoster("Not kaydedilemedi: "+(err&&err.message||""));return;}
        mailIslemNotu=txt;kayit.mailNot=txt||null;
        try{var ls=JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge")||"null");if(ls&&ls.kayit){ls.kayit.mailNot=txt||null;localStorage.setItem("weiconv2_son_kaydedilen_belge",JSON.stringify(ls));}}catch(e){}
        // BİM notu kaydedilince ana işlem formunu ve açık önizlemeleri anında yenile.
        var anaForm=document.getElementById("tamOnizlemeAlani");
        if(anaForm){anaForm.innerHTML=tamOnizlemeHtmlOlustur(g.musteri,g.sepet,g.tip,g.kur,g.kdv,null,g.kod);kosulSatirlariniSigdir(anaForm);}
        var mailTablo=document.getElementById("mailOnizlemeTablo"),mailOverlay=document.getElementById("mailOnizlemeOverlay");
        if(mailTablo&&mailOverlay&&!mailOverlay.hidden){mailTablo.innerHTML=tamOnizlemeHtmlOlustur(g.musteri,g.sepet,g.tip,g.kur,g.kdv,"mail",g.kod);kosulSatirlariniSigdir(mailTablo);}
        var waTablo=document.getElementById("whatsappOnizlemeTablo"),waOverlay=document.getElementById("whatsappOnizlemeOverlay");
        if(waTablo&&waOverlay&&!waOverlay.hidden){waTablo.innerHTML=tamOnizlemeHtmlOlustur(g.musteri,g.sepet,g.tip,g.kur,g.kdv,"whatsapp",g.kod);kosulSatirlariniSigdir(waTablo);}
        pop.remove();bilgiGoster(txt?"İşlem notu kaydedildi ve işlem formuna eklendi":"İşlem notu kaldırıldı");
      });
    };
  }
  // Üst bar eylem modülü bu sayfa özelindeki BİM not fonksiyonunu çağırabilsin.
  window.sendSayfasiBimNotAc = sendSayfasiBimNotAc;
  document.addEventListener("click",function(ev){
    var btn=ev.target&&ev.target.closest?ev.target.closest(".ub-bar .ub-btn--bilgi"):null;
    if(!btn)return;
    if(!document.getElementById("mailOnizlemeOverlay")||document.getElementById("mailOnizlemeOverlay").hidden){
      ev.preventDefault();ev.stopImmediatePropagation();sendSayfasiBimNotAc();
    }
  },true);

  // 25.11.2026 — Mail alt seçenekleri üst Gönder akışına bağlandı.
  window.ustGonderTiklandi = function(){
    function acik(id){ var e = document.getElementById(id); return !!e && !e.hidden; }
    if(acik("mailOnizlemeOverlay")){ document.getElementById("mailOnizlemeGonderBtn").click(); return; }
    if(acik("whatsappOnizlemeOverlay")){ document.getElementById("whatsappOnizlemeGonderBtn").click(); return; }
    if(acik("tabloSadeceOverlay") || acik("pdfSecenekPopover")) return;
    if(typeof gonderTiklandi !== "function" || !gonderBaglam){ hataGoster("Paylaşım içeriği hazır değil."); return; }
    // 07.12.2026: tek Gönder penceresi (ne gönderilsin → nereden) — bkz. gonder-secim.js
    if(typeof GonderSecim === "undefined"){ hataGoster("Gönder penceresi yüklenemedi."); return; }
    // 09.12.2026 (Abdullah onayı): yalnız WhatsApp / Mail — belge PNG tablo, işlem türü müşteri seçerken belli.
    var TIP_EK = {numune:"NUMUNE", teklif:"FİYAT TEKLİFİ", proforma:"PROFORMA", siparis:"SİPARİŞ"};
    GonderSecim.ac({tip: gonderBaglam.tip, sadeceKanal: true, uygula: gonderSecimUygula,
      ekDosya: {anaAd: (TIP_EK[gonderBaglam.tip] || "İşlem") + " tablosu"}});
  };

  document.getElementById("mailOnizlemeVazgecBtn").onclick = function(){ document.getElementById("mailOnizlemeOverlay").hidden = true; };
  var mailNotOverlay=document.getElementById("mailNotOverlay");
  if(mailNotOverlay){
    document.getElementById("mailNotVazgecBtn").onclick=mailNotPaneliniKapat;
    document.getElementById("mailNotKaydetBtn").onclick=mailNotunuKaydet;
    mailNotOverlay.addEventListener("click",function(ev){if(ev.target===mailNotOverlay)mailNotPaneliniKapat();});
  }
  // KONU alanı bazı mail uygulamalarında (Outlook Android vb.) resim ekiyle
  // birlikte otomatik dolmuyor — platform kısıtı, koddan düzeltilemiyor.
  // Bu buton en azından tek dokunuşla metni panoya alıp elle yapıştırmayı
  // kolaylaştırıyor (27.09.2026, Abdullah'ın isteğiyle).
  document.getElementById("mailKonuKopyalaBtn").onclick = function(){
    var girdi = document.getElementById("mailOnizlemeKonu");
    var btn = this;
    var eskiMetin = btn.textContent;
    function eskiHaleDon(){ btn.textContent = eskiMetin; }
    function basarili(){ btn.textContent = "✓ Kopyalandı"; setTimeout(eskiHaleDon, 1500); }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(girdi.value).then(basarili).catch(function(){
        alert("Kopyalanamadı — metni elle seçip kopyalayabilirsin.");
      });
    } else {
      try{
        girdi.select(); girdi.setSelectionRange(0, 99999);
        document.execCommand("copy");
        basarili();
      }catch(e){ alert("Kopyalanamadı — metni elle seçip kopyalayabilirsin."); }
    }
  };
  document.getElementById("mailOnizlemeKaydetBtn").onclick = function(){ sendIslemiKaydet(); };
  document.getElementById("mailOnizlemeGonderBtn").onclick = function(){
    // Mail önizlemesindeki otomatik şablon metni paylaşımın gerçek gövdesine aktar.
    var mailGovde = document.getElementById("mailOnizlemeMetin");
    var anaGovde = document.getElementById("gonderMetin");
    if(mailGovde && anaGovde){ anaGovde.value = mailGovde.textContent || mailGovde.value || ""; metinKutusuBoyutlandir(anaGovde); }
    var konu = document.getElementById("mailOnizlemeKonu").value.trim() || (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON');
    // GÜVENLİK AĞI (28.09.2026, Abdullah'ın bildirdiği hata): bazı mail
    // uygulamaları (Outlook Android vb. — bkz. mailKonuKopyalaBtn'in
    // yorumu) paylaşımdaki KONU'yu görmezden gelip konu kutusuna mesaj
    // metnini koyabiliyor — bu platform kısıtı koddan tam düzeltilemiyor.
    // Bu yüzden Gönder'e basılır basılmaz doğru KONU sessizce panoya da
    // kopyalanır — mail uygulaması konuyu yanlış/boş getirirse tek yapman
    // gereken konu kutusuna yapıştırmak.
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(konu).then(function(){
        bilgiGoster("Konu panoya kopyalandı — Konu kutusu yanlış/boş gelirse yapıştır");
      }).catch(function(){});
    }
    document.getElementById("mailOnizlemeOverlay").hidden = true;
    gonderTiklandi("mail", konu);
  };
  document.getElementById("mailOnizlemeOverlay").addEventListener("click", function(ev){
    if(ev.target === this) this.hidden = true;
  });
  document.getElementById("whatsappOnizlemeVazgecBtn").onclick = function(){ document.getElementById("whatsappOnizlemeOverlay").hidden = true; };
  document.getElementById("whatsappTabloKopyalaBtn").onclick = function(){ tabloyuPanoyaKopyala("whatsapp", this); };
  document.getElementById("whatsappOnizlemeGonderBtn").onclick = function(){
    var mk = document.getElementById("gonderMetin");
    mk.value = document.getElementById("whatsappOnizlemeMetin").value;
    metinKutusuBoyutlandir(mk);
    document.getElementById("whatsappOnizlemeOverlay").hidden = true;
    gonderTiklandi("whatsapp");
  };
  document.getElementById("whatsappOnizlemeOverlay").addEventListener("click", function(ev){
    if(ev.target === this) this.hidden = true;
  });
  document.getElementById("btnGeriDuzelt").onclick = function(){
    window.location.href = "cart.html";
  };

  function anaSayfayaDonVeTemizle(){
    try{ localStorage.setItem("weiconv2_sepet", "[]"); }catch(e){}
    try{ localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now())); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_kur_override"); }catch(e){}
    try{ localStorage.removeItem("weicon_secili_musteri"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_secili_iletisim"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_onceden_secilen_tip"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_son_kaydedilen_belge"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_musteri_baglantisi"); }catch(e){}
    window.location.href = "home.html";
  }

  // İLETİŞİM SHEET (02.10.2026, Abdullah'ın isteğiyle) — Mail/WhatsApp/Tablo
  // artık formun üstünde sabit değil, "📨 İletişim" tuşuna dokununca alttan
  // açılan bu sheet içinde duruyor. Butonların kendi davranışı (altta)
  // DEĞİŞMEDİ, sadece bu sheet açılıp kapanıyor.
  // DÜZELTME (04.10.2026, Abdullah'ın isteğiyle): İletişim popup'ı açıkken
  // arkadaki sayfa kaymasın — uygulamanın geri kalanında zaten kullanılan
  // "as-drawer-kilit" tekniğiyle (bkz. home-anasayfa-style.css/home-render.js).
  // AÇILIR LİSTE (04.11.2026, Abdullah onayı — mockup üzerinden): İletişim
  // artık üst bardaki Gönder tuşunun hemen altında açılan tek sıra liste.
  // Konum her açılışta Gönder tuşunun gerçek yerinden hesaplanır (iPad/S22/
  // iPhone'da farklı) — sağ kenarı tuşla hizalı, küçük ok tuşa bakar.
  function gonderUstTusu(){
    var bt = document.querySelectorAll(".ub-eylem button");
    return bt.length ? bt[bt.length - 1] : null;
  }
  function iletisimPaneliKonumla(){
    var p = document.getElementById("iletisimAcilir");
    if(!p) return;
    var g = gonderUstTusu();
    var vw = window.innerWidth;
    var r = g ? g.getBoundingClientRect() : { top:10, bottom:54, left:vw - 56, right:vw - 8, width:48 };
    var w = p.offsetWidth;
    var sol = Math.max(6, Math.min(r.right + 6 - w, vw - w - 6));
    p.style.top = (r.bottom + 6) + "px";
    p.style.left = sol + "px";
    p.style.setProperty("--ok-sol", Math.max(10, Math.min(w - 22, r.left + r.width / 2 - sol - 6)) + "px");
  }
  function iletisimAcilirAc(){
    kanalTuslariniGuncelle();
    document.getElementById("iletisimSheetOverlay").hidden = false;
    document.body.classList.add("as-drawer-kilit");
    iletisimPaneliKonumla();
    var g = gonderUstTusu();
    if(g) g.classList.add("ub-eylem-secili");
  }
  function iletisimAcilirKapat(){
    document.getElementById("iletisimSheetOverlay").hidden = true;
    document.getElementById("mailSecenekPopover").hidden = true;
    document.getElementById("pdfSecenekPopover").hidden = true;
    document.body.classList.remove("as-drawer-kilit");
    var g = gonderUstTusu();
    if(g) g.classList.remove("ub-eylem-secili");
  }
  // GERİ / KAPAT katman kapatıcısı (11.11.2026, ortak Nav — ust-bar-davranis.js): İletişim - Gönder
  // paneli ve içindeki açılır kutular (Mail / PDF seçenekleri) tek adımda kapanır.
  if(window.Nav) Nav.kapaticiEkle(function(){
    var ov = document.getElementById("iletisimSheetOverlay");
    if(ov && !ov.hidden){ iletisimAcilirKapat(); return true; }
    return false;
  });

  document.getElementById("btnIletisimAc").onclick = iletisimAcilirAc;
  document.getElementById("iletisimSheetOverlay").addEventListener("click", function(ev){
    if(ev.target === this) iletisimAcilirKapat();
  });
  window.addEventListener("resize", function(){
    var ov = document.getElementById("iletisimSheetOverlay");
    if(ov && !ov.hidden) iletisimPaneliKonumla();
  });
  // Mail/WhatsApp/Tablo'dan biri seçilince kendi önizlemesi açılmadan önce
  // İletişim sheet'i kapanır — iki alttan-açılan sayfa üst üste durmasın diye.
  function iletisimSheetiniKapat(){
    document.getElementById("iletisimSheetOverlay").hidden = true;
    document.body.classList.remove("as-drawer-kilit");
    var g = gonderUstTusu();
    if(g) g.classList.remove("ub-eylem-secili");
  }

  // MAİL SEÇENEK AÇILIR KUTUSU (01.10.2026, Abdullah'ın isteğiyle) — Mail
  // tuşu artık direkt önizleme açmıyor, önce "Yeni Mail / Zinciri Cevapla"
  // seçim kutusunu açıyor.
  // DÜZELTME (04.10.2026): kutu artık "position:fixed" (bkz. send-style.css)
  // — konumu burada, butona göre, her açılışta yeniden hesaplanıyor, böylece
  // hiçbir ebeveynin kaydırma alanı tarafından kesilmiyor.
  // Alt kutular (Mail: Yeni mail/Zinciri cevapla, PDF: Müşteriye giden/Kendi
  // kopyam) açılır listenin ALTINA değil butonun SOLUNA açılır (04.11.2026) —
  // aşağı açılsa altındaki WhatsApp/Tablo tuşlarını kapatırdı. Dar ekranda
  // (S22) sığması için genişlik gerekirse 190px'ten küçülür.
  function altKutuKonumla(pop, btn){
    var r = btn.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var w = Math.min(260, Math.max(210, vw - 24));
    pop.style.width = w + "px";
    var left = Math.max(12, Math.min(r.left, vw - w - 12));
    pop.style.left = left + "px";
    pop.style.maxHeight = Math.min(300, vh - 24) + "px";
    var top = r.bottom + 8;
    if(top + pop.offsetHeight > vh - 12) top = Math.max(12, r.top - pop.offsetHeight - 8);
    pop.style.top = top + "px";
  }
  var mailSecenekBtn = document.getElementById("btnUstMail");
  var mailSecenekPop = document.getElementById("mailSecenekPopover");
  function mailSecenekKapat(){ if(mailSecenekPop) mailSecenekPop.hidden = true; }
  mailSecenekBtn.onclick = function(ev){
    ev.stopPropagation();
    if(!mailSecenekPop) return;
    var aciliyorMu = mailSecenekPop.hidden;
    mailSecenekKapat();
    if(aciliyorMu){
      mailSecenekPop.hidden = false;
      altKutuKonumla(mailSecenekPop, this);
    }
  };
  window.addEventListener("resize", function(){ if(mailSecenekPop && !mailSecenekPop.hidden) altKutuKonumla(mailSecenekPop, mailSecenekBtn); });
  document.addEventListener("click", function(ev){
    if(mailSecenekPop && !mailSecenekPop.hidden && !mailSecenekPop.contains(ev.target) && ev.target !== mailSecenekBtn && !mailSecenekBtn.contains(ev.target)) mailSecenekKapat();
  });
  // GERİ ALINDI (26.10.2026, Abdullah onayı — "seçim yapıldıktan sonra
  // otomatik önizleme açılsın" kesin kuralı): "Yeni mail" artık WhatsApp'la
  // SİMETRİK — doğrudan mail uygulamasını açmak yerine önce "Mail Önizleme"
  // ekranını (mailOnizlemeAc, bkz. yukarısı) açar, kullanıcı altındaki
  // "✓ Gönder (yeni mail aç)" butonuna basınca devam eder (bkz.
  // mailOnizlemeGonderBtn.onclick, o da gonderTiklandi("mail", konu)
  // çağırıyor — konu panoya kopyalama güvenlik ağı ORADA zaten var, burada
  // tekrarlamaya gerek yok). 04.10.2026'daki "doğrudan aç" kısayolu bu
  // kuralla çakıştığı için kaldırıldı — btnUstWhatsapp.onclick ile BİREBİR
  // aynı desen.
  document.getElementById("mailSecenekYeniMail").onclick = function(ev){
    ev.stopPropagation();
    document.getElementById("mailSecenekPopover").hidden = true;
    iletisimSheetiniKapat();
    mailOnizlemeAc();
  };
  document.getElementById("mailSecenekZincir").onclick = function(ev){
    ev.stopPropagation();
    document.getElementById("mailSecenekPopover").hidden = true;
    iletisimSheetiniKapat();
    zinciriCevaplaKopyala();
  };
  document.addEventListener("click", function(ev){
    var pop = document.getElementById("mailSecenekPopover");
    var btn = document.getElementById("btnUstMail");
    if(pop && !pop.hidden && !pop.contains(ev.target) && ev.target !== btn && !btn.contains(ev.target)){
      pop.hidden = true;
    }
  });
  document.getElementById("btnUstWhatsapp").onclick = function(){ iletisimSheetiniKapat(); whatsappOnizlemeAc(); };
  kanalTuslariniGuncelle();
  document.getElementById("btnUstTablo").onclick = function(){ iletisimSheetiniKapat(); tabloSadeceOnizlemeAc(); };
  var metinBtn = document.getElementById("btnUstMetin");
  if(metinBtn) metinBtn.onclick = function(){ iletisimSheetiniKapat(); metinPenceresiAc(); };

  // PDF DÜĞMESİ (19.10.2026, Abdullah onayı — mockup_h) — Mail düğmesiyle
  // BİREBİR AYNI açılır-kutu deseni (position:fixed, butona göre hesaplanan
  // konum, dışarı tıklayınca kapanma) — sadece hedef kutu ve 2 seçeneğin
  // davranışı farklı: PDF indirme, TeklifPdf.indir() ile (daha önce
  // belge-onizleme.html'in "Yazdır"ı için yapılmış, onaylanmış, ama
  // 18.10.2026'da o buton kaldırılınca bağlantısız kalmış modül —
  // artık burada yeniden kullanılıyor). "Müşteriye giden" seçeneği
  // musteriKoduGizli+primGizli:true (dışa giden belgelerle AYNI gizleme
  // kuralı), "Kendi kopyam" hiçbir şeyi gizlemez (iç/program kopyası).
  document.getElementById("btnUstPdf").onclick = function(ev){
    ev.stopPropagation();
    var pop = document.getElementById("pdfSecenekPopover");
    var aciliyorMu = pop.hidden;
    pop.hidden = !pop.hidden;
    if(aciliyorMu){
      altKutuKonumla(pop, this);
    }
  };
  function pdfIndirBaslat(secenekler){
    if(!sonKaydedilenBelge || !sonKaydedilenBelge.kayit){
      alert("PDF oluşturulamadı: kayıt bulunamadı.");
      return;
    }
    var pop = document.getElementById("pdfSecenekPopover");
    var tumBtn = pop.querySelectorAll(".mail-secenek-popover-oge");
    tumBtn.forEach(function(b){ b.disabled = true; });
    if(typeof TeklifPdf === "undefined" || typeof TeklifPdf.indir !== "function"){
      tumBtn.forEach(function(b){ b.disabled = false; });
      alert("PDF oluşturulamadı: PDF modülü yüklenemedi.");
      return;
    }
    TeklifPdf.indir(sonKaydedilenBelge.kayit, sonKaydedilenBelge.musteri, secenekler).then(function(){
      tumBtn.forEach(function(b){ b.disabled = false; });
      pop.hidden = true;
      iletisimSheetiniKapat();
      bilgiGoster("PDF indirildi");
    }).catch(function(err){
      tumBtn.forEach(function(b){ b.disabled = false; });
      alert("PDF oluşturulamadı: " + (err && err.message ? err.message : "bilinmeyen hata"));
    });
  }
  document.getElementById("pdfSecenekMusteri").onclick = function(ev){
    ev.stopPropagation();
    pdfIndirBaslat({musteriKoduGizli: true, primGizli: true});
  };
  document.getElementById("pdfSecenekKendi").onclick = function(ev){
    ev.stopPropagation();
    pdfIndirBaslat({});
  };
  document.addEventListener("click", function(ev){
    var pop = document.getElementById("pdfSecenekPopover");
    var btn = document.getElementById("btnUstPdf");
    if(pop && !pop.hidden && !pop.contains(ev.target) && ev.target !== btn && !btn.contains(ev.target)){
      pop.hidden = true;
    }
  });

  document.getElementById("tabloSadeceKopyalaBtn").onclick = function(){ tabloSadeceKopyala(this); };
  document.getElementById("tabloSadeceAnaSayfaBtn").onclick = anaSayfayaDonVeTemizle;
  document.getElementById("tabloSadeceKapatBtn").onclick = function(){ document.getElementById("tabloSadeceOverlay").hidden = true; };
  document.getElementById("tabloSadeceOverlay").addEventListener("click", function(ev){
    if(ev.target === this) this.hidden = true;
  });

  // "?ac=iletisim" (26.10.2026, Abdullah onayı) — cart.html'deki tek tuş
  // "📨 Önizleme İletişim" artık buraya "send.html?ac=iletisim" ile geliyor;
  // urun-arama.js'teki "?ac=hit/yeniurun" ile AYNI kalıp — sayfa açılır
  // açılmaz İletişim sheet'i (Mail/WhatsApp/Tablo/PDF) otomatik açılır,
  // genel önizlemeyi görüp ayrıca "İletişim" tuşuna basmaya gerek kalmaz.
  try{
    var srAcParam = new URLSearchParams(window.location.search).get("ac");
    if(srAcParam === "iletisim"){
      var btnIletisim = document.getElementById("btnIletisimAc");
      if(btnIletisim && !btnIletisim.hidden) btnIletisim.click();
    }
  }catch(e){}
});

