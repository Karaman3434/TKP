/*
  mk-urun-eslestir.js — TKP.06.12.26-23:16.1757
  ======================================
  EKLENDİ (06.12.2026, Abdullah isteği — Marka Karşılaştırma'da ürünün boyları,
  katalog sayfası ve HESAPLA): karşılaştırma tablosundaki WEICON ürün adı
  (Almanca, örn. "Plastik-Stahl SF", "Zink-Spray") ile fiyat listesindeki
  ürünleri (Türkçe, boy/ambalaj ayrı satır: "Plastik-Metal SF 200 g",
  "Çinko Sprey Litho TR/GB 400 ml") eşleştirir. DOM'a dokunmaz.

  Eşleştirme: ad normalize edilir ("weicon" kelimesi atılır, küçük harf, tek
  boşluk); aday anahtarlar = (1) aşağıdaki AÇIK tablo (Almanca → Türkçe katalog
  adı başlangıcı), (2) genel kelime çevirileri (Stahl→Metal/çelik, weiß→beyaz…),
  (3) adın kendisi. Ürün adı anahtarla BAŞLIYOR ya da anahtarı tam kelime olarak
  İÇERİYORSA (sonrasında harf/rakam yoksa) o ürünün bir boyu sayılır —
  "302-4" "302-43"e, "Plastik-Metal B" "BL"e eşleşmez.
  Bulunamayanlar için sayfa "fiyat listesinde bulunamadı" yazar (tahmin yok).
*/
var MkUrunEslestir = (function(){

  // Açık eşleme: karşılaştırma tablosundaki ad (küçük harf) → fiyat listesindeki ad başlangıçları
  var ACIK = {
    "plastik-stahl hb 300": ["plastik-metal hb300", "hb 300", "hb300"],
    "plastik-stahl keramik bl": ["plastik-metal bl", "plastik çelik bl"],
    "plastik-stahl keramik w": ["plastik-metal w", "plastik çelik w"],
    "gießharz ms 1000": ["dökme reçinesi ms 1000", "plastik-metal ms1000", "ms 1000"],
    "epoxydharz-kitt": ["epoksi-reçine kiti"],
    "formentrennmittel flüssig f 1000": ["kalıp ayırıcı f 1000"],
    "repair-stick aluminium": ["tamir çubukları alüminyum"],
    "repair-stick aqua": ["tamir çubukları aqua"],
    "repair-stick holz": ["tamir çubukları ahşap"],
    "repair-stick kupfer": ["tamir çubukları bakır"],
    "repair-stick stahl": ["tamir çubukları çelik"],
    "repair-stick titanium": ["tamir çubukları titanyum"],
    "easy-mix ht 180": ["easy mix ht 180"],
    "epoxyd-minutenkleber": ["epoksi-dakika yap.", "epoksi dak. yap. set"],
    "fast-metal minutenkleber": ["fast metal", "fast-metal set"],
    "urethan 60": ["üretan reçine 60"],
    "easy-mix pu-240": ["easy-mix pu 240"],
    "aktivator rk-1300 / rk-1500": ["rk-1300/rk-1500 aktivatör", "rk-1300/rk-1500 için aktivatör"],
    "easy-mix rk-7000": ["rk-7000"],
    "easy-mix rk-7100": ["rk-7100"],
    "easy-mix rk-7200": ["rk-7200"],
    "easy-mix rk-7300": ["easy-mix rk 7300"],
    "weiconlock aktivator f spray": ["aktivatör f sprey"],
    "weiconlock aktivator f flüssig": ["aktivatör f sıvı", "weiconlock aktivator f"],
    "gewinde-dichtfaden df 175": ["df 175"],
    "gasket maker schwarz": ["gasketmaker siyah"],
    "ca-aktivator spray": ["ca-activatör sprey"],
    "ca-aktivator spray ac": ["ca-activatör sprey ac"],
    "contact füller": ["contact doldurucu"],
    "flex 310 m -2k- grau": ["flex 310m 2k"],
    "flex 310 m flüssig": ["flex 310m sıvı"],
    "speed-flex weiß": ["speed flex beyaz", "speed-flex beyaz"],
    "speed-flex grau": ["speed flex gri", "speed-flex gri"],
    "montage-klebeband grau": ["montaj bandı gri"],
    "silicon a transparent": ["silikon a şeffaf"],
    "silicon a grau": ["silikon a alüminyum gri"],
    "silicon f flüssig": ["silikon f"],
    "silicon n": ["silikon n"],
    "silicon ht 300": ["silikon ht"],
    "zink-spray": ["çinko sprey litho"],
    "zink-spray spezial hell": ["çinko sprey özel"],
    "zink-alu-spray": ["çinko-alüminyum sprey"],
    "alu-spray a-100 abriebfest": ["alüminyum sprey a-100"],
    "alu-spray a-400 brilliant": ["alüminyum sprey a-400"],
    "edelstahl-spray": ["paslanmaz çelik sprey"],
    "kupfer-spray": ["bakır sprey"],
    "messing-spray": ["pirinç sprey"],
    "corro-schutz": ["corro koruma"],
    "oberflächen-reiniger": ["yüzey temizleyici"],
    "sprühreiniger s": ["temizleyici s"],
    "plastic-cleaner": ["plastik temizl", "plastik temizleyici"],
    "bremsenreiniger": ["fren"],
    "brennerreiniger": ["brülör temizleyici"],
    "multi-schaum": ["multi köpük sprey"],
    "dicht- und klebstoffentferner": ["silikon ve yap. sökücü"],
    "druckluft-spray": ["basınçlı hava sprey"],
    "silicon-spray": ["silikon sprey"],
    "ptfe-spray": ["ptfe-sprey"],
    "keilriemen-spray": ["v-kayış spreyi"],
    "sprühfett weiß": ["sıkma yağ sprey beyaz"],
    "rost-schock": ["pas şok sprey"],
    "rostlöser- und kontaktspray": ["pas sökücü sprey"],
    "rostumwandler": ["pas dönüştürücü"],
    "schweißschutz-spray": ["kaynak koruma sprey"],
    "formentrennmittel": ["kalıp ayırıcı sprey"],
    "etiketten-entferner": ["etiket çıkartıcı"],
    "edelstahlpflege-spray": ["paslanmaz çelik bakım", "p.çelik bakım sprey"],
    "cockpit-spray": ["kokpit sprey"],
    "sprühkleber": ["yapıştırıcı sprey", "yapışt. sprey"],
    "lecksuch-spray": ["kaçak arama sprey"],
    "kälte-spray": ["soğutucu sprey"],
    "flüssigwirkstoff workshop-cleaner": ["atölye temizleyici"],
    "flüssigwirkstoff bio-schweißschutz": ["bio kaynak koruma", "bio-kaynak koruması"],
    "kupferpaste": ["bakır macunu"],
    "glasfaserband": ["fiber kumaş"],
    "solar-flex weiß": ["solar-flex beyaz"],
    "anti-seize nickel": ["anti-seize asn", "asn"],
    "silikonfett": ["silikon yağı"],
    "gleitlack-spray mos2": ["al-mos2"]
  };
  // Genel kelime çevirileri (tam kelime): bir ad birden çok Türkçe karşılığa açılabilir
  var KELIME = [
    ["plastik-stahl", ["plastik-metal", "plastik çelik"]],
    ["classic", ["klasik"]],
    ["weiß", ["beyaz"]],
    ["schwarz", ["siyah"]],
    ["grau", ["gri"]],
    ["transparent", ["şeffaf"]],
    ["silicon", ["silikon"]],
    ["kristall", ["kristal"]]
  ].map(function(k){
    // \b, "ß" gibi ASCII dışı harflerde çalışmadığı için kelime sınırı boşlukla aranır
    return [new RegExp("(^| )" + k[0].replace(/[-]/g, "\\-") + "(?= |$)", "g"), k[1].map(function(t){ return "$1" + t; })];
  });
  var HARF = /[a-z0-9çğıöşüäß]/;

  function norm(s){
    s = String(s == null ? "" : s).replace(/İ/g, "i").replace(/I/g, "i").toLowerCase().replace(/̇/g, "").replace(/®/g, "");
    s = s.replace(/\bweicon\b/g, " ").replace(/\bwecon\b/g, " ");
    return s.replace(/\s+/g, " ").trim();
  }
  function adaylar(weiconAdi){
    var n = norm(weiconAdi);
    var l = [n];
    (ACIK[n] || []).forEach(function(k){ l.push(norm(k)); });
    KELIME.forEach(function(k){
      var yeni = [];
      l.forEach(function(a){
        if(k[0].test(a)){ k[0].lastIndex = 0; k[1].forEach(function(t){ yeni.push(a.replace(k[0], t)); }); }
        k[0].lastIndex = 0;
      });
      l = l.concat(yeni);
    });
    var tek = [];
    l.forEach(function(a){ if(a && tek.indexOf(a) < 0) tek.push(a); });
    return tek;
  }
  function uyar(urunNorm, anahtar){
    var i = urunNorm.indexOf(anahtar);
    while(i >= 0){
      var once = i === 0 ? "" : urunNorm.charAt(i - 1);
      var sonra = urunNorm.charAt(i + anahtar.length);
      if((i === 0 || once === " ") && (!sonra || !HARF.test(sonra))) return true;
      i = urunNorm.indexOf(anahtar, i + 1);
    }
    return false;
  }
  // urunler: [{ad, berta, abas, fiyat, ...}] → bu WEICON adına uyan boylar (fiyata göre sıralı)
  function bul(weiconAdi, urunler){
    var a = adaylar(weiconAdi);
    var sonuc = [];
    (urunler || []).forEach(function(u){
      var un = norm(u.ad);
      for(var i = 0; i < a.length; i++){ if(uyar(un, a[i])){ sonuc.push(u); break; } }
    });
    sonuc.sort(function(x, y){ return (x.fiyat || 0) - (y.fiyat || 0); });
    return sonuc;
  }

  return { bul: bul, adaylar: adaylar, norm: norm };
})();
if(typeof module !== "undefined") module.exports = MkUrunEslestir;
