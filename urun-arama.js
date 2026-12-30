/*
  urun-arama.js — TKP.30.12.26-10:54.1983
  GÜNCELLEME (04.11.2026, Abdullah onayı): arama bölümü ikiye bölündü; müşteri paneli
  arama kutusu ile sonuç listesi arasında (uaIzinleriUygula iki bölümü birden gizler).
  GÜNCELLEME (27.10.2026, Abdullah onayı — mini arama özelliği): aşağıdaki
  "?ac=hit"/"?ac=yeniurun" bloğuna, AYNI desenle "?ac=hesapla&kod=..."
  eklendi — ana sayfa çekmecesindeki mini arama panelinden "HESAP"
  butonuna dokununca buraya bu parametrelerle gelinir, katalog hazır
  olunca ilgili ürün bulunup Hesapla popup'ı otomatik açılır (bkz. altta).
  ===================================
  04.10.2026 (Abdullah'ın isteğiyle) — Ürün Satış Geçmişi / Hit Ürünler
  listesi açıkken sepetin "boş" mesajı ve Kaydet/Görüntüle ve Gönder
  butonları artık gizleniyor (bkz. uaAltAlanlariGizle); bu bölümler
  kapanınca sayfayiCiz() ile doğru duruma geri dönülüyor.
  Birleşik Sayfa (cart.html): Ürün Bul'un arama/Hit Ürünler/Yeni Ürün Ekle
  mantığı — product-render.js'ten taşındı, 02.10.2026 (Abdullah'ın isteği):
  Ürün Bul, Hızlı Hesapla ve Sepet artık TEK sayfa.

  DAVRANIŞ FARKLARI (eski product.html'e göre):
    - Arama kutusu BOŞKEN sonuç listesi hiç gösterilmez (eskiden 30 ürünlük
      "göz at" listesi vardı) — kutuya yazdıkça altı büyüyüp eşleşenleri
      listeler (Abdullah'ın onayladığı tasarım, 02.10.2026).
    - Ürün hücresine dokununca artık DOĞRUDAN WEICON sayfası açılır (eskiden
      bu 🔗 ayrı bir butondu — o buton artık "HESAPLA" butonu).

  SADELEŞTİRME (26.10.2026, Abdullah onayı — "hesapla ve hesaplanacak
  sayfalarını kaldıralım" isteği): "SEÇ" butonu (ürünü hesaplamadan doğrudan
  HESAPLANACAK'a ekleyen kısayol) TAMAMEN KALDIRILDI — artık her ürün
  sepete girmeden önce MUTLAKA Hesapla popup'ından geçiyor. Tek kalan buton
  (eski "H") artık "HESAPLA" yazıyor ve aynı işi yapıyor: Hesapla popup'ını
  açar (bkz. hesapla-popup.js) — oradaki "✓ SEPETE EKLE" ile ürün sepete
  eklenir. SEÇ kalktığı için boşalan yatay alan HESAPLA butonuna verildi
  (bkz. product-style.css .btn-hesapla-ac) — satırın toplam genişliği
  DEĞİŞMEDİ.

  NOT: hataGoster / tarihiGuncelle / htmlEsc burada YENİDEN TANIMLANMAZ —
  cart-render.js bu sayfada daha önce yüklendiği için zaten global olarak
  var (üç dosyada da birebir aynı boilerplate).

  ÇALIŞAN İZİNLERİ (02.10.2026): auth.js, kısıtlı bir çalışan için
  window.izinVarMi(anahtar) fonksiyonunu sağlar (kısıtlı değilse / henüz
  yüklenmediyse her zaman true döner — bkz. auth.js). Burada şu anahtarlar
  kullanılır: sepetAramaGoster, sepetWebAc, sepetHesaplaAc. ("sepetSec" artık
  burada KULLANILMIYOR — SEÇ butonu kaldırıldığı için; izin tanımı
  cihaz-kullanici-render.js/calisan-erisim-render.js ayarlar ekranında
  geriye dönük uyumluluk için duruyor, ama artık hiçbir etkisi yok.)
*/

function uaIzinVarMi(anahtar){
  try{ return (typeof izinVarMi !== "function") || izinVarMi(anahtar); }
  catch(e){ return true; }
}

// EKLENDİ (22.10.2026, Abdullah'ın isteğiyle): HİT ve YENİ düğmeleri ayrı
// ayrı kısıtlanabilsin diye izin durumu burada tutulur — uaAramaSatiriDurumunuGuncelle
// odak/yazma durumuna göre görünürlüğü her güncellediğinde bu bayrakları da
// hesaba katar, yoksa izin kapalı olsa bile odaklanınca düğme geri gelirdi.
var UA_HIT_IZIN_VAR = true;
var UA_YENI_IZIN_VAR = true;
var UA_ARAMA_IZIN_VAR = true;

function uaIzinleriUygula(){
  try{
    var aramaBolumu = document.getElementById("uaAramaBolumu");
    var aramaIzniVar = uaIzinVarMi("sepetAramaGoster");
    // 06.12.2026 (Abdullah onayı "Kur Göster"): arama izni yoksa bölüm gizlenmez; ürün arama kutusu ve HİT/EKSTRA
    // gizlenir, kutunun içindeki günün EUR/USD kur kutuları herkese görünür (cart-style.css .ua-arama-izinsiz).
    if(aramaBolumu){ aramaBolumu.hidden = false; aramaBolumu.classList.toggle("ua-arama-izinsiz", !aramaIzniVar); }
    UA_ARAMA_IZIN_VAR = aramaIzniVar;
    // 04.11.2026: arama bölümü iki parçaya bölündü (müşteri paneli araya girdi).
    var sonucBolumu = document.getElementById("uaSonucBolumu");
    if(sonucBolumu) sonucBolumu.hidden = !aramaIzniVar;
    var ugKap = document.getElementById("uaUrunGrup");
    if(ugKap) ugKap.hidden = !aramaIzniVar;
    UA_HIT_IZIN_VAR = uaIzinVarMi("sepetHitGoster");
    // 24.12.2026: ekstra ürün bir KAYIT yetkisi — yalnız açıkça verilmişse (true) açık.
    UA_YENI_IZIN_VAR = (typeof sayfaIzniVarMi !== "function") || sayfaIzniVarMi("sepetYeniUrunGoster");
    uaAramaSatiriDurumunuGuncelle(document.activeElement === document.getElementById("searchInput"));
  }catch(e){ hataGoster("Arama izinleri uygulanamadı: " + e.message); }
}

// YENİ ARAMA SATIRI (02.10.2026, Abdullah'ın isteğiyle): kutu boşken HİT/
// YENİ tuşları kutunun sağında görünür; kutuya dokununca (odaklanınca) veya
// bir şey yazılınca ikisi de gizlenip kutu tam satırı dolduruyor. Kutu
// tekrar boşalır ve odak kaybedilirse (blur) tuşlar geri gelir.
function uaAramaSatiriDurumunuGuncelle(odaklandiMi){
  try{
    var input = document.getElementById("searchInput");
    var gizle = odaklandiMi || input.value.trim().length > 0;
    document.getElementById("btnHitUrunler").hidden = gizle || !UA_HIT_IZIN_VAR || !UA_ARAMA_IZIN_VAR;
    document.getElementById("btnYeniUrunAc").hidden = gizle || !UA_YENI_IZIN_VAR || !UA_ARAMA_IZIN_VAR;
  }catch(e){}
}


function uaSonuclariCiz(){
  try{
    var q = document.getElementById("searchInput").value;
    var liste = document.getElementById("sonucListesi");
    var alan = document.getElementById("uaAramaSonucAlani");
    var bos = document.getElementById("bosMesaj");
    uaAramaSatiriDurumunuGuncelle(document.activeElement === document.getElementById("searchInput"));

    // 08.12.2026 (Abdullah onayı — "B"): ÜRÜN GRUBU seçiliyse kutu boşken de grubun ürünleri listelenir.
    var grupSecili = (typeof UrunGrup !== "undefined") && UrunGrup.secili();
    if(q.trim().length === 0 && !grupSecili){
      liste.innerHTML = "";
      alan.hidden = true;
      bos.hidden = true;
      return;
    }

    var sonuclar = ProductData.ara(q);
    if(grupSecili) sonuclar = UrunGrup.suz(sonuclar);
    sonuclar = sonuclar.slice(0, grupSecili ? 200 : 30);
    if(sonuclar.length === 0){
      liste.innerHTML = "";
      alan.hidden = true;
      bos.hidden = false;
      return;
    }
    bos.hidden = true;
    alan.hidden = false;

    var webAcVarMi = uaIzinVarMi("sepetWebAc");
    var hesaplaVarMi = uaIzinVarMi("sepetHesaplaAc");
    // AŞAMA 2 (11.10.2026) — AI Ürün Asistanı: ai-urun-panel.js yüklü
    // değilse (örn. başka bir sayfa) veya izin kapalıysa hem uzun basma
    // hem erişilebilir 🤖 düğmesi tamamen devre dışı kalır, satırın
    // mevcut davranışı (kısa dokunma → WEICON sayfası) DEĞİŞMEDEN çalışır.
    var aiVarMi = uaIzinVarMi("sepetAiAc") && (typeof AiUrunPanel !== "undefined");
    // EKLENDİ (03.12.2026, Abdullah onayı): KATALOG düğmesi — ürün, yüklenen PDF
    // katalogda bulunduysa satırın sağ üstünde yeşil "📖 s.N" görünür; dokununca
    // katalog sayfası program içinde açılır (katalog-goruntuleyici.js). Ürün
    // hücresinin kendi dokunuşu (WEICON sayfası) DEĞİŞMEDİ.
    var katalogVarMi = uaIzinVarMi("sepetKatalogAc") && (typeof KatalogData !== "undefined") && (typeof KatalogGoruntuleyici !== "undefined") && KatalogData.hazirMi();

    // 07.12.2026 (Abdullah onayı — "B tamam, her yerde olsun"): ürüne dokununca ÜRÜN SEÇENEK
    // penceresi (urun-seçenek.js) açılır: 🌐 Web · 📖 Katalog · 📄 TDS · 🤖 AI. Satırdaki
    // "📖 s.N" etiketi ve 🤖 düğmesi kaldırıldı; satırda yalnız fiyat + HESAPLA kalır.
    var secenekVarMi = (typeof UrunSecenek !== "undefined") && (webAcVarMi || uaIzinVarMi("sepetKatalogAc") || uaIzinVarMi("sepetTdsAc") || aiVarMi);
    // ESKİ / YENİ LİSTE (30.12.2026, Abdullah onayı): eski liste yüklüyse güncel fiyatın
    // soluna gri eski fiyat sütunu eklenir; başlıkta liste adları. Hesaplama yeni fiyatla.
    var lkVar = !!(ProductData.karsilastirmaVarMi && ProductData.karsilastirmaVarMi());
    var islemTh = alan.querySelector("th.col-islem");
    if(islemTh){
      islemTh.classList.toggle("lk-th", lkVar);
      islemTh.innerHTML = lkVar ? ProductData.listeBaslikHtml(hesaplaVarMi ? "İŞLEM" : "") : "İŞLEM";
    }
    var html = "";
    for(var i=0;i<sonuclar.length;i++){
      var idx = sonuclar[i].idx;
      var bilgi = ProductData.urunBilgisi(sonuclar[i].item);
      // EKSTRA ürünler weicon.com.tr'de ve AI panelinde karşılığı olmayan, kullanıcının
      // kendi eklediği kayıtlar — o iki davranış bu satırlarda kapalı. Etiket, izni
      // olana düzenle/sil formunu açar; izni olmayana sadece bilgi etiketi görünür.
      var ekMi = !!bilgi.ekstra;
      var ekRozet = ekMi
        ? (UA_YENI_IZIN_VAR
            ? "<button type='button' class='ek-rozet' data-ek='" + htmlEsc(bilgi.ekstraAnahtar) + "' aria-label='Ekstra ürün — düzenle veya sil'>EXT</button>"
            : "<span class='ek-rozet'>EXT</span>")
        : "";
      html += "<tr>"
        + "<td class='product-cell" + (secenekVarMi && !ekMi ? " product-cell--tikla" : "") + "' data-idx='" + idx + "'" + (ekMi ? " data-ek-satir='1'" : "") + " title='" + (secenekVarMi && !ekMi ? "dokununca Web / Katalog / TDS seçenekleri açılır" : "") + "'>"
        + "<div class='tablo-kod'>" + ekRozet + "<span class='kod-blok kod-blok--b'><span class='kod-harf'>B</span> " + htmlEsc(bilgi.berta||"-") + "</span><span class='kod-ayrac' aria-hidden='true'></span><span class='kod-blok kod-blok--a'><span class='kod-harf'>A</span> " + htmlEsc(bilgi.abas||"-") + "</span></div>"
        + "<div class='urun-adi'>" + htmlEsc(bilgi.ad) + "</div>"
        + "</td>"
        + "<td class='urun-islem-hucre'><div class='urun-islem-grup" + (lkVar ? " lk-grup" : "") + "'>"
        + (lkVar ? ProductData.listeEskiFiyatHtml(bilgi) : "")
        + "<span class='urun-fiyat-yazi'>" + bilgi.fiyat.toFixed(2) + (" " + PB_FS() + "</span>")
        + (hesaplaVarMi ? "<button class='btn-hesapla-ac' data-idx='" + idx + "' title='Seç ve Hesapla' aria-label='Seç ve Hesapla'>SEÇ VE<br>HESAPLA</button>" : "")
        + "</div></td>"
        + "</tr>";
    }
    liste.innerHTML = html;

    if(katalogVarMi){
      liste.querySelectorAll(".kat-ac-btn").forEach(function(btn){
        var dur = function(e){ e.stopPropagation(); };
        btn.addEventListener("touchstart", dur, {passive: true});
        btn.addEventListener("mousedown", dur);
        btn.addEventListener("pointerdown", dur);
        btn.onclick = function(e){
          e.stopPropagation();
          var realIdx = parseInt(this.getAttribute("data-idx"), 10);
          var bilgi = ProductData.urunBilgisi(sonuclar.find(function(s){return s.idx===realIdx;}).item);
          KatalogGoruntuleyici.ac({ad:bilgi.ad, berta:bilgi.berta, abas:bilgi.abas});
        };
      });
    }

    // Ürün hücresine dokununca WEICON sayfasını aç (eskiden ayrı 🔗
    // butonuydu — 02.10.2026, Abdullah'ın isteğiyle davranış satıra taşındı).
    if(secenekVarMi){
      liste.querySelectorAll(".product-cell--tikla").forEach(function(td){
        td.onclick = function(){
          var realIdx = parseInt(this.getAttribute("data-idx"), 10);
          var bilgi = ProductData.urunBilgisi(sonuclar.find(function(s){return s.idx===realIdx;}).item);
          UrunSecenek.ac(Object.assign({}, bilgi, {aiSatir: this.closest("tr")}));
        };
      });
    }

    if(hesaplaVarMi){
      liste.querySelectorAll(".btn-hesapla-ac").forEach(function(btn){
        btn.onclick = function(e){
          e.stopPropagation();
          var realIdx = parseInt(this.getAttribute("data-idx"), 10);
          var bilgi = ProductData.urunBilgisi(sonuclar.find(function(s){return s.idx===realIdx;}).item);
          HesaplaPopup.ac({ad:bilgi.ad, berta:bilgi.berta, abas:bilgi.abas, fiyat:bilgi.fiyat}, null);
        };
      });
    }

    liste.querySelectorAll("button.ek-rozet").forEach(function(b){
      b.onclick = function(e){ e.stopPropagation(); uaEkstraFormuAc(this.getAttribute("data-ek")); };
    });

    // KALDIRILDI (26.10.2026, Abdullah onayı — SEÇ butonu sadeleştirme):
    // burada SEÇ ("btn-add") butonunun hesaplamadan direkt CartData.ekle(...)
    // yapan tıklama işleyicisi vardı — buton kaldırıldığı için bu blok da
    // tamamen silindi. Artık TEK giriş yolu: HESAPLA → Hesapla popup →
    // "✓ SEPETE EKLE" (bkz. hesapla-popup.js listeyeEkleTiklandi).

    // AŞAMA 2 (11.10.2026) — AI Ürün Asistanı: erişilebilir 🤖 düğmesi
    // (klavye/ekran okuyucu için, uzun basmaya alternatif) + ürün
    // hücresine uzun basma dinleyicileri. Her çizimde (her tuş vuruşunda)
    // satırlar yeniden oluşturulduğu için eski <td>/<button> elemanları
    // (ve üzerlerindeki eski dinleyicileri) DOM'dan tamamen düşer — bu
    // yüzden burada yeniden bağlamak güvenlidir (diğer bloklarla aynı
    // desen, sızıntı/çakışma riski yok).
    if(aiVarMi){
      liste.querySelectorAll(".btn-ai-ac").forEach(function(btn){
        btn.onclick = function(e){
          e.stopPropagation();
          var realIdx = parseInt(this.getAttribute("data-idx"), 10);
          var bilgi = ProductData.urunBilgisi(sonuclar.find(function(s){return s.idx===realIdx;}).item);
          AiUrunPanel.ac(this.closest("tr"), bilgi);
        };
      });
      liste.querySelectorAll(".product-cell:not([data-ek-satir])").forEach(function(td){
        var realIdx = parseInt(td.getAttribute("data-idx"), 10);
        var bilgi = ProductData.urunBilgisi(sonuclar.find(function(s){return s.idx===realIdx;}).item);
        AiUrunPanel.uzunBasmaBagla(td, td.closest("tr"), bilgi);
      });
    }
  }catch(e){ hataGoster("Arama sonuçları çizilemedi: " + e.message); }
}

var TIP_ETIKET_URUN = {siparis:"SP", teklif:"FT", proforma:"PF", numune:"NM"};
// RENK GÜNCELLEMESİ (12.10.2026, Abdullah onayı — kurumsal/yumuşatılmış "Seçenek B").
var TIP_RENK_URUN = {siparis:"#38469a", teklif:"#249147", proforma:"#dcb13c", numune:"#c0453a"};
// Sarı (proforma) zemininde beyaz yazı okunmuyor (kontrast ~2:1) — sadece bu rozette metin rengi geçiliyor.
var TIP_METIN_RENK_URUN = {proforma:"#2b2300"};

function uaUrunSatisGecmisiGetir(berta, abas){
  var tipler = ["siparis","teklif","proforma","numune"];
  var sonuc = [];
  tipler.forEach(function(tip){
    ReportsData.sonIslemler().filter(function(k){ return k.tip===tip; }).forEach(function(kayit){
      (kayit.urunler||[]).forEach(function(u){
        if(u.berta===berta && u.abas===abas){
          sonuc.push({
            musteri: kayit.musteri||"-", musteriId: kayit.musteriId||"", tarih: kayit.tarih||"", ts: kayit.ts||0, tip: tip,
            adet: u.adet||0, iskBirim: u.iskBirim||0, iskonto: u.iskonto||0
          });
        }
      });
    });
  });
  sonuc.sort(function(a,b){ return (b.ts||0)-(a.ts||0); });
  return sonuc;
}

function uaUrunSatisGecmisiniAc(berta, abas, ad){
  try{
    var gecmis = uaUrunSatisGecmisiGetir(berta, abas);
    var musteriSeti = {}; var toplamAdet = 0;
    gecmis.forEach(function(g){ musteriSeti[g.musteri]=true; toplamAdet += g.adet; });

    document.getElementById("urunGecmisKod").textContent = "Berta: " + (berta||"-") + " · Abas: " + (abas||"-");
    document.getElementById("urunGecmisAd").textContent = ad;
    document.getElementById("urunGecmisMusteriSayisi").textContent = Object.keys(musteriSeti).length;
    document.getElementById("urunGecmisToplamAdet").textContent = toplamAdet + " adet";

    var kapsayici = document.getElementById("urunGecmisListesi");
    if(gecmis.length === 0){
      kapsayici.innerHTML = "<p class='bos-mesaj'>Bu ürün henüz hiçbir müşteriye satılmamış/teklif edilmemiş.</p>";
    } else {
      kapsayici.innerHTML = gecmis.map(function(g){
        return "<div class='urun-gecmis-satir'>"
          + "<div class='urun-gecmis-satir-ust'>"
          + "<span class='urun-gecmis-tip-rozet' style='background:" + (TIP_RENK_URUN[g.tip]||"#2d3540") + ";color:" + (TIP_METIN_RENK_URUN[g.tip]||"#ffffff") + ";'>" + (TIP_ETIKET_URUN[g.tip]||"") + "</span>"
          + "<span class='urun-gecmis-musteri'>" + (typeof CustomerData !== "undefined" && CustomerData.kodAdHtml ? CustomerData.kodAdHtml(g.musteriId, g.musteri) : htmlEsc(g.musteri)) + "</span>"
          + "<span class='urun-gecmis-tarih'>" + htmlEsc(g.tarih) + "</span>"
          + "</div>"
          + "<div class='urun-gecmis-detay'>" + g.adet + " adet · " + g.iskBirim.toFixed(2) + (" " + PB_FY() + "/birim · %") + g.iskonto + " iskonto</div>"
          + "</div>";
      }).join("");
    }

    document.getElementById("ozelListeBolumu").hidden = true;
    document.getElementById("urunGecmisBolumu").hidden = false;
    document.getElementById("urunGecmisBolumu").scrollIntoView({behavior:"smooth", block:"start"});
    uaAltAlanlariGizle();
  }catch(e){ hataGoster("Ürün satış geçmişi açılamadı: " + e.message); }
}

// YENİ (04.10.2026, Abdullah'ın isteğiyle): Ürün Satış Geçmişi veya Hit
// Ürünler listesi açıkken sepetin "Sepetiniz boş" mesajı ve Kaydet/
// Görüntüle ve Gönder butonları EKRANDA GÖRÜNMESİN — bu bölümler kapanınca
// sayfayiCiz() çağrılıp doğru (sepet durumuna göre) hale geri dönülür.
function uaAltAlanlariGizle(){
  try{
    document.getElementById("sepetBosMesaj").hidden = true;
    document.getElementById("sepetAltButonSatiri").hidden = true;
    document.getElementById("btnSepetIptal").hidden = true;
  }catch(e){}
}

function uaHitUrunleriHesapla(){
  var haritalar = {};
  ["siparis"].forEach(function(tip){
    ReportsData.sonIslemler().filter(function(k){ return k.tip===tip; }).forEach(function(kayit){
      (kayit.urunler||[]).forEach(function(u){
        var anahtar = (u.berta||"")+"|"+(u.abas||"");
        if(!haritalar[anahtar]) haritalar[anahtar] = {ad:u.ad, berta:u.berta, abas:u.abas, adet:0, fiyat:u.listeFiyat||0};
        haritalar[anahtar].adet += u.adet||0;
      });
    });
  });
  return Object.values(haritalar).sort(function(a,b){ return b.adet-a.adet; });
}

function uaOzelListeyiAc(baslik, liste){
  document.getElementById("ozelListeBaslik").textContent = baslik;
  var govde = document.getElementById("ozelListeGovde");
  if(liste.length === 0){
    govde.innerHTML = "<tr><td colspan='3' style='text-align:center;color:#8a97a6;padding:16px;'>Henüz sipariş kaydı yok.</td></tr>";
  } else {
    govde.innerHTML = liste.slice(0,30).map(function(u,i){
      return "<tr data-i='" + i + "'>"
        + "<td class='hit-urun-sira-ad'>" + (i+1) + ". " + htmlEsc(u.ad) + "<div class='hit-urun-kod'><span class='kod-blok kod-blok--b'><span class='kod-harf'>B</span> " + htmlEsc(u.berta||"-") + "</span><span class='kod-ayrac' aria-hidden='true'></span><span class='kod-blok kod-blok--a'><span class='kod-harf'>A</span> " + htmlEsc(u.abas||"-") + "</span>" + "</div></td>"
        + "<td class='hit-urun-adet'>" + u.adet + "</td>"
        + "<td>📊</td>"
        + "</tr>";
    }).join("");
  }
  document.getElementById("urunGecmisBolumu").hidden = true;
  document.getElementById("ozelListeBolumu").hidden = false;
  uaAltAlanlariGizle();

  govde.querySelectorAll("tr[data-i]").forEach(function(tr){
    tr.onclick = function(){
      var i = parseInt(this.getAttribute("data-i"), 10);
      var u = liste[i];
      uaUrunSatisGecmisiniAc(u.berta, u.abas, u.ad);
    };
  });
}

// ---- EKSTRA ÜRÜN FORMU (ekle / düzenle / sil) -----------------------------
var UA_EKSTRA_DUZENLENEN = null;   // null = yeni ürün, dolu = düzenlenen ürünün Firebase anahtarı
var UA_EKSTRA_SIL_ZAMANLAYICI = null;

function uaEkstraHataYaz(sonuc, varsayilan){
  var el = document.getElementById("yeniUrunHata");
  el.textContent = "⚠️ " + (typeof sonuc === "string" ? sonuc : (sonuc && sonuc.message ? sonuc.message : varsayilan));
  el.hidden = false;
}
function uaEkstraSilDugmesiniSifirla(){
  if(UA_EKSTRA_SIL_ZAMANLAYICI){ clearTimeout(UA_EKSTRA_SIL_ZAMANLAYICI); UA_EKSTRA_SIL_ZAMANLAYICI = null; }
  var b = document.getElementById("btnEkstraSil");
  b.textContent = "🗑️ Sil";
  b.classList.remove("ek-sil-btn--onay");
}
function uaEkstraFormuKapat(){
  uaEkstraSilDugmesiniSifirla();
  UA_EKSTRA_DUZENLENEN = null;
  document.getElementById("yeniUrunOverlay").hidden = true;
}
// anahtar verilirse düzenleme (Sil düğmesi görünür), verilmezse yeni ürün.
function uaEkstraFormuAc(anahtar){
  if(!UA_YENI_IZIN_VAR) return;
  uaEkstraSilDugmesiniSifirla();
  var urun = anahtar ? ProductData.ekstraUrunBul(anahtar) : null;
  if(anahtar && !urun) return; // başka cihazda silinmiş olabilir
  UA_EKSTRA_DUZENLENEN = urun ? anahtar : null;
  document.getElementById("yeniUrunBaslik").textContent = urun ? "Ekstra Ürünü Düzenle" : "Ekstra Listeye Ürün Ekle";
  document.getElementById("yeniUrunBerta").value = urun ? urun.berta : "";
  document.getElementById("yeniUrunAbas").value = urun ? urun.abas : "";
  document.getElementById("yeniUrunAdi").value = urun ? urun.ad : "";
  document.getElementById("yeniUrunFiyat").value = urun ? urun.fiyat : "";
  document.getElementById("yeniUrunHata").hidden = true;
  document.getElementById("btnEkstraSil").hidden = !urun;
  document.getElementById("btnYeniUrunKaydet").textContent = urun ? "✓ Güncelle" : "✓ Ekstra Listeye Kaydet";
  document.getElementById("yeniUrunOverlay").hidden = false;
  document.getElementById("yeniUrunOverlay").scrollIntoView({behavior:"smooth", block:"start"});
}
function uaEkstraKaydetTiklandi(){
  var bilgi = {
    berta: document.getElementById("yeniUrunBerta").value,
    abas: document.getElementById("yeniUrunAbas").value,
    ad: document.getElementById("yeniUrunAdi").value,
    fiyat: document.getElementById("yeniUrunFiyat").value
  };
  document.getElementById("yeniUrunHata").hidden = true;
  var duzenleme = UA_EKSTRA_DUZENLENEN;
  var btn = document.getElementById("btnYeniUrunKaydet");
  var eskiMetin = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Kaydediliyor...";
  function bitti(basarili, sonuc){
    btn.disabled = false;
    btn.textContent = eskiMetin;
    if(!basarili){ uaEkstraHataYaz(sonuc, "Kaydedilemedi."); return; }
    uaEkstraFormuKapat();
    // Eklenen/güncellenen ürünü hemen göstermek için aramaya adını yaz.
    var arama = document.getElementById("searchInput");
    arama.value = sonuc && sonuc.ad ? sonuc.ad : bilgi.ad;
    uaSonuclariCiz();
  }
  if(duzenleme) ProductData.ekstraUrunGuncelle(duzenleme, bilgi, bitti);
  else ProductData.ekstraUrunEkle(bilgi, bitti);
}
// İlk dokunuş "Emin misin?" ister (4 sn içinde tekrar dokunulmazsa vazgeçilir);
// ikinci dokunuş siler. Tarayıcı confirm() penceresi kullanılmaz.
function uaEkstraSilTiklandi(){
  var b = document.getElementById("btnEkstraSil");
  if(!UA_EKSTRA_DUZENLENEN) return;
  if(!b.classList.contains("ek-sil-btn--onay")){
    b.textContent = "Emin misin? Evet, Sil";
    b.classList.add("ek-sil-btn--onay");
    UA_EKSTRA_SIL_ZAMANLAYICI = setTimeout(uaEkstraSilDugmesiniSifirla, 4000);
    return;
  }
  var anahtar = UA_EKSTRA_DUZENLENEN;
  b.disabled = true;
  ProductData.ekstraUrunSil(anahtar, function(basarili, sonuc){
    b.disabled = false;
    if(!basarili){ uaEkstraSilDugmesiniSifirla(); uaEkstraHataYaz(sonuc, "Silinemedi."); return; }
    uaEkstraFormuKapat();
    uaSonuclariCiz();
  });
}

document.addEventListener("DOMContentLoaded", function(){
  document.getElementById("searchInput").addEventListener("input", uaSonuclariCiz);
  if(typeof UrunGrup !== "undefined"){
    UrunGrup.kutuKur(document.getElementById("uaUrunGrup"));
    UrunGrup.degistiginde(function(){ uaSonuclariCiz(); });
    ProductData.katalogDegistiginde(function(){ UrunGrup.yenile(); });
  }
  document.getElementById("searchInput").addEventListener("focus", function(){ uaAramaSatiriDurumunuGuncelle(true); });
  document.getElementById("searchInput").addEventListener("blur", function(){ uaAramaSatiriDurumunuGuncelle(false); });

  document.getElementById("btnHitUrunler").onclick = function(){
    uaOzelListeyiAc("🔥 Hit Ürünler (en çok satılan)", uaHitUrunleriHesapla());
  };
  document.getElementById("btnOzelListeKapat").onclick = function(){
    document.getElementById("ozelListeBolumu").hidden = true;
    if(typeof sayfayiCiz === "function") sayfayiCiz();
  };
  document.getElementById("btnUrunGecmisKapat").onclick = function(){
    document.getElementById("urunGecmisBolumu").hidden = true;
    if(typeof sayfayiCiz === "function") sayfayiCiz();
  };

  // EKSTRA ÜRÜN LİSTESİ (04.11.2026, Abdullah onayı): ekle / düzenle / sil.
  // Hepsi ProductData.ekstra* işlevlerine gider — ANA ürün listesine yazan
  // hiçbir çağrı yok. Düzenleme/silme formu, aramadaki EKSTRA etiketinden açılır.
  document.getElementById("btnYeniUrunAc").onclick = function(){ uaEkstraFormuAc(null); };
  document.getElementById("btnYeniUrunVazgec").onclick = function(){ uaEkstraFormuKapat(); };
  document.getElementById("btnYeniUrunKaydet").onclick = uaEkstraKaydetTiklandi;
  document.getElementById("btnEkstraSil").onclick = uaEkstraSilTiklandi;

  window.addEventListener("istakipAuthHazir", uaIzinleriUygula);
  // Katalog indeksi (IndexedDB) arama yazıldıktan SONRA hazır olursa listeyi yenile.
  try{ if(typeof KatalogData !== "undefined") KatalogData.hazirOlunca(function(){ uaSonuclariCiz(); }); }catch(e){}
  uaIzinleriUygula();
  ProductData.katalogDegistiginde(uaSonuclariCiz);
  uaSonuclariCiz();

  // EKLENDİ (26.10.2026, Abdullah'ın isteğiyle): Hesapla popup'tan "✓ SEPETE
  // EKLE" ile sepete eklenince, arama kutusu + sonuç listesi burada HEMEN
  // sıfırlanır — eskiden arama metni/sonuç listesi ekrandan gitmiyordu,
  // kullanıcı her seferinde elle silmek zorunda kalıyordu. HesaplaPopup'ın
  // zaten var olan genel kancasını kullanıyoruz (bkz. hesapla-popup.js
  // onEklendi — calc.html da kendi kancasını AYRI AYRI bağlıyor, burada
  // birbirlerini ETKİLEMİYOR). Kutuyu boşaltıp odağı geri vermek, yeni
  // ürünü aramaya hemen devam edebilsin diye.
  if(typeof HesaplaPopup !== "undefined"){
    HesaplaPopup.onEklendi(function(yeniEklemeMiydi){
      // SADECE arama sonucundan YENİ bir ürün eklendiğinde sıfırlanır —
      // sepetteki mevcut bir satır düzenlenip güncellendiğinde (popup oraya
      // tıklanarak açıldıysa) arama kutusuna dokunulmaz, çünkü o akışta
      // zaten arama kutusuyla bir ilgisi yoktu.
      if(!yeniEklemeMiydi) return;
      var input = document.getElementById("searchInput");
      if(!input) return;
      input.value = "";
      uaSonuclariCiz();
      input.focus();
    });
  }

  // AÇILIR MENÜ KISAYOLU (26.10.2026, Abdullah onayı — mockup üzerinden):
  // Ana sayfa çekmece menüsündeki "Ürün" alt menüsünden "Hit Ürünler" /
  // "Yeni Ürün Ekle" ile buraya "?ac=hit" / "?ac=yeniurun" parametresiyle
  // gelinirse, ilgili panel sayfa açılır açılmaz otomatik açılır —
  // customer-render.js'teki "?ac=fatura/urun" deseniyle AYNI mantık
  // (bkz. menu-cekmece.js DRAWER_ALT_MENULERI.urun). uaIzinleriUygula()
  // ZATEN yukarıda çalıştığı için izinsiz/gizli düğmeye dokunulmuyor —
  // izni olmayan bir çalışan bu parametreyle paneli açamaz.
  try{
    var uaAcParam = new URLSearchParams(window.location.search).get("ac");
    if(uaAcParam === "hit"){
      var btnHit = document.getElementById("btnHitUrunler");
      if(btnHit && !btnHit.hidden) btnHit.click();
    } else if(uaAcParam === "yeniurun"){
      var btnYeni = document.getElementById("btnYeniUrunAc");
      if(btnYeni && !btnYeni.hidden) btnYeni.click();
    } else if(uaAcParam === "hesapla"){
      // EKLENDİ (27.10.2026, Abdullah onayı — mini arama özelliği): ana
      // sayfa çekmecesindeki mini arama panelinden "HESAP" ile buraya
      // "?ac=hesapla&kod=<berta-veya-abas>" ile gelinir. Katalog Firebase'den
      // ASENKRON geldiği için (ProductData.katalogDegistiginde deseniyle
      // AYNI — yukarıda zaten kullanılıyor) hazır olana kadar denenir,
      // bulununca MUTLAKA tek seferlik açılır (uaHesaplaYapildi bayrağı).
      var uaHesaplaKod = new URLSearchParams(window.location.search).get("kod");
      if(uaHesaplaKod){
        var uaHesaplaYapildi = false;
        var uaHesaplaDene = function(){
          try{
            if(uaHesaplaYapildi || typeof ProductData === "undefined" || typeof HesaplaPopup === "undefined") return;
            if(!uaIzinVarMi("sepetHesaplaAc")) return;
            var tumu = ProductData.ara("");
            if(!tumu.length) return;
            var kodKucuk = uaHesaplaKod.toLocaleLowerCase("tr-TR");
            var bulunan = null;
            for(var i=0;i<tumu.length;i++){
              var bilgi = ProductData.urunBilgisi(tumu[i].item);
              if((bilgi.berta||"").toLocaleLowerCase("tr-TR")===kodKucuk || (bilgi.abas||"").toLocaleLowerCase("tr-TR")===kodKucuk){
                bulunan = bilgi;
                break;
              }
            }
            if(bulunan){
              uaHesaplaYapildi = true;
              HesaplaPopup.ac({ad:bulunan.ad, berta:bulunan.berta, abas:bulunan.abas, fiyat:bulunan.fiyat}, null);
            }
          }catch(e){}
        };
        ProductData.katalogDegistiginde(uaHesaplaDene);
        uaHesaplaDene();
      }
    }
  }catch(e){}
});
