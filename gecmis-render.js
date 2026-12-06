/*
  gecmis-render.js — TKP
  ================
  Müşteriye özel İşlem Geçmişi sayfası.
  07.12.2026 (Abdullah: "müşteri işlem geçmişi sayfasını da aynı şekilde yeniden tasarlayalım"):
  eski tek satırlık liste ve tür çipleri kaldırıldı. Sayfa artık Son İşlemler'deki ORTAK işlem
  listesini (islem-liste.js — Tasarım A: solda tür kutusu, EURO/TL/PRİM kutucukları, gün şeridi,
  filtre penceresi) bu müşteriye SABİTLENMİŞ olarak kullanır (musteriSabit). Soldaki işlem etiketine
  dokununca ortak ÜRÜN BİLGİSİ penceresi açılır, "Ayrıntılar" işlem önizlemesine gider.
  Üstte ortak müşteri kartı (MusteriSeridi.kart). Eski isim varyantı uyarısı aynen korundu.
*/

var seciliMusteriAdi = null;

function ayniMusteriKaydiMi(kayitMusteriAdi, kayitMusteriId, seciliAd, seciliId){
  if(seciliId && kayitMusteriId) return kayitMusteriId === seciliId;
  var a = (kayitMusteriAdi||"").toLocaleLowerCase("tr-TR").trim();
  var b = (seciliAd||"").toLocaleLowerCase("tr-TR").trim();
  if(!a || !b) return false;
  if(a === b) return true;
  return a.indexOf(b) === 0 || b.indexOf(a) === 0;
}

function musteriBunaAitKayitlar(){
  var seciliMusteri = CustomerData.musteriBul(seciliMusteriAdi);
  var seciliId = seciliMusteri ? seciliMusteri.id : null;
  return {
    id: seciliId,
    kayitlar: ReportsData.sonIslemler().filter(function(k){ return ayniMusteriKaydiMi(k.musteri, k.musteriId, seciliMusteriAdi, seciliId); })
  };
}

// Eski kayıtlarda müşteri adı farklı yazılmışsa uyarı + "İsimleri Eşitle" (değişmedi).
function isimUyusmazligiKontrol(){
  try{
    var bunaAit = musteriBunaAitKayitlar().kayitlar;
    var farkli = bunaAit.find(function(k){ return (k.musteri||"").trim() !== (seciliMusteriAdi||"").trim(); });
    var kutu = document.getElementById("isimUyusmazlikKutu");
    if(farkli){
      kutu.hidden = false;
      document.getElementById("isimUyusmazlikMetin").textContent =
        "⚠️ Bazı eski kayıtlarda farklı bir isim var: \"" + farkli.musteri + "\". "
        + "Bu kayıtlar listede görünmeyebilir; isimleri güncel Cari Bilgi (\"" + seciliMusteriAdi + "\") ile eşleşmiyor.";
      document.getElementById("btnIsimUyusmazlikDuzelt").onclick = isimleriEsitleTiklandi;
    } else {
      kutu.hidden = true;
    }
  }catch(e){}
}

function isimleriEsitleTiklandi(){
  try{
    var veri = musteriBunaAitKayitlar();
    var farkliIsimler = [];
    veri.kayitlar.forEach(function(k){
      var isim = (k.musteri||"").trim();
      if(isim && isim !== (seciliMusteriAdi||"").trim() && farkliIsimler.indexOf(isim)===-1) farkliIsimler.push(isim);
    });
    if(!farkliIsimler.length) return;
    if(!confirm("Şu eski isim varyant(lar)ı bulundu:\n\n" + farkliIsimler.join("\n") + "\n\nBunlara ait TÜM kayıtlar (sipariş/teklif/görev), güncel isim \"" + seciliMusteriAdi + "\" ile eşitlenecek. Devam edilsin mi?")) return;
    var kalanSayi = farkliIsimler.length;
    farkliIsimler.forEach(function(isim){
      ReportsData.kayitlariBirlestir(isim, null, seciliMusteriAdi, veri.id, function(basarili, err){
        kalanSayi--;
        if(!basarili) hataGoster("İsim eşitleme hatası: " + (err && err.message ? err.message : "bilinmeyen hata"));
        if(kalanSayi<=0) isimUyusmazligiKontrol();
      });
    });
  }catch(e){ hataGoster("İsimler eşitlenemedi: " + e.message); }
}

function musteriKartiniCiz(m){
  var el = document.getElementById("gecmisMusteriKart");
  if(!el || !m) return;
  el.innerHTML = (typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart)
    ? MusteriSeridi.kart(m, {})
    : "<div class='ms-kart'><b>" + CustomerData.kodAdHtml(m.id, m.ad) + "</b></div>";
}

document.addEventListener("DOMContentLoaded", function(){
  try{
    var secili = CustomerData.seciliyiOku();
    if(!secili){
      hataGoster("Müşteri seçilmemiş, listeye dönülüyor.");
      setTimeout(function(){ window.location.href = "customer.html"; }, 1500);
      return;
    }
    seciliMusteriAdi = secili.ad;
    musteriKartiniCiz(secili);

    try{
      if(localStorage.getItem("weiconv2_musteri_donus_sayfa") === "customer.html"){
        var gecmisGeriEl = document.querySelector(".ub-btn--geri, .nav-btn--geri");
        if(gecmisGeriEl){ gecmisGeriEl.setAttribute("href", "customer.html"); gecmisGeriEl.removeAttribute("data-popover-geri"); }
      }
    }catch(e){}

    IslemListesi.baslat({
      taban: {},
      hazir: ["son", "bu_ay", "bu_yil", "bekleyen"],
      baslangicHazir: "son",
      musteriId: secili.id || "",
      musteriAd: secili.ad || "",
      musteriSabit: true,
      primSatiriGoster: true,
      tlKdvDahil: false,
      beklemedeToggle: true,
      beklemedeAnahtar: "weiconv2_beklemede_dahil_et",
      bosMesaj: "Bu müşteriye ait kayıt yok."
    });

    CustomerData.listeDegistiginde(function(){
      var taze = CustomerData.musteriBul(seciliMusteriAdi);
      if(taze) musteriKartiniCiz(taze);
      isimUyusmazligiKontrol();
    });
    ReportsData.arsivDegistiginde(isimUyusmazligiKontrol);
    isimUyusmazligiKontrol();
  }catch(e){ hataGoster("İşlem geçmişi açılamadı: " + e.message); }
});
