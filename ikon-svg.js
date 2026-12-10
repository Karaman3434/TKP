/*
  ikon-svg.js — TKP.10.12.26-08:42.1806
  ==================================
  PAYLAŞILAN TEK-RENK İKON SİSTEMİ (28.10.2026, Abdullah onayı — mockup
  üzerinden onaylandı): Programda emoji ikonlar (📄🚚👤🧾📅📝📞✉️ vb.) yerine
  artık bu dosyadaki düz, tek-renk, stroke tabanlı SVG ikonlar kullanılıyor.
  SEBEP: gerçek (renkli) emoji'lerin rengi CSS ile değiştirilemiyor — tek
  renk + tutarlı boy isteniyorsa SVG tek yol.

  KULLANIM: IkonSvg.svg("dosya") ham bir <svg>...</svg> döndürür (renk
  YOK — "stroke: currentColor" kullanıyor, dış elemente color: ... vererek
  boyansın). Boyut da dış elemente width/height ile verilir — bu dosya
  boyut/renk DAYATMAZ, sadece şekli sağlar. Her çağıran kendi sarmalayıcı
  class'ını (örn. cari-kart-style.css .ikon-ck) kullanır.

  TEK KURAL: yeni bir ikon gerektiğinde buraya eklenir, başka hiçbir
  dosyada kendi SVG path'i TANIMLANMAZ — ikon burada değişirse kullanan
  her yer otomatik günceller.
*/
var IkonSvg = (function(){

  var PATH = {
    // VADE (takvim)
    vade: "<rect x='3' y='5' width='18' height='16' rx='2'/><line x1='3' y1='10' x2='21' y2='10'/><line x1='8' y1='2.5' x2='8' y2='6.5'/><line x1='16' y1='2.5' x2='16' y2='6.5'/>",
    // FATURA özet (fiş/makbuz)
    fatura: "<path d='M5 3h14v17l-2.5-1.5L14 20l-2.5-1.5L9 20l-2.5-1.5L5 20z'/><line x1='8' y1='8' x2='16' y2='8'/><line x1='8' y1='12' x2='16' y2='12'/>",
    // KARGO / TESLİMAT (kamyon)
    kargo: "<rect x='1' y='7' width='13' height='10'/><path d='M14 10h4l4 3.5V17h-8z'/><circle cx='6' cy='19' r='1.8'/><circle cx='17.5' cy='19' r='1.8'/>",
    // FATURA ADRESİ (belge)
    dosya: "<path d='M6 2h9l5 5v15H6z'/><path d='M15 2v5h5'/><line x1='9' y1='13' x2='15' y2='13'/><line x1='9' y1='17' x2='15' y2='17'/>",
    // YETKİLİ / kullanıcı / avatar (kişi)
    kisi: "<circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'/>",
    // NOT (not defteri)
    not: "<path d='M4 4h13l3 3v13H4z'/><line x1='8' y1='9' x2='15' y2='9'/><line x1='8' y1='13' x2='15' y2='13'/><line x1='8' y1='17' x2='12' y2='17'/>",
    // Telefon
    telefon: "<path d='M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2C10.5 20 4 13.5 4 5a2 2 0 0 1 2-2z'/>",
    // Mail
    mail: "<rect x='2.5' y='5' width='19' height='14' rx='1.5'/><path d='M3 6.5 12 13l9-6.5'/>",
    // GÖNDER (paylaş/yükle oku) — Belge Önizleme panelindeki Gönder
    // ikonuyla (eskiden orada tek başına tanımlıydı) ve 01.11.2026'dan
    // itibaren Sepet'teki Gönder ikonuyla AYNI — TEK KAYNAK kuralı
    // gereği artık SADECE burada tanımlı.
    // 02.12.2026 (Cari Kart penceresi): konum, kopyala, yukarı/aşağı ok, artı, kalem
    pin: "<path d='M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z'/><circle cx='12' cy='10' r='2.5'/>",
    kopya: "<rect x='9' y='9' width='11' height='11' rx='2'/><path d='M5 15V6a2 2 0 0 1 2-2h9'/>",
    yukari: "<path d='M5 15l7-7 7 7'/>",
    asagi: "<path d='M5 9l7 7 7-7'/>",
    arti: "<path d='M12 5v14M5 12h14'/>",
    // 02.12.2026 (Müşteri İşlemleri / Cari Kart yeni tasarım): musteri-pencere.js'in kendi ikonları buraya taşındı (TEK KAYNAK)
    musteri: "<circle cx='9' cy='8' r='3.2'/><circle cx='17' cy='9.5' r='2.5'/><path d='M2.5 20c0-3.6 2.8-6 6.5-6s6.5 2.4 6.5 6M15.5 14.4c3.4-.5 6 1.3 6 5'/>",
    cari: "<rect x='2.5' y='4.5' width='19' height='15' rx='2.5'/><circle cx='8.5' cy='10.5' r='2.2'/><path d='M5 16c.5-2 2-2.8 3.5-2.8S11.5 14 12 16M14.5 9.5h5M14.5 13h5'/>",
    temas: "<path d='M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.6A8.4 8.4 0 1 1 21 11.5z'/>",
    belge: "<path d='M6 2h9l4 4v16H6z'/><path d='M9 11h7M9 15h7M9 7h3'/>",
    gecmis: "<circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/>",
    urun: "<path d='M12 2l9 5v10l-9 5-9-5V7z'/><path d='M3 7l9 5 9-5M12 12v10'/>",
    bekleyen: "<path d='M6 2h12M6 22h12M7 2v4l5 6-5 6v4M17 2v4l-5 6 5 6v4'/>",
    sag: "<path d='M9 5l7 7-7 7'/>",
    // İŞLEM YAP: kalemli belge (artı DEĞİL — Abdullah'ın seçtiği ikon)
    islemyap: "<path d='M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4'/><path d='M13 3l4 4v2M9 10h5M9 14h2'/><path d='M20.2 12.4l-6.6 6.6-3 .6.6-3 6.6-6.6a1.6 1.6 0 0 1 2.4 2.4z'/>",
    // "dokun" — müşteri şeridine dokununca Cari Kart açılır
    dokun: "<path d='M9 11V5.5a1.6 1.6 0 0 1 3.2 0V10l4 .8a2 2 0 0 1 1.6 2.3L17 18a3 3 0 0 1-3 2.4h-2.6a3 3 0 0 1-2.4-1.2L6 15.6a1.5 1.5 0 0 1 2.3-1.9L9 14.6'/><path d='M5.5 5L4.2 3.7M4 9H2.3M13.5 3.2l.5-1.5M7 2.8l-.6-1.5'/>",

    kalem: "<path d='M4 20l1-4L17 4l3 3L8 19z'/>",
    // İŞLEM PENCERELERİ (03.12.2026): çöp, kapat (✕), onay (✓), numune (şişe), ok (›)
    // İLERLET (10.12.2026, Abdullah seçimi "A"): çift ok » — kağıt uçak artık SADECE Gönder'in (karışmasın)
    ilerlet: "<path d='M5 6l6 6-6 6'/><path d='M12 6l6 6-6 6'/>",
    cop: "<path d='M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6'/>",
    kapat: "<path d='M5 5l14 14M19 5L5 19'/>",
    tik: "<path d='M5 12.5l4.5 4.5L19 7'/>",
    // 06.12.2026 (Sepet > İŞLEM HAREKET popup'ı): sipariş (alışveriş sepeti)
    sepet: "<path d='M2.5 3.5h2.6l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7.5H6'/><circle cx='9.5' cy='20' r='1.5'/><circle cx='17.5' cy='20' r='1.5'/>",
    numune: "<path d='M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3'/>",
    // GÖNDER (10.12.2026, Abdullah onayı): her yerde kağıt uçak — üst bardaki Gönder tuşuyla AYNI çizim
    gonder: "<path d='M22 2 11 13'/><path d='M22 2 15 22l-4-9-9-4z'/>"
  };

  function svg(ad){
    var p = PATH[ad];
    if(!p) return "";
    return "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' style='width:100%;height:100%;display:block;'>" + p + "</svg>";
  }

  return { svg: svg, PATH: PATH };

})();
