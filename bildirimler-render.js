/*
  bildirimler-render.js — TKP.12.12.26-20:14.1850
  bildirimler-render.js
  ======================
  Eski uygulamanın bildirimListesiAc() ile BİREBİR aynı 3 bölüm:
  ▶️ Açık Süreçler, 📆 Ziyaret Hatırlatmaları, 📌 Görevler.
*/

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

var TIP_ETIKET_B = TipEtiket.kisa;
var SEVIYE_ETIKET = {ilk:"⏳ 15+ gün", ikinci:"⚠️ 30+ gün", kritik:"🔴 33+ gün — İNCELE"};
var SEVIYE_RENK = {ilk:"#f2994a", ikinci:"#e0524a", kritik:"#c0392b"};
var TIP_KOD_RENK = {siparis:"#003a70", teklif:"#1a7431", proforma:"#5c1680", numune:"#7a4008"};
var KANAL_HARF = {mail:"M", whatsapp:"W"};
var KANAL_RENK = {mail:"#185fa5", whatsapp:"#128C7E"};
function kanalHarfHTML(kanal){
  if(!kanal || !KANAL_HARF[kanal]) return "";
  return "<span style='color:" + KANAL_RENK[kanal] + ";'>" + KANAL_HARF[kanal] + "</span>";
}
function fmt(n){
  return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
}

function ilerletTiklandi(b){
  try{
    var tumu = ReportsData.sonIslemler();
    var k = tumu.find(function(x){ return x.tip===b.tip && x.ts===b.ts; });
    if(!k){ hataGoster("Kayıt bulunamadı."); return; }
    var secenekler = ReportsData.SONRAKI_ASAMALAR[k.tip];
    if(!secenekler) return;
    var etiketler = secenekler.map(function(s){ return TIP_ETIKET_B[s]; }).join(" veya ");
    if(!confirm(k.musteri + " için " + (k.urunler||[]).length + " ürün düzenlenmek üzere Sepet'e yüklenecek" + (secenekler.length>1 ? " (Gönder'de " + etiketler + " seçebileceksin)." : (" ve " + etiketler + " olarak ilerletilecek.")) + " Devam edilsin mi?")) return;
    ReportsData.revizeBaslat(k);
  }catch(e){ hataGoster("İlerletilemedi: " + e.message); }
}

function acikSureciSil(tip, ts){
  if(!confirm("Bu kayıt silinsin mi? Bu işlem geri alınamaz.")) return;
  ReportsData.kaydiSil(tip, ts, function(basarili, err){
    if(basarili){
      alert("✓ Kayıt silindi.");
      bildirimleriCiz();
    } else {
      hataGoster("Silinemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
    }
  });
}

function bildirimleriCiz(){
  try{
    var acikListe = ReportsData.acikSurecleriHesapla();
    var beklemedeListe = ReportsData.beklemedeSiparisleriHesapla().filter(function(b){ return b.gun>=3; });
    var ziyaretListe = CustomerData.ziyaretHatirlatmalari().filter(function(z){ return !z.hicZiyaretYok && z.gun>=15; });

    var html = "";

    if(beklemedeListe.length > 0){
      html += "<div class='bildirim-bolum-baslik'>⏳ B.STK Siparişler</div>";
      beklemedeListe.forEach(function(b){
        html += "<div class='beklemede-hatirlat-karti' data-ts='" + b.ts + "'>"
          + "<div class='acik-surec-ust'>"
          + "<div class='acik-surec-musteri'>" + cariSatirHTML(b.musteriId, b.musteri, b.sehir) + "</div>"
          + "<div class='acik-surec-seviye' style='color:#854f0b;'>" + b.gun + " gündür</div>"
          + "</div>"
          + "<div class='acik-surec-detay'>"
          + "<span style='font-weight:800;color:#003a70;'>" + kanalHarfHTML(b.kanal) + htmlEsc(b.kod||TipEtiket.kisa.siparis) + "</span>"
          + " · <b>" + fmt(b.tutar) + (" " + PB_FY() + "</b> stok bekliyor</div>")
          + (b.beklemedeNot ? "<div class='beklemede-hatirlat-not'>" + htmlEsc(b.beklemedeNot) + "</div>" : "")
          + "</div>";
      });
    }

    if(acikListe.length > 0){
      html += "<div class='bildirim-bolum-baslik'>▶️ Açık Süreçler</div>";
      acikListe.forEach(function(b){
        var veri = htmlEsc(JSON.stringify({tip:b.tip, ts:b.ts, musteri:b.musteri, musteriId:b.musteriId, kod:(b.kod||TIP_ETIKET_B[b.tip]), tutar:b.tutar, gun:b.gun, kritik:b.seviye==="kritik"}));
        html += "<div class='acik-surec-satir' style='border-left:4px solid " + SEVIYE_RENK[b.seviye] + ";' data-veri='" + veri + "'>"
          + "<span class='as-kod'>" + htmlEsc(b.musteriId||"") + "</span>"
          + "<span class='as-firma'>" + htmlEsc(b.musteri) + "</span>"
          + "<span class='as-sep'>·</span>"
          + "<span class='as-islem-no tiklanabilir-bilgi' data-belge-tip='" + b.tip + "' data-belge-ts='" + b.ts + "'>" + htmlEsc(b.kod||TIP_ETIKET_B[b.tip]) + " ↗</span>"
          + "<span class='as-gun'>" + b.gun + " gün önce</span>"
          + "<span class='as-ok'>›</span>"
          + "</div>";
      });
    }

    if(ziyaretListe.length > 0){
      html += "<div class='bildirim-bolum-baslik'>📆 Ziyaret Hatırlatmaları</div>";
      ziyaretListe.forEach(function(z){
        html += "<div class='ziyaret-hatirlat-karti' data-musteri='" + htmlEsc(z.musteri) + "'>"
          + "<div class='ziyaret-hatirlat-musteri'>" + cariSatirHTML(z.musteriId, z.musteri, z.sehir) + "</div>"
          + "<div class='ziyaret-hatirlat-sag'><span class='ziyaret-hatirlat-gun'>" + z.gun + " gündür yok</span>"
          + "<span class='ziyaret-hatirlat-ok'><svg width='8' height='12' viewBox='0 0 20 32' fill='none'><path d='M4 4 L16 16 L4 28' stroke='#e24b4a' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/></svg></span></div>"
          + "</div>";
      });
    }

    var icerik = document.getElementById("bildirimIcerik");
    var bos = document.getElementById("bildirimBosMesaj");
    if(!html){
      icerik.innerHTML = "";
      bos.hidden = false;
      return;
    }
    bos.hidden = true;
    icerik.innerHTML = html;

    icerik.querySelectorAll(".beklemede-hatirlat-karti").forEach(function(kart){
      kart.onclick = function(){
        localStorage.setItem("weiconv2_goruntulenen_belge", JSON.stringify({tip:"siparis", ts: parseFloat(this.getAttribute("data-ts"))}));
        window.location.href = "belge-onizleme.html";
      };
    });
    // Açık Süreçler satırı (23.09.2026): işlem no'ya (mavi/altı çizgili/↗)
    // dokununca doğrudan o belgenin gerçek tablosu açılır; satırın geri
    // kalanına dokununca tutar + İlerlet/Sil'in olduğu detay penceresi
    // açılır — işlem no orada da aynı şekilde tıklanabilir.
    function belgeyiAc(tip, ts){
      localStorage.setItem("weiconv2_goruntulenen_belge", JSON.stringify({tip:tip, ts:parseFloat(ts)}));
      window.location.href = "belge-onizleme.html";
    }
    icerik.querySelectorAll(".as-islem-no").forEach(function(el){
      el.onclick = function(ev){
        ev.stopPropagation();
        belgeyiAc(this.getAttribute("data-belge-tip"), this.getAttribute("data-belge-ts"));
      };
    });
    icerik.querySelectorAll(".acik-surec-satir").forEach(function(satir){
      satir.onclick = function(){
        var veri = JSON.parse(this.getAttribute("data-veri"));
        document.getElementById("sdBaslik").innerHTML = CustomerData.kodAdHtml(veri.musteriId, veri.musteri);
        var kodLink = document.getElementById("sdKodLink");
        kodLink.textContent = (veri.kod||"") + " ↗";
        document.getElementById("sdTutar").textContent = fmt(veri.tutar) + (" " + PB_FY());
        document.getElementById("sdSure").textContent = veri.gun + " gün önce";
        document.getElementById("sdIlerlet").onclick = function(){ ilerletTiklandi({tip:veri.tip, ts:veri.ts}); };
        var sdSil = document.getElementById("sdSil");
        sdSil.hidden = !veri.kritik;
        sdSil.onclick = function(){ acikSureciSil(veri.tip, veri.ts); };
        kodLink.onclick = function(){ belgeyiAc(veri.tip, veri.ts); };
        document.getElementById("surecDetayOverlay").hidden = false;
      };
    });
    document.getElementById("sdKapat").onclick = function(){ document.getElementById("surecDetayOverlay").hidden = true; };
    icerik.querySelectorAll(".ziyaret-hatirlat-karti").forEach(function(kart){
      kart.onclick = function(){
        var musteri = CustomerData.musteriBul(this.getAttribute("data-musteri"));
        if(musteri) CustomerData.sec(musteri);
        window.location.href = "home.html?musteriKart=" + encodeURIComponent((musteri && musteri.id) || "");
      };
    });
  }catch(e){ hataGoster("Bildirimler çizilemedi: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };
  ReportsData.arsivDegistiginde(bildirimleriCiz);
  CustomerData.listeDegistiginde(bildirimleriCiz);
  bildirimleriCiz();
});
