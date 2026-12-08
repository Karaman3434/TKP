// tds-eslestir.js — TKP.09.12.26-01:46.1793
// 09.12.2026 (Abdullah onayı): ürün listesi ↔ TDS belgesi eşleştirmesi. Uygulamadaki TDS tuşunun
// kullandığı kuralın AYNISI (urun-secenek.js › tdsBul) kullanılır; böylece resim ile PDF aynı belgeden gelir.
// Kullanım: node .github/scripts/tds-eslestir.js urunler-21092026.json tds-listesi.json cikti.json
const fs = require("fs");
const [, , urunDosya, tdsDosya, cikti] = process.argv;
global.window = {};
global.document = {addEventListener(){}, getElementById(){ return null; }};
global.navigator = {};
const kod = fs.readFileSync(__dirname + "/../../urun-secenek.js", "utf8");
const UrunSecenek = new Function(kod + "\nreturn UrunSecenek;")();
const urunler = JSON.parse(fs.readFileSync(urunDosya, "utf8"));
const tds = JSON.parse(fs.readFileSync(tdsDosya, "utf8"));
const sonuc = [];
for (const u of urunler) {
  const d = UrunSecenek.tdsBul(tds.belgeler, u.urun);
  if (d) sonuc.push({abas: String(u.abas), berta: String(u.berta), ad: u.urun, ti: d[1], belge: d[0]});
}
fs.writeFileSync(cikti, JSON.stringify(sonuc));
console.log("Ürün: " + urunler.length + " · TDS eşleşen: " + sonuc.length + " · farklı belge: " + new Set(sonuc.map(s => s.ti)).size);
