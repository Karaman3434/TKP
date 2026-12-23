// takip-gerekenler-render.js — TKP.23.12.26-18:35.1895
// YENİ TASARIM (23.12.2026, Abdullah onayı — taslak 2): Son İşlemler / Kaçan Satışlar kart dili
// (islem-liste-style.css, #islemlerListesi .sr-kart). Kademeler: 30–59, 60–89, 90–98, 99+ gün ve HİÇ.
// Son aktivite ve 30 gün kuralı TEK KAYNAKTA (takip-ozet-data.js → TakipOzet).
function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
var musteriSonIslemHaritasi = null;
function sonIslemHaritasiniHazirla(){
  musteriSonIslemHaritasi = TakipOzet.sonIslemHaritasi();
}
function sonAktiviteZamani(m){
  return TakipOzet.sonAktiviteZamani(m, musteriSonIslemHaritasi);
}

// Kademe tablosu — sıra: en eski üstte.
var TG_KADEMELER = [
  {id:"99",  baslik:"99 GÜN VE ÜZERİ",          kisa:"99+ GÜN", renk:"#7A1020", alt:99},
  {id:"90",  baslik:"90 – 98 GÜN",              kisa:"90 GÜN",  renk:"#C81E2A", alt:90},
  {id:"60",  baslik:"60 – 89 GÜN",              kisa:"60 GÜN",  renk:"#D9480F", alt:60},
  {id:"30",  baslik:"30 – 59 GÜN",              kisa:"30 GÜN",  renk:"#E8930C", alt:0},
  {id:"hic", baslik:"HİÇ ZİYARET / İŞLEM YOK",  kisa:"HİÇ",     renk:"#5B6B80", alt:null}
];
function kademeBul(gun){
  if(gun == null) return TG_KADEMELER[4];
  for(var i=0;i<4;i++){ if(gun >= TG_KADEMELER[i].alt) return TG_KADEMELER[i]; }
  return TG_KADEMELER[3];
}
var tgSiralama = "eski";   // "eski": en eski önce (varsayılan) · "yeni": en yeni önce

var TG_PIN = "<span class='sr-konum-ik' aria-hidden='true'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' style='width:100%;height:100%;display:block;'><path d='M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z'/><circle cx='12' cy='10' r='2.5'/></svg></span>";
function tarihYaz(ms){
  var d = new Date(ms);
  return ("0"+d.getDate()).slice(-2) + "." + ("0"+(d.getMonth()+1)).slice(-2) + "." + d.getFullYear();
}
function kartHtml(m, gun, zaman, k, i){
  var kutu = gun == null
    ? "<div class='sr-tur tg-tur tg-tur--hic' style='background:" + k.renk + ";color:#fff;'>HİÇ<small>İŞLEM YOK</small></div>"
    : "<div class='sr-tur tg-tur' style='background:" + k.renk + ";color:#fff;'>" + gun + "<small>GÜN</small></div>";
  var rota = gun == null
    ? "<span class='sr-rota-et'>SON TEMAS</span><span class='sr-rh tg-rh--yok'>Ziyaret / işlem yok</span>"
    : "<span class='sr-rota-et'>SON TEMAS</span><span class='sr-rh' style='background:" + k.renk + ";color:#fff;'>" + tarihYaz(zaman) + "</span>"
      + "<span class='sr-ro'>·</span><span class='tg-gun-once' style='color:" + k.renk + "'>" + gun + " gün önce</span>";
  return "<div class='sr-satir sr-kart tg-kart' data-i='" + i + "' role='button' tabindex='0'>" + kutu
    + "<div class='sr-govde'>"
    +   "<div class='sr-ad-satir'><span class='sr-firma-h'><b class='mk-kod' style='color:#c0392b;font-weight:700;'>" + htmlEsc(m.id || "") + "</b>" + (m.id ? " · " : "") + htmlEsc(m.ad || "") + "</span></div>"
    +   (m.sehir ? "<div class='sr-konum-alt'>" + TG_PIN + htmlEsc(m.sehir) + "</div>" : "")
    +   "<div class='sr-rota-satir'>" + rota + "</div>"
    + "</div></div>";
}

function listeyiCiz(){
  try{
    sonIslemHaritasiniHazirla();
    var ara = (document.getElementById("tgSehirFiltre").value||"").toLocaleLowerCase("tr-TR").trim();
    var tum = TakipOzet.ziyaretBekleyenler();
    var simdi = Date.now();
    var kayitlar = tum.map(function(m){
      var z = sonAktiviteZamani(m);
      var gun = z === 0 ? null : Math.floor((simdi - z)/86400000);
      return {m:m, zaman:z, gun:gun, k:kademeBul(gun)};
    });
    // Özet şerit: aramadan bağımsız, tüm takip gerekenlerin kademe sayıları
    var say = {}; TG_KADEMELER.forEach(function(k){ say[k.id] = 0; });
    kayitlar.forEach(function(r){ say[r.k.id]++; });
    var ozetSira = ["30","60","90","99","hic"];
    document.getElementById("tgOzet").innerHTML =
      "<div class='tg-ozet-bas'>⏰ TAKİP GEREKEN <small>· 30 gündür ziyaret / işlem yok</small></div>"
      + "<div class='tg-ozet-kutular'>" + ozetSira.map(function(id){
          var k = TG_KADEMELER.filter(function(x){ return x.id === id; })[0];
          return "<div class='tg-ozet-k' style='background:" + k.renk + "'><b>" + say[id] + "</b><small>" + k.kisa + "</small></div>";
        }).join("") + "</div>";

    if(ara) kayitlar = kayitlar.filter(function(r){
      var t = ((r.m.id||"") + " " + (r.m.ad||"") + " " + (r.m.sehir||"")).toLocaleLowerCase("tr-TR");
      return t.indexOf(ara) >= 0;
    });
    // Sıralama: en eski önce → kademe sırası 99+ … HİÇ en sonda; en yeni önce → tersi
    var kademeSira = TG_KADEMELER.map(function(k){ return k.id; });
    if(tgSiralama === "yeni") kademeSira = ["30","60","90","99","hic"];
    kayitlar.sort(function(a,b){
      var fark = a.zaman - b.zaman;   // HİÇ (0) en eski kabul edilir
      return tgSiralama === "yeni" ? -fark : fark;
    });

    var kapsayici = document.getElementById("islemlerListesi");
    var bos = document.getElementById("tgBosMesaj");
    if(kayitlar.length === 0){
      kapsayici.innerHTML = "";
      bos.textContent = ara ? "Aramaya uyan müşteri yok." : "Takip gereken müşteri yok — hepsi güncel! 🎉";
      bos.hidden = false;
      return;
    }
    bos.hidden = true;

    var sirali = [];
    var h = "";
    kademeSira.forEach(function(id){
      var grup = kayitlar.filter(function(r){ return r.k.id === id; });
      if(!grup.length) return;
      var k = grup[0].k;
      h += "<div class='sr-grup-baslik tg-grup-baslik'><span><i class='tg-nokta' style='background:" + k.renk + "'></i>" + k.baslik
        + "<small class='sr-gun-say'>" + grup.length + " müşteri</small></span></div>";
      grup.forEach(function(r){ h += kartHtml(r.m, r.gun, r.zaman, k, sirali.length); sirali.push(r.m); });
    });
    kapsayici.innerHTML = h;

    kapsayici.querySelectorAll(".tg-kart").forEach(function(satir){
      satir.onclick = function(){
        var m = sirali[parseInt(satir.getAttribute("data-i"),10)];
        if(!m) return;
        CustomerData.sec(m);
        CustomerData.sonGoruntulendi(m.ad);
        window.location.href = "home.html?musteriKart=" + encodeURIComponent(m.id || "");
      };
    });
  }catch(e){ hataGoster("Liste çizilemedi: " + e.message); }
}

// Filtre penceresi — yalnız SIRALAMA (Son İşlemler'deki pencereyle aynı görünüm: .il-panel / .il-c)
function tgPanelCiz(){
  document.getElementById("tgPanel").innerHTML =
    "<h5 style='margin-top:0'>SIRALAMA</h5><div class='il-r'>"
    + "<button type='button' class='il-c" + (tgSiralama === "eski" ? " il-c--on" : "") + "' data-sira='eski'>En eski önce</button>"
    + "<button type='button' class='il-c" + (tgSiralama === "yeni" ? " il-c--on" : "") + "' data-sira='yeni'>En yeni önce</button></div>"
    + "<button type='button' class='il-goster' data-kapat='1'>Listeyi göster</button>";
}
function tgPanelAc(ac){
  var panel = document.getElementById("tgPanel"), dim = document.getElementById("tgDim"), btn = document.getElementById("tgFiltreBtn");
  if(ac){
    var r = document.getElementById("ilFiltreSatiri").getBoundingClientRect();
    panel.style.top = Math.round(r.bottom + 6) + "px";
    dim.style.top = Math.round(r.bottom) + "px";
    tgPanelCiz();
  }
  panel.hidden = !ac; dim.hidden = !ac;
  btn.setAttribute("aria-expanded", ac ? "true" : "false");
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  document.getElementById("tgSehirFiltre").addEventListener("input", listeyiCiz);
  document.getElementById("tgFiltreBtn").onclick = function(){ tgPanelAc(document.getElementById("tgPanel").hidden); };
  document.getElementById("tgDim").onclick = function(){ tgPanelAc(false); };
  document.getElementById("tgPanel").addEventListener("click", function(e){
    var b = e.target.closest("[data-sira]");
    if(b){
      tgSiralama = b.getAttribute("data-sira");
      document.getElementById("tgFiltreRozet").hidden = tgSiralama === "eski";
      tgPanelCiz(); listeyiCiz(); return;
    }
    if(e.target.closest("[data-kapat]")) tgPanelAc(false);
  });
  CustomerData.listeDegistiginde(listeyiCiz);
  if(typeof ReportsData !== "undefined" && ReportsData.arsivDegistiginde) ReportsData.arsivDegistiginde(listeyiCiz);
  listeyiCiz();
});
