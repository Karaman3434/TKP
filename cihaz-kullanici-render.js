/*
  cihaz-kullanici-render.js — VERSİYON: TKP.12.12.26-19:57.1849
  ============================================================
  "Cihazlar ve Kullanıcılar" sayfasının TEK render dosyası — eski
  cihazlar-render.js (cihaz listesi/engelleme) ve calisan-erisim-render.js
  (şifreli kullanıcı hesapları) buraya BİRLEŞTİRİLDİ, TEK S22+PIN kilidinin
  arkasında (Abdullah'ın isteği: "2 farklı denetleme sayfası olmasın").

  Akış:
    1) Herkes "Bu Cihaz" kartından kendi cihazını adlandırabilir (PIN
       gerekmez).
    2) Cihaz adı tam olarak "Samsung S22" değilse -> sadece bilgi notu,
       yönetim alanı (ne cihazlar ne kullanıcılar) hiç gösterilmez.
    3) "Samsung S22" ise -> TEK PIN istenir (eskiden cihazlar.html ve
       calisan-erisim.html AYRI AYRI soruyordu — artık ikisi için de aynı
       weicon_cihaz_pin_hash / Firebase "cihazPin" kullanılıyor, TEK giriş).
    4) PIN doğrulanınca: 📱 CİHAZLAR (liste + kullanıcı adı + geçmiş +
       engelle/kaldır) VE 👥 KULLANICILAR (hesap oluştur + izin yönetimi)
       aynı ekranda, art arda gösterilir.
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// EKLENDİ (01.11.2026, Abdullah'ın isteğiyle — "bir linke 3 cihazdan
// fazlası kesinlikle olamaz" net kuralı). Eskiden her kullanıcı için ayrı
// ayarlanabilen (boş = sınırsız) bir "Cihaz sınırı" kutusu vardı ve sınır
// dolunca sadece UYARI gösteriliyordu — Abdullah yine de onaylayabiliyordu.
// Artık SABİT ve HERKES için aynı: 3. Panelden ayarlanamaz, ve sınır
// dolunca "✓ Onayla" düğmesinin KENDİSİ devre dışı kalır (aşağıda
// czBekleyenKartHtml) — sadece bir uyarı değil, gerçek bir engel.
var CZ_CIHAZ_SINIRI_SABIT = 3;

function zamanGoster(ms){
  if(!ms) return "hiç görülmedi";
  var farkDk = Math.round((Date.now() - ms) / 60000);
  if(farkDk < 1) return "az önce";
  if(farkDk < 60) return farkDk + " dk önce";
  if(farkDk < 1440) return Math.floor(farkDk/60) + " sa önce";
  return Math.floor(farkDk/1440) + " gün önce";
}

var AY_KISA_CK = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
function tarihSaatGoster(ms){
  if(!ms) return "—";
  var d = new Date(ms);
  return ("0"+d.getDate()).slice(-2) + " " + AY_KISA_CK[d.getMonth()] + " " + ("0"+d.getHours()).slice(-2) + ":" + ("0"+d.getMinutes()).slice(-2);
}

/* ========================================================================
   "Bu Cihaz" kartı — cihazlar.html'den BİREBİR taşındı, değişmedi.
   ======================================================================== */
function cihazAdiniGercektenKaydet(ad){
  CihazData.adiKaydet(ad, function(basarili){
    if(basarili){
      var ok = document.getElementById("czAdKaydedildi");
      if(ok){ ok.hidden = false; setTimeout(function(){ ok.hidden = true; }, 2500); }
    }
    ckErisimKontrolEt();
  });
}

// AYNI İSİMLİ KOPYA KARAR EKRANI (10.10.2026) — bkz. cihaz-data.js
// aktifAyniIsimdeBaskaCihazBulAsync üstündeki açıklama.
function czAyniIsimOverlayAc(ad, bulunan){
  var overlay = document.getElementById("czAyniIsimOverlay");
  var aciklama = document.getElementById("czAyniIsimAciklama");
  if(!overlay || !aciklama) { cihazAdiniGercektenKaydet(ad); return; } // overlay yoksa eski davranışa düş

  aciklama.textContent = "\"" + ad + "\" adında, hâlâ aktif (engellenmemiş) başka bir cihaz kaydı var (son görülme: "
    + zamanGoster(bulunan.sonGorulme) + "). Bu büyük ihtimalle BU telefonun önceki kaydı — cihaz verisi bir "
    + "şekilde temizlendiği için program bu telefonu yeni bir cihaz sanıp yeniden kaydetti.";
  overlay.hidden = false;

  document.getElementById("btnCzAyniIsimDegistir").onclick = function(){
    overlay.hidden = true;
    CihazData.cihaziSil(bulunan.id, function(basarili, hata){
      if(!basarili){ hataGoster(hata || "Eski kayıt silinemedi, yeniden dene."); return; }
      cihazAdiniGercektenKaydet(ad);
    });
  };
  document.getElementById("btnCzAyniIsimFarkli").onclick = function(){
    overlay.hidden = true;
    cihazAdiniGercektenKaydet(ad);
  };
  document.getElementById("btnCzAyniIsimVazgec").onclick = function(){
    overlay.hidden = true;
  };
}

// 04.11.2026 (Abdullah onayı): "Bu cihaz" isim kutusu kalktı. Cihaz adı ilk
// girişte (şifreden sonra) bir kez verilir; burada sadece gösterilir.
//  - S22: panelin en üstünde "Samsung S22 · Yönetici" kartı (PIN'den sonra görünür).
//  - Diğer cihazlar: sadece kendi adı + "sadece S22'den açılır" uyarısı.
function buCihazKartiniHazirla(){
  var ad = CihazData.benimAdim();
  var s22Mi = CihazData.korumaliMi(ad);
  var yonetici = document.getElementById("czYoneticiKart");
  var diger = document.getElementById("czCihazKart");
  if(yonetici){
    yonetici.innerHTML = '<span class="cz-yk-ikon">📱</span><div class="cz-yk-metin"><b>' + htmlEsc(ad) + '</b><small>🔒 PIN korumalı · isim değiştirilemez</small></div><span class="cz-yk-rozet">Yönetici</span>';
  }
  if(diger){
    if(s22Mi){ diger.hidden = true; }
    else {
      diger.hidden = false;
      diger.innerHTML = '<span class="cz-yk-ikon">📱</span><div class="cz-yk-metin"><b>' + htmlEsc(ad) + '</b><small>bu cihaz</small></div>';
    }
  }
}

/* ========================================================================
   ERİŞİM KONTROLÜ — sadece "Samsung S22" ikisini de (cihazlar+kullanıcılar)
   görebilir. TEK PIN, TEK giriş (eskiden iki ayrı sayfa iki ayrı PIN akışı
   soruyordu — aynı anahtarları paylaştıkları için aslında aynı PIN'di,
   ama kullanıcı iki kere giriyordu; artık tek seferde).
   ======================================================================== */
function ckErisimKontrolEt(){
  var s22Mi = CihazData.korumaliMi(CihazData.benimAdim());
  document.getElementById("ckSadeceS22Notu").hidden = s22Mi;
  document.getElementById("ckPinAlani").hidden = true;
  document.getElementById("ckYonetimAlani").hidden = true;

  if(!s22Mi) return;

  if(sessionStorage.getItem("weicon_cihaz_pin_ok") === "1"){
    ckYonetimAlaniniGoster();
  } else {
    document.getElementById("ckPinAlani").hidden = false;
    ckPinAkisiBaslat();
  }
}

/* ---------- PIN akışı (cihazlar-render.js'ten BİREBİR, "ck" önekiyle) --- */
var ckGirilenPin = "";
var ckPinAsama = "kontrolEdiliyor";
var ckYeniPinIlkGiris = "";

function ckPinHashGetir(){ return localStorage.getItem("weicon_cihaz_pin_hash"); }

function ckNoktalariGuncelle(){
  var noktalar = document.querySelectorAll("#ckPinNoktalar .pin-nokta");
  noktalar.forEach(function(n, i){ n.classList.toggle("dolu", i < ckGirilenPin.length); });
}
function ckPinEkraniniSifirla(){ ckGirilenPin = ""; ckNoktalariGuncelle(); }

function ckRakamEkle(r){
  if(ckGirilenPin.length >= 4) return;
  ckGirilenPin += r;
  ckNoktalariGuncelle();
  if(ckGirilenPin.length === 4){
    if(ckPinAsama === "giris") ckPinKontrolEt();
    else if(ckPinAsama === "yeniPin1") ckYeniPinIlkAdimiIsle();
    else if(ckPinAsama === "yeniPin2") ckYeniPinTekrarIsle();
  }
}
function ckRakamSil(){
  ckGirilenPin = ckGirilenPin.slice(0, -1);
  ckNoktalariGuncelle();
  document.getElementById("ckPinHata").hidden = true;
}

function ckYeniPinAkisiniBaslat(){
  ckPinAsama = "yeniPin1";
  ckPinEkraniniSifirla();
  document.getElementById("ckPinBaslik").textContent = "🆕 Yönetim PIN'i Belirle";
  var bilgi = document.getElementById("ckPinBilgi");
  bilgi.textContent = "Bu cihazdan cihaz ve kullanıcı yönetimi yapabilmek için 4 haneli AYRI bir PIN belirle (uygulama kilidinden farklı).";
  bilgi.hidden = false;
}

function ckPinKontrolEt(){
  var mevcutHash = ckPinHashGetir();
  pinHashHesapla(ckGirilenPin).then(function(girilenHash){
    if(girilenHash === mevcutHash){
      sessionStorage.setItem("weicon_cihaz_pin_ok", "1");
      ckYonetimAlaniniGoster();
    } else {
      document.getElementById("ckPinHata").hidden = false;
      ckPinEkraniniSifirla();
    }
  });
}

function ckYeniPinIlkAdimiIsle(){
  ckYeniPinIlkGiris = ckGirilenPin;
  ckPinAsama = "yeniPin2";
  ckPinEkraniniSifirla();
  document.getElementById("ckPinBaslik").textContent = "🆕 PIN'i Onayla";
  document.getElementById("ckPinBilgi").textContent = "Az önce girdiğin PIN'i onaylamak için tekrar gir.";
}

function ckYeniPinTekrarIsle(){
  if(ckGirilenPin !== ckYeniPinIlkGiris){
    document.getElementById("ckPinHata").textContent = "PIN'ler eşleşmiyor, baştan deneyin.";
    document.getElementById("ckPinHata").hidden = false;
    ckYeniPinIlkGiris = "";
    ckYeniPinAkisiniBaslat();
    return;
  }
  pinHashHesapla(ckGirilenPin).then(function(yeniHash){
    localStorage.setItem("weicon_cihaz_pin_hash", yeniHash);
    try{ firebase.database().ref("cihazPin").set({hash:yeniHash, zaman:Date.now()}); }catch(e){}
    sessionStorage.setItem("weicon_cihaz_pin_ok", "1");
    ckYonetimAlaniniGoster();
  });
}

function ckTusTakiminiOlustur(){
  var tuslar = ["1","2","3","4","5","6","7","8","9","","0","⌫"];
  var grid = document.getElementById("ckPinTusGrid");
  grid.innerHTML = tuslar.map(function(t){
    if(t === "") return "<button class='pin-tus pin-tus--bos'></button>";
    if(t === "⌫") return "<button class='pin-tus pin-tus--sil' data-sil='1'>⌫</button>";
    return "<button class='pin-tus' data-rakam='" + t + "'>" + t + "</button>";
  }).join("");
  grid.querySelectorAll("[data-rakam]").forEach(function(btn){
    btn.onclick = function(){ ckRakamEkle(this.getAttribute("data-rakam")); };
  });
  grid.querySelector("[data-sil]").onclick = ckRakamSil;

  var gizliInput = document.getElementById("ckPinGizliInput");
  gizliInput.addEventListener("input", function(){
    var v = gizliInput.value.replace(/[^0-9]/g, "").slice(0,4);
    gizliInput.value = "";
    for(var i=0;i<v.length;i++) ckRakamEkle(v[i]);
  });
}

function ckPinAkisiBaslat(){
  document.getElementById("ckPinBaslik").textContent = "🔒 Cihazlar ve Kullanıcılar — Yönetim PIN'i";
  document.getElementById("ckPinBilgi").hidden = true;
  ckPinEkraniniSifirla();

  if(ckPinHashGetir()){
    ckPinAsama = "giris";
    return;
  }
  try{
    firebase.database().ref("cihazPin/hash").once("value").then(function(snap){
      if(snap.val()){
        localStorage.setItem("weicon_cihaz_pin_hash", snap.val());
        ckPinAsama = "giris";
      } else {
        ckYeniPinAkisiniBaslat();
      }
    }).catch(function(){ ckYeniPinAkisiniBaslat(); });
  }catch(e){ ckYeniPinAkisiniBaslat(); }
}

/* ========================================================================
   PIN DOĞRULANDIKTAN SONRA — iki bölümü de BİR KERE başlatır.
   ======================================================================== */
var ckYonetimBaslatildiMi = false;

function ckYonetimAlaniniGoster(){
  document.getElementById("ckPinAlani").hidden = true;
  document.getElementById("ckYonetimAlani").hidden = false;

  if(ckYonetimBaslatildiMi) return;
  ckYonetimBaslatildiMi = true;

  CihazData.tumCihazlariDinle(cihazListesiniCiz);

  // EKLENDİ (25.10.2026, "manuel cihaz gruplama" özelliği, Abdullah'ın
  // isteğiyle) — manuel gruplar da cihazlar gibi canlı dinleniyor; hangisi
  // önce/sonra tetiklenirse tetiklensin liste her zaman güncel veriyle
  // yeniden çizilsin diye ckSonCihazListesi üzerinden yeniden çiziliyor.
  CihazData.manuelGruplariDinle(function(gruplar){
    ckSonManuelGruplar = gruplar;
    cihazListesiniCiz(ckSonCihazListesi);
  });

  firebase.database().ref("kisitliKullanicilar").on("value", function(snap){
    ckSonKullanicilarVeri = snap.val() || {};
    if(ckCihazListesiYuklendi) cihazListesiniCiz(ckSonCihazListesi);
    else ceListeyiCiz(ckSonKullanicilarVeri);
  }, function(e){
    hataGoster("Çalışan listesi okunamadı: " + e.message);
  });

  document.getElementById("btnCeOlustur").onclick = function(){
    var btn = this;
    var hataEl = document.getElementById("ceOlusturHata");
    hataEl.hidden = true;
    var kullaniciAdi = document.getElementById("ceKullaniciAdi").value;
    var sifre = document.getElementById("ceSifre").value;
    btn.disabled = true;
    btn.textContent = "⏳ Oluşturuluyor...";
    ceKullaniciOlustur(kullaniciAdi, sifre, function(basarili, hata, olusanKullaniciAdi){
      btn.disabled = false;
      btn.textContent = "✓ Kullanıcı Oluştur";
      if(!basarili){
        hataEl.textContent = "❌ " + hata;
        hataEl.hidden = false;
        return;
      }
      // 04.11.2026 (Abdullah onayı): uzun link kutusu kaldırıldı; oluşan
      // kullanıcının kartı açılır (kullanıcı adı, şifre ve "Giriş linkini
      // kopyala" tuşu orada).
      ceYeniOlusanKullaniciAdi = olusanKullaniciAdi;
      var yeniDet = document.getElementById("ceYeniKullaniciDet");
      if(yeniDet) yeniDet.open = false;
      ceAcikKartlariUygula(ckSonKullanicilarVeri);
      ceListeyiCiz(ckSonKullanicilarVeri);
      document.getElementById("ceKullaniciAdi").value = "";
      document.getElementById("ceSifre").value = "";
    });
  };
}

/* ========================================================================
   📱 CİHAZLAR — cihazlar-render.js'ten taşındı; YENİ: her kartta artık
   kendi kendini tanımladığı "kullanıcı adı" ve değişim geçmişi de var.
   ======================================================================== */
// 06.10.2026 (Abdullah'ın isteğiyle) — Engellenen cihazlar artık ANA
// listede gösterilmiyor; ayrı, kapalı başlayan "Engellenen cihazlar"
// alanına taşınıyor. Bu, o alanın kullanıcı tarafından açık/kapalı
// bırakıldığı durumu render'lar arasında hatırlamak için.
var czEngellenenlerAcikMi = false;

// EKLENDİ (25.10.2026, "cihaz onayı/gruplama/sınırı" özelliği, Abdullah'ın
// isteğiyle) — iki ayrı Firebase dinleyicisinin (cihazlar + kisitliKullanicilar)
// en son verisini birbirine açık tutar: cihaz sayısı/sınır uyarısı kullanıcı
// kartlarında gösterileceği için, hangi dinleyici önce/sonra tetiklenirse
// tetiklensin ikisi de güncel veriyle yeniden çizilsin diye.
var ckSonCihazListesi = [];
var ckSonKullanicilarVeri = {};

// EKLENDİ (25.10.2026, "manuel cihaz gruplama" özelliği, Abdullah'ın
// isteğiyle — "aynı linki/daveti kullanan ama FARKLI hesapla giriş yapan"
// cihazlar otomatik gruplamanın (sonGirisHesabi) yakalayamadığı durum).
var ckSonManuelGruplar = {};     // Firebase'teki cihazManuelGruplari, olduğu gibi
var czSecimModuAcikMi = false;   // "Seç" butonuna basılınca true olur
var czSeciliCihazlar = {};       // seçim modunda işaretlenen cihaz id'leri (Set gibi kullanılır)

function czKullaniciSatiriHtml(c){
  var kullaniciSatiri = c.kullaniciAdi
    ? "<div class='cz-kart-kullanici' id='czAd-" + htmlEsc(c.id) + "'>👤 " + htmlEsc(c.kullaniciAdi) + "</div>"
    : "<div class='cz-kart-kullanici cz-kart-kullanici--bos' id='czAd-" + htmlEsc(c.id) + "'>— kullanıcı adı tanımlanmadı —</div>";
  return "<div class='cz-kart-kullanici-satir'>" + kullaniciSatiri
    + "<button type='button' class='cz-mini-ikon-btn cz-ad-duzenle-ac-btn' data-id='" + htmlEsc(c.id) + "' title='İsmi düzenle'>✏️</button>"
    + "</div>"
    + "<div class='cz-ad-duzenle-alan' id='czAdDuzenle-" + htmlEsc(c.id) + "' hidden>"
    + "<input type='text' class='cz-ad-duzenle-input' id='czAdInput-" + htmlEsc(c.id) + "' value='" + htmlEsc(c.kullaniciAdi||"") + "' placeholder='Kullanıcı adı'>"
    + "<button type='button' class='cz-ad-duzenle-kaydet-btn' data-id='" + htmlEsc(c.id) + "'>✓ Kaydet</button>"
    + "</div>";
}

function czPinSatiriHtml(c){
  var pinVarMi = !!c.pinHash;
  return "<div class='cz-pin-satir'>"
    + "<span>🔑 PIN" + (pinVarMi ? ": <span class='cz-pin-deger'>••••</span>" : " <span class='cz-pin-tanimsiz'>tanımlanmadı</span>") + "</span>"
    + "<button type='button' class='cz-pin-belirle-btn' data-id='" + htmlEsc(c.id) + "'>" + (pinVarMi ? "Değiştir" : "Belirle") + "</button>"
    + "</div>"
    + "<div class='cz-pin-duzenle-alan' id='czPinDuzenle-" + htmlEsc(c.id) + "' hidden>"
    + "<input type='tel' inputmode='numeric' maxlength='4' class='cz-pin-duzenle-input' id='czPinInput-" + htmlEsc(c.id) + "' placeholder='4 haneli PIN'>"
    + "<button type='button' class='cz-pin-duzenle-kaydet-btn' data-id='" + htmlEsc(c.id) + "'>✓ Kaydet</button>"
    + "</div>";
}

function czGecmisHtml(c){
  var gecmisDizi = c.kullaniciAdiGecmisi ? Object.keys(c.kullaniciAdiGecmisi).map(function(k){ return c.kullaniciAdiGecmisi[k]; }) : [];
  gecmisDizi.sort(function(a,b){ return (b.zaman||0) - (a.zaman||0); });
  if(!gecmisDizi.length) return "";
  return "<button type='button' class='cz-gecmis-ac-btn' data-id='" + htmlEsc(c.id) + "'>Kullanıcı adı geçmişi (" + gecmisDizi.length + ") ▾</button>"
    + "<div class='cz-gecmis-liste' id='czGecmis-" + htmlEsc(c.id) + "' hidden>"
    + gecmisDizi.map(function(g){
        return "<div class='cz-gecmis-satir'><b>" + htmlEsc(g.adi) + "</b><span>" + tarihSaatGoster(g.zaman) + "</span></div>";
      }).join("")
    + "</div>";
}

// manuelGrupId: SADECE manuel grup popup'ında dolu gelir -> "➖ Gruptan
// Çıkar" düğmesi eklenir. secimModu: SADECE ana listede, "Seç" modu
// açıkken dolu gelir -> kart başına işaretleme kutucuğu eklenir. İkisi de
// ESKİ çağrılarla (czAktifKartHtml(c, benimId)) TAM geriye dönük uyumlu —
// ikisi de boş geçilirse çıktı birebir eskisiyle aynı kalır.
function czAktifKartHtml(c, benimId, manuelGrupId, secimModu){
  var buCihazMi = c.id === benimId;
  var rozet = buCihazMi ? "<span class='cz-kart-rozet cz-kart-rozet--bu'>Bu cihaz</span>" : "";
  var cikarBtn = manuelGrupId
    ? "<button type='button' class='cz-gruptan-cikar-btn' data-id='" + htmlEsc(c.id) + "' data-grup-id='" + htmlEsc(manuelGrupId) + "'>➖ Gruptan Çıkar</button>"
    : "";
  var checkbox = secimModu
    ? "<input type='checkbox' class='cz-kart-checkbox' data-id='" + htmlEsc(c.id) + "'" + (czSeciliCihazlar[c.id] ? " checked" : "") + ">"
    : "";
  var ustSinif = secimModu ? "cz-kart-ust cz-kart-ust--secim" : "cz-kart-ust";

  var alt = buCihazMi
    ? ""
    : "<div class='cz-kart-alt'><button class='cz-engelle-btn' data-id='" + htmlEsc(c.id) + "' data-ad='" + htmlEsc(c.ad||"") + "'>🚫 Engelle</button></div>";

  return "<div class='cz-kart'>"
    + "<div class='" + ustSinif + "'>" + checkbox + "<span class='cz-kart-ad'>" + htmlEsc(c.ad || "Adsız Cihaz") + "</span>" + rozet + cikarBtn + "</div>"
    + czKullaniciSatiriHtml(c)
    + czPinSatiriHtml(c)
    + "<div class='cz-kart-son-gorulme'>Son görülme: " + zamanGoster(c.sonGorulme) + "</div>"
    + czGecmisHtml(c)
    + alt
    + "</div>";
}

function czEngellenmisKartHtml(c){
  var kullaniciSatiri = c.kullaniciAdi
    ? "<div class='cz-kart-kullanici'>👤 " + htmlEsc(c.kullaniciAdi) + "</div>"
    : "<div class='cz-kart-kullanici cz-kart-kullanici--bos'>— kullanıcı adı tanımlanmadı —</div>";
  return "<div class='cz-kart'>"
    + "<div class='cz-kart-ust'><span class='cz-kart-ad'>" + htmlEsc(c.ad || "Adsız Cihaz") + "</span> <span class='cz-kart-rozet cz-kart-rozet--engelli'>Engelli</span></div>"
    + kullaniciSatiri
    + "<div class='cz-kart-son-gorulme'>Son görülme: " + zamanGoster(c.sonGorulme) + "</div>"
    // 10.10.2026 (Abdullah'ın isteğiyle): "Engeli Kaldır"ın yanına gerçek,
    // kalıcı bir "Sil" eklendi — eskiden engellenen bir kayıt asla
    // silinemiyordu, bu da listenin sürekli büyümesine neden oluyordu.
    + "<div class='cz-kart-alt cz-kart-alt--iki'>"
    + "<button class='cz-kaldir-btn' data-id='" + htmlEsc(c.id) + "'>✓ Engeli Kaldır</button>"
    + "<button class='cz-sil-btn' data-id='" + htmlEsc(c.id) + "' data-ad='" + htmlEsc(c.ad||"Adsız Cihaz") + "'>🗑 Kalıcı Sil</button>"
    + "</div>"
    + "</div>";
}

/* ========================================================================
   ⏳ ONAY BEKLEYEN CİHAZLAR (25.10.2026, "izin vermeden bağlanamasın"
   isteği, Abdullah'ın isteğiyle) — onayDurumu "bekliyor" olan cihazlar.
   Normal "📱 Cihazlar" listesinin tamamen DIŞINDA, ayrı bir bölümde.
   ======================================================================== */
function czBekleyenKartHtml(c){
  // EKLENDİ (01.11.2026, "3 cihaz sabit sınırı" özelliği, Abdullah'ın
  // isteğiyle) — bu cihazın giriş denediği hesabın ZATEN onaylı kaç
  // cihazı var; sınır (CZ_CIHAZ_SINIRI_SABIT) dolmuşsa "✓ Onayla" düğmesi
  // tamamen devre dışı — admin bunu artık GEÇEMEZ, önce mevcut
  // cihazlardan birini engellemesi/kaldırması gerekir.
  var mevcutSayi = ceCihazSayisi(c.sonGirisHesabi);
  var sinirDoluMu = mevcutSayi >= CZ_CIHAZ_SINIRI_SABIT;

  var onaySatiri = sinirDoluMu ? "" : "<div class='cz-onay-satir'><input type='text' class='cz-ad-duzenle-input cz-onay-ad-input' data-id='" + htmlEsc(c.id) + "' placeholder='Bu cihaza bir isim ver (örn. Yasin - Telefon)' value='" + htmlEsc(c.ad || "") + "'></div>";

  var sinirNotu = sinirDoluMu
    ? "<div class='cz-bekleyen-sinir-notu'>🚫 \"" + htmlEsc(c.sonGirisHesabi || "?") + "\" hesabının cihaz sınırı doldu (" + mevcutSayi + "/" + CZ_CIHAZ_SINIRI_SABIT + ") — onaylamak için önce mevcut cihazlardan birini engelle/kaldır.</div>"
    : "";

  var onaylaBtn = sinirDoluMu
    ? "<button class='cz-onayla-btn' disabled title='Cihaz sınırı doldu'>🚫 Sınır Doldu (" + mevcutSayi + "/" + CZ_CIHAZ_SINIRI_SABIT + ")</button>"
    : "<button class='cz-onayla-btn' data-id='" + htmlEsc(c.id) + "'>✓ Onayla</button>";

  return "<div class='cz-kart cz-kart--bekliyor' data-id='" + htmlEsc(c.id) + "'>"
    + "<div class='cz-kart-ust'><span class='cz-kart-ad'>" + htmlEsc(c.ad || "Adsız Cihaz") + "</span>"
    + "<span class='cz-kart-rozet cz-kart-rozet--bekliyor'>Onay bekliyor</span></div>"
    + "<div class='cz-bekleyen-hesap'>🔑 Giriş denemesi: <b>" + htmlEsc(c.sonGirisHesabi || "?") + "</b> hesabıyla</div>"
    + "<div class='cz-kart-son-gorulme'>İlk görülme: " + zamanGoster(c.ilkGorulme) + "</div>"
    + sinirNotu
    + onaySatiri
    + "<div class='cz-kart-alt cz-kart-alt--iki'>"
    + onaylaBtn
    + "<button class='cz-reddet-btn' data-id='" + htmlEsc(c.id) + "' data-ad='" + htmlEsc(c.ad||"Adsız Cihaz") + "'>🚫 Reddet</button>"
    + "</div></div>";
}

function czBekleyenListesiniCiz(bekleyenler){
  var bolum = document.getElementById("czBekleyenBolum");
  var kapsayici = document.getElementById("czBekleyenListe");
  if(!bolum || !kapsayici) return;
  if(!bekleyenler.length){ bolum.hidden = true; kapsayici.innerHTML = ""; return; }
  bolum.hidden = false;
  kapsayici.innerHTML = bekleyenler.map(czBekleyenKartHtml).join("");

  // "disabled" (sınır dolu) olan onayla düğmelerinde data-id yok — tarayıcı
  // zaten disabled düğmelere click göndermez, ama yine de bilerek atlıyoruz.
  kapsayici.querySelectorAll(".cz-onayla-btn:not([disabled])").forEach(function(btn){
    btn.onclick = function(){
      var id = btn.getAttribute("data-id");
      var girdi = kapsayici.querySelector(".cz-onay-ad-input[data-id='" + id + "']");
      var yeniAd = girdi ? girdi.value.trim() : "";
      btn.disabled = true; btn.textContent = "⏳ Onaylanıyor...";
      CihazData.onaylaCihazi(id, yeniAd, function(basarili, hata){
        if(!basarili){
          btn.disabled = false; btn.textContent = "✓ Onayla";
          hataGoster(hata || "Cihaz onaylanamadı.");
        }
        // başarılıysa Firebase dinleyicisi listeyi zaten yeniden çizecek
      });
    };
  });
  kapsayici.querySelectorAll(".cz-reddet-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = btn.getAttribute("data-id");
      var ad = btn.getAttribute("data-ad");
      if(!confirm("\"" + ad + "\" cihazının giriş denemesi reddedilsin mi? Bu cihaz \"Engellenen cihazlar\" listesine taşınacak.")) return;
      CihazData.engelle(id, ad, function(basarili, hata){
        if(!basarili) hataGoster(hata || "Cihaz reddedilemedi.");
      });
    };
  });
}

/* ========================================================================
   YENİDEN TASARLANDI (25.10.2026, Abdullah'ın isteğiyle — liste çok yer
   kaplıyordu) — aynı hesapla (sonGirisHesabi) giriş yapmış 2+ cihaz artık
   TEK satırlık bir butonda gruplanıyor; tıklanınca .cz-kart'lar (AYNEN,
   czAktifKartHtml ile üretilmiş) bir popup/sheet'te gösteriliyor.
   ======================================================================== */
function czGrupSatiriHtml(hesapAdi, cihazlar){
  return "<button type='button' class='cz-grup-satir' data-hesap='" + htmlEsc(hesapAdi) + "'>"
    + "<span class='cz-grup-ikon'>👤</span>"
    + "<span class='cz-grup-etiket'>" + htmlEsc(hesapAdi) + "</span>"
    + "<span class='cz-grup-sayi'>" + cihazlar.length + " cihaz</span>"
    + "<span class='cz-grup-ok'>›</span>"
    + "</button>";
}

// EKLENDİ (25.10.2026, "manuel cihaz gruplama") — otomatik (👤, mavi)
// gruplardan ayırt edilsin diye 🏷️ ikonu ve .cz-grup-satir--manuel
// (sarı ton) ile çiziliyor; işlev olarak czGrupSatiriHtml ile aynı.
function czManuelGrupSatiriHtml(grupId, isim, cihazlar){
  return "<button type='button' class='cz-grup-satir cz-grup-satir--manuel' data-grup-id='" + htmlEsc(grupId) + "'>"
    + "<span class='cz-grup-ikon'>🏷️</span>"
    + "<span class='cz-grup-etiket'>" + htmlEsc(isim) + "</span>"
    + "<span class='cz-grup-sayi'>" + cihazlar.length + " cihaz</span>"
    + "<span class='cz-grup-ok'>›</span>"
    + "</button>";
}

// Hem ana listedeki tekli kartlara, hem grup popup'ı içindeki kartlara
// AYNI düğme bağlama mantığı uygulanır — tekrar yazmamak için ortak.
function czKartButonlariniBagla(kapsayici){
  kapsayici.querySelectorAll(".cz-gecmis-ac-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var liste2 = document.getElementById("czGecmis-" + id);
      if(!liste2) return;
      liste2.hidden = !liste2.hidden;
      this.textContent = this.textContent.replace(/[▾▴]/, liste2.hidden ? "▾" : "▴");
    };
  });

  kapsayici.querySelectorAll(".cz-engelle-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var ad = this.getAttribute("data-ad");
      if(!confirm("\"" + ad + "\" cihazı engellensin mi? O cihazda oturum kapatılacak ve liste dışına alınacak.")) return;
      CihazData.engelle(id, ad, function(basarili, hata){
        if(!basarili) hataGoster(hata || "Cihaz engellenemedi.");
      });
    };
  });

  // ✏️ İsim düzenle (admin, panelden)
  kapsayici.querySelectorAll(".cz-ad-duzenle-ac-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var alan = document.getElementById("czAdDuzenle-" + id);
      if(!alan) return;
      alan.hidden = !alan.hidden;
      if(!alan.hidden){
        var girdi = document.getElementById("czAdInput-" + id);
        if(girdi){ girdi.focus(); girdi.select(); }
      }
    };
  });
  kapsayici.querySelectorAll(".cz-ad-duzenle-kaydet-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var girdi = document.getElementById("czAdInput-" + id);
      if(!girdi) return;
      var yeniAd = girdi.value.trim();
      if(!yeniAd){ hataGoster("İsim boş olamaz."); return; }
      btn.disabled = true; btn.textContent = "⏳ Kaydediliyor...";
      CihazData.adiniDegistir(id, yeniAd, function(basarili, hata){
        btn.disabled = false; btn.textContent = "✓ Kaydet";
        if(!basarili) hataGoster(hata || "İsim kaydedilemedi.");
        // başarılıysa Firebase dinleyicisi listeyi zaten yeniden çizecek
      });
    };
  });

  // 🔑 PIN belirle/değiştir (admin, panelden)
  kapsayici.querySelectorAll(".cz-pin-belirle-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var alan = document.getElementById("czPinDuzenle-" + id);
      if(!alan) return;
      alan.hidden = !alan.hidden;
      if(!alan.hidden){
        var girdi = document.getElementById("czPinInput-" + id);
        if(girdi){ girdi.value = ""; girdi.focus(); }
      }
    };
  });
  kapsayici.querySelectorAll(".cz-pin-duzenle-kaydet-btn").forEach(function(btn){
    btn.onclick = function(){
      var id = this.getAttribute("data-id");
      var girdi = document.getElementById("czPinInput-" + id);
      if(!girdi) return;
      var pin = girdi.value.trim();
      if(!/^\d{4}$/.test(pin)){ hataGoster("PIN 4 haneli rakam olmalı."); return; }
      btn.disabled = true; btn.textContent = "⏳ Kaydediliyor...";
      pinHashHesapla(pin).then(function(hash){
        CihazData.pinKaydet(id, hash, function(basarili, hata){
          btn.disabled = false; btn.textContent = "✓ Kaydet";
          if(!basarili) hataGoster(hata || "PIN kaydedilemedi.");
        });
      }).catch(function(e){
        btn.disabled = false; btn.textContent = "✓ Kaydet";
        hataGoster("PIN hesaplanamadı: " + e.message);
      });
    };
  });
}

// EKLENDİ/GENİŞLETİLDİ (25.10.2026, "manuel cihaz gruplama") — artık hem
// otomatik (👤, aynı hesap) hem manuel (🏷️, Abdullah'ın elle oluşturduğu)
// gruplar AYNI popup'ı paylaşıyor. manuelGrupId SADECE manuel gruplarda
// dolu gelir -> "Yeniden Adlandır"/"Grubu Dağıt" yönetim satırı ve her
// karttaki "Gruptan Çıkar" düğmesi SADECE bu durumda görünür.
function czGrupPopupAc(ikon, baslik, cihazlar, manuelGrupId){
  var overlay = document.getElementById("czGrupOverlay");
  if(!overlay) return;
  document.getElementById("czGrupBaslik").textContent = ikon + " " + baslik;
  document.getElementById("czGrupSayi").textContent = "— " + cihazlar.length + " cihaz";
  var altYazi = document.getElementById("czGrupAltYazi");
  if(altYazi) altYazi.textContent = manuelGrupId ? "Elle oluşturduğun grup" : "Bu hesapla giriş yapmış, onaylı cihazlar";
  var benimId = CihazData.benimIdim();
  var liste = document.getElementById("czGrupPopupListe");
  liste.innerHTML = cihazlar.map(function(c){ return czAktifKartHtml(c, benimId, manuelGrupId); }).join("");
  czKartButonlariniBagla(liste);

  liste.querySelectorAll(".cz-gruptan-cikar-btn").forEach(function(btn){
    btn.onclick = function(){
      var cihazId = this.getAttribute("data-id");
      var grupId = this.getAttribute("data-grup-id");
      this.disabled = true; this.textContent = "⏳ Çıkarılıyor...";
      CihazData.manuelGruptanCikar(grupId, cihazId, function(basarili, hata){
        if(!basarili){
          hataGoster(hata || "Cihaz gruptan çıkarılamadı.");
          return;
        }
        // Firebase dinleyicisi ana listeyi zaten yeniden çizecek — popup'ı
        // kapatıyoruz ki eski (artık yanlış) üye sayısıyla açık kalmasın.
        overlay.hidden = true;
      });
    };
  });

  var yonetimAlani = document.getElementById("czGrupYonetimAlani");
  if(yonetimAlani){
    if(manuelGrupId){
      yonetimAlani.hidden = false;
      yonetimAlani.innerHTML = "<div class='cz-grup-yonetim-satir'>"
        + "<button type='button' class='cz-grup-yeniden-adlandir-btn' id='czGrupYenidenAdlandirBtn'>✏️ Yeniden Adlandır</button>"
        + "<button type='button' class='cz-grup-dagit-btn' id='czGrupDagitBtn'>🗑 Grubu Dağıt</button>"
        + "</div>";
      document.getElementById("czGrupYenidenAdlandirBtn").onclick = function(){
        var yeniIsim = prompt("Yeni grup adı:", baslik);
        if(yeniIsim === null) return;
        yeniIsim = yeniIsim.trim();
        if(!yeniIsim){ hataGoster("Grup adı boş olamaz."); return; }
        CihazData.manuelGrubuYenidenAdlandir(manuelGrupId, yeniIsim, function(basarili, hata){
          if(!basarili) hataGoster(hata || "Grup adı değiştirilemedi.");
          else overlay.hidden = true;
        });
      };
      document.getElementById("czGrupDagitBtn").onclick = function(){
        if(!confirm("\"" + baslik + "\" grubu dağıtılsın mı? Cihazlar SİLİNMEZ, sadece gruplama kaldırılır.")) return;
        CihazData.manuelGrubuDagit(manuelGrupId, function(basarili, hata){
          if(!basarili) hataGoster(hata || "Grup dağıtılamadı.");
          else overlay.hidden = true;
        });
      };
    } else {
      yonetimAlani.hidden = true;
      yonetimAlani.innerHTML = "";
    }
  }

  overlay.hidden = false;
}

function cihazListesiniCiz(liste){
  try{
    ckSonCihazListesi = liste; // YENİ — kullanıcı kartlarındaki cihaz sayısı/sınırı için
    ckCihazListesiYuklendi = true;
    var kapsayici = document.getElementById("czListe");
    var bos = document.getElementById("czBos");
    if(!liste.length){
      kapsayici.innerHTML = "";
      bos.hidden = false;
      czBekleyenListesiniCiz([]);
      ceListeyiCiz(ckSonKullanicilarVeri);
      return;
    }
    bos.hidden = true;

    var benimId = CihazData.benimIdim();

    // 04.11.2026 (Abdullah onayı — "tek kullanıcı listesi"): bir kullanıcı
    // hesabıyla giriş yapmış cihazlar (onaylı, bekleyen, engelli) artık o
    // kullanıcının kartında. Burada sadece hesabı olmayan cihazlar kalır
    // ("Benim cihazlarım": S22, kendi cihazların, manuel gruplar).
    var hesapAdlari = ceAktifHesapAdlari();
    liste = liste.filter(function(c){ return !(c.sonGirisHesabi && hesapAdlari[c.sonGirisHesabi]); });
    if(!liste.length){
      kapsayici.innerHTML = "";
      czBekleyenListesiniCiz([]);
      ceListeyiCiz(ckSonKullanicilarVeri);
      return;
    }

    // Hesapsız onay bekleyenler (nadir) eski ayrı bölümde.
    var bekleyenler = liste.filter(function(c){ return !c.engelli && c.onayDurumu === "bekliyor"; });
    czBekleyenListesiniCiz(bekleyenler);

    var aktifler = liste.filter(function(c){ return !c.engelli && c.onayDurumu !== "bekliyor"; });
    var engellenenler = liste.filter(function(c){ return c.engelli; });

    // EKLENDİ (25.10.2026, "manuel cihaz gruplama") — önce hangi cihazın
    // hangi MANUEL gruba ait olduğunu bul. Manuel gruba alınmış bir cihaz
    // artık otomatik (aynı hesap) gruplamaya KARIŞMAZ — manuel grup her
    // zaman önceliklidir, çünkü Abdullah'ın kendi elleriyle verdiği karar.
    var manuelGrupIdByCihaz = {};
    Object.keys(ckSonManuelGruplar).forEach(function(grupId){
      var g = ckSonManuelGruplar[grupId];
      if(!g || !g.cihazlar) return;
      Object.keys(g.cihazlar).forEach(function(cihazId){ manuelGrupIdByCihaz[cihazId] = grupId; });
    });

    // YENİ — aynı hesapla (sonGirisHesabi) giriş yapmış, 2+ cihazı olan
    // hesapları grupla; tek cihazı olanlar eskisi gibi tek tek kalır.
    // (Manuel gruba alınmış cihazlar bu sayıma dahil edilmez.)
    var hesapSayaci = {};
    aktifler.forEach(function(c){
      if(manuelGrupIdByCihaz[c.id]) return;
      if(c.sonGirisHesabi) hesapSayaci[c.sonGirisHesabi] = (hesapSayaci[c.sonGirisHesabi]||0) + 1;
    });
    var tekler = [];
    var gruplar = {};
    var manuelGruplarGosterim = {};
    aktifler.forEach(function(c){
      var manuelGrupId = manuelGrupIdByCihaz[c.id];
      if(manuelGrupId){
        (manuelGruplarGosterim[manuelGrupId] = manuelGruplarGosterim[manuelGrupId] || []).push(c);
      } else if(c.sonGirisHesabi && hesapSayaci[c.sonGirisHesabi] >= 2){
        (gruplar[c.sonGirisHesabi] = gruplar[c.sonGirisHesabi] || []).push(c);
      } else {
        tekler.push(c);
      }
    });
    // Firebase'de hâlâ kayıtlı ama artık 2'den az aktif cihazı kalmış bir
    // manuel grup (ör. biri engellendi) "grup" olarak gösterilmez — kalan
    // tek cihaz normal tekli kart olarak listeye döner.
    Object.keys(manuelGruplarGosterim).forEach(function(grupId){
      if(manuelGruplarGosterim[grupId].length < 2){
        tekler = tekler.concat(manuelGruplarGosterim[grupId]);
        delete manuelGruplarGosterim[grupId];
      }
    });

    var html = tekler.map(function(c){ return czAktifKartHtml(c, benimId, null, czSecimModuAcikMi); }).join("");
    html += Object.keys(gruplar).sort().map(function(hesapAdi){
      return czGrupSatiriHtml(hesapAdi, gruplar[hesapAdi]);
    }).join("");
    // YENİ — manuel gruplar (🏷️), otomatik gruplardan sonra listelenir.
    html += Object.keys(manuelGruplarGosterim).map(function(grupId){
      var g = ckSonManuelGruplar[grupId] || {};
      return czManuelGrupSatiriHtml(grupId, g.isim || "İsimsiz Grup", manuelGruplarGosterim[grupId]);
    }).join("");

    if(engellenenler.length){
      html += "<button type='button' class='cz-engellenenler-toggle' id='czEngellenenlerToggle'>🚫 Engellenen cihazlar (" + engellenenler.length + ") " + (czEngellenenlerAcikMi ? "▴" : "▾") + "</button>"
        + "<div class='cz-engellenenler-alan' id='czEngellenenlerAlan'" + (czEngellenenlerAcikMi ? "" : " hidden") + ">"
        + engellenenler.map(czEngellenmisKartHtml).join("")
        + "</div>";
    }

    kapsayici.innerHTML = html;
    czKartButonlariniBagla(kapsayici);

    // YENİ — grup satırına tıklanınca popup aç (otomatik ve manuel ayrı
    // seçicilerle bağlanıyor, çünkü manuel satır da .cz-grup-satir taşıyor)
    kapsayici.querySelectorAll(".cz-grup-satir:not(.cz-grup-satir--manuel)").forEach(function(btn){
      btn.onclick = function(){
        var hesapAdi = btn.getAttribute("data-hesap");
        czGrupPopupAc("👤", hesapAdi, gruplar[hesapAdi] || [], null);
      };
    });
    kapsayici.querySelectorAll(".cz-grup-satir--manuel").forEach(function(btn){
      btn.onclick = function(){
        var grupId = btn.getAttribute("data-grup-id");
        var g = ckSonManuelGruplar[grupId] || {};
        czGrupPopupAc("🏷️", g.isim || "İsimsiz Grup", manuelGruplarGosterim[grupId] || [], grupId);
      };
    });

    // EKLENDİ (25.10.2026, "manuel cihaz gruplama") — seçim modu açıkken
    // her tekli kartın başındaki kutucuk işaretlenince seçili cihaz
    // kümesini ve seçim çubuğundaki sayıyı/düğmeyi güncelle.
    if(czSecimModuAcikMi){
      kapsayici.querySelectorAll(".cz-kart-checkbox").forEach(function(kutu){
        kutu.onchange = function(){
          var id = this.getAttribute("data-id");
          if(this.checked) czSeciliCihazlar[id] = true;
          else delete czSeciliCihazlar[id];
          czSecimCubuguGuncelle();
        };
      });
    }
    czSecimCubuguGuncelle();

    var toggleBtn = document.getElementById("czEngellenenlerToggle");
    if(toggleBtn){
      toggleBtn.onclick = function(){
        czEngellenenlerAcikMi = !czEngellenenlerAcikMi;
        var alan = document.getElementById("czEngellenenlerAlan");
        if(alan) alan.hidden = !czEngellenenlerAcikMi;
        this.textContent = this.textContent.replace(/[▾▴]/, czEngellenenlerAcikMi ? "▴" : "▾");
      };
    }

    kapsayici.querySelectorAll(".cz-kaldir-btn").forEach(function(btn){
      btn.onclick = function(){
        var id = this.getAttribute("data-id");
        CihazData.engeliKaldir(id, function(basarili, hata){
          if(!basarili) hataGoster(hata || "Engel kaldırılamadı.");
        });
      };
    });
    kapsayici.querySelectorAll(".cz-sil-btn").forEach(function(btn){
      btn.onclick = function(){
        var id = this.getAttribute("data-id");
        var ad = this.getAttribute("data-ad");
        if(!confirm("\"" + ad + "\" cihaz kaydı KALICI olarak silinsin mi? Bu işlem geri alınamaz.")) return;
        btn.disabled = true;
        CihazData.cihaziSil(id, function(basarili, hata){
          if(!basarili){ btn.disabled = false; hataGoster(hata || "Cihaz silinemedi."); }
          // başarılıysa Firebase dinleyicisi listeyi zaten yeniden çizecek
        });
      };
    });

    // YENİ — cihaz verisi değiştiyse kullanıcı kartlarındaki cihaz sayısı/
    // sınır uyarısı da güncel kalsın diye kullanıcı listesi de yeniden çizilir.
    ceListeyiCiz(ckSonKullanicilarVeri);
  }catch(e){ hataGoster("Cihaz listesi çizilemedi: " + e.message); }
}

/* ========================================================================
   EKLENDİ (25.10.2026, "manuel cihaz gruplama" özelliği, Abdullah'ın
   isteğiyle) — "Seç" butonu, seçim çubuğu ve grup adı verme sheet'i.
   Mockup'ta onaylanan akış: Seç -> cihazları işaretle -> Grup Oluştur ->
   isim ver -> Kaydet. "Seç" butonu aynı zamanda "✕ Vazgeç" olarak da
   çalışır (seçim modundan çıkar, işaretlenenleri temizler).
   ======================================================================== */
function czSecimCubuguGuncelle(){
  var cubuk = document.getElementById("czSecimCubugu");
  var sayiEl = document.getElementById("czSecimSayi");
  var gruplaBtn = document.getElementById("czSecimGruplaBtn");
  if(!cubuk || !sayiEl || !gruplaBtn) return;
  cubuk.hidden = !czSecimModuAcikMi;
  var seciliSayi = Object.keys(czSeciliCihazlar).length;
  sayiEl.textContent = seciliSayi + " cihaz seçildi";
  gruplaBtn.disabled = seciliSayi < 2;
}

function czSecModuTiklandi(){
  czSecimModuAcikMi = !czSecimModuAcikMi;
  czSeciliCihazlar = {};
  var btn = document.getElementById("czSecModuBtn");
  if(btn){
    btn.textContent = czSecimModuAcikMi ? "✕ Vazgeç" : "☑️ Seç";
    btn.classList.toggle("cz-sec-modu-btn--aktif", czSecimModuAcikMi);
  }
  cihazListesiniCiz(ckSonCihazListesi);
}

function czManuelGrupAdSheetAc(){
  var seciliSayi = Object.keys(czSeciliCihazlar).length;
  if(seciliSayi < 2){ hataGoster("Grup oluşturmak için en az 2 cihaz seç."); return; }
  var overlay = document.getElementById("czManuelGrupAdOverlay");
  var altYazi = document.getElementById("czManuelGrupAdAltYazi");
  var girdi = document.getElementById("czManuelGrupAdInput");
  if(!overlay || !girdi) return;
  if(altYazi) altYazi.textContent = "Bu " + seciliSayi + " cihaz, verdiğin isimle birlikte tek satırda görünecek.";
  girdi.value = "";
  overlay.hidden = false;
  girdi.focus();
}

function czManuelGrupAdKaydetTiklandi(){
  var girdi = document.getElementById("czManuelGrupAdInput");
  var isim = girdi ? girdi.value.trim() : "";
  if(!isim){ hataGoster("Grup adı boş olamaz."); return; }
  var btn = document.getElementById("czManuelGrupAdKaydetBtn");
  var cihazIdleri = Object.keys(czSeciliCihazlar);
  if(btn){ btn.disabled = true; btn.textContent = "⏳ Oluşturuluyor..."; }
  CihazData.manuelGrupOlustur(isim, cihazIdleri, function(basarili, hata){
    if(btn){ btn.disabled = false; btn.textContent = "✓ Grubu Oluştur"; }
    if(!basarili){ hataGoster(hata || "Grup oluşturulamadı."); return; }
    document.getElementById("czManuelGrupAdOverlay").hidden = true;
    czSecModuTiklandi(); // seçim modundan çık, işaretlenenleri temizle, listeyi yenile
  });
}

/* ========================================================================
   👥 KULLANICILAR (şifreli giriş hesapları) — calisan-erisim-render.js'ten
   BİREBİR taşındı. Şifre değiştirme arayüzü BİLEREK yok — "kullanıcı kendi
   şifresini değiştiremez" net kuralı bu şekilde korunuyor.
   ======================================================================== */
var IZIN_TANIMLARI = [
  { grup: "Satış İşlemleri", sayfalar: [
    { anahtar: "hesapla", etiket: "🧮 Hızlı Hesapla (Ürün Bul / Hesapla sayfasını açar)" },
    { anahtar: "sepet", etiket: "🛒 Ürün Bul / Hesapla / Sepet (birleşik sayfa)" },
    { anahtar: "gonder", etiket: "📤 Gönder" }
  ]},
  { grup: "🛒 Sayfası İçin İnce Ayar", varsayilanAcik: true, sayfalar: [
    { anahtar: "sepetAramaGoster", etiket: "🔍 Arama kutusu ve ürün listesini görebilsin" },
    { anahtar: "sepetWebAc", etiket: "🌐 Ürün penceresinde \"Web Sayfası\" ile " + (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON') + " sayfasını açabilsin" },
    { anahtar: "sepetHesaplaAc", etiket: "🧮 \"H\" — Hızlı Hesapla penceresini açabilsin" },
    { anahtar: "sepetAiAc", etiket: "🤖 Ürüne uzun basınca AI Ürün Asistanı panelini açabilsin" },
    { anahtar: "sepetKatalogAc", etiket: "📖 Ürün penceresinde \"Katalog\" ile PDF katalog sayfasını açabilsin" },
    // EKLENDİ (07.12.2026, Abdullah onayı): ürüne dokununca açılan pencerede TDS (teknik veri belgesi)
    { anahtar: "sepetTdsAc", etiket: "📄 Ürün penceresinde \"TDS\" ile teknik veri belgesini açabilsin" },
    { anahtar: "sepetGonder", etiket: "✓ Kaydet / 📋 Formu Görüntüle yapabilsin" },
    // EKLENDİ (22.10.2026, Abdullah'ın isteğiyle) — "Hit Ürünler", "Yeni
    // Ürün Ekle" ve bu sayfadaki "Beklet" düğmesi ayrı ayrı kısıtlanabilsin.
    { anahtar: "sepetHitGoster", etiket: "🔥 \"HİT\" — Hit Ürünler listesini açabilsin" },
    { anahtar: "sepetYeniUrunGoster", etiket: "➕ \"EKSTRA\" — Ekstra ürün ekleyebilsin, düzenleyebilsin, silebilsin" },
    { anahtar: "sepetBekletGoster", etiket: "📥 Bu sayfada \"Beklet\" düğmesini görebilsin" }
  ]},
  // EKLENDİ (07.12.2026, Abdullah: "WhatsApp ve mail gönder özelliklerini açıp kapatabilmeliyim"):
  // kanal bazında gönderim izni. Varsayılan AÇIK (eski davranış); kapatılınca o kanalın tuşları gizlenir,
  // gönderim fonksiyonları da reddeder (ortak-yardimci.js kanalIzniVarMi).
  { grup: "📨 Gönderim Kanalları", varsayilanAcik: true, sayfalar: [
    { anahtar: "whatsappGonder", etiket: "🟢 WhatsApp ile gönderebilsin (Gönder sayfası ve müşterisiz hızlı gönder)" },
    { anahtar: "mailGonder", etiket: "✉️ Mail ile gönderebilsin (yeni mail ve zincir mail cevapla)" }
  ]},
  // EKLENDİ (07.12.2026, Abdullah onayı — tek Gönder penceresi): Gönder'de "ne gönderilsin?" seçenekleri.
  // Varsayılan AÇIK; kapalı olan seçenek kullanıcının Gönder penceresinde hiç görünmez (bkz. gonder-secim.js).
  { grup: "📦 Gönderilecek Belge Türleri", varsayilanAcik: true, sayfalar: [
    { anahtar: "pngGonder", etiket: "🖼️ PNG Tablo (ürün tablosu görseli)" },
    { anahtar: "pdfGonder", etiket: "📄 PDF (A4 belge)" },
    { anahtar: "metinGonder", etiket: "📝 Metin (düz yazı mesajı)" },
    { anahtar: "kopyalaGonder", etiket: "📋 Kopyala (metni veya PNG tablo görselini panoya kopyalar)" }
  ]},
  // EKLENDİ (06.12.2026, Abdullah: "kısıtla ve aç seçeneği olsun, panelden karar veririm"):
  // kısıtlı hesabın veritabanına YAZMA yetkileri. Varsayılan KAPALI; açılmadıkça
  // database.rules.json yazmayı reddeder (arsiv + gunlukKodSayaci / musteriler).
  { grup: "✍️ Kayıt Yetkileri", yetki: true, sayfalar: [
    { anahtar: "islemKaydet", etiket: "💾 Teklif / proforma / sipariş / numune kaydedebilsin (Gönder ve Kaydet)" },
    { anahtar: "musteriKaydet", etiket: "👤 Müşteri ekleyebilsin, düzenleyebilsin ve temas girebilsin" }
  ]},
  { grup: "Müşteri", sayfalar: [
    { anahtar: "musteriBul", etiket: "🔍 Müşteri Bul" },
    { anahtar: "islemGecmisi", etiket: "🕐 İşlem Geçmişi" }
  ]},
  { grup: "Raporlar ve Takip", sayfalar: [
    { anahtar: "raporlar", etiket: "📊 Raporlar" },
    { anahtar: "satisListesi", etiket: "📋 Satış Listesi" },
    { anahtar: "hareketler", etiket: "🔁 Hareketler" },
    { anahtar: "ziyaret", etiket: "📍 Ziyaret" },
    { anahtar: "takipGerekenler", etiket: "📌 Takip Gerekenler" },
    { anahtar: "vadeTakip", etiket: "📅 Vade Takip" }
  ]},
  { grup: "Maaş ve Finans", sayfalar: [
    { anahtar: "maasHesaplama", etiket: "💰 Maaş Hesaplama" },
    { anahtar: "netMaasHesaplama", etiket: "💵 Net Maaş Hesaplama" },
    { anahtar: "avansTakibi", etiket: "💳 Avans Takibi" },
    { anahtar: "odenebilirKomisyon", etiket: "🧾 Ödenebilir Komisyon" }
  ]},
  { grup: "Diğer", sayfalar: [
    { anahtar: "anaSayfa", etiket: "🏠 Ana Sayfa" },
    { anahtar: "kmTakip", etiket: "🚗 KM Takip" },
    { anahtar: "bildirimler", etiket: "🔔 Bildirimler" },
    // EKLENDİ (23.10.2026, Abdullah'ın isteğiyle) — "Marka Karşılaştırma".
    { anahtar: "markaKarsilastirma", etiket: "🔄 Marka Karşılaştırma" }
  ]},
  // EKLENDİ (22.10.2026, Abdullah'ın isteğiyle) — "Beklet" düğmesi önce
  // SADECE Ürün Bul/Sepet sayfasında (sepetBekletGoster, yukarıdaki grupta)
  // kısıtlanabiliyordu; şimdi HER sayfa alanında ayrı ayrı kısıtlanabilsin
  // diye genişletildi (bkz. bekleyen-islemler.js BI_SAYFA_BEKLET_ANAHTARI —
  // iki dosya senkron olmalı). Ürün Bul/Sepet zaten kendi anahtarını
  // kullanıyor, burada TEKRAR edilmedi.
  { grup: "📥 Beklet (Bekleyen İşlemler)", varsayilanAcik: true, sayfalar: [
    { anahtar: "bekletHesapla", etiket: "🧮 Hızlı Hesapla sayfasında" },
    { anahtar: "bekletGonder", etiket: "📤 Gönder sayfasında" },
    { anahtar: "bekletMusteri", etiket: "🔍 Müşteri sayfalarında" },
    { anahtar: "bekletGecmis", etiket: "🕐 İşlem Geçmişi sayfasında" },
    { anahtar: "bekletRaporlar", etiket: "📊 Raporlar sayfalarında" },
    { anahtar: "bekletSatisListesi", etiket: "📋 Satış Listesi sayfasında" },
    { anahtar: "bekletHareketler", etiket: "🔁 Hareketler sayfasında" },
    { anahtar: "bekletZiyaret", etiket: "📍 Ziyaret sayfasında" },
    { anahtar: "bekletTakipGerekenler", etiket: "📌 Takip Gerekenler sayfasında" },
    { anahtar: "bekletVadeTakip", etiket: "📅 Vade Takip sayfasında" },
    { anahtar: "bekletMaasHesaplama", etiket: "💰 Maaş Hesaplama sayfasında" },
    { anahtar: "bekletNetMaas", etiket: "💵 Net Maaş Hesaplama sayfasında" },
    { anahtar: "bekletAvans", etiket: "💳 Avans Takibi sayfasında" },
    { anahtar: "bekletKomisyon", etiket: "🧾 Ödenebilir Komisyon sayfasında" },
    { anahtar: "bekletAnaSayfa", etiket: "🏠 Ana Sayfa'da" },
    { anahtar: "bekletKm", etiket: "🚗 KM Takip sayfasında" },
    { anahtar: "bekletBildirimler", etiket: "🔔 Bildirimler sayfasında" },
    // EKLENDİ (23.10.2026, Abdullah'ın isteğiyle) — "Marka Karşılaştırma".
    { anahtar: "bekletMarkaKarsilastirma", etiket: "🔄 Marka Karşılaştırma sayfasında" }
  ]}
];

function ceIkinciFirebaseApp(){
  var ikinciAdi = "calisanOlusturucu";
  var mevcutListe = firebase.apps.filter(function(a){ return a.name === ikinciAdi; });
  return mevcutListe.length ? mevcutListe[0] : firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG, ikinciAdi);
}

function ceVarsayilanIzinler(){
  return { hesapla: true };
}

function ceKullaniciOlustur(kullaniciAdiGirilen, sifre, cb){
  var kullaniciAdi = String(kullaniciAdiGirilen||"").trim().toLowerCase().replace(/\s+/g,"");
  if(!kullaniciAdi || !sifre){ cb(false, "Kullanıcı adı ve şifre girin."); return; }
  if(sifre.length < 6){ cb(false, "Şifre en az 6 karakter olmalı."); return; }
  var email = kullaniciAdi + ISTAKIP_CALISAN_EMAIL_DOMAINI;
  var ikincilApp;
  try{ ikincilApp = ceIkinciFirebaseApp(); }
  catch(e){ cb(false, "İkincil oturum başlatılamadı: " + e.message); return; }

  ikincilApp.auth().createUserWithEmailAndPassword(email, sifre).then(function(sonuc){
    var uid = sonuc.user.uid;
    return ikincilApp.auth().signOut().then(function(){
      return firebase.database().ref("kisitliKullanicilar/" + uid).set({
        kullaniciAdi: kullaniciAdi,
        // 04.11.2026 (Abdullah onayı): şifre, yönetici panelinde kullanıcı
        // kartında görünebilsin diye (unutulmasın) burada da saklanır.
        // kisitliKullanicilar/{uid} sadece yönetici (ve o kullanıcının kendisi) okuyabilir.
        sifre: sifre,
        aktif: true,
        izinler: ceVarsayilanIzinler(),
        olusturulma: Date.now()
      });
    });
  }).then(function(){
    // EKLENDİ (22.10.2026, Abdullah'ın isteğiyle) — "Giriş Linki" özelliği
    // için, hesap gerçekten hangi kullanıcı adıyla oluşturulduysa (boşluk/
    // büyük harf temizlenmiş hali) onu çağırana geri bildiriyoruz; böylece
    // link, formdaki ham girdiden değil, Firebase'e yazılan GERÇEK adından
    // üretilir.
    cb(true, null, kullaniciAdi);
  }).catch(function(e){
    var mesaj = (e && e.code === "auth/email-already-in-use")
      ? "Bu kullanıcı adı zaten kullanılıyor."
      : (e && e.message ? e.message : "bilinmeyen hata");
    cb(false, mesaj);
  });
}

function ceGrupHtml(uid, izinler, aktifMi){
  return IZIN_TANIMLARI.map(function(grup, grupIdx){
    var satirlar = grup.sayfalar.map(function(sayfa){
      var isaretli = grup.varsayilanAcik ? (izinler[sayfa.anahtar] !== false) : (izinler[sayfa.anahtar] === true);
      return '<label class="ce-grup-satir">' +
        '<span>' + sayfa.etiket + '</span>' +
        '<input type="checkbox" data-anahtar="' + sayfa.anahtar + '" ' + (isaretli ? "checked" : "") + (aktifMi ? "" : " disabled") + '>' +
        '</label>';
    }).join("");
    return '<details class="ce-grup"' + (grupIdx === 0 ? " open" : "") + '>' +
      '<summary>' + grup.grup + '</summary>' +
      '<div class="ce-grup-liste">' + satirlar + '</div>' +
      '</details>';
  }).join("");
}

function ceAcikSayfaSayisi(izinler){
  var sayac = 0;
  IZIN_TANIMLARI.forEach(function(grup){
    if(grup.varsayilanAcik || grup.yetki) return;
    grup.sayfalar.forEach(function(sayfa){ if(izinler[sayfa.anahtar] === true) sayac++; });
  });
  return sayac;
}

// EKLENDİ (25.10.2026, "cihaz sınırı" özelliği, Abdullah'ın isteğiyle) —
// bu hesapla (kullaniciAdi = auth.js'teki sonGirisHesabi) giriş yapmış,
// hâlâ onaylı VE engellenmemiş cihaz sayısı. ckSonCihazListesi,
// cihazListesiniCiz tarafından her cihaz güncellemesinde tazeleniyor.
function ceCihazSayisi(kullaniciAdi){
  if(!kullaniciAdi) return 0;
  return ckSonCihazListesi.filter(function(c){
    return !c.engelli && c.onayDurumu !== "bekliyor" && c.sonGirisHesabi === kullaniciAdi;
  }).length;
}

// EKLENDİ (22.10.2026, Abdullah'ın isteğiyle) — Her kullanıcı için, giriş
// sayfasında o kullanıcının adını otomatik dolduran bir link üretir.
// Şifre linkte YOKTUR — çalışan şifreyi yine kendisi elle yazar (yeni bir
// Cloud Function / sunucu tarafı GEREKTİRMEZ, Abdullah'ın bu seçeneği
// tercih etmesiyle netleşti). Link her zaman GERÇEK kullanıcı adından
// üretilir, böylece kullanıcı adı ne olursa olsun link de otomatik
// doğru olur — ayrıca bir "link oluştur" adımına gerek kalmaz.
function ceGirisLinkiOlustur(kullaniciAdi){
  var klasorYolu = window.location.pathname.replace(/[^/]*$/, "");
  return window.location.origin + klasorYolu + "login.html?kullanici=" + encodeURIComponent(kullaniciAdi || "");
}

// Bir "Giriş Linki" kutusunun 📋 Kopyala düğmesini bağlar — hem kullanıcı
// kartlarında hem de "➕ Yeni Kullanıcı" formunun altındaki tek seferlik
// onay kutusunda AYNI fonksiyon kullanılıyor.
function ceLinkKopyalaBtnBagla(kopyalaBtn, linkInput, kopyalandiEl){
  if(!kopyalaBtn || !linkInput || !kopyalandiEl) return;
  kopyalaBtn.onclick = function(){
    var kopyalaBasarili = function(){
      kopyalandiEl.hidden = false;
      setTimeout(function(){ kopyalandiEl.hidden = true; }, 2000);
    };
    var yedekYontem = function(){
      try{
        linkInput.select();
        document.execCommand("copy");
        kopyalaBasarili();
      }catch(e){ hataGoster("Link kopyalanamadı: " + e.message); }
    };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(linkInput.value).then(kopyalaBasarili).catch(yedekYontem);
    } else {
      yedekYontem();
    }
  };
}

// 04.11.2026 (Abdullah onayı — mockup A/B/C/D): kullanıcı kartı yerinde
// açılır. Kapalıyken tek satır (ad + "2/3 cihaz · 1 onay bekliyor");
// açılınca: Kullanıcı adı, Şifre (kopyalanabilir), "Giriş linkini kopyala",
// bu hesapla giriş yapmış cihazlar (önce Onaylı, sonra Onay bekliyor) ve
// "İzinler" düğmesi (mevcut izin penceresi, değişmedi).
var ceAcikKartlar = {};            // uid -> true (render'lar arasında açık kalır)
var ceIzinAcik = {};               // uid -> izin bölümü açık
var ceEngelAcik = {};              // uid -> engelli cihazlar alanı açık
var ceIzinTaslak = {};             // uid -> {anahtar:bool} henüz kaydedilmemiş izin işaretleri
var ceYeniOlusanKullaniciAdi = ""; // az önce oluşturulan kullanıcının kartı otomatik açılır
var ckCihazListesiYuklendi = false;
var ceSayacYazilanlar = {};        // uid -> son yazılmaya çalışılan sayı (tekrar yazmayı önler)

function ceAcikKartlariUygula(tumKullanicilar){
  if(!ceYeniOlusanKullaniciAdi) return;
  Object.keys(tumKullanicilar||{}).forEach(function(uid){
    if((tumKullanicilar[uid]||{}).kullaniciAdi === ceYeniOlusanKullaniciAdi){
      ceAcikKartlar[uid] = true;
      ceYeniOlusanKullaniciAdi = "";
    }
  });
}

// Panelde kartı olan (silinmemiş, aktif) hesapların adları. Bu hesaplarla
// giriş yapmış cihazlar kullanıcı kartında gösterilir; geri kalanlar
// ("Benim cihazlarım") eski cihaz listesinde kalır.
function ceAktifHesapAdlari(){
  var harita = {};
  Object.keys(ckSonKullanicilarVeri || {}).forEach(function(uid){
    var v = ckSonKullanicilarVeri[uid] || {};
    if(!v.silindi && v.aktif !== false && v.kullaniciAdi) harita[v.kullaniciAdi] = true;
  });
  return harita;
}

// Bu hesapla giriş yapmış, engellenmemiş cihazlar: önce onaylılar (son görülmeye
// göre yeni→eski), sonra onay bekleyenler.
function ceKullaniciCihazlari(kullaniciAdi){
  if(!kullaniciAdi) return [];
  var l = ckSonCihazListesi.filter(function(c){ return !c.engelli && c.sonGirisHesabi === kullaniciAdi; });
  var onayli = l.filter(function(c){ return c.onayDurumu !== "bekliyor"; }).sort(function(a,b){ return (b.sonGorulme||0) - (a.sonGorulme||0); });
  var bekleyen = l.filter(function(c){ return c.onayDurumu === "bekliyor"; }).sort(function(a,b){ return (a.ilkGorulme||0) - (b.ilkGorulme||0); });
  return onayli.concat(bekleyen);
}

function ceKartCihazSatiriHtml(c, sinirDolu){
  var bekliyor = c.onayDurumu === "bekliyor";
  var alt = bekliyor ? ("istek: " + zamanGoster(c.ilkGorulme)) : ("son: " + zamanGoster(c.sonGorulme));
  var html = '<div class="ce-cihaz-satir' + (bekliyor ? " ce-cihaz-satir--bekliyor" : "") + (bekliyor && sinirDolu ? " ce-cihaz-satir--dolu" : "") + '">' +
    '<div class="ce-cihaz-satir-ust">' +
      '<span class="ce-cihaz-ikon">📱</span>' +
      '<span class="ce-cihaz-ad">' + htmlEsc(c.ad || "Adsız Cihaz") + '<small>' + alt + '</small></span>' +
      '<span class="ce-cihaz-rozet ' + (bekliyor ? "ce-cihaz-rozet--bekliyor" : "ce-cihaz-rozet--onayli") + '">' + (bekliyor ? "Onay bekliyor" : "Onaylı") + '</span>' +
      (bekliyor ? "" :
        '<span class="ce-cihaz-aksiyonlar">' +
        '<button type="button" class="ce-cihaz-ikon-btn" data-aksiyon="cihazAdDuzenle" data-id="' + htmlEsc(c.id) + '" data-ad="' + htmlEsc(c.ad || "") + '" title="İsmi değiştir">✏️</button>' +
        '<button type="button" class="ce-cihaz-engelle-btn" data-aksiyon="cihazEngelle" data-id="' + htmlEsc(c.id) + '" data-ad="' + htmlEsc(c.ad || "Adsız Cihaz") + '">Engelle</button>' +
        '</span>') +
    '</div>';
  if(bekliyor){
    html += (sinirDolu ? '<div class="ce-cihaz-sinir-notu">🚫 Sınır dolu — önce yukarıdan bir cihazı engelle</div>' : '') +
      '<div class="ce-cihaz-satir-alt">' +
      (sinirDolu
        ? '<button type="button" class="ce-cihaz-onayla-btn" disabled>Onayla</button>'
        : '<button type="button" class="ce-cihaz-onayla-btn" data-aksiyon="cihazOnayla" data-id="' + htmlEsc(c.id) + '">✓ Onayla</button>') +
      '<button type="button" class="ce-cihaz-reddet-btn" data-aksiyon="cihazReddet" data-id="' + htmlEsc(c.id) + '" data-ad="' + htmlEsc(c.ad || "Adsız Cihaz") + '">Reddet</button>' +
      '</div>';
  }
  return html + '</div>';
}

// Engelli (veya reddedilmiş) bir cihaz satırı — kartın içindeki kapalı "Engelli cihazlar" alanında.
function ceKartEngelliSatiriHtml(c, sinirDolu){
  // Daha önce ONAYLI olan bir cihazın engeli, sınır doluyken kaldırılamaz
  // (3 cihaz sınırı delinmesin). Reddedilmiş (onay bekleyen) cihaz serbest.
  var onayliydi = c.onayDurumu !== "bekliyor";
  var kaldirKapali = onayliydi && sinirDolu;
  return '<div class="ce-cihaz-satir ce-cihaz-satir--engelli">' +
    '<div class="ce-cihaz-satir-ust">' +
      '<span class="ce-cihaz-ikon">📱</span>' +
      '<span class="ce-cihaz-ad">' + htmlEsc(c.ad || "Adsız Cihaz") + '<small>son: ' + zamanGoster(c.sonGorulme) + '</small></span>' +
      '<span class="ce-cihaz-rozet ce-cihaz-rozet--engelli">Engelli</span>' +
    '</div>' +
    '<div class="ce-cihaz-satir-alt">' +
      (kaldirKapali
        ? '<button type="button" class="ce-cihaz-onayla-btn" disabled>Sınır dolu</button>'
        : '<button type="button" class="ce-cihaz-onayla-btn" data-aksiyon="cihazEngelKaldir" data-id="' + htmlEsc(c.id) + '">✓ Engeli kaldır</button>') +
      '<button type="button" class="ce-cihaz-reddet-btn" data-aksiyon="cihazSil" data-id="' + htmlEsc(c.id) + '" data-ad="' + htmlEsc(c.ad || "Adsız Cihaz") + '">🗑 Kalıcı sil</button>' +
    '</div>' +
  '</div>';
}

function ceKullaniciKartHtml(uid, veri){
  var aktifMi = veri.aktif !== false;
  var cihazlar = ceKullaniciCihazlari(veri.kullaniciAdi);
  var onayliSayi = cihazlar.filter(function(c){ return c.onayDurumu !== "bekliyor"; }).length;
  var bekleyenSayi = cihazlar.length - onayliSayi;
  var engelliler = ckSonCihazListesi.filter(function(c){ return c.engelli && c.sonGirisHesabi === veri.kullaniciAdi; });
  var sinirDolu = onayliSayi >= CZ_CIHAZ_SINIRI_SABIT;
  var acik = aktifMi && !!ceAcikKartlar[uid];

  var ozet = aktifMi
    ? (onayliSayi + "/" + CZ_CIHAZ_SINIRI_SABIT + " cihaz" + (sinirDolu ? " · dolu" : "") + (bekleyenSayi ? ' · <b class="ce-bekleyen-yazi">' + bekleyenSayi + " onay bekliyor</b>" : ""))
    : "devre dışı";

  var govde = "";
  if(acik){
    var sifreSatiri = veri.sifre
      ? '<div class="ce-bilgi-satir"><em>Şifre</em><b>' + htmlEsc(veri.sifre) + '</b><button type="button" class="ce-kopya-btn" data-aksiyon="kopyala" data-metin="' + htmlEsc(veri.sifre) + '">Kopyala</button></div>'
      : '<div class="ce-bilgi-satir"><em>Şifre</em><input type="text" class="ce-sifre-giris" data-uid="' + uid + '" placeholder="Verdiğin şifreyi yaz" autocomplete="off" autocapitalize="off"><button type="button" class="ce-kopya-btn" data-aksiyon="sifreKaydet">Kaydet</button></div>' +
        '<div class="ce-sifre-not">ℹ️ Bu şifre sadece görmen için kaydedilir; kullanıcının gerçek şifresini değiştirmez. Eski kullanıcıların şifresini sistem okuyamaz.</div>';

    var engelBolum = "";
    if(engelliler.length){
      var engelAcik = !!ceEngelAcik[uid];
      engelBolum = '<button type="button" class="ce-engelli-toggle" data-aksiyon="engelAcKapa">🚫 Engelli cihazlar (' + engelliler.length + ') ' + (engelAcik ? "▴" : "▾") + '</button>' +
        (engelAcik ? engelliler.map(function(c){ return ceKartEngelliSatiriHtml(c, sinirDolu); }).join("") : "");
    }

    var izinAcik = !!ceIzinAcik[uid];
    var izinBolum = '<button type="button" class="ce-izin-baslik" data-aksiyon="izinAcKapa"><span>⚙️ İzinler ve sınırlamalar</span><span>' + (izinAcik ? "▴" : "▾") + '</span></button>';
    if(izinAcik){
      var gorunenIzinler = {};
      var kayitliIzin = veri.izinler || {};
      Object.keys(kayitliIzin).forEach(function(k){ gorunenIzinler[k] = kayitliIzin[k]; });
      var taslak = ceIzinTaslak[uid] || {};
      Object.keys(taslak).forEach(function(k){ gorunenIzinler[k] = taslak[k]; });
      izinBolum += '<div class="ce-izin-alan">' + ceGrupHtml(uid, gorunenIzinler, aktifMi) +
        '<div class="ce-cihaz-sinir-blok"><label class="ce-cihaz-sinir-etiket">📱 Cihaz sınırı: ' + CZ_CIHAZ_SINIRI_SABIT + ' <span class="ce-link-ipucu">(sabit, değiştirilemez)</span></label></div>' +
        '<button type="button" class="ce-kaydet-btn" data-aksiyon="izinKaydet">✓ İzinleri Kaydet</button></div>';
    }

    govde = '<div class="ce-kart-govde">' +
      '<div class="ce-bilgi-satir"><em>Kullanıcı adı</em><b>' + htmlEsc(veri.kullaniciAdi || "?") + '</b><button type="button" class="ce-kopya-btn" data-aksiyon="kopyala" data-metin="' + htmlEsc(veri.kullaniciAdi || "") + '">Kopyala</button></div>' +
      sifreSatiri +
      '<button type="button" class="ce-link-kopyala-genis" data-aksiyon="linkKopyala">🔗 Giriş linkini kopyala</button>' +
      '<div class="ce-alt-baslik">📱 CİHAZLAR (' + onayliSayi + '/' + CZ_CIHAZ_SINIRI_SABIT + ')</div>' +
      (cihazlar.length
        ? cihazlar.map(function(c){ return ceKartCihazSatiriHtml(c, sinirDolu); }).join("")
        : '<div class="ce-cihaz-bos">Bu hesapla henüz giriş yapılmadı.</div>') +
      engelBolum +
      izinBolum +
      '</div>';
  }

  return '<section class="ce-kart ce-kart--kompakt' + (acik ? " ce-kart--acik" : "") + (bekleyenSayi && aktifMi ? " ce-kart--bekleyen" : "") + '" data-uid="' + uid + '" data-kullanici-adi="' + htmlEsc(veri.kullaniciAdi||"") + '">' +
    '<div class="ce-kullanici-ust">' +
      '<div class="ce-kullanici-baslik-alan"' + (aktifMi ? ' data-aksiyon="kartAcKapa"' : '') + '>' +
        '<div class="ce-kullanici-ad' + (aktifMi ? "" : " ce-kullanici-ad--devredisi") + '">👤 ' + htmlEsc(veri.kullaniciAdi||"?") + '</div>' +
        '<div class="ce-kullanici-ozet">' + ozet + '</div>' +
      '</div>' +
      (aktifMi ? '<span class="ce-ok" data-aksiyon="kartAcKapa">' + (acik ? "▴" : "▾") + '</span><button class="ce-devre-disi-btn" data-aksiyon="devredisi" title="Devre dışı bırak">🗑</button>' : "") +
    '</div>' +
    (aktifMi ? "" : '<div class="ce-devredisi-rozet">⛔ Bu hesap devre dışı — hiçbir sayfaya girilemez</div>') +
    // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği, Abdullah'ın isteğiyle)
    // — bu hesabın cihazı daha önce KALICI OLARAK SİLİNMİŞ başka bir hesaba
    // ait çıktıysa (auth.js -> cihazEngelUyarisiYaz), Abdullah'ı uyar.
    (veri.cihazEngellendiUyarisi ? '<div class="ce-cihaz-uyari-rozet">⚠️ UYARI: Bu hesaba giriş yapan bir cihaz, daha önce kalıcı olarak sildiğin bir hesaba ait. O cihazdan giriş otomatik engellendi.</div>' : "") +
    govde +
    (aktifMi
      ? ""
      : '<button class="ce-yeniden-etkinlestir-btn" data-aksiyon="etkinlestir">↺ Yeniden Etkinleştir</button>' +
        // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği, Abdullah'ın
        // isteğiyle) — SADECE devre dışı hesaplarda görünür (önce devre
        // dışı bırakılmış olması gerekiyor), aynı onaylanmış mockup.
        '<button class="ce-kalici-sil-btn" data-aksiyon="kalicisil">🗑 Kalıcı Olarak Sil</button>'
    ) +
    '</section>';
}

// Metni panoya kopyalar; düğmenin yazısı kısa süre "✓ Kopyalandı" olur.
function ceMetniKopyala(metin, btn){
  var etiket = btn ? btn.textContent : "";
  var tamam = function(){
    if(!btn) return;
    btn.textContent = "✓ Kopyalandı";
    setTimeout(function(){ btn.textContent = etiket; }, 1600);
  };
  var yedek = function(){
    try{
      var ta = document.createElement("textarea");
      ta.value = metin; ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
      tamam();
    }catch(e){ hataGoster("Kopyalanamadı: " + e.message); }
  };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(metin).then(tamam).catch(yedek);
  } else { yedek(); }
}

// Giriş sayfasının "onaylı cihaz sayısı" bilgisi: auth.js, onaylanmamış bir
// cihaz geldiğinde bu alana bakıp "Cihaz Sınırı Doldu" ekranını gösterir.
// Sayı değiştiyse hesabın kaydına yazılır (aynıysa yazılmaz).
function ceSayaclariSenkronla(tumKullanicilar){
  if(!ckCihazListesiYuklendi) return;
  Object.keys(tumKullanicilar||{}).forEach(function(uid){
    var v = tumKullanicilar[uid] || {};
    if(v.silindi || !v.kullaniciAdi) return;
    var sayi = ceCihazSayisi(v.kullaniciAdi);
    var kayitli = parseInt(v.onayliCihazSayisi, 10);
    if(kayitli === sayi) { delete ceSayacYazilanlar[uid]; return; }
    if(ceSayacYazilanlar[uid] === sayi) return;
    ceSayacYazilanlar[uid] = sayi;
    firebase.database().ref("kisitliKullanicilar/" + uid + "/onayliCihazSayisi").set(sayi).catch(function(e){
      delete ceSayacYazilanlar[uid];
      console.error("Cihaz sayacı yazılamadı:", e);
    });
  });
}

// 04.11.2026 (Abdullah onayı): eski paylaşılan izin penceresi (ceIzinPopupAc)
// kaldırıldı — izinler artık kullanıcı kartının içinde (bkz. ceKullaniciKartHtml).
// Kutu işaretleri kaydedilene kadar ceIzinTaslak'ta tutulur, böylece liste
// yeniden çizilse bile kaybolmaz.

// NOT (25.10.2026, kompakt kart/popup yeniden tasarımı sırasında kaldırıldı)
// — 22.10.2026'da eklenmiş "ceDuzenlemedeOlanKartlar" korumasının (HİT/YENİ
// hatasının kök nedeni düzeltmesi) tek amacı, bir kartın İZİN KUTUCUKLARI
// henüz "Kaydet" ile onaylanmadan bu yeniden çizim tarafından sessizce
// ezilmesini önlemekti. İzin kutucukları artık ".ce-kart" içinde DEĞİL,
// ayrı/paylaşılan #ceIzinOverlay popup'ında yaşıyor (bkz. ceIzinPopupAc) —
// bu yeniden çizim artık o popup'a hiç dokunmuyor, dolayısıyla korumanın
// önlediği senaryo mimari olarak imkânsız hale geldi; mekanizma bu yüzden
// kaldırıldı, basit bir innerHTML yeniden kurulumuna dönüldü.
function ceListeyiCiz(tumKullanicilar){
  var kapsayici = document.getElementById("ceKullaniciListesi");
  var bosMesaj = document.getElementById("ceBosMesaj");
  // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği) — "silindi:true"
  // işaretli (kalıcı olarak silinmiş) kayıtlar ASLA listede gösterilmez.
  // Kayıt Firebase'den TAMAMEN KALDIRILMIYOR (bkz. kisitliSayfaKontrolu'daki
  // !snap.exists() -> tam erişim tuzağı) — sadece burada, görüntüde gizleniyor.
  var uidler = Object.keys(tumKullanicilar||{}).filter(function(uid){
    return !(tumKullanicilar[uid] || {}).silindi;
  });
  if(!uidler.length){
    kapsayici.innerHTML = "";
    bosMesaj.hidden = false;
    return;
  }
  bosMesaj.hidden = true;

  ceAcikKartlariUygula(tumKullanicilar);
  ceSayaclariSenkronla(tumKullanicilar);

  // Onay bekleyen cihazı olan kullanıcılar listenin başında, sonra ada göre.
  uidler.sort(function(a, b){
    var va = tumKullanicilar[a] || {}, vb = tumKullanicilar[b] || {};
    var ba = (va.aktif !== false && ceKullaniciCihazlari(va.kullaniciAdi).some(function(c){ return c.onayDurumu === "bekliyor"; })) ? 0 : 1;
    var bb = (vb.aktif !== false && ceKullaniciCihazlari(vb.kullaniciAdi).some(function(c){ return c.onayDurumu === "bekliyor"; })) ? 0 : 1;
    if(ba !== bb) return ba - bb;
    return String(va.kullaniciAdi || "").localeCompare(String(vb.kullaniciAdi || ""), "tr");
  });

  // Üstteki uyarı şeridi: onay bekleyen cihaz sayısı ve hangi kullanıcılar.
  var bekleyenKullanicilar = [], bekleyenToplam = 0;
  uidler.forEach(function(uid){
    var v = tumKullanicilar[uid] || {};
    if(v.aktif === false) return;
    var n = ceKullaniciCihazlari(v.kullaniciAdi).filter(function(c){ return c.onayDurumu === "bekliyor"; }).length;
    if(n){ bekleyenToplam += n; bekleyenKullanicilar.push(v.kullaniciAdi); }
  });
  var serit = document.getElementById("ceBekleyenSerit");
  if(serit){
    serit.hidden = !bekleyenToplam;
    serit.textContent = bekleyenToplam ? ("⏳ " + bekleyenToplam + " cihaz onay bekliyor — " + bekleyenKullanicilar.join(", ")) : "";
    serit.onclick = function(){
      uidler.forEach(function(uid){
        var v = tumKullanicilar[uid] || {};
        if(bekleyenKullanicilar.indexOf(v.kullaniciAdi) >= 0) ceAcikKartlar[uid] = true;
      });
      ceListeyiCiz(ckSonKullanicilarVeri);
      var ilk = document.querySelector("#ceKullaniciListesi .ce-kart--bekleyen");
      if(ilk && ilk.scrollIntoView) ilk.scrollIntoView({behavior: "smooth", block: "start"});
    };
  }

  // İzin gruplarının (details) açık/kapalı durumu yeniden çizimde korunsun.
  var grupDurumu = {};
  kapsayici.querySelectorAll(".ce-kart").forEach(function(k){
    var u = k.getAttribute("data-uid");
    var dl = k.querySelectorAll(".ce-izin-alan details.ce-grup");
    if(dl.length) grupDurumu[u] = Array.prototype.map.call(dl, function(d){ return d.open; });
  });

  // Şifre kutusuna yazılmış ama henüz kaydedilmemiş metin (ve odak), liste
  // yeniden çizilince (ör. bir cihaz güncellenince) kaybolmasın.
  var yazilanSifreler = {}; var odakUid = null;
  kapsayici.querySelectorAll(".ce-sifre-giris").forEach(function(g){
    var u = g.getAttribute("data-uid");
    if(g.value) yazilanSifreler[u] = g.value;
    if(document.activeElement === g) odakUid = u;
  });

  kapsayici.innerHTML = uidler.map(function(uid){
    return ceKullaniciKartHtml(uid, tumKullanicilar[uid] || {});
  }).join("");

  kapsayici.querySelectorAll(".ce-kart").forEach(function(kart){
    var uid = kart.getAttribute("data-uid");
    var kartVeri = tumKullanicilar[uid] || {};

    // İzinler ve sınırlamalar (kartın içinde, yerinde açılır)
    var izinBaslikBtn = kart.querySelector('[data-aksiyon="izinAcKapa"]');
    if(izinBaslikBtn){
      izinBaslikBtn.onclick = function(){
        if(ceIzinAcik[uid]) delete ceIzinAcik[uid]; else ceIzinAcik[uid] = true;
        ceListeyiCiz(ckSonKullanicilarVeri);
      };
    }
    function ceKartIzinleriniOku(){
      var harita = {};
      kart.querySelectorAll('.ce-izin-alan input[type="checkbox"][data-anahtar]').forEach(function(kutu){
        harita[kutu.getAttribute("data-anahtar")] = kutu.checked;
      });
      return harita;
    }
    kart.querySelectorAll('.ce-izin-alan input[type="checkbox"][data-anahtar]').forEach(function(kutu){
      kutu.onchange = function(){ ceIzinTaslak[uid] = ceKartIzinleriniOku(); };
    });
    var izinKaydetBtn = kart.querySelector('[data-aksiyon="izinKaydet"]');
    if(izinKaydetBtn){
      izinKaydetBtn.onclick = function(){
        var yeniIzinler = ceKartIzinleriniOku();
        izinKaydetBtn.disabled = true;
        izinKaydetBtn.textContent = "⏳ Kaydediliyor...";
        firebase.database().ref("kisitliKullanicilar/" + uid + "/izinler").set(yeniIzinler).then(function(){
          delete ceIzinTaslak[uid];
          izinKaydetBtn.disabled = false;
          izinKaydetBtn.textContent = "✓ Kaydedildi";
          setTimeout(function(){ try{ izinKaydetBtn.textContent = "✓ İzinleri Kaydet"; }catch(e){} }, 1600);
        }).catch(function(e){
          izinKaydetBtn.disabled = false;
          izinKaydetBtn.textContent = "✓ İzinleri Kaydet";
          hataGoster("İzinler kaydedilemedi: " + e.message);
          alert("İşlem başarısız: " + e.message);
        });
      };
    }

    // Cihaz satırı aksiyonları: isim, engelle, engeli kaldır, kalıcı sil, engelli alanı aç/kapa
    var engelToggle = kart.querySelector('[data-aksiyon="engelAcKapa"]');
    if(engelToggle){
      engelToggle.onclick = function(){
        if(ceEngelAcik[uid]) delete ceEngelAcik[uid]; else ceEngelAcik[uid] = true;
        ceListeyiCiz(ckSonKullanicilarVeri);
      };
    }
    kart.querySelectorAll('[data-aksiyon="cihazAdDuzenle"]').forEach(function(b){
      b.onclick = function(){
        var yeni = prompt("Cihaz adı:", b.getAttribute("data-ad") || "");
        if(yeni === null) return;
        yeni = yeni.trim();
        if(!yeni){ hataGoster("İsim boş olamaz."); return; }
        var id = b.getAttribute("data-id");
        // Cihazın kendi yerel adı da güncellensin diye "ad" + yönetici damgası yazılır;
        // cihaz, kendi adını sadece kendisi değiştirirse tekrar gönderir (auth.js / cihaz-data.js).
        firebase.database().ref("cihazlar/" + id).update({ad: yeni}).catch(function(e){ hataGoster("İsim kaydedilemedi: " + e.message); });
      };
    });
    kart.querySelectorAll('[data-aksiyon="cihazEngelle"]').forEach(function(b){
      b.onclick = function(){
        var ad = b.getAttribute("data-ad");
        if(!confirm("\"" + ad + "\" cihazı engellensin mi? Bu cihaz programı açamaz; \"Engelli cihazlar\" alanına taşınır.")) return;
        CihazData.engelle(b.getAttribute("data-id"), ad, function(basarili, hata){
          if(!basarili) hataGoster(hata || "Cihaz engellenemedi.");
        });
      };
    });
    kart.querySelectorAll('[data-aksiyon="cihazEngelKaldir"]').forEach(function(b){
      b.onclick = function(){
        CihazData.engeliKaldir(b.getAttribute("data-id"), function(basarili, hata){
          if(!basarili) hataGoster(hata || "Engel kaldırılamadı.");
        });
      };
    });
    kart.querySelectorAll('[data-aksiyon="cihazSil"]').forEach(function(b){
      b.onclick = function(){
        var ad = b.getAttribute("data-ad");
        if(!confirm("\"" + ad + "\" cihaz kaydı KALICI olarak silinsin mi? Bu işlem geri alınamaz.")) return;
        b.disabled = true;
        CihazData.cihaziSil(b.getAttribute("data-id"), function(basarili, hata){
          if(!basarili){ b.disabled = false; hataGoster(hata || "Cihaz silinemedi."); }
        });
      };
    });

    kart.querySelectorAll('[data-aksiyon="kartAcKapa"]').forEach(function(el){
      el.onclick = function(){
        if(ceAcikKartlar[uid]) delete ceAcikKartlar[uid]; else ceAcikKartlar[uid] = true;
        ceListeyiCiz(ckSonKullanicilarVeri);
      };
    });

    kart.querySelectorAll('[data-aksiyon="kopyala"]').forEach(function(b){
      b.onclick = function(){ ceMetniKopyala(b.getAttribute("data-metin") || "", b); };
    });
    var linkBtn = kart.querySelector('[data-aksiyon="linkKopyala"]');
    if(linkBtn) linkBtn.onclick = function(){ ceMetniKopyala(ceGirisLinkiOlustur(kartVeri.kullaniciAdi), linkBtn); };

    var sifreKaydetBtn = kart.querySelector('[data-aksiyon="sifreKaydet"]');
    if(sifreKaydetBtn){
      sifreKaydetBtn.onclick = function(){
        var g = kart.querySelector(".ce-sifre-giris");
        var yeni = g ? g.value.trim() : "";
        if(!yeni){ hataGoster("Şifreyi yaz, sonra Kaydet'e bas."); return; }
        sifreKaydetBtn.disabled = true; sifreKaydetBtn.textContent = "⏳";
        firebase.database().ref("kisitliKullanicilar/" + uid + "/sifre").set(yeni).catch(function(e){
          sifreKaydetBtn.disabled = false; sifreKaydetBtn.textContent = "Kaydet";
          hataGoster("Şifre kaydedilemedi: " + e.message);
        });
      };
    }

    kart.querySelectorAll('[data-aksiyon="cihazOnayla"]').forEach(function(b){
      b.onclick = function(){
        b.disabled = true; b.textContent = "⏳ Onaylanıyor...";
        // Onay anında cihazın kendi adı korunur (yeniAd boş = ad değişmez).
        CihazData.onaylaCihazi(b.getAttribute("data-id"), "", function(basarili, hata){
          if(!basarili){ b.disabled = false; b.textContent = "✓ Onayla"; hataGoster(hata || "Cihaz onaylanamadı."); }
        });
      };
    });
    kart.querySelectorAll('[data-aksiyon="cihazReddet"]').forEach(function(b){
      b.onclick = function(){
        var ad = b.getAttribute("data-ad");
        if(!confirm("\"" + ad + "\" cihazının giriş denemesi reddedilsin mi? Bu cihaz \"Engellenen cihazlar\" listesine taşınacak.")) return;
        CihazData.engelle(b.getAttribute("data-id"), ad, function(basarili, hata){
          if(!basarili) hataGoster(hata || "Cihaz reddedilemedi.");
        });
      };
    });

    var devreDisiBtn = kart.querySelector('[data-aksiyon="devredisi"]');
    if(devreDisiBtn){
      devreDisiBtn.onclick = function(){
        if(!confirm("Bu hesabı devre dışı bırakmak istediğine emin misin? Hesap hiçbir sayfaya girilemeyecek hale gelir.")) return;
        firebase.database().ref("kisitliKullanicilar/" + uid + "/aktif").set(false).catch(function(e){
          hataGoster("Hesap devre dışı bırakılamadı: " + e.message);
          alert("İşlem başarısız: " + e.message);
        });
      };
    }

    var etkinlestirBtn = kart.querySelector('[data-aksiyon="etkinlestir"]');
    if(etkinlestirBtn){
      etkinlestirBtn.onclick = function(){
        firebase.database().ref("kisitliKullanicilar/" + uid + "/aktif").set(true).catch(function(e){
          hataGoster("Hesap yeniden etkinleştirilemedi: " + e.message);
          alert("İşlem başarısız: " + e.message);
        });
      };
    }

    // EKLENDİ (22.10.2026, "Kalıcı Olarak Sil" özelliği, Abdullah'ın isteğiyle)
    // — İKİ ADIM: (1) bu hesabı kullanmış TÜM cihazları "cihazlar/{id}/engelli"
    // ile işaretle (auth.js'teki MEVCUT cihaz-engelleme mekanizmasının AYNISI
    // — aynı kişi başka isimle yeni hesap açsa bile o telefon bir daha asla
    // giremez), (2) hesabı GERÇEKTEN silmek yerine "silindi:true" ile
    // KAPATILMIŞ (tombstone) olarak işaretle — bkz. yukarıdaki not: düğümü
    // TAMAMEN kaldırmak kisitliSayfaKontrolu'nde "kayıt yok -> tam erişim"
    // tuzağına düşürür. Listeden gizlenmesi ceListeyiCiz'deki filtre ile
    // sağlanıyor.
    var kaliciSilBtn = kart.querySelector('[data-aksiyon="kalicisil"]');
    if(kaliciSilBtn){
      kaliciSilBtn.onclick = function(){
        var kullaniciAdiGosterim = kart.getAttribute("data-kullanici-adi") || "?";
        if(!confirm("\"" + kullaniciAdiGosterim + "\" hesabını KALICI OLARAK silmek istediğine emin misin?\n\n- Bu hesap listeden tamamen kaybolacak.\n- Bu hesabı daha önce kullanmış TÜM telefonlar bir daha asla sisteme giremeyecek (aynı kişiye başka isimle yeni hesap açsan bile).\n- Bu işlem GERİ ALINAMAZ.")) return;
        kaliciSilBtn.disabled = true;
        kaliciSilBtn.textContent = "⏳ Siliniyor...";
        firebase.database().ref("cihazlar").once("value").then(function(snap){
          var tumCihazlar = snap.val() || {};
          var guncellemeler = [];
          Object.keys(tumCihazlar).forEach(function(cihazId){
            if(tumCihazlar[cihazId] && tumCihazlar[cihazId].sonKullaniciUid === uid){
              guncellemeler.push(firebase.database().ref("cihazlar/" + cihazId + "/engelli").set(true));
            }
          });
          return Promise.all(guncellemeler);
        }).then(function(){
          return firebase.database().ref("kisitliKullanicilar/" + uid).set({
            kullaniciAdi: kullaniciAdiGosterim,
            aktif: false,
            silindi: true,
            silinmeTarihi: Date.now(),
            izinler: {}
          });
        }).catch(function(e){
          kaliciSilBtn.disabled = false;
          kaliciSilBtn.textContent = "🗑 Kalıcı Olarak Sil";
          hataGoster("Hesap kalıcı olarak silinemedi: " + e.message);
          alert("İşlem başarısız: " + e.message);
        });
      };
    }

  });

  Object.keys(grupDurumu).forEach(function(u){
    var k = kapsayici.querySelector('.ce-kart[data-uid="' + u + '"]');
    if(!k) return;
    var dl = k.querySelectorAll(".ce-izin-alan details.ce-grup");
    grupDurumu[u].forEach(function(acikMi, i){ if(dl[i]) dl[i].open = acikMi; });
  });

  Object.keys(yazilanSifreler).forEach(function(u){
    var g = kapsayici.querySelector('.ce-sifre-giris[data-uid="' + u + '"]');
    if(g){ g.value = yazilanSifreler[u]; if(odakUid === u){ try{ g.focus(); }catch(e){} } }
  });
}

// EKLENDİ (25.10.2026, Abdullah'ın isteğiyle) — "🔐 Uygulama PIN Değiştir"
// artık Menü'den DEĞİL, buradan (Cihazlar ve Kullanıcılar — zaten S22+PIN
// ile kilitli admin alanı) yönetiliyor. BU, bu sayfanın KENDİ erişim
// PIN'inden (ckPinAlani / weicon_cihaz_pin_hash / Firebase "cihazPin")
// TAMAMEN AYRI bir şey — uygulama genelindeki 5 dk hareketsizlik kilidinin
// PIN'i (pin.html / weicon_pin_hash / Firebase "pin"). Akış menu-render.js'
// teki eski pinDegistirTiklandi ile BİREBİR aynı (pin-utils.js zaten bu
// sayfada da yüklü) — sadece konumu değişti, davranışı değişmedi.
function ckUygulamaPinDegistirTiklandi(){
  var mevcut = prompt("Mevcut uygulama kilidi PIN'ini girin (ilk kez ayarlıyorsan varsayılan: 1234):");
  if(mevcut === null) return;
  pinDogrula(mevcut.trim()).then(function(dogruMu){
    if(!dogruMu){ alert("Mevcut PIN hatalı."); return; }
    var yeni = prompt("Yeni 4 haneli PIN girin:");
    if(yeni === null) return;
    yeni = yeni.trim();
    if(!/^[0-9]{4}$/.test(yeni)){ alert("PIN 4 haneli rakamlardan oluşmalı."); return; }
    var tekrar = prompt("Yeni PIN'i tekrar girin:");
    if(tekrar === null) return;
    if(tekrar.trim() !== yeni){ alert("PIN'ler eşleşmiyor."); return; }
    pinHashHesapla(yeni).then(function(yeniHash){
      pinYeniHashKaydet(yeniHash);
      alert("✓ Uygulama kilidi PIN'i güncellendi.");
    });
  });
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  buCihazKartiniHazirla();
  ckTusTakiminiOlustur();
  ckErisimKontrolEt();
  CihazData.kaydiGuncelle();

  // YENİ (25.10.2026, kompakt liste/popup yeniden tasarımı) — paylaşılan
  // iki popup'ın "Kapat" düğmeleri, sayfa başına bir kere bağlanır.
  var czGrupKapatBtn = document.getElementById("czGrupKapatBtn");
  if(czGrupKapatBtn) czGrupKapatBtn.onclick = function(){ document.getElementById("czGrupOverlay").hidden = true; };

  // EKLENDİ (25.10.2026, Abdullah'ın isteğiyle) — Menü'den taşınan
  // "Uygulama PIN'ini Değiştir" butonu.
  var btnCkUygulamaPinDegistir = document.getElementById("btnCkUygulamaPinDegistir");
  if(btnCkUygulamaPinDegistir) btnCkUygulamaPinDegistir.onclick = ckUygulamaPinDegistirTiklandi;

  // EKLENDİ (25.10.2026, "manuel cihaz gruplama" özelliği, Abdullah'ın
  // isteğiyle) — "Seç" / seçim çubuğu / grup adı verme sheet'i.
  var czSecModuBtn = document.getElementById("czSecModuBtn");
  if(czSecModuBtn) czSecModuBtn.onclick = czSecModuTiklandi;
  var czSecimGruplaBtn = document.getElementById("czSecimGruplaBtn");
  if(czSecimGruplaBtn) czSecimGruplaBtn.onclick = czManuelGrupAdSheetAc;
  var czManuelGrupAdKaydetBtn = document.getElementById("czManuelGrupAdKaydetBtn");
  if(czManuelGrupAdKaydetBtn) czManuelGrupAdKaydetBtn.onclick = czManuelGrupAdKaydetTiklandi;
  var czManuelGrupAdVazgecBtn = document.getElementById("czManuelGrupAdVazgecBtn");
  if(czManuelGrupAdVazgecBtn) czManuelGrupAdVazgecBtn.onclick = function(){
    document.getElementById("czManuelGrupAdOverlay").hidden = true;
  };
});
