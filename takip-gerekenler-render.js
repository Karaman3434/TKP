// takip-gerekenler-render.js — TKP.10.11.26-18:04.1558
function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
// 10.11.2026: son aktivite hesabı ve 30 gün kuralı artık TEK KAYNAKTA (takip-ozet-data.js
// → TakipOzet); Ana Sayfa "Ziyaret ve Ödeme Takip" butonu da aynı kuralı kullanır.
var musteriSonIslemHaritasi = null;
function sonIslemHaritasiniHazirla(){
  musteriSonIslemHaritasi = TakipOzet.sonIslemHaritasi();
}
function sonAktiviteZamani(m){
  return TakipOzet.sonAktiviteZamani(m, musteriSonIslemHaritasi);
}

function listeyiCiz(){
  try{
    sonIslemHaritasiniHazirla();
    var sehirFiltre = (document.getElementById("tgSehirFiltre").value||"").toLocaleLowerCase("tr-TR");
    var sirala = document.getElementById("tgSirala").value;

    var liste = TakipOzet.ziyaretBekleyenler();
    if(sehirFiltre) liste = liste.filter(function(m){ return (m.sehir||"").toLocaleLowerCase("tr-TR").indexOf(sehirFiltre) >= 0; });

    liste = liste.slice().sort(function(a,b){
      var fark = sonAktiviteZamani(a) - sonAktiviteZamani(b);
      return sirala === "yeniden-eskiye" ? -fark : fark;
    });

    var kapsayici = document.getElementById("tgListesi");
    var bos = document.getElementById("tgBosMesaj");
    if(liste.length === 0){
      kapsayici.innerHTML = "";
      bos.hidden = false;
      return;
    }
    bos.hidden = true;

    kapsayici.innerHTML = "<div class='tg-liste-kutu'>" + liste.map(function(m, i){
      var zaman = sonAktiviteZamani(m);
      var gunEtiket = zaman === 0 ? "Hiç ziyaret/işlem yok" : (Math.floor((Date.now()-zaman)/86400000) + " gün önce");
      return "<div class='tg-satir' data-i='" + i + "'>"
        + "<span class='tg-cari-metin'>" + cariSatirHTML(m.id, m.ad, m.sehir) + "</span>"
        + "<div class='tg-gun-etiket'>" + gunEtiket + "</div>"
        + "</div>";
    }).join("") + "</div>";

    kapsayici.querySelectorAll(".tg-satir").forEach(function(satir, i){
      satir.onclick = function(){
        CustomerData.sec(liste[i]);
        CustomerData.sonGoruntulendi(liste[i].ad);
        window.location.href = "home.html?musteriKart=" + encodeURIComponent(liste[i].id || "");
      };
    });
  }catch(e){ hataGoster("Liste çizilemedi: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  document.getElementById("tgSehirFiltre").addEventListener("input", listeyiCiz);
  document.getElementById("tgSirala").addEventListener("change", listeyiCiz);
  CustomerData.listeDegistiginde(listeyiCiz);
  // 10.11.2026: işlem arşivi sonradan gelirse liste (ve Ana Sayfa sayısıyla tutarlılık) tazelensin
  if(typeof ReportsData !== "undefined" && ReportsData.arsivDegistiginde) ReportsData.arsivDegistiginde(listeyiCiz);
  listeyiCiz();
});
