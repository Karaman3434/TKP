/*
  resmi-tatiller.js — TKP.01.01.27-09:54.1996
  =================================================
  TÜRKİYE RESMİ VE DİNİ TATİL GÜNLERİ (Abdullah isteği, 10.12.2026).

  - Resmi (sabit) tatiller her yıl için hesaplanır: 1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs,
    15 Temmuz, 30 Ağustos, 29 Ekim; 28 Ekim öğleden sonra (yarım gün).
  - Dini bayramlar (Ramazan / Kurban) Diyanet takvimine göre her yıl değişir → DINI tablosu.
    Tabloda olmayan yıllar (2028 ve sonrası) HER YIL OTOMATİK hesaplanır: Ümmü'l-Kura hicri takvimi
    (Intl "islamic-umalqura") — 2026 ve 2027'de Diyanet tarihleriyle birebir aynı çıktı (10.12.2026 kontrolü).
    Hesaplanan günler "tahmini" işaretlidir; Diyanet açıklayınca DINI tablosuna eklenirse tablo esas alınır.
  - Arife günleri yarım gün tatildir: çalışma günü hesabında 0,5 sayılır.

  Kullanım:
    ResmiTatil.bilgi("2027-03-09") → {ad:"Ramazan Bayramı 1. gün", tur:"dini", yarim:false} | null
    ResmiTatil.calismaGunuKaldi(new Date()) → bugün dahil ay sonuna kadar kalan çalışma günü (7.5 gibi)
    ResmiTatil.sayiYaz(7.5) → "7,5"
*/
var ResmiTatil = (function(){
  // Kaynak: Diyanet İşleri Başkanlığı dini günler takvimi (2026, 2027).
  // [arife, bayram 1. gün, gün sayısı]
  var DINI = {
    2026: [["Ramazan Bayramı", "2026-03-19", "2026-03-20", 3], ["Kurban Bayramı", "2026-05-26", "2026-05-27", 4]],
    2027: [["Ramazan Bayramı", "2027-03-08", "2027-03-09", 3], ["Kurban Bayramı", "2027-05-15", "2027-05-16", 4]]
  };
  var SABIT = [
    ["01-01", "Yılbaşı"],
    ["04-23", "Ulusal Egemenlik ve Çocuk Bayramı"],
    ["05-01", "Emek ve Dayanışma Günü"],
    ["05-19", "Atatürk'ü Anma, Gençlik ve Spor Bayramı"],
    ["07-15", "Demokrasi ve Milli Birlik Günü"],
    ["08-30", "Zafer Bayramı"],
    ["10-29", "Cumhuriyet Bayramı"]
  ];
  var onbellek = {}, bayramOnbellek = {};

  // Diyanet tablosu yoksa: Gregoryen y yılında 1 Şevval (Ramazan Bayramı) ve 10 Zilhicce (Kurban Bayramı) günlerini bul.
  function bayramlariHesapla(y){
    var liste = [];
    try{
      var f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {day:"numeric", month:"numeric", timeZone:"UTC"});
      if(f.resolvedOptions().calendar !== "islamic-umalqura") return liste;
      for(var t=Date.UTC(y,0,1); t<Date.UTC(y+1,0,1); t+=864e5){
        var gun = 0, ay = 0;
        f.formatToParts(new Date(t)).forEach(function(x){ if(x.type === "day") gun = +x.value; if(x.type === "month") ay = +x.value; });
        var ad = (ay === 10 && gun === 1) ? "Ramazan Bayramı" : ((ay === 12 && gun === 10) ? "Kurban Bayramı" : null);
        if(!ad) continue;
        var d = new Date(t), a = new Date(t - 864e5);
        var k = function(x){ return x.getUTCFullYear() + "-" + pad(x.getUTCMonth()+1) + "-" + pad(x.getUTCDate()); };
        liste.push([ad, k(a), k(d), ad === "Ramazan Bayramı" ? 3 : 4, true]);
      }
    }catch(e){}
    return liste;
  }
  function bayramlar(y){
    if(!bayramOnbellek[y]) bayramOnbellek[y] = DINI[y] || bayramlariHesapla(y);
    return bayramOnbellek[y];
  }

  function pad(n){ return String(n).padStart(2, "0"); }
  function anahtar(d){ return d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate()); }

  function yilTablosu(y){
    if(onbellek[y]) return onbellek[y];
    var t = {};
    SABIT.forEach(function(s){ t[y + "-" + s[0]] = {ad: s[1], tur: "resmi", yarim: false}; });
    t[y + "-10-28"] = {ad: "Cumhuriyet Bayramı arifesi (yarım gün)", tur: "resmi", yarim: true};
    // Yıl sınırına taşan bayram/arife de yakalansın diye önceki ve sonraki yılın bayramlarına da bakılır.
    var yaz = function(k, v){ if(+k.slice(0, 4) === y) t[k] = v; };
    [y-1, y, y+1].forEach(function(yy){
      bayramlar(yy).forEach(function(b){
        var tahmini = !!b[4];
        yaz(b[1], {ad: b[0] + " arifesi (yarım gün)", tur: "dini", yarim: true, tahmini: tahmini});
        var p = b[2].split("-");
        for(var i=0; i<b[3]; i++){
          var d = new Date(+p[0], +p[1]-1, +p[2] + i);
          var k = anahtar(d), ad = b[0] + " " + (i+1) + ". gün";
          // Aynı güne denk gelen resmi tatil adı korunur (ör. 19 Mayıs 2027 = Kurban Bayramı 4. gün)
          yaz(k, {ad: t[k] && !t[k].yarim ? t[k].ad + " · " + ad : ad, tur: "dini", yarim: false, tahmini: tahmini});
        }
      });
    });
    onbellek[y] = t;
    return t;
  }

  // a: "YYYY-AA-GG" veya Date
  function bilgi(a){
    if(a instanceof Date) a = anahtar(a);
    return yilTablosu(+String(a).slice(0, 4))[a] || null;
  }

  // Bir günün çalışma değeri: hafta sonu / tam tatil 0, arife 0,5, normal iş günü 1.
  function gunDegeri(d){
    var hg = d.getDay();
    if(hg === 0 || hg === 6) return 0;
    var t = bilgi(d);
    if(!t) return 1;
    return t.yarim ? 0.5 : 0;
  }

  function calismaGunuKaldi(tarih){
    var d = tarih || new Date();
    var y = d.getFullYear(), m = d.getMonth(), son = new Date(y, m+1, 0).getDate(), say = 0;
    for(var g=d.getDate(); g<=son; g++) say += gunDegeri(new Date(y, m, g));
    return say;
  }

  function sayiYaz(n){ return String(n).replace(".", ","); }

  return {bilgi: bilgi, gunDegeri: gunDegeri, calismaGunuKaldi: calismaGunuKaldi, sayiYaz: sayiYaz};
})();
// 01.01.2027: sunucu (Günün Özeti) aynı tatil tablosunu kullanır — bu dosya kökteki resmi-tatiller.js'in
// birebir kopyasıdır (test eşitliği denetler); tatil eklerken kökteki dosyayı değiştirip buraya kopyalayın.
if(typeof module !== "undefined") module.exports = ResmiTatil;
