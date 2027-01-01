/*
  hareket-tablo.js — TKP.01.01.27-23:58.2010
  (önceki: TKP.01.01.27-23:58.2010)
  ============================================================
  GÜNCELLEME (30.11.2026, Abdullah onayı): sayısal hücre (ADET/LİSTE/İSK/NET/TOPLAM/PRİM)
  rakamları TEK YERDEN hizalanır — satır içi !important ile üstten 8px, üstten hizalı,
  rakam ekranda 13px, 360px'te 12px, PNG'de 16px (RAKAM_HUCRE_STIL / RAKAM_BOYUT_STIL). Ö.F hücresi de aynı rakam yapısında.
  Eski CSS yamalarına dokunulmadı; satır içi stil onları ezer. Geri alma: bu iki sabit +
  satirlarHtml içindeki style özniteliklerini kaldırmak yeterli.
  =================
  GÜNCELLEME (04.11.2026, 14:35, Abdullah onayı — mockup üzerinden): BEDELSİZ
  satır gösterimi. TOPLAM sütunu "NUMUNE" yerine "BEDELSİZ" (kırmızı); LİSTE,
  İSK ve NET hücreleri boş + sadece kırmızı çizgi; PRİM hücresi 🎁 simgesiz,
  "BDLSİZ" yerine tam "BEDELSİZ" (kırmızı, ~%50 büyük). Stiller belge-style.css
  (.belge-bdl-*). Tablo tek yerden çizildiği için Sepet/Belge Önizleme/Gönder/
  Cari Kart hepsinde aynı anda geçerli.
  GÜNCELLEME (02.11.2026, 10:22, Abdullah onayı — mockup üzerinden):
  GENEL TOPLAM kutusu tek ortak fonksiyona (genelToplamHtml) toplandı ve
  PRİM artık HER YERDE (primGizli olmayan tüm çağıranlar: Sepet, Cari Kart,
  Açık Belge Kontrolü, Belge Önizleme) kutunun İÇİNDE. "primSatirIci" bayrağı
  artık gerekmiyor (verilse de etkisi yok); ayrı yeşil PRİM şeridi kalktı.
  primGizli:true çağıranlarda (Gönder önizlemesi/giden görsel) PRİM yine hiç yok.
  GÜNCELLEME (01.11.2026, Abdullah onayı — mockup üzerinden): yeni opsiyonel
  "opts.primSatirIci" bayrağı — SADECE cart-render.js'in Sepet ekranı
  (HESAPLANDI grubu) geçiyor. true ise PRİM, "Bu işlem kuru" ile AYNI
  satırda (GENEL TOPLAM kutusunun İÇİNDE, en solda) çerçeveli-yeşil bir
  kutu olarak gösterilir, ayrı yeşil şerit YOK. Bayrak geçilmezse (bu
  dosyanın TÜM diğer çağıranları — Belge Önizleme, Gönder, Cari Kart,
  Müşteri Ekle) eski davranış BİREBİR aynı kalır.
  Programdaki TÜM ürün listesi tabloları (Sepet'in Hesaplanacak/Hesaplandı
  grupları, Gönder ekranının hareket tablosu, Formu Görüntüle önizlemesi)
  aynı belge-tablosu tasarımını (belge-style.css -> .belge-urun-tablo)
  kullanır. Bu dosya o tabloyu üretmek için tek, paylaşılan fonksiyonu
  sağlar — böylece tasarım her yerde birebir aynı kalır.
*/

var HareketTablo = (function(){

  function htmlEsc(s){
    return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }
  function fmt(n){
    return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  }

  // ONAYLI İŞLEM TABLOSU — tek satır işlem etiketi + tarih + saat.
  // Tarih kaydı varsa onu kullanır; taslak ekranlarda cihazın yerel saatini gösterir.
  function islemHareketHtml(tip, tarihDegeri){
    var izinli = {siparis:"SİPARİŞ", teklif:"FİYAT TEKLİFİ", proforma:"P.FATURA", numune:"NUMUNE"};
    tip = izinli[tip] ? tip : "siparis";
    var d = null;
    if(tarihDegeri instanceof Date) d = tarihDegeri;
    else if(typeof tarihDegeri === "number" && isFinite(tarihDegeri)) d = new Date(tarihDegeri);
    else if(tarihDegeri){
      var ham = String(tarihDegeri).trim();
      var iso = new Date(ham);
      if(!isNaN(iso.getTime())) d = iso;
      if(!d){
        var m = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(ham);
        if(m){ var yil = Number(m[3]); if(yil < 100) yil += 2000; d = new Date(yil, Number(m[2])-1, Number(m[1]), Number(m[4]||0), Number(m[5]||0)); }
      }
      if(!d){
        var ay = {Oca:0,Şub:1,Mar:2,Nis:3,May:4,Haz:5,Tem:6,Ağu:7,Eyl:8,Eki:9,Kas:10,Ara:11};
        var tr = /^(\d{1,2})\s+(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(ham);
        if(tr) d = new Date(Number(tr[3]), ay[tr[2]], Number(tr[1]), Number(tr[4]||0), Number(tr[5]||0));
      }
    }
    if(!d || isNaN(d.getTime())) d = new Date();
    function iki(n){ return String(n).padStart(2,"0"); }
    var tarih = iki(d.getDate()) + "." + iki(d.getMonth()+1) + "." + String(d.getFullYear()).slice(-2);
    var saat = iki(d.getHours()) + ":" + iki(d.getMinutes());
    // İşlem etiketi yanında ikon kullanılmaz; yalnızca tarih ve saat ikonları korunur.
    return "<div class='islem-hareket-paneli tip-" + tip + "' aria-label='İşlem türü, tarih ve saat'>"
      + "<span class='islem-hareket-etiket'><b>" + izinli[tip] + "</b></span>"
      + "<span class='islem-hareket-ayrac' aria-hidden='true'></span>"
      + "<span class='islem-hareket-tarih'><svg viewBox='0 0 24 24' aria-hidden='true'><rect x='3' y='5' width='18' height='16' rx='2'/><path d='M16 3v4M8 3v4M3 10h18'/></svg><b>" + tarih + "</b></span>"
      + "<span class='islem-hareket-saat'><svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/></svg><b>" + saat + "</b></span>"
      + "</div>";
  }

  // SAYISAL HÜCRE ÖLÇÜSÜ (30.11.2026, Abdullah onayı): rakam boyutu ve hücre içi üst boşluk
  // TEK YERDEN, satır içi !important ile verilir; sayfa CSS'lerindeki id'li (send/belge/cart)
  // kurallar bunu ezemez. Rakam boyutu --rakam-boyut değişkeninden (ekran 13px, ≤380px 12px, PNG 16px;
  // belge-sayisal-hucre-ortak.css), hücre üst çizgisinden 8px, üstten hizalı.
  var RAKAM_BOYUT_STIL = "font-size:var(--rakam-boyut,13px)!important;";
  var RAKAM_HUCRE_STIL = "vertical-align:top!important;padding-top:7.2px!important;";
  // BEDELSİZ hücreleri (kırmızı çizgiler + "BEDELSİZ" yazısı) hücrenin dikey ortasında durur (03.12.2026, Abdullah onayı).
  var BDL_ORTA_STIL = "vertical-align:middle!important;padding-top:0!important;padding-bottom:0!important;";

  // Yeni ortak İSK/NET hücre mimarisi: sayı, ince kısa çizgi ve etiket doğal akışta.
  // VURGU (03.12.2026, Abdullah'ın isteğiyle): İSK ve NET rakamları diğer sütunlardan %20 büyük;
  // sadece rakam büyür (altındaki % / EURO / ≈ TL etiketleri aynı kalır). Binlik ayraçlı (1.000+) büyük sayılar sütuna sığsın diye büyütülmez. Tüm tablolarda tek yerden.
  var RAKAM_VURGU_STIL = "font-size:calc(var(--rakam-boyut,13px)*1.2)!important;";
  // RAKAM BOYU (23.12.2026, Abdullah onayı — %10/%20/%30 karşılaştırmasından): ürün tablolarındaki
  // ADET/LİSTE/İSK/NET/TOPLAM/PRİM rakamları DİKEY yönde %15 uzun (genişlik aynı → sütunlara sığar).
  // Satır içi olduğu için Sepet, Belge Önizleme, Cari Kart ve Mail/WhatsApp PNG'si (html2canvas) hepsinde aynı.
  var RAKAM_DIKEY_STIL = "display:inline-block!important;transform:scaleY(1.15);transform-origin:center top;";
  function birimHucresiHtml(sayiStr, birim, tlHtml, vurgu){
    var buyukMu = String(sayiStr).indexOf(".") > -1;
    var degerHtml = "<span class='belge-birim-deger belge-para-sayi" + (buyukMu ? " belge-para-sayi--buyuk" : "") + (vurgu && !buyukMu ? " belge-birim-deger--vurgu" : "") + "' style='" + (vurgu && !buyukMu ? RAKAM_VURGU_STIL : RAKAM_BOYUT_STIL) + RAKAM_DIKEY_STIL + "'>" + sayiStr + "</span>";
    // Birimsiz ADET: boş etiket ve dekoratif çizgi üretme; sayı aynı ortak değer sınıfında kalır.
    if(!birim){
      return "<span class='belge-birim-hucresi belge-birim-hucresi--birimsiz'>" + degerHtml + (tlHtml || "") + "</span>";
    }
    return "<span class='belge-birim-hucresi'>"
      + degerHtml
      + "<span class='belge-birim-cizgi' aria-hidden='true'></span>"
      + "<span class='belge-birim-etiket'>" + birim + "</span>"
      + (tlHtml || "") + "</span>";
  }

  // urunler: [{ad, berta, abas, listeFiyat, dipFiyat, iskonto, adet}]
  // hesapla(u): CartData.hesapla ile aynı imzada fonksiyon — {iskontoluFiyat, toplamEuro, mudurPrim}
  // zeminSinifi: "hareket-satir--sari" | "hareket-satir--yesil" | ""
  // basit: true ise WhatsApp'a özel sade satır (SIRA/ÜRÜN/ADET/NET/TOPLAM) üretir —
  // müşteriye internal bilgi olan LİSTE/İSK/PRİM sütunları hiç gönderilmez.
  // NET TL SATIRI (01.10.2026, Abdullah'ın isteğiyle) — NET hücresinin
  // altında, günün kuruyla hesaplanmış TL karşılığı, küçük gri yazı.
  // SADECE EKRAN İÇİN: "Sadece Tablo" kopyalanıp ofise/mail'e giderken bu
  // satır gizlenir (bkz. send-render.js tabloSadeceKopyala, ".net-tl-gizle"
  // sınıfı) — kopyalanan/gönderilen tabloda yalnızca EURO kalır.
  function netTlHtml(netEuro, kur){
    if(!kur) return "";
    return "<span class='belge-net-tl'>≈ " + Math.round(netEuro*kur).toLocaleString("tr-TR") + (" " + PB_YY() + "</span>");
  }

  // BAKİYE NOTU (07.10.2026 → 21.10.2026 güncellemesi, Abdullah'ın isteğiyle)
  // — ürün satırının altına DEĞİL, TÜM tablonun altına, tek ve tek seferlik
  // bir not: siparişte bekleyen/bakiyede ürün varsa gösterilir. "Tamamen
  // bekleyen" (elde hiç yok, adet=0) ile "kısmi bakiye" (adet>0) SAYICA
  // ayrı ayrı bildirilir — hangi ürün/kaç adet olduğu burada YAZILMAZ (o
  // bilgi zaten "Düzenle" ekranında/kayıtta duruyor), bu sadece "dikkat,
  // bu siparişte bekleyen var" uyarısıdır. Bu fonksiyon send-render.js
  // (WhatsApp/e-posta) tarafından da kullanıldığı için metin MÜŞTERİYE
  // UYGUN kalmalı — iç kısa kod/ürün adı/adet detayı asla eklenmez.
  function bakiyeNotuHtml(urunler){
    var tamamenYok = 0, kismiBakiye = 0;
    (urunler||[]).forEach(function(u){
      if(!((u.bakiyeAdet||0) > 0)) return;
      if((u.adet||0) > 0) kismiBakiye++; else tamamenYok++;
    });
    if(!tamamenYok && !kismiBakiye) return "";
    var parcalar = [];
    if(tamamenYok) parcalar.push("🚫 " + tamamenYok + " ürün tamamen bekliyor");
    if(kismiBakiye) parcalar.push("📦 " + kismiBakiye + " üründe bakiye var");
    return "<div class='belge-siparis-bakiye-not'>" + parcalar.join(" · ") + "</div>";
  }

  function satirlarHtml(urunler, hesapla, zeminSinifi, basit, primGizli, kur, weiconLink){
    return (urunler||[]).map(function(u, i){
      var h = hesapla(u);
      var toplamVarMi = h && h.toplamEuro != null;
      // NUMUNE/BEDELSİZ GÖSTERİMİ (28.09.2026, Abdullah'ın isteğiyle): bedelsiz
      // (numune) işaretli ürünlerde TOPLAM sütunu "0,00 EURO" yerine "NUMUNE"
      // yazar. İskonto %100 girilmişse İSK sütununda "%100" yerine sadece "-".
      var iskYuz100 = (u.iskonto||0) === 100;
      var bedelsizMi = !!toplamVarMi && u.ozelEtiket === "bedelsiz";
      var bdlYazi = "<span class='belge-bdl-yazi'>BEDELSİZ</span>";
      // Bedelsizde LİSTE/İSK/NET hücreleri boş; sadece kırmızı çizgi (gerçek
      // eleman — ::after değil — çünkü Gönder'deki html2canvas görseli de çizsin).
      var bdlCizgiTd = "<td class='belge-td-bdl-iptal belge-bdl-beyaz-hucre' style='background:#fff!important;background-color:#fff!important;color:#fff!important;" + BDL_ORTA_STIL + "'><span class='belge-bdl-cizgi' style='display:block;width:100%;height:2px;background:#d62828!important;margin:0;padding:0;'></span></td>";
      var toplamHucreIcerik = !toplamVarMi ? "-" : (bedelsizMi ? bdlYazi : birimHucresiHtml(fmt(h.toplamEuro),(PB_FY())));
      var netTl = toplamVarMi ? netTlHtml(h.iskontoluFiyat, kur) : "";
      // DÜZELTME (15.10.2026, Abdullah onayı): harf (B/A) ile kod arasındaki
      // boşluk kaldırıldı — "B11550400 - A1000912233" gibi bitişik.
      var urunAdiHtml = weiconLink
        ? "<a class='belge-td-urun-ad' href='" + htmlEsc((typeof FirmaAyar!=='undefined'?FirmaAyar.webAra(u.abas || u.berta || u.ad || ""):'https://www.weicon.com.tr/search?search='+encodeURIComponent(u.abas || u.berta || u.ad || ""))) + "' target='_blank' rel='noopener noreferrer' title='" + htmlEsc((typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON')) + " ürün sayfasını aç' style='color:inherit;text-decoration:none;cursor:pointer;'>" + htmlEsc(u.ad) + "</a>"
        : "<div class='belge-td-urun-ad'>" + htmlEsc(u.ad) + "</div>";
      // TASARIM 4 (11.12.2026, Abdullah onayı): kutucuk etiketlerinde küçük simge. Satır içi SVG ve sabit renk —
      // Mail/WhatsApp PNG'si (html2canvas) CSS sözde öğe görsellerini ve currentColor'ı çizemiyor.
      var BK_IK = {
        adet: "<path d='M12 2 3 7v10l9 5 9-5V7z'/><path d='M3 7l9 5 9-5M12 12v10'/>",
        liste: "<ellipse cx='12' cy='6' rx='7' ry='3'/><path d='M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4M5 14v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4'/>",
        isk: "<path d='M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z'/><circle cx='7.5' cy='7.5' r='1.5'/>",
        net: "<path d='M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h10'/>",
        toplam: "<rect x='4' y='2' width='16' height='20' rx='2'/><path d='M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8'/>"
      };
      function bkIk(ad, renk){
        return "<svg class='bk-ik' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='" + renk + "' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" + BK_IK[ad] + "</svg>";
      }
      var urunHucre = "<td class='belge-td-urun'><div class='bk-ust'><span class='bk-sira' style='display:none'>" + (i+1) + "</span><div class='bk-metin'><div class='belge-td-urun-kod' style='text-align:center;'><span class='kod-blok kod-blok--b'><span class='kod-harf'>B</span>" + htmlEsc(u.berta||"-") + "</span><span class='kod-ayrac' aria-hidden='true'></span><span class='kod-blok kod-blok--a'><span class='kod-harf'>A</span>" + htmlEsc(u.abas||"-") + "</span>" + "</div>"
        // 11.12.2026 (Abdullah onayı): kart görünümünde [sıra no] [ürün adı / altında BERTA·ABAS] — ad ve kodlar aynı
        // soldan hizada, sıra no iki satırın başında dikeyde tam ortada, grup kartta ortalı (belge-urun-kart.css .bk-ust).
        // Kart stili yoksa (ör. düz tablo kopyası) bk-sira satır içi display:none ile gizli — numara td.belge-td-sira'da var.
        + urunAdiHtml + "</div></div></td>";
      // 06.12.2026 (Abdullah isteği): WhatsApp görseli de "B" kart tasarımında (belge-urun-kart.css) — müşteriye giden
      // olduğu için yalnız ADET | NET € (≈ TL) | TOPLAM €; LİSTE/İSK/PRİM yine hiç üretilmez.
      if(basit){
        var etB = function(t, ik){ return "<span class='bk-et'>" + (ik || "") + t + "</span>"; };
        var bdlB = "<td class='belge-td-net belge-td-bdl-iptal belge-bdl-beyaz-hucre'>" + etB(("NET " + PB_FS()), bkIk("net", "#5b6b7e")) + "<span class='belge-bdl-cizgi' style='display:block;height:2px;background:#d62828;margin:5.4px 4px 0;'></span></td>";
        return "<tr class='" + (zeminSinifi||"") + "'>"
          + "<td class='belge-td-sira'>" + (i+1) + "</td>"
          + urunHucre
          + "<td class='belge-rakam-hucre belge-td-adet'>" + etB("ADET", bkIk("adet", "#14243a")) + "<span class='belge-mail-rakam-stack'>" + birimHucresiHtml((u.adet!=null ? u.adet : "-"), "") + "</span></td>"
          + (bedelsizMi ? bdlB : "<td class='belge-rakam-hucre belge-td-net'>" + etB(("NET " + PB_FS()), bkIk("net", "#ffffff")) + "<span class='belge-mail-rakam-stack'>" + (toplamVarMi ? "<span class='rozet-net'>"+birimHucresiHtml(fmt(h.iskontoluFiyat),(PB_FY()),netTl,true)+"</span>" : "-") + "</span></td>")
          + "<td class='belge-td-toplam belge-rakam-hucre'>" + etB(("TOPLAM " + PB_FS()), bkIk("toplam", "#14243a")) + "<span class='belge-mail-rakam-stack'>" + toplamHucreIcerik + "</span></td>"
          + "</tr>";
      }
      var primHucre;
      if(!toplamVarMi){ primHucre = "-"; }
      // DEĞİŞİKLİK (14.10.2026, Abdullah'ın isteğiyle): dar PRİM sütununda
      // "Bedelsiz" iki satıra bölünüyordu ("Bedelsi"/"z") — kısa koda
      // ("BDLSİZ") çevrildi; bu da tek başına sığmadığı için nowrap +
      // küçük font (.belge-td-prim-bedelsiz) ile sarmalandı.
      else if(u.ozelEtiket === "bedelsiz"){ primHucre = bdlYazi; }
      else if(u.iskonto>60){ primHucre = "<span class='belge-td-prim-tek belge-mail-rakam-stack'><span class='belge-birim-deger' style='" + RAKAM_BOYUT_STIL + "'>Ö.F</span></span>"; }
      else { primHucre = "<span class='belge-td-prim-tek belge-mail-rakam-stack'>" + birimHucresiHtml(Math.round(h.mudurPrimTL).toLocaleString("tr-TR"),"TL") + "</span>"; }
      // 06.12.2026 (Abdullah onayı — taslak "B"): her ürün iki satırlı kart. DOM aynı <tr>/<td> kalır (Sepet'te satıra dokunma /
      // kaydırıp silme, PNG ve "Sadece Tablo" kopyası buna bağlı); görünüm belge-urun-kart.css'te. Hücrelerin sınıfı ve
      // küçük etiketi (.bk-et) burada; satır içi !important stil YOK (yoksa kart stili ezilemez).
      function et(t, ik){ return "<span class='bk-et'>" + (ik || "") + t + "</span>"; }
      function bdlTd(sinif, t, ik){
        return "<td class='" + sinif + " belge-td-bdl-iptal belge-bdl-beyaz-hucre'>" + et(t, ik ? bkIk(ik, "#5b6b7e") : "") + "<span class='belge-bdl-cizgi' style='display:block;height:2px;background:#d62828;margin:5.4px 4px 0;'></span></td>";
      }
      return "<tr class='" + (zeminSinifi||"") + "'>"
        + "<td class='belge-td-sira'>" + (i+1) + "</td>"
        + urunHucre
        + "<td class='belge-rakam-hucre belge-td-adet'>" + et("ADET", bkIk("adet", "#14243a")) + "<span class='belge-mail-rakam-stack'>" + birimHucresiHtml((u.adet!=null ? u.adet : "-"), "") + "</span></td>"
        + (bedelsizMi ? bdlTd("belge-td-liste", ("LİSTE " + PB_FS()), "liste") + bdlTd("belge-td-isk", "İSK", "isk") + bdlTd("belge-td-net", ("NET " + PB_FS()), "net") : (
            "<td class='belge-rakam-hucre belge-td-liste'>" + et(("LİSTE " + PB_FS()), bkIk("liste", "#14243a")) + "<span class='belge-mail-rakam-stack'>" + (u.listeFiyat!=null ? birimHucresiHtml(fmt(u.listeFiyat),(PB_FY())) : "-") + "</span></td>"
          + "<td class='belge-rakam-hucre belge-td-isk'>" + et("İSK", bkIk("isk", "#ffffff")) + "<span class='belge-mail-rakam-stack'>" + (iskYuz100 ? "-" : (u.iskonto!=null ? "<span class='belge-isk-metin'>"+birimHucresiHtml(u.iskonto,"%","",true)+"</span>" : "-")) + "</span></td>"
          + "<td class='belge-rakam-hucre belge-td-net'>" + et(("NET " + PB_FS()), bkIk("net", "#ffffff")) + "<span class='belge-mail-rakam-stack'>" + (toplamVarMi ? "<span class='rozet-net'>"+birimHucresiHtml(fmt(h.iskontoluFiyat),(PB_FY()),netTl,true)+"</span>" : "-") + "</span></td>"))
        + "<td class='belge-td-toplam belge-rakam-hucre'>" + et(("TOPLAM " + PB_FS()), bkIk("toplam", "#14243a")) + "<span class='belge-mail-rakam-stack'>" + toplamHucreIcerik + "</span></td>"
        + (primGizli ? "" : "<td class='belge-td-prim'>" + et("PRİM ₺") + primHucre + "</td>")
        + "</tr>";
    }).join("");
  }

  // TEK ÜRÜN TABLOSU (19.10.2026, Abdullah onayı — "cari kart ve ürün bilgi
  // tablosu tek tasarım, tek yerden kontrol edilsin, onlarca farklı tasarım
  // istemiyorum" isteği): <table class='belge-urun-tablo'> (thead+tbody)
  // üretimi eskiden grupHtml() İÇİNE gömülüydü, belge-render.js (Belge
  // Önizleme) VE send-render.js'in belgeGorselHtmlOlustur'u (Mail/WhatsApp'a
  // giden görsel) ise KENDİ ayrı/elle senkronize kopyalarını üretiyordu —
  // bu yüzden 15.10.2026'da "B"/"A" ürün kodu arasındaki boşluk Sepet/
  // Gönder'den kaldırılmıştı ama Belge Önizleme'nin kopyasına hiç
  // yansımamıştı (gerçek, canlı hata). Artık TEK kaynak burada — grupHtml
  // VE her iki dosya da bunu çağırıyor. GENEL TOPLAM/PRİM kutularının
  // kendi stilleri (sayfaya göre meşru şekilde farklı, bkz. belge-style.css
  // .belge-gt-kutu vs .belge-genel-toplam-serit / .belge-prim-serit vs
  // .belge-prim-toplam-serit) buna DAHİL DEĞİL — sadece bu adı geçen tablo.
  function urunTablosuHtml(urunler, hesapla, zeminSinifi, basit, primGizli, kur, ekSinif, weiconLink){
    // Abdullah'ın onayladığı 2042 px referans ölçülerinin yüzde oranları:
    // 8 sütun: SR 3.57, Ürün 29.53, Adet 9.26, Liste 10.48,
    // İSK 9.94, NET 12.83, Toplam 13.22, Prim 11.17.
    // PRİM gizli müşteriye giden PNG'de kalan 7 sütun yeniden ölçeklenir.
    var colgroup = "";
    var basHucreler = "";
    if(basit){
      colgroup = "<colgroup><col style='width:46%;'><col style='width:12%;'><col style='width:19%;'><col style='width:23%;'></colgroup>";
      basHucreler = "<th style='width:46%;'>ÜRÜN BİLGİSİ</th><th style='width:12%;'>ADET</th><th style='width:19%;'>NET<span class='belge-net-alt'>BİRİM FİYAT</span></th><th style='width:23%;'>TOPLAM</th>";
    } else if(primGizli){
      // 8 sütunlu referans ölçüsünden PRİM sütunu çıkarılarak kalan oranlar normalize edildi.
      colgroup = "<colgroup><col style='width:4.02%;'><col style='width:31.28%;'><col style='width:10.42%;'><col style='width:11.79%;'><col style='width:11.19%;'><col style='width:16.4%;'><col style='width:14.88%;'></colgroup>";
      basHucreler = "<th style='width:4.02%;'></th><th style='width:31.28%;'>ÜRÜN BİLGİSİ</th><th style='width:10.42%;'>ADET</th><th style='width:11.79%;'>LİSTE</th><th style='width:11.19%;'>İSK</th><th style='width:16.4%;'>NET<span class='belge-net-alt'>BİRİM FİYAT</span></th><th style='width:14.88%;'>TOPLAM</th>";
    } else {
      colgroup = "<colgroup><col style='width:3.57%;'><col style='width:27.06%;'><col style='width:9.26%;'><col style='width:10.48%;'><col style='width:9.94%;'><col style='width:15.3%;'><col style='width:13.22%;'><col style='width:11.17%;'></colgroup>";
      basHucreler = "<th style='width:3.57%;'>SR</th><th style='width:27.06%;'>ÜRÜN BİLGİSİ</th><th style='width:9.26%;'>ADET</th><th style='width:10.48%;'>LİSTE</th><th style='width:9.94%;'>İSK</th><th style='width:15.3%;'>NET<span class='belge-net-alt'>BİRİM FİYAT</span></th><th style='width:13.22%;'>TOPLAM</th><th style='width:11.17%;'>PRİM</th>";
    }
    return "<div class='data-table-container'><table class='belge-urun-tablo" + (basit ? " belge-urun-tablo--basit" : "") + (ekSinif ? " " + ekSinif : "") + "'>"
      + colgroup
      + "<thead><tr>" + basHucreler + "</tr></thead>"
      + "<tbody>" + satirlarHtml(urunler, hesapla, zeminSinifi, basit, primGizli, kur, weiconLink) + "</tbody></table></div>";
  }

  // ORTAK GENEL TOPLAM KUTUSU (02.11.2026, Abdullah onayı — mockup üzerinden):
  // Programdaki TÜM "GENEL TOPLAM" kutuları (Sepet, Belge Önizleme, Cari Kart,
  // Açık Belge Kontrolü, Gönder önizlemesi) bu TEK fonksiyondan çıkar —
  // tasarımı değiştirmek için sadece burası (HTML) ve belge-style.css
  // (.belge-gt-* sınıfları, sayfaya özel EZME YOK) değişir, her yerde aynı
  // anda değişir. (Eskiden aynı kutu hareket-tablo.js, belge-render.js ve
  // send-render.js'te ayrı ayrı elle yazılıydı, prim stili de sadece Sepet'e
  // kilitliydi.)
  // o: { genelToplam (EURO), kur (varsa "Bu işlem kuru" + ≈TL gösterilir),
  //      kurManuelMi, kurTiklanabilir,
  //      primTl: sayı → PRİM kutunun İÇİNDE, en solda gösterilir;
  //              null/undefined → PRİM hiç gösterilmez (müşteriye giden görseller),
  //      primMetni: (opsiyonel) PRİM değeri yerine yazılacak metin (örn. "Prim yok") }
  // NOT: Bu fonksiyon SADECE görünüm üretir — kullanıcı/sayfa yetkileri
  // (auth.js) ile ilgisi YOK. Müşteriye giden görsellerde PRİM'in
  // çıkmaması, çağıranın primTl'yi vermemesiyle (primGizli) sağlanır.
  function genelToplamHtml(o){
    var primVar = (o.primTl != null) || !!o.primMetni;
    var kurPanelVar = !!o.kur && !o.kurPanelGizli;
    var kurIcSinifi = "belge-gt-kur-ic" + (o.kurManuelMi ? " belge-gt-kur-ic--manuel" : "") + (o.kurTiklanabilir ? " belge-gt-kur-ic--tiklanabilir" : "");
    var kurEtiketMetni = "<span class='belge-gt-kur-etiket'>" + (o.kurManuelMi ? "✏️ Bu işlem kuru" : "Bu işlem kuru") + "</span><br><span class='belge-gt-kur-deger'>" + fmt(o.kur) + (" " + PB_FY() + "</span>");
    var primDeger = o.primMetni ? o.primMetni : (Math.round(o.primTl||0).toLocaleString("tr-TR") + " TL");
    return "<div class='belge-gt-kutu'>"
      + "<div class='belge-gt-satir" + (primVar ? " belge-gt-satir--uclu" : "") + ((o.kur || o.sadeceEuro) ? " belge-gt-satir--yeni" : "") + "'>"
      + (primVar ? "<span class='belge-gt-prim-ic'><span class='belge-gt-prim-etiket'>PRİM</span><br><span class='belge-gt-prim-deger'>" + primDeger + "</span></span>" : "")
      + (kurPanelVar ? "<span class='" + kurIcSinifi + "'>" + kurEtiketMetni + "</span>" : "")
      // GENEL TOPLAM (11.11.2026, Abdullah onayı — mockup 4. tur): kur varsa etiket + 3 satır alt alta sağda:
      // 1) EURO toplam (en büyük) 2) ≈ TL toplam 3) KDV DAHİL <tutar> TL (hepsi beyaz). Etiket rakamların soluna,
      // dikeyde ortalı, aralarında 5 mm. Kur YOKSA (müşteriye giden görsel) eski düzen aynen korunur.
      // 23.12.2026 (Abdullah): o.sadeceEuro → aynı sağa yaslı büyük düzen, ama ≈ TL ve KDV DAHİL satırları YOK
      // (ofise giden Mail PNG'si; kur/TL bilgisi yalnız programın kendi ekranlarında).
      + ((o.kur || o.sadeceEuro)
        ? "<span class='belge-gt-grup2'>"
          + "<span class='belge-gt-etiket2'>GENEL TOPLAM</span>"
          + "<span class='belge-gt-yigin2'>"
          +   "<b class='belge-gt-euro2'>" + fmt(o.genelToplam) + (" " + PB_FY() + "</b>")
          +   (o.kur ? "<span class='belge-gt-tl2'>≈ " + Math.round(o.genelToplam*o.kur).toLocaleString("tr-TR") + (" " + PB_YY() + "</span>")
          +   "<span class='belge-gt-kdv2'><small>KDV DAHİL</small> <b>" + Math.round(o.genelToplam*o.kur*1.2).toLocaleString("tr-TR") + (" " + PB_YY() + "</b></span>")
              // sadeceEuro: TL/KDV satırları yer tutucu olarak GÖRÜNMEZ kalır — kutu yüksekliği ve
              // GENEL TOPLAM etiketi/tutarının yeri eskisiyle birebir aynı (23.12.2026, Abdullah).
              : "<span class='belge-gt-tl2' style='visibility:hidden' aria-hidden='true'>≈ 0 TL</span>"
              + "<span class='belge-gt-kdv2' style='visibility:hidden' aria-hidden='true'><small>KDV DAHİL</small> <b>0 TL</b></span>")
          + "</span>"
          + "</span>"
        : "<span class='belge-gt-etiket-deger-grup'>"
          + "<span class='belge-gt-etiket'>GENEL TOPLAM</span>"
          + "<span class='belge-gt-deger'>" + fmt(o.genelToplam) + (" " + PB_FY() + "</span>")
          + "</span>")
      + "</div>"
      + "</div>";
  }

  // Tek bir grup (örn. sadece HESAPLANDI) için etiket + tablo + (istenirse) genel toplam.
  // opts.kanal === "whatsapp" ise sade tablo (SIRA/ÜRÜN BİLGİSİ/ADET/NET/TOPLAM) üretir.
  // opts.primGizli === true ise PRİM sütunu HİÇ gösterilmez — bu, mail/WhatsApp
  // ÖNİZLEMESİ için ZORUNLU: Müdür Primi kesinlikle müşteriye/karşı tarafa
  // gidecek görsele/önizlemeye karışmaz, sadece Abdullah'ın kendi ekranlarında
  // (Sepet, İşlem Geçmişi) görünür.
  function grupHtml(opts){
    // 01.01.2027 (Abdullah onayı): WhatsApp da tam kart tasarımında (ADET·LİSTE·İSK·NET·TOPLAM); PRİM müşteriye hiç gitmez.
    var basit = false;
    var primGizli = !!opts.primGizli || opts.kanal === "whatsapp";
    // Madde 5 (22.09.2026): HESAPLANACAK grubunun soluk/kirli sarısı
    // (eskiden #fff9e6 şerit / #faeeda satır) yerine daha canlı, doygun
    // bir sarı — hem başlık şeridi hem satır zemini aynı ton.
    // ÖZEL RENK (27.09.2026, standart cari kart tasarımıyla renk uyumu):
    // opts.etiketBgOzel/etiketRenkOzel verilirse sarı/yeşil zemin mantığı
    // ezilir — SADECE send-render.js'in Gönder ekranı önizlemesi kullanır,
    // cart-render.js'in HESAPLANACAK/HESAPLANDI şeridi ETKİLENMEZ.
    // TURUNCU ZEMİN (01.10.2026, Abdullah'ın isteğiyle) — Hesaplanacak grubu
    // etiket şeridi eski soluk sarıdan canlı turuncuya çevrildi.
    var etiketRenk = opts.etiketRenkOzel || "#ffffff";
    var etiketBg = opts.etiketBgOzel || (opts.zeminSinifi === "hareket-satir--sari" ? "#ff8a3d" : "#3bb273");
    // TÜRE ÖZEL ROZET RENGİ (12.10.2026, Abdullah onayı — Belge Önizleme'deki
    // "bir tabloda bir işlem için sadece bir renk" kuralı Sepet/Gönder'e de
    // taşınıyor): opts.tip verilirse rozete "tip-<tip>" sınıfı eklenir,
    // gerçek renk cart-tablo-style-v2.css (SADECE .cart-sayfa altında) ile
    // geliyor — opts.tip verilmezse eski davranış (sabit renk) AYNEN kalır.
    var etiketRozetHtml = opts.etiketRozet ? ("<span class='hareket-grup-etiket-rozet" + (opts.etiketRozetSinifi ? " hareket-grup-etiket-rozet--" + opts.etiketRozetSinifi : (opts.etiketRozet==="WEICON" ? " hareket-grup-etiket-rozet--weicon" : "")) + (opts.tip ? " tip-" + opts.tip : "") + "'>" + opts.etiketRozet + "</span>") : "";
    // ETİKET ORTADA + ROZET KENARDA (02.10.2026, Abdullah'ın isteğiyle): eskiden
    // etiketOrtali:true verildiğinde rozet VARSA ikisi birlikte tek blok olarak
    // ortalanıyordu. Artık rozet de verilmişse (SADECE bu durumda — cart-render.js'in
    // HESAPLANDI grubu) etiket metni satırın TAM ortasında, rozet sağ kenarda sabit
    // duruyor (bkz. belge-style.css .hareket-grup-etiket--ortali-kenar). Rozetsiz
    // etiketOrtali kullanımları (Gönder ekranı önizlemesi vb.) HİÇ DEĞİŞMEDİ.
    var ortaliVeRozetli = !!(opts.etiketOrtali && opts.etiketRozet);
    var etiketSinifi = "hareket-grup-etiket" + (ortaliVeRozetli ? " hareket-grup-etiket--ortali-kenar" : (opts.etiketOrtali ? " hareket-grup-etiket--ortali" : ""));
    var etiketMetinHtml = "<span" + (ortaliVeRozetli ? " class='hareket-grup-etiket-metin'" : "") + ">" + opts.etiket + "</span>";
    // KOD/TARİH ŞERİDİ (15.10.2026, Abdullah onayı) — opts.kodMetni verilirse
    // (şimdilik SADECE cart-render.js'in HESAPLANDI grubu), Belge Önizleme'de
    // zaten kullanılan AYNI şerit (.belge-belge-baslik-serit--mavi) grubun en
    // üstüne eklenir. Yazı rengi opts.tip'e göre (cart-tablo-style-v2.css'te
    // SADECE .cart-sayfa altında tanımlı, belge-onizleme-style-v2.css'teki
    // palet ile birebir). Sepet'te henüz gerçek bir belge kaydı/SP kodu
    // olmadığından (kaydet() ancak Gönder'de çağrılıyor) metin "(taslak)"
    // ibaresiyle geliyor — cart-render.js bunu kendisi üretip geçiyor.
    // TEK TASARIM — KESİN KURAL (19.10.2026, Abdullah onayı — "amina koyayım"
    // turu): etiket/tarih/kod artık 3 AYRI parametre (opts.seritEtiket/
    // seritTarih/seritKod) — eskiden tek birleşik opts.kodMetni string'iydi.
    // Geriye dönük uyum için opts.kodMetni hâlâ tek span olarak çalışır
    // (şu an hiçbir çağıran kullanmıyor, ama kırılmasın diye duruyor).
    var kodSeridiHtml = (opts.seritEtiket || opts.seritTarih || opts.seritKod || opts.kodMetni)
      ? ("<div class='belge-belge-baslik-serit belge-belge-baslik-serit--mavi" + (opts.tip ? " tip-" + opts.tip : "") + "'>"
        + (opts.seritEtiket ? "<span class='belge-belge-baslik-serit-metin'>" + htmlEsc(opts.seritEtiket) + "</span>" : "")
        + (opts.seritTarih ? "<span class='belge-belge-baslik-serit-tarih'>" + htmlEsc(opts.seritTarih) + "</span>" : "")
        + (opts.seritKod ? "<span class='belge-belge-baslik-serit-kod'>" + htmlEsc(opts.seritKod) + "</span>" : "")
        + (opts.kodMetni ? "<span class='belge-belge-baslik-serit-metin'>" + htmlEsc(opts.kodMetni) + "</span>" : "")
        + "</div>")
      : "";
    var html = kodSeridiHtml + (opts.etiket ? ("<div class='" + etiketSinifi + "' style='background:" + etiketBg + ";color:" + etiketRenk + ";'>" + etiketMetinHtml + etiketRozetHtml + "</div>") : "");
    html += urunTablosuHtml(opts.urunler, opts.hesapla, opts.zeminSinifi, basit, primGizli, opts.kur)
      + bakiyeNotuHtml(opts.urunler);
    if(opts.genelToplam != null){
      // GENEL TOPLAM kutusu artık TEK ortak fonksiyondan (genelToplamHtml)
      // geliyor — bkz. aşağıdaki açıklama. primGizli değilse (Abdullah'ın
      // kendi ekranları) PRİM kutunun İÇİNDE; primGizli ise (Gönder
      // önizlemesi/giden görsel) PRİM hiç yok.
      var primToplamTL = null;
      if(!primGizli){
        primToplamTL = 0;
        (opts.urunler||[]).forEach(function(u){
          var h = opts.hesapla ? opts.hesapla(u) : null;
          var toplamVarMi = h && h.toplamEuro != null;
          if(toplamVarMi && u.ozelEtiket !== "bedelsiz" && !(u.iskonto>60)){
            primToplamTL += h.mudurPrimTL || 0;
          }
        });
      }
      html += genelToplamHtml({
        genelToplam: opts.genelToplam,
        kur: opts.kur,
        kurManuelMi: opts.kurManuelMi,
        kurTiklanabilir: opts.kurTiklanabilir,
        primTl: primToplamTL,
        kurPanelGizli: !!opts.kurPanelGizli
      });
    }
    return html;
  }

  function kosulKutusuHtml(ikon, etiket, deger){
    return "<div class='belge-kosul-alan'>"
      + "<div class='belge-kosul-ikon'>" + ikon + "</div>"
      + "<div><div class='belge-kosul-etiket'>" + etiket + "</div><div class='belge-kosul-deger'>" + htmlEsc(deger||"-") + "</div></div>"
      + "</div>";
  }

  // DÜZELTME (07.10.2026, Abdullah'ın isteğiyle): isim önündeki 👤 ikonu
  // kaldırıldı — ikon artık sadece üstteki "👤 YETKİLİ" etiketinde var,
  // isim etiketle aynı sol kenardan değil, ~3mm daha içeriden başlıyor
  // (bkz. cari-kart-style.css .ck-kart / belge-style.css .belge-yetkili-satir).
  // İKON SİSTEMİ (28.10.2026, Abdullah onayı — "ikon tasarımı" turu, mockup
  // üzerinden onaylandı): emoji yerine ikon-svg.js'teki düz SVG'ler, isim
  // artık KALIN/KOYU DEĞİL — kutudaki diğer metinle (.ck-kart) aynı stil
  // (bkz. belge-style.css .belge-yetkili-satir).
  // gorev (05.11.2026, Cari Bilgi için): verilirse isimden sonra küçük gri parantez
  // içinde gösterilir; bu durumda "—" ayracı konmaz (iletişim satırı alta inerse
  // satır sonunda yalnız kalmasın).
  function yetkiliSatiriHtml(isim, tel, eposta, gorev){
    if(!isim && !tel && !eposta) return "";
    var ikonVarMi = (typeof IkonSvg !== "undefined");
    var ikTel = ikonVarMi ? "<span class='ck-kart-iletisim-ikon'>" + IkonSvg.svg("telefon") + "</span>" : "📞 ";
    var ikMail = ikonVarMi ? "<span class='ck-kart-iletisim-ikon'>" + IkonSvg.svg("mail") + "</span>" : "✉️ ";
    // HİZALAMA (05.11.2026, Abdullah isteği): telefon/mail ikonları rakam/harflerle
    // aynı hizada dursun diye her parça "ck-iletisim-parca" (inline-flex, dikey
    // ortalı) içine alındı — Fatura Adresi altındaki iletişim satırıyla AYNI yapı.
    var parcalar = [];
    if(tel) parcalar.push("<span class='ck-iletisim-parca'>" + ikTel + htmlEsc(tel) + "</span>");
    if(eposta) parcalar.push("<span class='ck-iletisim-parca'>" + ikMail + htmlEsc(eposta) + "</span>");
    var gorevHtml = gorev ? " <span class='belge-yetkili-gorev'>(" + htmlEsc(gorev) + ")</span>" : "";
    return "<div class='belge-yetkili-satir'>" + htmlEsc(isim||"-") + gorevHtml
      + (parcalar.length ? (gorev ? " " : " — ") + "<span class='belge-yetkili-detay'>" + parcalar.join("<span class='ck-iletisim-ayrac'>·</span>") + "</span>" : "")
      + "</div>";
  }

  // TEK CARİ KUTUSU (14.10.2026, Abdullah'ın isteğiyle — "cari ve ürün
  // tablosu tek yerden yönetilebilse" — ürün tablosundan sonra artık CARİ
  // BİLGİ kutusu da buraya, tek paylaşılan yere taşındı): VADE/FATURA/KARGO
  // özeti + FATURA/TESLİMAT adresi + YETKİLİ bloklarının "7. Belge" ile
  // onaylanan renkli-kutu tasarımı (customer-cari-kart.html / cari-kart-
  // style.css ile BİREBİR AYNı .ck-* sınıflar) — eskiden sadece Gönder
  // ekranında (send-render.js) vardı, Belge Önizleme (belge-render.js) hâlâ
  // eski/farklı ".belge-adres-blok" tasarımını kendi başına üretiyordu.
  // yetkiliListesi bir DİZİ: Gönder tek seçili yetkiliyi [tekYetkili] olarak
  // yollar, Belge Önizleme ise kaydın gösterilecek TÜM yetkililerini —
  // her sayfanın kendi işleyişi (hangi yetkili(ler) gösterilir) burada
  // DEĞİŞMEDİ, sadece görsel üretim kodu artık tek yerde.
  // koduGizle (18.10.2026, Abdullah onayı — "Sipariş Formu" v2 mockup):
  // true verilirse müşteri cari kodu ("M-0017" gibi) MusteriSeridi.html'e
  // iletilmez — SADECE send-render.js'in Mail/WhatsApp'a giden GÖRSELİNİN
  // ürettiği çağrı bunu true geçer. Cari kodu program İÇİNDEKİ hiçbir
  // ekranda (Cari Kart, Sepet, Gönder'in canlı önizlemesi, Belge Önizleme)
  // ETKİLENMEZ — hepsi bu parametreyi hiç geçmediği için eskisi gibi
  // gösterilmeye devam eder.
  // teslimatBossaGizle (28.10.2026, Abdullah onayı — mockup üzerinden):
  // true verilirse, teslimatAdr BOŞ olduğunda TESLİMAT ADRESİ bloğu
  // (etiket + "Girilmemiş") HİÇ basılmaz — SADECE send-render.js'in
  // Mail/WhatsApp'a giden GÖRSELİNİN ürettiği çağrı bunu true geçer.
  // Bu parametre hiç geçilmezse (Cari Kart, Sepet, Gönder'in canlı
  // önizlemesi, Belge Önizleme) davranış ESKİSİ GİBİ — boşsa "Girilmemiş"
  // yazar, blok yine gösterilir.
  // bosBlokGizle (09.11.2026, Abdullah isteği — "seçili/dolu değilse teslimat
  // adresi ve not mail tablosunda kesinlikle olmasın"): true verilirse
  // TESLİMAT ADRESİ (boş/sadece boşluk) ve NOT (metni boş olan kayıtlar)
  // HİÇ basılmaz. SADECE send-render.js'in Mail/WhatsApp önizleme ve giden
  // görsel çağrıları geçer; Cari Kart/Sepet/Belge Önizleme etkilenmez.
  // ÜRÜN AYRACI (10.12.2026, Abdullah onayı — "1 numaralı sade ayraç"): cari bölümü ile ürün tablosu arasında
  // renkli zemin/simge/sayı YOK — yalnız ince yazı + çizgi; yazı ve çizgi rengi işlem türünün kendi rengi
  // (islem-tablosu.css .islem-hareket-etiket ile aynı). Satır içi stil: html2canvas görselinde de aynı çıksın.
  var URUN_AYRAC = {
    siparis:  ["SİPARİŞ EDİLEN ÜRÜNLER", "#1554b5", "rgba(21,84,181,.30)"],
    teklif:   ["TEKLİF EDİLEN ÜRÜNLER", "#168b48", "rgba(22,139,72,.30)"],
    proforma: ["PROFORMA FATURA ÜRÜNLERİ", "#e8690a", "rgba(232,105,10,.30)"],
    numune:   ["NUMUNE ÜRÜNLERİ", "#d92d3a", "rgba(217,45,58,.30)"]
  };
  // 13.12.2026 (Abdullah onayı): ürün etiketi %10 büyük (11,5→12,65px); ürünler ortak dış çerçevede (belge-urun-kart.css).
  // 28.12.2026 (Abdullah onayı — Seçenek B): İşlem panosu → MÜŞTERİ BİLGİLERİ → … EDİLEN ÜRÜNLER arasında EŞİT boşluk (12px).
  var BOLUM_BOSLUK = "12px";
  function urunAyracHtml(tip){
    var a = URUN_AYRAC[tip] || URUN_AYRAC.siparis;
    return etiketAyracHtml(a[0], a[1], a[2], BOLUM_BOSLUK);
  }
  // 28.12.2026 (Abdullah onayı — Seçenek B): cari kartın üstünde ürün ayracıyla aynı tasarımda lacivert "MÜŞTERİ BİLGİLERİ".
  function musteriAyracHtml(){
    return etiketAyracHtml("MÜŞTERİ BİLGİLERİ", "#073B70", "rgba(7,59,112,.30)", BOLUM_BOSLUK);
  }
  // 24.12.2026 (Abdullah onayı): aynı sade ayraç başka metinle (Sepet: "HESAPLANAN ÜRÜNLER", lacivert).
  function etiketAyracHtml(metin, renk, cizgiRengi, ustBosluk){
    return "<div class='urun-ayrac' style='display:flex;align-items:center;gap:8px;margin:" + (ustBosluk || "9px") + " 4px 5.4px'>"
      + "<span style='font-size:12.65px;font-weight:800;letter-spacing:1px;line-height:1.08;white-space:nowrap;color:" + renk + "'>" + metin + "</span>"
      + "<span style='flex:1;height:1px;background:" + cizgiRengi + "'></span></div>";
  }
  function cariKutulariHtml(musteri, vade, faturaTuru, kargo, faturaAdr, teslimatAdr, yetkiliListesi, koduGizle, teslimatBossaGizle, bosBlokGizle, ekKosulHtml, islemTablosu, ustKod){
    if(bosBlokGizle){
      teslimatBossaGizle = true;
      if(teslimatAdr && !String(teslimatAdr).trim()) teslimatAdr = "";
    }
    // Cari'deki tek "ŞEHİR" alanı SADECE fatura adresine eklenir — teslimat
    // çoğu zaman bambaşka bir ilçe/ildedir, ona hiç eklenmez (29.09.2026).
    // İL EKLENDİ (01.11.2026, Abdullah onayı — mockup üzerinden): ŞEHİR
    // (ilçe) alanının yanına, ayrı musteri.il alanı doluysa "/" ile
    // ayrılarak ekleniyor — "...No:12, Kahramankazan / Ankara". İl boşsa
    // (eski kayıtlarda henüz girilmemişse) eskisi gibi sadece şehir basılır.
    var sehirEk = "";
    // 06.12.2026 (Abdullah onayı — birleşik form taslağı): ilçe-il fatura adresinin sonunda KALIN ve "İLÇE - İL" biçiminde.
    var ilceIl = [musteri.sehir, musteri.il].filter(function(x){ return x && String(x).trim(); }).map(function(x){ return String(x).trim().toLocaleUpperCase("tr-TR"); }).join(" - ");
    // 10.12.2026: adres zaten ilçe/il ile bitiyorsa (eski kayıtlar) tekrar eklenmez.
    var adresKonumlu = !!(faturaAdr && typeof CustomerData !== "undefined" && CustomerData.adresKonumIceriyor && CustomerData.adresKonumIceriyor(faturaAdr, musteri));
    if(ilceIl && !adresKonumlu) sehirEk = ", <b class='cb-ilce-il'>" + htmlEsc(ilceIl) + "</b>";
    // ADRES/KONUM KURALI (10.12.2026, Abdullah onayı): dışarı giden belgede ilçe-il fatura adresinin sonunda;
    // isim altında TEKRAR yazılmaz. Fatura adresi yoksa ilçe-il isim altında kalır (konum bilgisi kaybolmasın).
    var konumIsimAltinda = !(faturaAdr && String(faturaAdr).trim() && (ilceIl || adresKonumlu));
    // TEK MÜŞTERİ İSMİ TASARIMI (15.10.2026, Abdullah'ın bildirdiği hata):
    // burada eskiden kendi başına çıplak "• İsim" satırı (.ck-isim-satir)
    // üretiliyordu — Cari Bilgi/Sepet'te kullanılan kutulu (kod+isim+ilçe/il)
    // tasarımdan FARKLIYDI, sayfalarda iki ayrı müşteri-ismi görünümüne yol
    // açıyordu. musteri-serit.js'in kendi TEK KURAL'ına (müşteri adı her
    // yerde MusteriSeridi.html() ile basılır) uyularak artık o da kullanılıyor
    // — bu fonksiyonu çağıran her sayfa (Gönder, Mail, Belge Önizleme) artık
    // musteri-serit.js/css'i de yüklüyor olmalı.
    // 02.12.2026 (Abdullah'ın fotoğraflı tasarımı — "tam görselde olduğu gibi"): lacivert şerit + renkli VADE/FATURA/KARGO karoları +
    // Fatura (mavi, solda şerit) / Teslimat (kırmızı) / Yetkili (mavi) AYRI kartlar + Not. Stil: cari-blok-style.css (.cb-*).
    // koduGizle=true (Mail/WhatsApp görseli) → cari kodu yok ve etkileşim tuşları (kopyala) basılmaz.
    var etkilesim = !koduGizle;
    var isimHtml = (typeof MusteriSeridi !== "undefined")
      ? MusteriSeridi.html(musteri, {koduGizle: koduGizle, islemTablosu: !!islemTablosu, ustKod: ustKod, konumGizle: !konumIsimAltinda})
      : "<div class='ck-isim-satir'><b class='ck-isim-nokta'>•</b> " + htmlEsc(musteri.ad) + "</div>";
    var ikonVarMi = (typeof IkonSvg !== "undefined");
    function ik(ad, sinif){ return "<span class='" + sinif + "' aria-hidden='true'>" + (ikonVarMi ? IkonSvg.svg(ad) : "") + "</span>"; }
    // 28.12.2026 (Abdullah onayı — "Vade, fatura, kargo tek satırda düz metin"): renkli karolar kalktı; adres panelinin (.cb-tek)
    // EN ÜSTÜNDE tek satır: "Vade 30 Gün | Fatura TL | Kargo Alıcıya Aittir" (etiketler mavi/yeşil/turuncu, aralarında kısa çizgi).
    function kosulParca(sinif, et, de){
      // "45 gün" → "45 Gün"; fatura değerindeki "Fatura" kelimesi etiketle tekrar etmesin ("TL Fatura" → "TL") — yalnız gösterim.
      de = String(de || "").replace(/\bgün\b/gi, "Gün");
      if(sinif === "fatura") de = de.replace(/\s*\bfatura\b\s*/gi, " ").trim() || de;
      return "<span class='cb-ks cb-ks--" + sinif + "'><span class='cb-ks-et'>" + et + "</span> <b class='cb-ks-de'>" + htmlEsc(de) + "</b></span>";
    }
    // 26.12.2026 (Abdullah — NET KURAL): seçilmeyen (boş) vade/fatura/kargo basılmaz; hiçbiri yoksa satır da yok.
    function dolu(v){ return !!(v && String(v).trim() && String(v).trim() !== "-"); }
    var kosulParcalar = [];
    if(dolu(vade)) kosulParcalar.push(kosulParca("vade", "Vade", vade));
    if(dolu(faturaTuru)) kosulParcalar.push(kosulParca("fatura", "Fatura", faturaTuru));
    if(dolu(kargo)) kosulParcalar.push(kosulParca("kargo", "Kargo", kargo));
    var kosulSatiri = kosulParcalar.length ? "<div class='cb-kosul cb-kosul--satir'>" + kosulParcalar.join("<i class='cb-ks-ay' aria-hidden='true'></i>") + "</div>" : "";
    var html = isimHtml;
    // ÖDEME GÜNÜ PANELİ (10.11.2026): yalnız Belge Önizleme 11. parametreyi geçirir (program içi bilgi; Gönder/Mail/WhatsApp'a hiç girmez).
    if(ekKosulHtml) html += ekKosulHtml;
    // 11.12.2026 (Abdullah isteği — "Kaldır"): Fatura / Teslimat adresi kutularındaki kopyala tuşu kaldırıldı.
    function kopyaTusu(){
      return "";
    }
    function bas(sinifTip, ikAd, ad, sag){
      // etiket sınıfı (ck-blok-etiket--X yerine cb-bas--X): send-render.js "Değiştir" tuşu başlığa (cb-bas--teslimat/yetkili) eklenir
      return "<div class='cb-bas cb-bas--" + sinifTip + "'>" + ik(ikAd, "cb-bas-ik") + "<span class='cb-bas-ad'>" + ad + "</span>" + (sag || "") + "</div>";
    }
    // 01.01.2027 (Abdullah): bilgi kesilmez / ortadan bölünmez — e-posta tek satıra hiç sığmazsa yalnız "@" işaretinden alt satıra geçer.
    function epostaHtml(e){ return "<span class='cb-eposta'><span>" + htmlEsc(e).replace("@", "</span><wbr><span>@") + "</span></span>"; }
    var iletisim = "";
    var telefon = musteri.telefon && String(musteri.telefon).trim(), eposta = musteri.eposta && String(musteri.eposta).trim();
    if(telefon || eposta){
      iletisim = "<div class='cb-iletisim'>"
        + (telefon ? "<span class='cb-iletisim-parca'>" + ik("telefon", "cb-iletisim-ik") + htmlEsc(telefon) + "</span>" : "")
        + (eposta ? "<span class='cb-iletisim-parca'>" + ik("mail", "cb-iletisim-ik") + epostaHtml(eposta) + "</span>" : "") + "</div>";
    }
    // İLÇE-İL AYRI SATIR (11.12.2026, Abdullah onayı): açık adresin altında, bölünmeden tek satır "İLÇE - İL".
    // Gizli ", " ayracı kopyalanan metinde adres ile konumu ayırır.
    var CDv = (typeof CustomerData !== "undefined" && CustomerData.adresParcala) ? CustomerData : null;
    function konumSatiri(acik, konum){ return htmlEsc(acik) + "<span class='cb-gizli-ayrac' style='display:none'>, </span><b class='cb-ilce-il cb-ilce-satir'>" + htmlEsc(konum) + "</b>"; }
    var faturaMetin;
    // 24.12.2026 (Abdullah onayı): birden fazla seçilen adres "\n\n" ile gelir — her biri ayrı satır (çizgiyle ayrılır).
    var AYRAC = "<div class='cb-adres-ayrac' style='border-top:1px dashed #c9d6e8;margin:5px 0'></div>";
    var faturaParcalar = String(faturaAdr || "").split(/\n\n+/).filter(function(x){ return x.trim(); });
    if(faturaParcalar.length > 1){
      faturaMetin = faturaParcalar.map(function(a){
        var fp2 = CDv ? CDv.adresParcala(a, musteri, "fatura") : {konum: ""};
        return fp2.konum ? konumSatiri(fp2.acik, fp2.konum) : htmlEsc(a);
      }).join(AYRAC);
    }
    else if(!faturaAdr) faturaMetin = "<span class='belge-adres-bos'>Girilmemiş</span>";
    else if(CDv && ilceIl) faturaMetin = konumSatiri(adresKonumlu ? CDv.adresParcala(faturaAdr, musteri, "fatura").acik : faturaAdr, ilceIl);
    else if(CDv && adresKonumlu){ var fp = CDv.adresParcala(faturaAdr, musteri, "fatura"); faturaMetin = fp.konum ? konumSatiri(fp.acik, fp.konum) : htmlEsc(faturaAdr); }
    else faturaMetin = htmlEsc(faturaAdr) + sehirEk;
    function teslimatMetni1(a){
      if(a === "=AYNI=") return "<span class='cb-teslimat-ayni'>Teslimat adresi ve fatura adresi aynıdır.</span>";
      var tp = CDv ? CDv.adresParcala(a, {}, "teslimat") : {konum: ""}; return tp.konum ? konumSatiri(tp.acik, tp.konum) : htmlEsc(a);
    }
    // 26.12.2026: "Fatura adresiyle aynı" (=AYNI=) kaldırıldı — eski kayıtlarda da yazılmaz.
    function tesParcalar(a){ return String(a || "").split(/\n\n+/).filter(function(x){ return x.trim() && x.trim() !== "=AYNI="; }); }
    function teslimatMetni(a){ return tesParcalar(a).map(teslimatMetni1).join(AYRAC); }
    // 24.12.2026 (Abdullah onayı — "boş bırakma seçeneği"): fatura adresi boşsa dışarı giden belgede (Mail/WhatsApp görseli) kutu basılmaz;
    // program içinde "Girilmemiş" uyarısı kalır.
    // Firmanın telefon/e-posta satırı fatura kartının içinde durur: adres boşsa kart yalnız o satırla kalır.
    // 26.12.2026 (Abdullah — NET KURAL): fatura adresi seçilmediyse kutu HER YERDE basılmaz ("Girilmemiş" yok).
    var kartlar = (!faturaParcalar.length)
      ? (iletisim ? "<section class='cb-kart cb-kart--fatura'><div class='cb-govde'>" + iletisim + "</div></section>" : "")
      : "<section class='cb-kart cb-kart--fatura'>" + bas("fatura", "dosya", "FATURA<span class='cb-bas-ek'> ADRESİ</span>", faturaAdr ? kopyaTusu() : "")
      + "<div class='cb-govde'><div class='cb-adres' data-cb-adres='1'>" + faturaMetin + "</div>" + iletisim + "</div></section>";
    // 10.12.2026 (Abdullah onayı — "C" sade kutu): etiket "TESLİMAT ADRESİ"; stil cari-blok-style.css sonunda, kesik çerçeve teslimatKenariCiz().
    // TESLİMAT ADRESİ YOKSA NOT (10.12.2026, Abdullah onayı): müşterinin fatura adresi dışında teslimat adresi yoksa
    // (ya da işlemde teslimat adresi seçilmemişse — eski kayıtlar dahil) kutu gizlenmez; adres yerine kırmızı not yazılır.
    var tesDolu = tesParcalar(teslimatAdr).length > 0;
    var faturaDolu = !!(faturaAdr && String(faturaAdr).trim());
    if(tesDolu){
      kartlar += "<section class='cb-kart cb-kart--teslimat'>" + bas("teslimat", "kargo", "TESLİMAT<span class='cb-bas-ek'> ADRESİ</span>", kopyaTusu())
        + "<div class='cb-govde'><div class='cb-adres' data-cb-adres='1'>" + teslimatMetni(String(teslimatAdr)) + "</div></div></section>";
    } else if(false && faturaDolu){
      // 24.12.2026 (Abdullah: "Teslimat adresi ve fatura adresi aynıdır" yalnız seçilirse yazılsın): teslimat seçilmediyse
      // bu otomatik not artık basılmaz; "Fatura adresiyle aynı" seçeneği "=AYNI=" olarak gelir (yukarıda tesDolu dalı).
    } else if(false && !teslimatBossaGizle && !faturaDolu){   // 26.12.2026 NET KURAL: seçilmeyen teslimat için "Girilmemiş" kutusu da yok
      kartlar += "<section class='cb-kart cb-kart--teslimat'>" + bas("teslimat", "kargo", "TESLİMAT ADRESİ", "")
        + "<div class='cb-govde'><div class='cb-adres' data-cb-adres='1'><span class='belge-adres-bos'>Girilmemiş</span></div></div></section>";
    }
    var yetkililer = yetkiliListesi || [];
    if(yetkililer.length){
      var coklu = yetkililer.length > 1;
      kartlar += "<section class='cb-kart cb-kart--yetkili'>"
        + bas("yetkili", "kisi", "YETKİLİ", coklu ? "<span class='cb-pil'>Toplam " + yetkililer.length + " Yetkili</span>" : "")
        + "<div class='cb-govde cb-govde--liste'>" + yetkililer.map(function(k, i){
            return "<div class='cb-yk'>" + (coklu ? "<span class='cb-no" + (i === 0 ? " cb-no--ana" : "") + "'>" + (i + 1) + "</span>" : "") + ik("kisi", "cb-yk-ik")
              + "<span class='cb-yk-ad'>" + htmlEsc(k.isim || "-") + "</span>"
              + ((k.telefon || k.eposta) ? "<span class='cb-yk-ilet'>"
                  + (k.telefon ? "<span class='cb-iletisim-parca'>" + ik("telefon", "cb-iletisim-ik") + htmlEsc(k.telefon) + "</span>" : "")
                  + (k.eposta ? "<span class='cb-iletisim-parca'>" + ik("mail", "cb-iletisim-ik") + epostaHtml(k.eposta) + "</span>" : "") + "</span>" : "")
              + "</div>";
          }).join("") + "</div></section>";
    }
    var notListesi = (musteri.notlar && musteri.notlar.length) ? musteri.notlar
      : ((musteri.not && musteri.not.trim()) ? [{baslik:"", metin: musteri.not.trim()}] : []);
    if(bosBlokGizle){
      notListesi = notListesi.filter(function(n){ return n && n.metin && String(n.metin).trim(); });
    }
    if(notListesi.length){
      kartlar += "<section class='cb-kart cb-kart--not'>" + bas("not", "not", "NOT", "")
        + "<div class='cb-govde'>" + notListesi.map(function(n){ return "<div class='cb-not-metin'>" + htmlEsc(n.metin || "") + "</div>"; }).join("") + "</div></section>";
    }
    // 06.12.2026 (Abdullah onayı — "Öneri 2"): Fatura / Teslimat / Yetkili / Not AYRI kutular yerine TEK kartta satır satır;
    // etiket yazının başında renkli kapsül (cari-blok-style.css .cb-tek). Bölüm sınıfları (cb-kart/cb-bas/cb-govde) aynen
    // korunur: Gönder'in "Değiştir" tuşu ve kopyala tuşu bunlara bağlı.
    return html + ((kosulSatiri || kartlar) ? "<div class='cb-tek'>" + kosulSatiri + kartlar + "</div>" : "");
  }

  // Adres kartındaki kopyala tuşu (yalnız ekran; Mail/PNG'de basılmaz). Tek dinleyici — tüm sayfalar için.
  if(typeof document !== "undefined" && !window.__cbKopyaBagli){
    window.__cbKopyaBagli = true;
    document.addEventListener("click", function(ev){
      var t = ev.target.closest && ev.target.closest("[data-cb-kopya]");
      if(!t) return;
      var kart = t.closest(".cb-kart"), adres = kart && kart.querySelector("[data-cb-adres]");
      if(!adres) return;
      var metin = adres.textContent.trim();
      function bitti(){
        var d = document.createElement("div");
        d.textContent = "Adres kopyalandı";
        d.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#073B70;color:#fff;padding:10px 16px;border-radius:10px;font-weight:800;font-size:14px;z-index:99999";
        document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 1400);
      }
      function yedek(){
        try{ var ta = document.createElement("textarea"); ta.value = metin; ta.style.cssText = "position:fixed;left:-9999px;top:0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); bitti(); }catch(e){}
      }
      try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(metin).then(bitti, yedek); return; } }catch(e){}
      yedek();
    });
  }

  // KAYITLI BELGE ÜRÜN BLOĞU (04.12.2026, Abdullah onayı): Belge Önizleme'deki ÜRÜN TABLOSU + GENEL TOPLAM (PRİM, kur) bloğu
  // kaydedilmiş bir işlemden TEK yerden üretilir. Fiyat listesi sonradan değişse de geçmiş belge, kayıttaki iskBirim/dipFiyat'tan
  // okunur (CartData.hesapla gibi yeniden hesaplanmaz). Belge Önizleme (belge-render.js) ve Son İşlemler penceresi aynı kaynağı kullanır.
  function kayitSatirDeger(item, adet, kur){
    var netBirimFiyat = item.iskBirim!==undefined ? item.iskBirim : (item.listeFiyat||0);
    var toplamEuro = netBirimFiyat * (adet||0);
    var mk = netBirimFiyat - (item.dipFiyat||0);
    var ozelFiyatMi = (item.iskonto||0) > 60;
    var satirPrim = ozelFiyatMi ? 0 : mk*(adet||0)*0.22;
    var satirPrimTl = Math.round(satirPrim * kur);
    return { toplamEuro: toplamEuro, iskontoluFiyat: netBirimFiyat, prim: satirPrim, primTl: satirPrimTl, mudurPrimTL: satirPrimTl };
  }
  function kayitliUrunBlokHtml(kayit){
    var urunler = kayit.urunler || [];
    var kur = kayit.kur || kayit._kur || (parseFloat(localStorage.getItem("weicon_kur"))||0);
    var netEuro = 0, toplamPrimTl = 0;
    urunler.forEach(function(item){
      var r = kayitSatirDeger(item, item.adet, kur);
      netEuro += r.toplamEuro;
      if(r.prim > 0) toplamPrimTl += r.primTl;
    });
    var tablo = urunTablosuHtml(urunler, function(u){ return kayitSatirDeger(u, u.adet, kur); }, "", false, false, kur, null, true);
    return "<div class='belge-kart belge-kart--urun-cerceveli'>" + tablo + "</div>"
      + genelToplamHtml({ genelToplam: netEuro, kur: kur, kurManuelMi: !!kayit.kurManuel, primTl: toplamPrimTl > 0 ? toplamPrimTl : null });
  }

  // TESLİMAT KUTUSU KESİK ÇERÇEVESİ (10.12.2026, Abdullah onayı — "C", çizgiler iki kat uzun):
  // CSS "dashed" çizginin boyu/aralığı ayarlanamıyor; html2canvas de gradyan/yüzdeli SVG'yi doğru çizmiyor.
  // Bu yüzden her teslimat kutusu ölçülüp kendi boyunda (px) bir SVG çerçeve zemine konur. Sayfa değişince
  // (yeni içerik, ekran döndürme) kendiliğinden yenilenir; resim almadan önce de ayrıca çağrılır.
  // 10.12.2026 (Abdullah — "3. seçenek"): kesik çizgili çerçeve KALDIRILDI; teslimat kutusu artık solda kalın kırmızı
  // şerit + açık kırmızı zemin (yalnız CSS, cari-blok-style.css sonu). Bu fonksiyon geriye dönük uyumluluk için duruyor
  // (Gönder / Sepet html2canvas öncesi çağırıyor); daha önce çizilmiş zemin resmi varsa temizler, başka bir şey yapmaz.
  function teslimatKenariCiz(kok){
    try{
      var l = (kok || document).querySelectorAll(".cb-tek > .cb-kart--teslimat[data-tk-ciz]");
      for(var i = 0; i < l.length; i++){ l[i].style.backgroundImage = ""; l[i].removeAttribute("data-tk-ciz"); }
    }catch(e){}
  }

  return {
    kayitSatirDeger: kayitSatirDeger,
    kayitliUrunBlokHtml: kayitliUrunBlokHtml,
    satirlarHtml: satirlarHtml,
    islemHareketHtml: islemHareketHtml,
    urunTablosuHtml: urunTablosuHtml,
    grupHtml: grupHtml,
    genelToplamHtml: genelToplamHtml,
    kosulKutusuHtml: kosulKutusuHtml,
    yetkiliSatiriHtml: yetkiliSatiriHtml,
    cariKutulariHtml: cariKutulariHtml,
    teslimatKenariCiz: teslimatKenariCiz,
    urunAyracHtml: urunAyracHtml,
    musteriAyracHtml: musteriAyracHtml,
    etiketAyracHtml: etiketAyracHtml,
    bakiyeNotuHtml: bakiyeNotuHtml,
    fmt: fmt,
    htmlEsc: htmlEsc
  };

})();
