/*
  resmi-tatiller.js — TKP.10.12.26-21:48.1820
  =================================================
  TÜRKİYE RESMİ VE DİNİ TATİL GÜNLERİ (Abdullah isteği, 10.12.2026).

  - Resmi (sabit) tatiller her yıl için hesaplanır: 1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs,
    15 Temmuz, 30 Ağustos, 29 Ekim; 28 Ekim öğleden sonra (yarım gün).
  - Dini bayramlar (Ramazan / Kurban) Diyanet takvimine göre her yıl değişir → DINI tablosu.
    Yeni yılın tarihleri Diyanet açıklayınca bu tabloya eklenir (2028 henüz eklenmedi).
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
  var onbellek = {};

  function pad(n){ return String(n).padStart(2, "0"); }
  function anahtar(d){ return d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate()); }

  function yilTablosu(y){
    if(onbellek[y]) return onbellek[y];
    var t = {};
    SABIT.forEach(function(s){ t[y + "-" + s[0]] = {ad: s[1], tur: "resmi", yarim: false}; });
    t[y + "-10-28"] = {ad: "Cumhuriyet Bayramı arifesi (yarım gün)", tur: "resmi", yarim: true};
    (DINI[y] || []).forEach(function(b){
      t[b[1]] = {ad: b[0] + " arifesi (yarım gün)", tur: "dini", yarim: true};
      var p = b[2].split("-");
      for(var i=0; i<b[3]; i++){
        var d = new Date(+p[0], +p[1]-1, +p[2] + i);
        var k = anahtar(d), ad = b[0] + " " + (i+1) + ". gün";
        // Aynı güne denk gelen resmi tatil adı korunur (ör. 19 Mayıs 2027 = Kurban Bayramı 4. gün)
        t[k] = {ad: t[k] && !t[k].yarim ? t[k].ad + " · " + ad : ad, tur: "dini", yarim: false};
      }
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
