/* vade-takip-render.js — TKP.12.12.26-20:14.1850 */
// MÜŞTERİ-BAZLI LİSTE (10.11.2026, Abdullah onayı — mockup): her müşteri tek satır;
// dokununca altında ortak "Ödeme · Vade" alanı (odeme-vade-ui.js) açılır.
var GRUP_BASLIK = {
  plan:       {yazi: "📞 ÖDEME PLANLANDI", renk: "#1257c7", not: ""},
  gecti:      VadeTakipUI.GRUP_BASLIK.gecti,        // 11.11.2026: başlıklar tek kaynakta (vade-takip-ui.js)
  bugun:      VadeTakipUI.GRUP_BASLIK.bugun,
  yaklasiyor: VadeTakipUI.GRUP_BASLIK.yaklasiyor,
  "var":      VadeTakipUI.GRUP_BASLIK["var"]
};
var SERIT = {plan:"#1257c7", gecti:"#c0392b", bugun:"#b7601f", yaklasiyor:"#c9a227", "var":"#0f7a3d"};
var acikMusteri = null;   // aynı anda tek müşteri açık
var aramaMetni = "";

function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function fmtTutar(n){ return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function trKucuk(s){ return String(s||"").toLocaleLowerCase("tr-TR"); }

function planRozeti(m){
  if(m.planFark === 0) return {yazi:"🔔 BUGÜN ↗", bg:"#e6efff", renk:"#1257c7"};
  if(m.planFark > 0)   return {yazi:"PLAN GEÇTİ · " + m.planFark + " GÜN ↗", bg:"#fbe4e1", renk:"#c0392b"};
  var d = OdemeVadeUI.anahtarTs(m.plan.tarih);
  var gunAd = ["PAZAR","PAZARTESİ","SALI","ÇARŞAMBA","PERŞEMBE","CUMA","CUMARTESİ"][d.getDay()];
  return {yazi: d.getDate() + " " + OdemeVadeUI.tarihKisa(d).split(" ")[1].toLocaleUpperCase("tr-TR") + " " + gunAd + " ↗", bg:"#e6efff", renk:"#1257c7"};
}
function durumRozeti(m){
  var meta = VadeTakipUI.ROZET_META[m.durum] || VadeTakipUI.ROZET_META.vadesiz;
  var yazi = m.durum === "gecti" ? (m.maxFark + " GÜN GECİKTİ") : (m.durum === "bugun" ? "BUGÜN" : (-m.maxFark) + " GÜN KALDI");
  return {yazi: yazi, bg: meta.bg, renk: meta.renk};
}

// SATIR TASARIMI A (06.12.2026, Abdullah isteği — "yeni tasarıma uyarla"): işlem listesindeki gibi
// solda büyük renkli DURUM kutusu (112 GÜN / GECİKTİ), ortada müşteri adı + konum, altında
// EURO (KDV dahil) | TL | FATURA kutucukları, en altta son temas / ödeme planı notu.
var KUTU_RENK = {plan:"#1257c7", gecti:"#c8202a", bugun:"#d96a0b", yaklasiyor:"#b8900a", "var":"#0f7a3d"};
var AY_KISA = ["OCA","ŞUB","MAR","NİS","MAY","HAZ","TEM","AĞU","EYL","EKİ","KAS","ARA"];
function durumKutusu(m, grupId){
  if(grupId === "plan"){
    if(m.planFark === 0) return {b:"BUGÜN", k:"PLAN"};
    if(m.planFark > 0)   return {b:m.planFark + " GÜN", k:"PLAN GEÇTİ"};
    var d = OdemeVadeUI.anahtarTs(m.plan.tarih);
    return {b:d.getDate() + " " + AY_KISA[d.getMonth()], k:"ÖDEME PLANI"};
  }
  if(m.durum === "gecti") return {b:m.maxFark + " GÜN", k:"GECİKTİ"};
  if(m.durum === "bugun") return {b:"BUGÜN", k:"VADE"};
  return {b:(-m.maxFark) + " GÜN", k:"KALDI"};
}
function konumYazi(m){
  try{
    if(typeof CustomerData === "undefined") return "";
    var r = m.musteriId && CustomerData.musteriIdIleBul ? CustomerData.musteriIdIleBul(m.musteriId) : null;
    if(!r && CustomerData.musteriBul) r = CustomerData.musteriBul(m.musteri);
    return r && CustomerData.konumMetni ? String(CustomerData.konumMetni(r) || "").replace(/\s*\/\s*/g, " - ") : "";
  }catch(e){ return ""; }
}
function musteriSatiri(m, grupId){
  var dk = durumKutusu(m, grupId);
  var acik = acikMusteri === m.anahtar;
  var euro = VadeTakip.kdvli(m.toplam), kur = VadeTakip.kurDegeri();
  var konum = konumYazi(m);
  var alt = [];
  if(m.sonTemasTs) alt.push("<span class='vt-a-hap'>SON TEMAS " + esc(OdemeVadeUI.tarihKisa(new Date(m.sonTemasTs))) + "</span>");
  else alt.push("<span class='vt-a-hap vt-a-hap--yok'>TEMAS YOK</span>");
  if(grupId === "plan" && m.plan && m.plan.not) alt.push("<span class='vt-a-not'>" + (m.plan.kod ? "<b>" + esc(m.plan.kod) + "</b> · " : "") + "“" + esc(m.plan.not) + "”</span>");
  var h = "<div class='vt-satir vt-musteri vt-a-kart" + (acik ? " vt-musteri--acik" : "") + "' data-m='" + esc(m.anahtar) + "'>"
    + "<div class='vt-a-durum' style='background:" + KUTU_RENK[grupId] + ";'><b>" + dk.b + "</b><small>" + dk.k + "</small></div>"
    + "<div class='vt-a-govde'>"
    +   "<div class='vt-a-ad'><span class='vt-a-firma'>" + (m.musteriId ? "<i>" + esc(m.musteriId) + "</i> " : "") + esc(m.musteri) + "</span>" + (konum ? "<span class='vt-a-konum'>" + esc(konum) + "</span>" : "") + "</div>"
    +   "<div class='vt-a-kutular'>"
    +     ("<div class='vt-a-kv vt-a-kv--eur'><span>" + PB_FY() + " · KDV DAHİL</span><b>") + fmtTutar(euro) + (" " + PB_FS() + "</b></div>")
    +     ("<div class='vt-a-kv vt-a-kv--tl'><span>" + PB_YY() + "</span><b>") + (kur ? Math.round(euro * kur).toLocaleString("tr-TR") + (" " + PB_YY()) : "—") + "</b></div>"
    +     "<div class='vt-a-kv vt-a-kv--fat'><span>FATURA</span><b>" + m.kayitlar.length + "</b></div>"
    +   "</div>"
    +   "<div class='vt-a-alt'>" + alt.join("") + "</div>"
    + "</div></div>";
  if(acik) h += "<div class='vt-acilan' data-alan='" + esc(m.anahtar) + "'></div>";
  return h;
}

function listeyiCiz(){
  try{
    var kok = document.getElementById("vtListe");
    var gruplar = VadeTakip.musteriGruplari();
    var q = trKucuk(aramaMetni).trim();
    if(q){
      gruplar = gruplar.map(function(g){
        return {id: g.id, musteriler: g.musteriler.filter(function(m){
          if(trKucuk(m.musteriId).indexOf(q) > -1 || trKucuk(m.musteri).indexOf(q) > -1) return true;
          return m.kayitlar.some(function(o){ return trKucuk(o.kod).indexOf(q) > -1; });
        })};
      }).filter(function(g){ return g.musteriler.length; });
    }
    var bos = document.getElementById("vtBos");
    if(!gruplar.length){
      kok.innerHTML = "";
      bos.textContent = q ? "Aramayla eşleşen müşteri yok." : "✓ Takipte bekleyen fatura yok.";
      bos.hidden = false;
      return;
    }
    bos.hidden = true;

    var html = "<div class='vt-kdv-not'>" + esc(VadeTakip.kdvNotu()) + "</div>";
    gruplar.forEach(function(g){
      var b = GRUP_BASLIK[g.id];
      var top = g.musteriler.reduce(function(t, m){ return t + VadeTakip.kdvli(m.toplam); }, 0);
      // 06.12.2026: grup başlığı işlem listesindeki gün şeridi gibi dolu renkli şerit (emoji yok): ad + müşteri sayısı, sağda grup toplamı
      html += "<div class='vt-a-baslik' style='background:" + KUTU_RENK[g.id] + ";'><span>" + esc(String(b.yazi).replace(/^[^A-Za-zÇĞİÖŞÜçğıöşü]+/, "")) + "<small>" + g.musteriler.length + " müşteri</small></span><span class='vt-a-baslik-top'>" + fmtTutar(top) + (" " + PB_FS() + "</span></div>");
      html += "<div class='vt-grup vt-grup--m'>";
      g.musteriler.forEach(function(m){ html += musteriSatiri(m, g.id); });
      html += "</div>";
    });
    kok.innerHTML = html;

    if(acikMusteri){
      var alan = kok.querySelector(".vt-acilan");
      if(!alan){ acikMusteri = null; return; }
      var bulunan = null;
      gruplar.forEach(function(g){ g.musteriler.forEach(function(m){ if(m.anahtar === acikMusteri) bulunan = m; }); });
      OdemeVadeUI.ciz(alan, bulunan.musteriId, bulunan.musteri, listeyiCiz, true);   // genel listede ödenen fatura görünmez
    }
  }catch(e){ hataGoster("Vade Takip listesi çizilemedi: " + e.message); }
}

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  var kokEl = document.getElementById("vtListe");
  kokEl.addEventListener("click", function(ev){
    var satir = ev.target.closest(".vt-musteri");
    if(!satir || !kokEl.contains(satir)) return;
    var a = satir.getAttribute("data-m");
    acikMusteri = (acikMusteri === a) ? null : a;
    listeyiCiz();
    if(acikMusteri){ var el = kokEl.querySelector(".vt-musteri--acik"); if(el && el.scrollIntoView) el.scrollIntoView({block:"nearest", behavior:"smooth"}); }
  });
  var araEl = document.getElementById("vtAra");
  if(araEl) araEl.addEventListener("input", function(){ aramaMetni = araEl.value; listeyiCiz(); });
  ReportsData.arsivDegistiginde(listeyiCiz);
  CustomerData.listeDegistiginde(listeyiCiz);
  listeyiCiz();
});
