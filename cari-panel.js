/*
  cari-panel.js — TKP.28.12.26-10:06.1937
  =======================================
  ORTAK CARİ PANELİ — yan yana 5 sekme: Cari · Fatura Adresi · Teslimat (kırmızı) · Yetkili · Not.
  Cari ile ilgili TÜM düzenleme (cari bilgi, fatura adresi, teslimat adresi, yetkili, not) buradan yapılır; Cari Kart
  sayfası yalnızca görüntüler. İki yerde kullanılır (tek kaynak):
    • Cari Kart sayfası — üst bardaki BİM tuşu: CariPanel.ac({musteri, ...})  → üst barın hemen altında açılan panel
    • Müşteri Bul hızlı penceresi — arama satırının altındaki pencerenin içine: CariPanel.baglan(kapsayici, {...})
  KAYDET: panelde alttaki kaydet tuşu YOK; üst bardaki mor Kaydet tuşu bu paneldeki gizli düğmeyi tetikler
  (ust-bar-eylem.js → CariPanel.kaydetDugmesi()). Düğme yalnız Cari sekmesinde ya da bir kayıt formu açıkken aktiftir.
  MÜŞTERİYİ SİL (05.12.2026, Abdullah onayı): Cari sekmesinin altında, YALNIZ yönetici hesaplarda
  (window.ISTAKIP_IZINLER === null) ve düzenleme serbestken görünür. Onay kutusu silinecek işlem
  sayılarını gösterir. Onaylanınca önce kısıtlı olmadığı Firebase'den TEKRAR doğrulanır, sonra
  müşterinin Numune/Teklif/Proforma/Sipariş geçmişi (CustomerData.arsivVeGorevleriTemizle), en son
  müşteri kaydı (CustomerData.musteriSil) silinir. Bitince opts.onSilindi() çağrılır.
  KISIT (opts.kisit): null = hepsi düzenlenir; "notSadece" = yalnız Not düzenlenir (işlem sırasında Cari Kart);
  "salt" = hiçbir şey düzenlenmez. (Eski kısıtlar aynen korunur — izin gevşetilmez.)
*/
var CariPanel = (function(){
  var SEKMELER = [
    {k:"cari", ad:"Cari", ikon:"bld"}, {k:"fatura", ad:"Fatura Adresi", ikon:"doc"}, {k:"teslimat", ad:"Teslimat", ikon:"truck"},
    {k:"yetkili", ad:"Yetkili", ikon:"user"}, {k:"not", ad:"Not", ikon:"note"}
  ];
  var LIMIT = {fatura:3, teslimat:3, yetkili:null, not:null};
  var EKLE_METNI = {fatura:"Fatura adresi ekle", teslimat:"Teslimat adresi ekle", yetkili:"Yetkili kişi ekle", not:"Not ekle"};
  var VARSAYILAN_ETIKET = {fatura:"Fatura Adresi", teslimat:"Teslimat Adresi"};
  var IK = {
    bld:"<rect x='4' y='3' width='16' height='18' rx='1.5'/><path d='M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3'/>",
    doc:"<path d='M6 2h9l4 4v16H6z'/><path d='M9 12h7M9 16h7M9 8h3'/>",
    truck:"<path d='M2 6h12v10H2zM14 10h4l4 3v3h-8'/><circle cx='7' cy='18' r='2'/><circle cx='17' cy='18' r='2'/>",
    user:"<circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'/>",
    note:"<path d='M5 3h14v18H5z'/><path d='M8 8h8M8 12h8M8 16h5'/>",
    edit:"<path d='M4 20l1-4L17 4l3 3L8 19z'/>",
    trash:"<path d='M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14'/>",
    plus:"<path d='M12 5v14M5 12h14'/>",
    cam:"<path d='M3 8h4l2-3h6l2 3h4v12H3z'/><circle cx='12' cy='13' r='3.5'/>",
    list:"<rect x='3' y='3' width='14' height='18' rx='2'/><path d='M7 8h6M7 12h4'/>"
  };
  function svg(ad){ return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + IK[ad] + "</svg>"; }
  function esc(s){ var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }

  var aktif = null;           // {kok, govde, id, ad, sekme, form, silOnay, kirli, kaydediyor, opts, kosul, tip:"ust"|"icinde"}
  var kaydetBtn = null, toastEl = null, toastZ = 0, dinleyiciVar = false;

  // ---------- stil ----------
  function stilEkle(){
    if(document.getElementById("cpStil")) return;
    var st = document.createElement("style");
    st.id = "cpStil";
    st.textContent =
      ".cp-kok{position:fixed;left:0;right:0;bottom:0;z-index:1900}"
    + ".cp-perde{position:absolute;left:0;right:0;top:0;bottom:0;background:rgba(10,25,50,.5)}"
    + ".cp-pop{position:absolute;left:0;right:0;top:12px;max-height:calc(100% - 12px);overflow-y:auto;background:#fff;border-bottom:3px solid #073B70;box-shadow:0 8px 22px rgba(0,0,0,.3);-webkit-overflow-scrolling:touch;overscroll-behavior:contain}"
    + ".cp-govde{padding:9px 10px 10px}"
    + ".cp-sek{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:9px}"
    + ".cp-sekme{height:58px;border-radius:11px;background:#e8eff9;border:1.5px solid #b8c9df;color:#3569b8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-family:inherit;font-size:10.5px;font-weight:800;text-align:center;line-height:1.05;padding:0 2px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;min-width:0}"
    + ".cp-sekme svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".cp-sekme--on{background:#073B70;border-color:#073B70;color:#fff}"
    + ".cp-sekme--kirmizi{background:#fdeeee;border-color:#e6a0a5;color:#c8202a}"
    + ".cp-sekme--kirmizi.cp-sekme--on{background:#c8202a;border-color:#c8202a;color:#fff}"
    + ".cp-ic{}"
    + ".cp-kodsatir{display:flex;align-items:center;justify-content:space-between;min-height:42px;border:1.5px solid #cfd8e6;border-radius:10px;background:#eef2f8;padding:0 12px;margin-bottom:7px;font-size:12px;color:#5b6b82;font-weight:700}"
    + ".cp-kodsatir b{color:#c8202a;font-size:14px;font-weight:900}"
    + ".cp-inp,.cp-ta{display:block;width:100%;box-sizing:border-box;border:1.5px solid #cfd8e6;border-radius:10px;background:#fff;color:#17365d;font-family:inherit;font-weight:700;font-size:14px;padding:0 12px;margin:0 0 7px;outline:none}"
    + ".cp-inp{height:42px}"
    + ".cp-ta{padding:10px 12px;line-height:1.3;resize:vertical;min-height:64px}"
    + ".cp-inp:focus,.cp-ta:focus{border-color:#3569b8}"
    + ".cp-iki{display:grid;grid-template-columns:1fr 1fr;gap:7px}"
    + ".cp-iki .cp-inp{min-width:0}"
    + ".cp-alan{display:flex;flex-direction:column;gap:3px;min-width:0}.cp-alan>span{font-size:11px;font-weight:800;letter-spacing:.6px;color:#475569;padding-left:4px}.cp-alan .cp-inp{width:100%;box-sizing:border-box}"
    + ".cp-not{font-size:11px;color:#8793a6;font-weight:700;margin:-3px 2px 7px}"
    + ".cp-islem{margin-top:8px;height:38px;width:100%;border:1.5px solid #3569b8;border-radius:10px;background:#fff;color:#073B70;font-family:inherit;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;touch-action:manipulation}"
    + ".cp-islem svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".cp-kart{position:relative;border:1.5px solid #b8c9df;border-radius:12px;background:#fff;padding:9px 12px;font-size:13.5px;color:#17365d;line-height:1.35;margin-bottom:6px;word-break:break-word}"
    + ".cp-kart--ik{padding-right:82px}"
    + ".cp-kart b{font-weight:800}.cp-kart small{color:#5b6b82;font-weight:700;font-size:12px}"
    + ".cp-kart .cp-etk{display:block;font-size:11px;font-weight:800;color:#3569b8;margin-bottom:1px}"
    + ".cp-ikon-grup{position:absolute;right:8px;top:8px;display:flex;gap:6px}"
    + ".cp-ikbtn{width:30px;height:30px;border:1.5px solid #b8c9df;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#3569b8;background:#fff;padding:0;cursor:pointer;touch-action:manipulation}"
    + ".cp-ikbtn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".cp-ikbtn--sil{color:#c8202a;border-color:#e6a0a5}"
    + ".cp-kart--acik{border-color:#3569b8;border-width:2px}"
    + ".cp-kart--sil{border-color:#c8202a;background:#fff8f8}"
    + ".cp-formbas{font-size:11px;font-weight:800;color:#3569b8;margin-bottom:5px}"
    + ".cp-formalt{display:flex;gap:6px;margin-top:6px}"
    + ".cp-chip{display:flex;align-items:center;gap:4px;border:1.5px solid #b8c9df;border-radius:8px;padding:4px 9px;font-family:inherit;font-size:12px;font-weight:800;color:#3569b8;background:#fff;cursor:pointer;touch-action:manipulation}"
    + ".cp-chip svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".cp-chip--sil{color:#c8202a;border-color:#e6a0a5;margin-left:auto}"
    + ".cp-silsor{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12.5px;font-weight:800;color:#c8202a}"
    + ".cp-silsor .cp-chip{margin-left:0}"
    + ".cp-silsor span{flex:1}"
    + ".cp-msil{margin-top:14px;height:38px;width:100%;border:1.5px solid #e6a0a5;border-radius:10px;background:#fff;color:#c8202a;font-family:inherit;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;touch-action:manipulation}"
    + ".cp-msil svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".cp-msilkutu{margin-top:14px;border:1.5px solid #c8202a;border-radius:10px;background:#fdeeee;padding:10px 12px;color:#7a1016;font-size:12.5px;line-height:1.45}"
    + ".cp-msilkutu b{color:#c8202a}"
    + ".cp-msilkutu ul{margin:6px 0 6px 18px;padding:0}"
    + ".cp-msilbtn{display:flex;gap:8px;margin-top:8px}"
    + ".cp-msilbtn button{flex:1;height:38px;border-radius:9px;font-family:inherit;font-weight:800;font-size:13px;cursor:pointer;touch-action:manipulation}"
    + ".cp-msilevet{background:#c8202a;border:1.5px solid #9d1820;color:#fff}"
    + ".cp-msilevet:disabled{opacity:.55}"
    + ".cp-msilvazgec{background:#fff;border:1.5px solid #9fb1c9;color:#073B70}"
    + ".cp-ekle{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:40px;border:1.5px dashed #3569b8;border-radius:10px;background:#fff;color:#3569b8;font-family:inherit;font-weight:800;font-size:13px;cursor:pointer;touch-action:manipulation}"
    + ".cp-ekle svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}"
    + ".cp-limit{font-size:12px;font-weight:700;color:#8793a6;text-align:center;padding:6px 0}"
    + ".cp-bos{font-size:13px;font-weight:700;color:#8793a6;padding:4px 2px 8px}"
    + ".cp-iletisim{font-size:12.5px;font-weight:700;color:#5b6b82;margin:0 2px 8px}"
    + ".cp-kaydetnot{font-size:11px;color:#8793a6;font-weight:700;text-align:center;margin-top:7px}"
    // Teslimat = özel bilgi → kırmızı
    + ".cp-k .cp-kart{border-color:#c8202a;background:#fff8f8}"
    + ".cp-k .cp-kart .cp-etk,.cp-k .cp-formbas{color:#c8202a}"
    + ".cp-k .cp-ikbtn{color:#c8202a;border-color:#e6a0a5}"
    + ".cp-k .cp-chip{color:#c8202a;border-color:#e6a0a5}"
    + ".cp-k .cp-ekle{border-color:#c8202a;color:#c8202a}"
    + ".cp-k .cp-inp,.cp-k .cp-ta{border-color:#e6a0a5}"
    + ".cp-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:86vw;background:#073B70;color:#fff;border-radius:10px;padding:10px 16px;font-size:13px;font-weight:700;z-index:99998;opacity:0;pointer-events:none;transition:opacity .2s}"
    + ".cp-toast--on{opacity:1}"
    // hızlı pencere içinde (Müşteri Bul): kenar boşluğu yok
    + ".cp-bas{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;height:46px;padding:0 6px 0 14px;background:#073B70;color:#fff;font-weight:800;font-size:16px}"
    + ".cp-bas-ik{flex:none;display:block;width:24px;height:24px}"
    + ".cp-bas-ad{flex:1;min-width:0}"
    + ".cp-x{flex:none;width:40px;height:40px;border:0;border-radius:8px;background:transparent;color:#fff;font-size:24px;font-weight:700;line-height:1;cursor:pointer;touch-action:manipulation}"
    + ".cp-serit-bosluk{height:8px}"
    + ".cp-sekme{border-width:1.5px;border-style:solid}"
    + ".cp-sekme--cari{background:#e9eff9;border-color:#9fb1c9;color:#073B70}"
    + ".cp-sekme--cari.cp-sekme--on{background:#073B70;border-color:#052a52;color:#fff}"
    + ".cp-sekme--fatura,.cp-sekme--yetkili{background:#e3edfb;border-color:#9fb8e6;color:#0b3d91}"
    + ".cp-sekme--fatura.cp-sekme--on,.cp-sekme--yetkili.cp-sekme--on{background:#1257c7;border-color:#0b3d91;color:#fff}"
    + ".cp-sekme--kirmizi{background:#fde5e5;border-color:#e6a0a5;color:#c8202a}"
    + ".cp-sekme--kirmizi.cp-sekme--on{background:#c8202a;border-color:#9d1820;color:#fff}"
    + ".cp-sekme--not{background:#fbe79a;border-color:#d4a800;color:#3a2f00}"
    + ".cp-sekme--not.cp-sekme--on{background:#e0b400;border-color:#b08d00;color:#111}"
    + ".cp-kart{border-color:#9fb8e6}"
    + ".cp-kart--acik{border-color:#1257c7}"
    + ".cp-icinde .cp-govde{padding:8px 0 4px}";
    document.head.appendChild(st);
  }

  // ---------- veri yardımcıları ----------
  function musteriGuncel(){
    if(!aktif) return null;
    var m = null;
    try{
      if(aktif.id) m = CustomerData.musteriIdIleBul(aktif.id);
      if(!m && aktif.ad) m = CustomerData.musteriBul(aktif.ad);
    }catch(e){}
    return m || aktif.opts.musteri || null;
  }
  function kayitlar(m, tip){
    if(tip === "fatura"){
      var f = Array.isArray(m.faturaAdresleri) ? m.faturaAdresleri : [];
      if(!f.length && m.acikAdres && String(m.acikAdres).trim()) return [{etiket:"Fatura Adresi", adres:String(m.acikAdres).trim(), sanal:true}];
      return f;
    }
    if(tip === "teslimat") return m.teslimatAdresleri || [];
    if(tip === "yetkili") return m.iletisimler || [];
    if(m.notlar && m.notlar.length) return m.notlar;
    if(m.not && String(m.not).trim()) return [{baslik:"", metin:String(m.not).trim(), sanal:true}];
    return [];
  }
  function duzenlenebilir(tip){
    var k = aktif && aktif.opts.kisit;
    if(k === "salt") return false;
    if(k === "notSadece") return tip === "not";
    return true;
  }
  // Kısıtlanmamış (yönetici) hesap mı? auth.js çözene kadar undefined → false (düğme görünmez).
  function yoneticiMi(){ return window.ISTAKIP_IZINLER === null; }
  // Silinecek işlem sayıları — CustomerData.arsivVeGorevleriTemizle ile AYNI eşleştirme kuralı
  // (id varsa kesin id, yoksa tam isim).
  function islemSayilari(m){
    var say = {numune:0, teklif:0, proforma:0, siparis:0};
    try{
      if(typeof ReportsData === "undefined" || !ReportsData.sonIslemler) return null;
      var adNormal = (m.ad || "").toLocaleLowerCase("tr-TR").trim();
      ReportsData.sonIslemler().forEach(function(k){
        var ayni = (m.id && k.musteriId) ? k.musteriId === m.id
          : ((k.musteriAd !== undefined ? (k.musteriAd || "") : (k.musteri || "")).toLocaleLowerCase("tr-TR").trim() === adNormal);
        if(ayni && say[k.tip] !== undefined) say[k.tip]++;
      });
    }catch(e){ return null; }
    return say;
  }
  function toast(msg){
    if(!toastEl){ toastEl = document.createElement("div"); toastEl.className = "cp-toast"; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("cp-toast--on");
    clearTimeout(toastZ);
    toastZ = setTimeout(function(){ toastEl.classList.remove("cp-toast--on"); }, 2200);
  }
  function kaydetDugmesiKur(){
    if(kaydetBtn) return;
    kaydetBtn = document.createElement("button");
    kaydetBtn.type = "button";
    kaydetBtn.id = "cpKaydetBtn";
    kaydetBtn.style.display = "none";
    kaydetBtn.disabled = true;
    kaydetBtn.textContent = "Kaydet";
    kaydetBtn.onclick = kaydet;
    document.body.appendChild(kaydetBtn);
  }
  function kaydetDurumu(){
    if(!kaydetBtn) return;
    var acik = !!aktif && !aktif.kaydediyor && duzenlenebilir(aktif.sekme) && (aktif.sekme === "cari" || !!aktif.form);
    kaydetBtn.disabled = !acik;
  }

  // ---------- çizim ----------
  function sekmelerHtml(){
    return "<div class='cp-sek'>" + SEKMELER.map(function(s){
      var c = "cp-sekme cp-sekme--" + s.k + (s.k === "teslimat" ? " cp-sekme--kirmizi" : "") + (aktif.sekme === s.k ? " cp-sekme--on" : "");
      return "<button type='button' class='" + c + "' data-sekme='" + s.k + "'>" + svg(s.ikon) + "<span>" + esc(s.ad) + "</span></button>";
    }).join("") + "</div>";
  }

  function kartMetni(tip, k){
    if(tip === "yetkili"){
      var ust = "<b>" + esc(k.isim || "(isimsiz)") + "</b>" + (k.gorev ? " <small>· " + esc(k.gorev) + "</small>" : "");
      var alt = [k.telefon, k.eposta].filter(Boolean).map(esc).join(" · ");
      return ust + (alt ? "<br>" + alt : "");
    }
    if(tip === "not") return esc(k.metin || "");
    var ozelEtiket = k.etiket && k.etiket !== VARSAYILAN_ETIKET[tip];
    // 11.12.2026: Cari Kart ile aynı — açık adres, altında ayrı satırda kalın "İLÇE - İL".
    var p = (typeof CustomerData !== "undefined" && CustomerData.adresParcala && k.adres) ? CustomerData.adresParcala(k.adres, musteriGuncel() || {}, tip) : {acik: k.adres || "", konum: ""};
    return (ozelEtiket ? "<span class='cp-etk'>" + esc(k.etiket) + "</span>" : "") + esc(p.acik)
      + (p.konum ? "<b style='display:block;white-space:nowrap;font-weight:800;color:#14243a'>" + esc(p.konum) + "</b>" : "");
  }

  function formHtml(tip, eylem, k){
    k = k || {};
    var baslik = eylem === "ekle" ? "YENİ" : "DÜZENLENİYOR";
    var foto = (tip !== "not" && typeof FotoDoldur !== "undefined")
      ? "<button type='button' class='cp-chip' data-islem='foto'>" + svg("cam") + "Fotoğraftan</button>" : "";
    var sil = (eylem === "duzenle" && !k.sanal) ? "<button type='button' class='cp-chip cp-chip--sil' data-islem='sil-form'>" + svg("trash") + "Sil</button>" : "";
    var alt = (foto || sil) ? "<div class='cp-formalt'>" + foto + sil + "</div>" : "";
    var govde;
    if(tip === "yetkili"){
      govde = "<div class='cp-iki'><input class='cp-inp' id='cpFIsim' placeholder='İsim Soyisim' value=\"" + esc(k.isim || "") + "\"><input class='cp-inp' id='cpFGorev' placeholder='Görev' value=\"" + esc(k.gorev || "") + "\"></div>"
        + "<div class='cp-iki'><input class='cp-inp' id='cpFTel' type='tel' placeholder='Telefon' value=\"" + esc(k.telefon || "") + "\"><input class='cp-inp' id='cpFEposta' type='email' placeholder='E-posta' value=\"" + esc(k.eposta || "") + "\"></div>";
    } else if(tip === "not"){
      govde = "<textarea class='cp-ta' id='cpFMetin' rows='3' placeholder='Not metni'>" + esc(k.metin || "") + "</textarea>";
    } else {
      var m = musteriGuncel() || {};
      var fk = formKonumu(tip, k.adres, m);
      govde = "<input class='cp-inp' id='cpFEtiket' placeholder='Etiket (örn. " + (tip === "fatura" ? "Fabrika 2 Fatura Adresi" : "Depo Teslimat Adresi") + ")' value=\"" + esc(k.etiket || (eylem === "ekle" ? "" : "")) + "\">"
        + "<textarea class='cp-ta' id='cpFAdres' rows='3' placeholder='Açık adres (mahalle, cadde, no)'>" + esc(fk.acik) + "</textarea>"
        // 11.12.2026 (Abdullah isteği): İlçe ve İl ayrı kutularda; ekranda açık adresin altında "İLÇE - İL" tek satır.
        + "<div class='cp-iki'><label class='cp-alan'><span>İLÇE</span><input class='cp-inp' id='cpFIlce' placeholder='İlçe' autocomplete='off' value=\"" + esc(fk.ilce) + "\"></label>"
        + "<label class='cp-alan'><span>İL</span><input class='cp-inp' id='cpFIl' placeholder='İl' list='cpIlListe' autocomplete='off' value=\"" + esc(fk.il) + "\"></label></div>"
        + "<datalist id='cpIlListe'>" + ilSecenekleri() + "</datalist>"
        + (tip === "fatura"
            ? "<div class='cp-iki'><input class='cp-inp' id='cpFTelefon' type='tel' placeholder='Telefon' value=\"" + esc(m.telefon || "") + "\"><input class='cp-inp' id='cpFFEposta' type='email' placeholder='E-posta' value=\"" + esc(m.eposta || "") + "\"></div>"
            : "");
    }
    return "<div class='cp-kart cp-kart--acik'><div class='cp-formbas'>" + baslik + "</div>" + govde + alt + "</div>";
  }

  // Adres formu için açık adres / ilçe / il (fatura: müşterinin ilçe-il'i; teslimat: adresin sonundan ayrılır).
  function formKonumu(tip, adres, m){
    var CD = (typeof CustomerData !== "undefined") ? CustomerData : null;
    var r = {acik: adres || "", ilce: "", il: ""};
    if(!CD || !CD.adresParcala) return r;
    if(tip === "fatura"){
      var mk = CD.musteriKonumu ? CD.musteriKonumu(m) : {ilce: "", il: ""};
      r.ilce = mk.ilce || ""; r.il = mk.il || "";
      if(adres) r.acik = CD.adresParcala(adres, m, "fatura").acik;
      return r;
    }
    var p = CD.adresParcala(adres || "", m, "teslimat");
    if(p.konum){ r.acik = p.acik; r.ilce = p.ilce || ""; r.il = p.il || ""; }
    return r;
  }
  function ilSecenekleri(){
    var l = (typeof CustomerData !== "undefined" && CustomerData.ilListesiGetir) ? CustomerData.ilListesiGetir() : [];
    return l.map(function(x){ var ad = typeof x === "string" ? x : (x && (x.ad || x.il)) || ""; return ad ? "<option value=\"" + esc(ad) + "\">" : ""; }).join("");
  }

  function listeSekmesiHtml(tip, m){
    var liste = kayitlar(m, tip);
    var duz = duzenlenebilir(tip);
    var h = "";
    if(!liste.length && !(aktif.form && aktif.form.eylem === "ekle")) h += "<div class='cp-bos'>Henüz " + ({fatura:"fatura adresi", teslimat:"teslimat adresi", yetkili:"yetkili kişi", not:"not"})[tip] + " eklenmemiş.</div>";
    liste.forEach(function(k, i){
      if(aktif.form && aktif.form.eylem === "duzenle" && aktif.form.index === i){ h += formHtml(tip, "duzenle", k); return; }
      var silOnay = aktif.silOnay === i;
      h += "<div class='cp-kart" + (duz ? " cp-kart--ik" : "") + (silOnay ? " cp-kart--sil" : "") + "'>" + kartMetni(tip, k);
      if(duz && !silOnay){
        h += "<div class='cp-ikon-grup'><button type='button' class='cp-ikbtn' data-islem='duzenle' data-i='" + i + "' aria-label='Düzenle'>" + svg("edit") + "</button>"
          + (k.sanal ? "" : "<button type='button' class='cp-ikbtn cp-ikbtn--sil' data-islem='sil' data-i='" + i + "' aria-label='Sil'>" + svg("trash") + "</button>") + "</div>";
      }
      if(silOnay){
        h += "<div class='cp-silsor'><span>Silinsin mi?</span><button type='button' class='cp-chip cp-chip--sil' data-islem='sil-evet' data-i='" + i + "'>Evet, sil</button><button type='button' class='cp-chip' data-islem='sil-vazgec'>Vazgeç</button></div>";
      }
      h += "</div>";
    });
    if(aktif.form && aktif.form.eylem === "ekle") h += formHtml(tip, "ekle", {});
    if(tip === "fatura" && !aktif.form){
      var ek = [m.telefon, m.eposta].filter(function(x){ return x && String(x).trim(); }).map(function(x){ return esc(String(x).trim()); }).join(" · ");
      if(ek) h += "<div class='cp-iletisim'>" + ek + "</div>";
    }
    if(duz && !aktif.form){
      var sinir = LIMIT[tip];
      if(Number.isFinite(sinir) && liste.length >= sinir) h += "<div class='cp-limit'>En fazla " + sinir + " kayıt eklenebilir.</div>";
      else h += "<button type='button' class='cp-ekle' data-islem='ekle'>" + svg("plus") + esc(EKLE_METNI[tip]) + "</button>";
    }
    if(duz && aktif.form) h += "<div class='cp-kaydetnot'>Kaydet: üstteki mor Kaydet tuşu</div>";
    return h;
  }

  function cariSekmesiHtml(m){
    var duz = duzenlenebilir("cari");
    var konum = (CustomerData.konumTekKutuMetni ? CustomerData.konumTekKutuMetni(m) : (m.sehir || ""));
    var h = "<div class='cp-kodsatir'><span>Müşteri kodu</span><b>" + esc(m.id || "—") + "</b></div>";
    if(duz){
      h += "<input class='cp-inp' id='cpAd' placeholder='Müşteri adı' autocomplete='off' value=\"" + esc(m.ad || "") + "\">"
        + "<div class='cp-not'>İsmi değiştirirsen geçmiş kayıtlar da yeni isme taşınır.</div>"
        + "<input class='cp-inp' id='cpSehir' placeholder='İlçe - İl (örn. Yakutiye - Erzurum)' autocomplete='off' value=\"" + esc(konum) + "\">"
        + KosulSecici.html(m, {salt:false});
    } else {
      h += "<div class='cp-inp' style='display:flex;align-items:center;background:#f6f8fb'>" + esc(m.ad || "") + "</div>"
        + (konum ? "<div class='cp-inp' style='display:flex;align-items:center;background:#f6f8fb'>" + esc(konum) + "</div>" : "")
        + KosulSecici.html(m, {salt:true});
    }
    // 08.12.2026 (Abdullah isteği): "İşlem Ayrıntı ›" kaldırıldı — eski Müşteri İşlemler sayfasına (customer-detail.html)
    // götürüyordu; Temas / Ürün Bul / İşlem Geçmişi / Görevlerim zaten Müşteri Bul penceresinde doğrudan var (tekrar).
    if(aktif.opts.islemAyrinti === true) h += "<button type='button' class='cp-islem' data-islem='ayrinti'>" + svg("list") + "İşlem Ayrıntı ›</button>";
    if(duz) h += "<div class='cp-kaydetnot'>Kaydet: üstteki mor Kaydet tuşu</div>";
    // 08.12.2026 (Abdullah onayı, "B"): Cari Kart'ta "Müşteriyi Sil" tuşu Bilgi menüsüne taşındı — panelin altında
    // yalnız onay kutusu görünür (Bilgi › Müşteriyi Sil ile açılınca). Müşteri Bul penceresinde (icinde) tuş yerinde kalır.
    if(duz && yoneticiMi() && (aktif.tip !== "ust" || aktif.musteriSilOnay)) h += musteriSilHtml(m);
    return h;
  }

  function musteriSilHtml(m){
    if(!aktif.musteriSilOnay) return "<button type='button' class='cp-msil' data-islem='musteri-sil'>" + svg("trash") + "Müşteriyi Sil</button>";
    var s = islemSayilari(m);
    var liste = s
      ? "<ul><li>" + s.numune + " numune</li><li>" + s.teklif + " teklif</li><li>" + s.proforma + " proforma</li><li>" + s.siparis + " sipariş</li></ul>"
      : "<ul><li>bu müşteriye ait tüm numune, teklif, proforma ve sipariş kayıtları</li></ul>";
    return "<div class='cp-msilkutu'><b>⚠️ Bu işlem GERİ ALINAMAZ.</b><br>"
      + "<b>" + esc(m.ad || "") + "</b> müşterisi ve şu kayıtları kalıcı olarak silinecek:" + liste
      + "Satış ve prim raporları buna göre azalır."
      + "<div class='cp-msilbtn'><button type='button' class='cp-msilvazgec' data-islem='musteri-sil-vazgec'>Vazgeç</button>"
      + "<button type='button' class='cp-msilevet' data-islem='musteri-sil-evet'" + (aktif.kaydediyor ? " disabled" : "") + ">"
      + (aktif.kaydediyor ? "Siliniyor…" : "Evet, kalıcı olarak sil") + "</button></div></div>";
  }

  function render(){
    if(!aktif) return;
    var m = musteriGuncel();
    if(!m){ aktif.govde.innerHTML = "<div class='cp-bos'>Müşteri bulunamadı.</div>"; return; }
    var icerik = "";
    if(aktif.sekme){
      icerik = "<div class='cp-ic" + (aktif.sekme === "teslimat" ? " cp-k" : "") + "'>" + (aktif.sekme === "cari" ? cariSekmesiHtml(m) : listeSekmesiHtml(aktif.sekme, m)) + "</div>";
    }
    // 02.12.2026: BİM penceresi (üstten açılan) lacivert müşteri şeridiyle başlar; Müşteri Bul içinde (icinde) kendi şeridi var
    var seritHtml = (aktif.tip === "ust" && typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart) ? MusteriSeridi.kart(m, {}) + "<div class='cp-serit-bosluk'></div>" : "";
    aktif.govde.innerHTML = seritHtml + sekmelerHtml() + icerik;
    aktif.kirli = false;
    aktif.kosul = null;
    if(aktif.sekme === "cari" && duzenlenebilir("cari")) aktif.kosul = KosulSecici.bagla(aktif.govde, m);
    else if(aktif.sekme === "cari") KosulSecici.bagla(aktif.govde, m);
    kaydetDurumu();
  }

  function sekmeSec(k){
    if(aktif.sekme === k){
      if(aktif.tip === "icinde"){ aktif.sekme = null; aktif.form = null; aktif.silOnay = null; render(); }
      return;
    }
    aktif.sekme = k; aktif.form = null; aktif.silOnay = null; aktif.musteriSilOnay = false;
    render();
  }

  // 28.12.2026 (Abdullah'ın bildirdiği hata — "açık adresi cari karta yazmıyor"): okunan bilgi artık panelin o anki
  // durumuna bakmadan forma yazılır; form kapanmışsa aynı sekmede Ekle formu yeniden açılıp oraya yazılır.
  // Okunan İlçe/İl, müşterinin hazır gelen ilçe/ilinin yerine geçer; telefon/e-posta boşsa doldurulur.
  function fotoDoldur(){
    var tip = aktif.sekme;
    var a0 = aktif;
    function bos(id, deger){ var el = document.getElementById(id); if(deger && el && !el.value.trim()) el.value = deger; }
    function yaz(id, deger){ var el = document.getElementById(id); if(deger && el) el.value = deger; }
    FotoDoldur.ac(function(veri){
      if(!aktif || aktif !== a0) return;
      if(aktif.sekme !== tip || !document.getElementById(tip === "yetkili" ? "cpFIsim" : "cpFAdres")){
        aktif.sekme = tip; aktif.form = {eylem:"ekle", index:null}; aktif.silOnay = null; render();
      }
      aktif.kirli = true;
      if(tip === "fatura"){
        bos("cpFEtiket", "Fatura Adresi");
        var adres = veri.acikAdres || "";
        if(veri.vergiDairesi || veri.vergiNo) adres += (adres ? "\n" : "") + [veri.vergiDairesi, veri.vergiNo].filter(Boolean).join(" / ");
        bos("cpFAdres", adres);
        if(veri.il){ yaz("cpFIl", veri.il); var ic = document.getElementById("cpFIlce"); if(ic) ic.value = veri.sehir || ""; }
        bos("cpFTelefon", veri.telefon); bos("cpFFEposta", veri.eposta);
      } else if(tip === "teslimat"){
        bos("cpFEtiket", "Teslimat Adresi");
        bos("cpFAdres", veri.teslimatAdresi || veri.acikAdres || veri.acikAdresTam);
        if(!veri.teslimatAdresi && veri.il){ yaz("cpFIl", veri.il); var ic2 = document.getElementById("cpFIlce"); if(ic2) ic2.value = veri.sehir || ""; }
      } else if(tip === "yetkili"){
        bos("cpFIsim", veri.yetkiliIsim); bos("cpFGorev", veri.yetkiliGorev);
        bos("cpFTel", veri.telefon); bos("cpFEposta", veri.eposta);
      }
    });
  }

  function tiklama(ev){
    var t = ev.target.closest ? ev.target.closest("[data-sekme],[data-islem]") : null;
    if(!t || !aktif || !aktif.govde.contains(t)) return;
    var sk = t.getAttribute("data-sekme");
    if(sk){ sekmeSec(sk); return; }
    var islem = t.getAttribute("data-islem");
    var i = parseInt(t.getAttribute("data-i"), 10);
    var tip = aktif.sekme, m = musteriGuncel();
    if(islem === "ayrinti"){
      if(!m) return;
      try{ CustomerData.sec(m); CustomerData.sonGoruntulendi(m.ad); }catch(e){}
      window.location.href = "customer-detail.html";
    } else if(islem === "ekle"){
      aktif.form = {eylem:"ekle", index:null}; aktif.silOnay = null; render();
    } else if(islem === "duzenle"){
      aktif.form = {eylem:"duzenle", index:i}; aktif.silOnay = null; render();
    } else if(islem === "sil"){
      aktif.silOnay = i; aktif.form = null; render();
    } else if(islem === "sil-form"){
      aktif.silOnay = aktif.form.index; aktif.form = null; render();
    } else if(islem === "sil-vazgec"){
      aktif.silOnay = null; render();
    } else if(islem === "sil-evet"){
      sil(tip, i);
    } else if(islem === "foto"){
      fotoDoldur();
    } else if(islem === "musteri-sil"){
      if(!yoneticiMi()) return;
      aktif.musteriSilOnay = true; render();
    } else if(islem === "musteri-sil-vazgec"){
      if(aktif.kaydediyor) return;
      // Bilgi › Müşteriyi Sil ile açıldıysa Vazgeç paneli de kapatır
      if(aktif.tip === "ust" && aktif.opts.musteriSil){ kapat(); return; }
      aktif.musteriSilOnay = false; render();
    } else if(islem === "musteri-sil-evet"){
      musteriyiSil();
    }
  }

  // ---------- yazma ----------
  function bitti(ok, err, mesaj){
    if(!aktif) return;
    aktif.kaydediyor = false;
    if(!ok){ kaydetDurumu(); toast("Kaydedilemedi: " + (err && err.message ? err.message : (err || "bilinmeyen hata"))); return; }
    aktif.form = null; aktif.silOnay = null;
    var m = musteriGuncel();
    if(m){ aktif.id = m.id || aktif.id; aktif.ad = m.ad; }
    render();
    toast(mesaj || "Güncellendi.");
    if(typeof aktif.opts.onDegisti === "function"){ try{ aktif.opts.onDegisti(m); }catch(e){} }
  }

  function sil(tip, i){
    var m = musteriGuncel(); if(!m || !aktif) return;
    aktif.kaydediyor = true; kaydetDurumu();
    var cb = function(ok, err){ bitti(ok, err, "Silindi."); };
    var ad = m.ad, id = m.id;
    if(tip === "fatura" || tip === "teslimat") CustomerData.musteriAdresSil(ad, tip, i, cb, id);
    else if(tip === "yetkili") CustomerData.yetkiliSil(ad, i, cb, id);
    else if(tip === "not"){
      if(m.notlar && m.notlar.length) CustomerData.notSil(ad, i, cb, id);
      else CustomerData.musteriNotSil(ad, cb, id);
    }
  }

  // Sıra bilinçli: önce geçmiş işlemler, SONRA müşteri kaydı. Geçmiş silinemezse müşteri hiç silinmez
  // (yarım silmede "hayalet" işlem kalmasın); müşteri kaydı silinemezse tekrar denenebilir.
  function musteriyiSil(){
    var m = musteriGuncel();
    if(!m || !aktif || aktif.kaydediyor || !yoneticiMi() || !duzenlenebilir("cari")) return;
    var a = aktif, ad = m.ad, id = m.id || null;
    a.kaydediyor = true; kaydetDurumu(); render();
    function hata(mesaj){
      if(aktif !== a) return;
      a.kaydediyor = false; kaydetDurumu(); render();
      toast(mesaj);
    }
    var user = null;
    try{ user = firebase.auth().currentUser; }catch(e){}
    if(!user){ hata("Silinemedi: oturum bulunamadı."); return; }
    firebase.database().ref("kisitliKullanicilar/" + user.uid).once("value").then(function(snap){
      if(snap.exists()){ hata("Müşteri silme yetkin yok."); return; }
      CustomerData.arsivVeGorevleriTemizle(ad, id, function(ok, err){
        if(!ok){ hata("Geçmiş işlemler silinemedi, müşteri silinmedi: " + (err && err.message ? err.message : "bilinmeyen hata")); return; }
        CustomerData.musteriSil(ad, function(ok2, err2){
          if(!ok2){ hata("Geçmiş silindi ama müşteri kaydı silinemedi, tekrar dene: " + (err2 && err2.message ? err2.message : "bilinmeyen hata")); return; }
          var opts = a.opts;
          if(aktif === a) kapat(true);
          toast("Müşteri silindi.");
          if(typeof opts.onSilindi === "function"){ try{ opts.onSilindi(); }catch(e){} }
        }, id);
      });
    }).catch(function(err){ hata("Yetki doğrulanamadı: " + (err && err.message ? err.message : "bağlantı hatası")); });
  }

  function deger(id){ var el = document.getElementById(id); return el ? el.value.trim() : ""; }

  function kaydet(){
    if(!aktif || aktif.kaydediyor || !duzenlenebilir(aktif.sekme)) return;
    var m = musteriGuncel(); if(!m) return;
    var tip = aktif.sekme, ad = m.ad, id = m.id;
    function cb(ok, err){ bitti(ok, err); }

    if(tip === "cari"){
      var yeniAd = deger("cpAd");
      if(!yeniAd){ toast("Müşteri ismi boş olamaz."); return; }
      var bilgi = {ad: yeniAd, sehir: deger("cpSehir"), il: ""};
      var k = aktif.kosul ? aktif.kosul.degerler() : {};
      if(k.vade !== undefined) bilgi.vade = k.vade;
      if(k.fatura !== undefined) bilgi.fatura = k.fatura;
      if(k.kargo !== undefined) bilgi.kargo = k.kargo;
      aktif.kaydediyor = true; kaydetDurumu();
      var yaz = function(){ CustomerData.musteriGuncelle(ad, bilgi, cb, id); };
      if(yeniAd !== ad && typeof ReportsData !== "undefined" && ReportsData.kayitlariBirlestir){
        // İsim değişti: önce geçmiş sipariş/teklif/proforma/numune ve görev kayıtları yeni isme taşınır, SONRA cari kayıt güncellenir.
        ReportsData.kayitlariBirlestir(ad, id || null, yeniAd, id || null, function(tasindi, tasimaErr){
          if(!tasindi){ bitti(false, tasimaErr); return; }
          yaz();
        });
      } else yaz();
      return;
    }
    if(!aktif.form) return;
    var eylem = aktif.form.eylem, idx = aktif.form.index;
    var liste = kayitlar(m, tip);
    var sanalMi = idx !== null && liste[idx] && liste[idx].sanal;

    if(tip === "yetkili"){
      var isim = deger("cpFIsim");
      if(!isim){ toast("İsim boş olamaz."); return; }
      var kisi = {isim: isim, gorev: deger("cpFGorev"), telefon: deger("cpFTel"), eposta: deger("cpFEposta")};
      aktif.kaydediyor = true; kaydetDurumu();
      if(eylem === "ekle") CustomerData.yetkiliEkle(ad, kisi, cb, id);
      else CustomerData.yetkiliGuncelle(ad, idx, kisi, cb, id);
      return;
    }
    if(tip === "not"){
      var metin = deger("cpFMetin");
      if(!metin){ toast("Not metni boş olamaz."); return; }
      var notObj = {baslik: "", metin: metin};
      aktif.kaydediyor = true; kaydetDurumu();
      if(eylem === "ekle" || sanalMi) CustomerData.notEkle(ad, notObj, cb, id);
      else CustomerData.notGuncelle(ad, idx, notObj, cb, id);
      return;
    }
    // fatura / teslimat
    var etiket = deger("cpFEtiket") || VARSAYILAN_ETIKET[tip];
    var adres = deger("cpFAdres");
    var fIlce = deger("cpFIlce"), fIl = deger("cpFIl");
    var konumYeni = [fIlce, fIl].filter(Boolean).join(" - ");
    if(tip === "teslimat" && konumYeni && adres){
      // Açık adresin sonuna yanlışlıkla ilçe/il de yazıldıysa tekrar eklenmez; kayıt "açık adres, İlçe - İl" biçiminde.
      var tp = CustomerData.adresParcala ? CustomerData.adresParcala(adres, m, "teslimat") : {konum: ""};
      if(tp.konum) adres = tp.acik;
      adres = adres.replace(/[\s,;]+$/, "") + ", " + konumYeni;
    }
    aktif.kaydediyor = true; kaydetDurumu();
    function adresYaz(){
      if(eylem === "ekle" || sanalMi) CustomerData.musteriAdresEkle(ad, tip, etiket, adres, cb, id);
      else CustomerData.musteriAdresGuncelle(ad, tip, idx, etiket, adres, cb, id);
    }
    if(tip === "fatura"){
      // Şirket telefonu/e-postası yalnız Fatura Adresi formunda (adres kaydından önce) güncellenir.
      var fGuncel = {telefon: deger("cpFTelefon"), eposta: deger("cpFFEposta")};
      if(document.getElementById("cpFIlce")){ fGuncel.sehir = konumYeni; fGuncel.il = ""; }
      CustomerData.musteriGuncelle(ad, fGuncel, function(ok, err){
        if(!ok){ bitti(false, err); return; }
        adresYaz();
      }, id);
    } else adresYaz();
  }

  // ---------- açma / kapatma ----------
  function dinleyiciKur(){
    if(dinleyiciVar) return;
    dinleyiciVar = true;
    try{
      CustomerData.listeDegistiginde(function(){
        // Kullanıcı yazarken ya da form açıkken ekran yenilenmez (yazılanlar kaybolmasın).
        if(!aktif || aktif.form || aktif.silOnay !== null || aktif.musteriSilOnay || aktif.kaydediyor || aktif.kirli) return;
        var m = musteriGuncel();
        if(m){ aktif.id = m.id || aktif.id; aktif.ad = m.ad; }
        render();
      });
    }catch(e){}
  }

  function baslat(kapsayici, opts, tip){
    stilEkle(); kaydetDugmesiKur(); dinleyiciKur();
    var m = opts.musteri || {};
    aktif = {kok:null, govde:kapsayici, id:m.id || null, ad:m.ad || null, sekme:(opts.sekme === undefined ? "cari" : opts.sekme),
             form:(opts.form || null), silOnay:null, musteriSilOnay:!!(opts.musteriSil && yoneticiMi()), kirli:false, kaydediyor:false, opts:opts, kosul:null, tip:tip};   // opts.form: {eylem:"ekle"} → panel doğrudan Ekle formuyla açılır (Cari Kart '+ Ekle' tuşları)
    kapsayici.addEventListener("click", tiklama);
    kapsayici.addEventListener("input", function(){ if(aktif) aktif.kirli = true; });
    render();
  }

  // Cari Kart sayfası: üst barın hemen altında açılan panel (BİM). Dışına dokunmak kapatır.
  function ac(opts){
    kapat(true);
    stilEkle();
    var kok = document.createElement("div");
    kok.className = "cp-kok"; kok.id = "cpKok";
    var basIk = (typeof IkonSvg !== "undefined") ? "<span class='cp-bas-ik'>" + IkonSvg.svg("cari") + "</span>" : "";
    kok.innerHTML = "<div class='cp-perde'></div><div class='cp-pop'><div class='cp-bas'>" + basIk + "<span class='cp-bas-ad'>Cari Düzenle</span><button type='button' class='cp-x' aria-label='Kapat'>✕</button></div><div class='cp-govde'></div></div>";
    document.body.appendChild(kok);
    var ust = 0;
    ["#app-ust-sabit", ".app-ust-sabit", ".ub-bar"].forEach(function(sel){
      var x = document.querySelector(sel);
      if(x){ var r = x.getBoundingClientRect(); if(r.bottom > ust && r.bottom < window.innerHeight * 0.45) ust = r.bottom; }
    });
    if(!ust) ust = 84;
    kok.style.top = Math.round(ust) + "px";
    var govde = kok.querySelector(".cp-govde");
    baslat(govde, opts, "ust");
    aktif.kok = kok;
    if(aktif.musteriSilOnay){   // Bilgi › Müşteriyi Sil: onay kutusunu göster
      setTimeout(function(){ var k = kok.querySelector(".cp-msilkutu"); if(k && k.scrollIntoView) k.scrollIntoView({block:"center"}); }, 30);
    }
    kok.querySelector(".cp-perde").addEventListener("click", function(){ kapat(); });
    kok.querySelector(".cp-x").addEventListener("click", function(){ kapat(); });
    return true;
  }

  // Müşteri Bul hızlı penceresi: verilen kapsayıcının İÇİNE çizilir (kendi perdesi yok).
  function baglan(kapsayici, opts){
    kapat(true);
    stilEkle();
    kapsayici.classList.add("cp-icinde");
    var govde = document.createElement("div");
    govde.className = "cp-govde";
    kapsayici.innerHTML = "";
    kapsayici.appendChild(govde);
    baslat(govde, opts, "icinde");
    aktif.kok = kapsayici;
  }

  function kapat(sessiz){
    if(!aktif){ kaydetDurumu(); return; }
    var a = aktif;
    aktif = null;
    try{
      if(a.tip === "ust" && a.kok && a.kok.parentNode) a.kok.parentNode.removeChild(a.kok);
      else if(a.govde){ a.govde.removeEventListener("click", tiklama); }
      if(a.tip === "icinde" && a.kok){ a.kok.innerHTML = ""; a.kok.classList.remove("cp-icinde"); }
    }catch(e){}
    kaydetDurumu();
    if(!sessiz && typeof a.opts.onKapat === "function"){ try{ a.opts.onKapat(); }catch(e){} }
  }

  return {
    yoneticiMi: yoneticiMi,
    ac: ac, baglan: baglan, kapat: kapat,
    acikMi: function(){ return !!aktif; },
    kaydetDugmesi: function(){ return kaydetBtn; },
    yenile: function(){ if(aktif) render(); }
  };
})();
