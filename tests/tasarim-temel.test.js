// tests/tasarim-temel.test.js — Madde 2 / 7 (12.12.2026, Abdullah onayı)
// Tasarım sistemi temelinin (tasarim-temel.css) bozulmadığını denetler:
//  1) Stil dosyası yükleyen HER sayfa tasarim-temel.css'i İLK stil dosyası olarak yükler.
//  2) Dosya mevcut elemanlara dokunmaz: tüm seçiciler ":root", "@font-face" ya da ".tk" önekli.
//  3) Onaylı renk/ölçü değişkenleri ve yazı tipi dosyaları yerinde.
const fs = require("fs");
const path = require("path");
const kok = path.join(__dirname, "..");
let hata = 0;
function hataVer(m){ console.error("HATA: " + m); hata++; }

const css = fs.readFileSync(path.join(kok, "tasarim-temel.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// 1) Sayfalar
fs.readdirSync(kok).filter(f => f.endsWith(".html")).forEach(f => {
  const t = fs.readFileSync(path.join(kok, f), "utf8");
  const linkler = [...t.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m => m[1]);
  if(!linkler.length) return; // yönlendirme / tanı sayfaları
  if(linkler[0] !== "tasarim-temel.css") hataVer(f + ": ilk stil dosyası tasarim-temel.css değil (" + linkler[0] + ")");
  if(!/tasarim-temel\.css\?v=TKP\.[0-9.:\-]+\.\d{4}/.test(t)) hataVer(f + ": tasarim-temel.css sürüm etiketi (?v=TKP…) yok");
});

// 2) Seçiciler
let govde = css.replace(/@font-face\s*\{[^}]*\}/g, "");
const seciciler = [...govde.matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim());
seciciler.forEach(s => s.split(",").map(x => x.trim()).forEach(x => {
  if(x !== ":root" && !/^\.tk(\b|-)/.test(x)) hataVer("tk- öneki dışı seçici: " + x);
}));

// 3) Değişkenler ve yazı tipi
["--tk-lacivert:#073B70", "--tk-mavi:#1769D2", "--tk-yesil:#15803D", "--tk-turuncu:#B45309", "--tk-kirmizi:#C81E2A",
 "--tk-mor:#6D28D9", "--tk-metin:#0F1B2D", "--tk-zemin:#F3F5F9", "--tk-yazi-musteri:20px", "--tk-kose-kart:12px", "--tk-dokunma:44px"]
  .forEach(d => { if(css.indexOf(d) === -1) hataVer("değişken eksik/değişmiş: " + d); });
["fonts/inter-var-latin.woff2", "fonts/inter-var-latin-ext.woff2", "fonts/Inter-LICENSE.txt"].forEach(f => {
  if(!fs.existsSync(path.join(kok, f))) hataVer("dosya yok: " + f);
});

// 4) Madde 4/7 kabuk: üst barı (.ub-bar) olan her sayfa (Ana Sayfa hariç) kabuk.css + kabuk.js bağlar
let kabukSayfa = 0;
fs.readdirSync(kok).filter(f => f.endsWith(".html") && f !== "home.html").forEach(f => {
  const t = fs.readFileSync(path.join(kok, f), "utf8");
  if(t.indexOf('class="ub-bar"') === -1) return;
  kabukSayfa++;
  if(!/kabuk\.css\?v=TKP\.[0-9.:\-]+\.\d{4}/.test(t)) hataVer(f + ": kabuk.css bağlı değil");
  if(!/<script src="kabuk\.js\?v=TKP\.[0-9.:\-]+\.\d{4}"><\/script>\s*<\/body>/.test(t)) hataVer(f + ": kabuk.js </body> önünde değil");
});
if(kabukSayfa < 30) hataVer("kabuk bağlı sayfa sayısı beklenenden az: " + kabukSayfa);

if(hata){ console.error(hata + " hata"); process.exit(1); }
console.log("PASS: tasarım sistemi temeli (" + seciciler.length + " kural, sayfalar bağlı, kabuk " + kabukSayfa + " sayfa)");
