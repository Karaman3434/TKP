/*
  odeme-vade-ui.js — TKP.12.12.26-20:14.1850
  ===========================================
  ÖDEME · VADE müşteri alanı (10.11.2026, Abdullah onayı — mockup). TEK YERDE:
  Vade Takip sayfasında bir müşteriye dokununca açılan alan VE Cari Bilgi
  sayfasında VADE paneline dokununca açılan pencerenin içeriği AYNI koddan
  çizilir — not, sıralama ve görüşme geçmişi iki yerde birebir aynıdır.

  İçerik (yukarıdan aşağıya):
    1) Özet: açık fatura sayısı · gecikmiş sayısı · toplam
    2) Faturalar: ödeme tarihine göre (en çok geciken üstte, ödenenler en altta)
       Rozete dokununca ödendi/geri al (VadeTakipUI.baglaRozetler)

  Bağımlılıklar: VadeTakip, VadeTakipUI, CustomerData, TarihSecici.
*/
var OdemeVadeUI = (function(){

  var AYLAR = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  var GUN_ADLARI = ["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"];

  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function anahtarTs(a){ var p = String(a).split("-"); return new Date(+p[0], +p[1]-1, +p[2]); }
  function tarihKisa(d){ return d.getDate() + " " + AYLAR[d.getMonth()]; }
  function tarihUzun(ts){ var d = new Date(ts); return d.getDate() + " " + AYLAR[d.getMonth()] + " " + d.getFullYear(); }
  function planEtiketi(anahtar){ var d = anahtarTs(anahtar); return GUN_ADLARI[d.getDay()] + " " + tarihKisa(d); }
  function anahtar(id, ad){ return id ? "id:" + id : "ad:" + String(ad||"").toLocaleLowerCase("tr-TR").trim(); }

  function rozetYazisi(o){
    if(o.odendi) return "✓ ÖDENDİ ↗";
    if(o.durum === "gecti") return o.farkGun + " GÜN GECİKTİ ↗";
    if(o.durum === "bugun") return "BUGÜN VADESİ ↗";
    return (-o.farkGun) + " GÜN KALDI ↗";
  }

  // ------------------------------------------------------------------
  // FATURA AÇIKLAMASI (10.11.2026, Abdullah isteği): kullanıcı bir faturaya dokunup SADECE açıklama yazar.
  // Açıklama bir TEMAS kaydıdır (CustomerData.ziyaretEkle, tur "telefon", faturaTs = sipariş ts'i) —
  // bu yüzden Ana Sayfa günlük temas raporunda / takvimde, Müşteri Kartı temas alanında ve takvimde günün
  // temas listesinde OTOMATİK görünür (ayrı veri alanı yok). Metnin başına "[belge kodu] " eklenir ki her
  // temas listesinde hangi faturayla ilgili olduğu okunsun. Kaydet = üst bar Kaydet, Kapat = üst bar ✕.
  // ------------------------------------------------------------------
  var fn = null;   // açık açıklama formu: {ts, kod, mod:"yeni"|"duzelt", kayitTs, metin, musteriId, musteriAd, yerel, odak}

  function fnHarita(){
    var h = {};
    try{
      ((typeof CustomerData !== "undefined" && CustomerData.tumZiyaretTemaslar) ? CustomerData.tumZiyaretTemaslar() : []).forEach(function(z){
        if(z.faturaTs) (h[z.faturaTs] = h[z.faturaTs] || []).push(z);
      });
      Object.keys(h).forEach(function(k){ h[k].sort(function(a,b){ return (b.ts||0) - (a.ts||0); }); });
    }catch(e){}
    return h;
  }
  function notOnEki(kod){ return kod ? "[" + kod + "] " : ""; }
  function notMetni(z){ var ek = notOnEki(z.faturaKod), n = z.not || ""; return (ek && n.indexOf(ek) === 0) ? n.slice(ek.length) : n; }

  // Bir faturanın açıklamaları (en yeni üstte), TEK kural, her listede aynı:
  //  (a) bu faturaya doğrudan yazılanlar (faturaTs === fatura ts'i) +
  //  (b) faturaya bağlanmamış müşteri geneli ödeme notları ("Açıklama + Tarih seç" satırı, eski notlar dahil):
  //      müşterinin EN ÇOK GECİKEN açık faturasının altında gösterilir (gecikmiş fatura yoksa hiçbirinin altında değil).
  // Kısa süreli bellek: bir listenin satırları aynı veriyi tekrar tekrar hesaplamasın (80 ms).
  var bellek = {t: 0, h: null, m: {}};
  function bellekTaze(){
    var n = Date.now();
    if(!bellek.h || n - bellek.t > 80) bellek = {t: n, h: fnHarita(), m: {}};
    return bellek;
  }
  function musteriNotBilgisi(o){
    var b = bellekTaze(), k = anahtar(o.musteriId, o.musteri);
    if(!b.m[k]){
      var ank = null;
      VadeTakip.musteriIcin(o.musteriId, o.musteri).forEach(function(x){
        if(!x.odendi && x.durum === "gecti" && (!ank || x.farkGun > ank.farkGun)) ank = x;
      });
      b.m[k] = {ankajTs: ank ? ank.ts : null,
        plan: VadeTakip.musteriTemaslari(o.musteriId, o.musteri).filter(function(z){ return z.odeme && !z.faturaTs && z.not; })};
    }
    return b.m[k];
  }
  function faturaNotlari(o){
    var b = bellekTaze(), l = (b.h[o.ts] || []).slice();
    try{ var mb = musteriNotBilgisi(o); if(mb.ankajTs === o.ts) l = l.concat(mb.plan); }catch(e){}
    return l.sort(function(a, c){ return (c.ts || 0) - (a.ts || 0); });
  }

  // kilit=true (müşteri sayfasındaki ÖDENMİŞ fatura): rozet ödendi/geri-al yapmaz, satıra dokunup açıklama yazılmaz,
  // açıklama düzeltilemez; yalnızca mevcut açıklama kaydı silinebilir (🗑 Sil). 11.11.2026, Abdullah isteği.
  // Notun yanına "· vade 14 Kas → 29 Kas": nottan hemen önce yapılan uzatma (kayıt zamanları birbirine yakın)
  function uzatNotuYazisi(o, z){
    var u = sonUzatma(o);
    if(!u || !z || Math.abs((z.ts || 0) - (u.ts || 0)) > 15000) return "";
    return " · vade " + tarihKisa(new Date(u.eski)) + " → " + tarihKisa(new Date(u.yeni));
  }
    // VADE UZATMA kaydı (04.12.2026): faturanın son uzatması (vadeUzatmalar kayıt üzerinde tutulur)
  function sonUzatma(o){
    var l = o && o.uzatmalar; return l && l.length ? l[l.length - 1] : null;
  }
  // Pencerede seçili gün sayısı için yeni ödeme tarihi yazısı + düğme yazısı (yerinde güncellenir)
  function uzatOzeti(gun, vadeTs){
    gun = gun > 0 ? gun : 0;
    return {yeni: gun ? "Yeni ödeme tarihi: " + tarihUzun(vadeTs + gun * 86400000) : "Gün seç",
            dugme: gun ? "📅 " + gun + " GÜN UZAT" : "📅 VADEYİ UZAT"};
  }
  function uzatBolumuHTML(f, vadeTs){
    var g = f.uzatGun > 0 ? f.uzatGun : 0, oz = uzatOzeti(g, vadeTs), hazir = [7, 15, 20, 30], ozel = hazir.indexOf(g) === -1 && g > 0;
    return "<div class='od-bol'><div class='od-et'><span>VADEYİ UZAT</span><em class='od-yeni'>" + oz.yeni + "</em></div>"
      + "<div class='od-chip-satir'>" + hazir.map(function(x){ return "<button type='button' class='od-chip" + (g === x ? " od-chip--sec" : "") + "' data-gun='" + x + "'>" + x + "</button>"; }).join("")
      + "<span class='od-chip od-chip--elle" + (ozel ? " od-chip--sec" : "") + "'><input type='text' inputmode='numeric' class='od-gun' maxlength='3' placeholder='gün' value='" + (ozel ? g : "") + "'></span></div>"
      + "<button type='button' class='od-btn od-btn--uz'" + (g ? "" : " disabled") + ">" + oz.dugme + "</button></div>"
      + "<div class='od-bol'><button type='button' class='od-btn od-btn--ok'>✓ ÖDENDİ OLARAK İŞARETLE</button></div>";
  }

  var icerikOgeleri = {};   // ts → son çizilen fatura öğesi (İÇERİK penceresinin vade şeridi için)
  function faturaSatiri(o, kilit){
    icerikOgeleri[o.ts] = o;
    kilit = !!o.odendi;   // ödenmiş fatura HER yerde kilitli (11.11.2026): yalnız Sil (ödeme kaydını siler, fatura tekrar açılır)
    var nl = faturaNotlari(o), son = nl[0] || null;
    var formAcik = !!(fn && fn.ts === o.ts), duzeltiyor = formAcik && fn.mod === "duzelt", odemePop = formAcik && fn.mod === "odeme";
    var meta = VadeTakipUI.ROZET_META[o.odendi ? "odendi" : o.durum] || VadeTakipUI.ROZET_META.vadesiz;
    return "<div class='vt-satir" + (son ? " vt-satir--notlu" : "") + (o.odendi ? "" : " fn-tikla") + (kilit ? " vt-satir--kilit" : "") + (odemePop ? " vt-satir--odemepop" : "") + "' data-fts='" + o.ts + "' data-fkod='" + esc(o.kod) + "' data-fvade='" + (o.vadeTs || 0) + "'>"
      + "<div class='vt-serit' style='background:" + meta.serit + ";'></div>"
      // 11.12.2026 (Abdullah onayı): satırın başında AÇIK FATURA kutusu gibi "SİP / İÇERİK" kutucuğu (Son İşlemler'deki
      // işlem etiketi gibi) → dokununca ürün bilgisi penceresi; kodu tarihi kartta kalır.
      + "<button type='button' class='vt-icerik' data-its='" + o.ts + "' aria-label='Fatura içeriğini göster'><b>SİP</b><i>İÇERİK</i></button>"
      + "<div class='vt-govde'>"
      +   "<div class='vt-ust'><span class='ov-od'>📅 Ödeme " + tarihUzun(o.vadeTs) + "</span>"
      +     (o.vadeUzatGun > 0 && !o.odendi ? "<span class='uz-etiket'>+" + o.vadeUzatGun + " gün uzatıldı</span>" : "")
      +     (son ? "<span class='fn-ikon' title='Açıklama girilmiş'>💬</span>" : "")
      +     "<span class='vt-rozet" + (o.odendi ? " vt-rozet--odendi" : "") + "' data-ts='" + o.ts + "' data-odendi='" + (o.odendi ? "1" : "0") + "'" + (kilit ? " data-kilit='1'" : "") + " style='background:" + meta.bg + ";color:" + meta.renk + ";'>" + (kilit ? "✓ ÖDENDİ" : rozetYazisi(o)) + "</span></div>"
      +   "<div class='vt-alt'><span class='vt-kod'>" + esc(o.kod) + " · " + tarihUzun(o.kesimTs) + "</span><span class='vt-tutar'>" + VadeTakip.tutarHTML(o.tutar) + "</span></div>"
      +   (((son && !duzeltiyor) || kilit)
            ? "<div class='fn-not'><span class='fn-not-y'>" + (son ? "“" + esc(notMetni(son)) + "” <small>· " + tarihKisa(new Date(son.ts)) + (son.hatirlatmaTarihi ? " · 🔔 " + tarihKisa(anahtarTs(son.hatirlatmaTarihi)) : "") + uzatNotuYazisi(o, son) + (nl.length > 1 ? " · +" + (nl.length - 1) + " önceki" : "") + "</small>" : "") + "</span>"
              + "<span class='fn-dugmeler'>" + ((kilit || !son) ? "" : "<button type='button' class='fn-duzelt' data-kts='" + son.ts + "'>✎ Düzelt</button>")
              + "<button type='button' class='fn-sil' data-kts='" + (son ? son.ts : 0) + "'" + (uzatNotuYazisi(o, son) ? " data-uz='1'" : "") + " aria-label='Sil'>🗑 Sil</button></span></div>"
            : "")
      +   (odemePop
            ? "<div class='fn-form fn-pop'><span class='fn-pop-ok'></span><input type='text' class='fn-input' placeholder='Not (nakit, havale, ek süre isteği…)' autocomplete='off' value='" + esc(fn.metin) + "'>"
              + uzatBolumuHTML(fn, o.vadeTs)
              + "<button type='button' id='ovFnKaydet' class='fn-kaydet-gizli' hidden aria-label='Kaydet'></button></div>"
            : (formAcik
            ? "<div class='fn-form'><input type='text' class='fn-input' placeholder='Bu fatura için açıklama' autocomplete='off' value='" + esc(fn.metin) + "'>"
              + "<button type='button' class='fn-tarih" + (fn.tarih ? " fn-tarih--secili" : "") + "'>" + (fn.tarih ? "🔔 " + planEtiketi(fn.tarih) : "🔔 Tarih seç") + "</button>"
              + "<button type='button' id='ovFnKaydet' class='fn-kaydet-gizli' hidden aria-label='Kaydet'></button></div>"
            : ""))
      + "</div></div>";
  }

  // ÖDEME NOTU penceresi (11.11.2026): rozete dokununca açılan küçük pencere — rozetin hemen altında, dışına dokunmak vazgeçmektir.
  function odemePopYerlestir(kok){
    var pop = kok.querySelector(".fn-pop"), dim = document.getElementById("ovFnDim");
    if(!(fn && fn.mod === "odeme" && pop)){ if(dim) dim.remove(); return; }
    var satir = pop.closest(".vt-satir"), roz = satir && satir.querySelector(".vt-rozet");
    if(roz){
      var sr = satir.getBoundingClientRect(), rr = roz.getBoundingClientRect();
      pop.style.top = (rr.bottom - sr.top + 10) + "px";
      pop.style.setProperty("--ok", Math.max(14, rr.left + rr.width / 2 - sr.left - 8 - 7) + "px");
    }
    if(!dim){
      dim = document.createElement("div"); dim.id = "ovFnDim"; dim.className = "ov-dim ov-dim--hafif";
      dim.addEventListener("click", function(){ fnKapat(); });
      // DÜZELTME (11.12.2026, Abdullah'ın bildirdiği hata — "ödendi olmuyor"): pencere sabit bir katmanın (ör. Fatura ve
      // Ödeme Takip, #faturaTakipOverlay z-index:900) İÇİNDEYKEN karartma body'ye eklenince o katmanın ÜSTÜNE çıkıyor,
      // pencereyi örtüyordu → ÖDENDİ / VADEYİ UZAT dokunuşu karartmaya gidip pencereyi kaydetmeden kapatıyordu.
      // Karartma artık pencereyle AYNI katmana eklenir (orada z-index 900 < satır 901 → pencere üstte kalır).
      var kap = document.body, e = satir && satir.parentElement;
      while(e && e !== document.body){
        var cs = getComputedStyle(e);
        if(cs.position === "fixed" && cs.zIndex !== "auto"){ kap = e; break; }
        e = e.parentElement;
      }
      kap.appendChild(dim);
    }
  }
  function fnSenkron(kok){
    try{
      odemePopYerlestir(kok);
      var b = document.getElementById("ovFnKaydet");
      if(b) b.disabled = !(fn && (fn.mod === "odeme" || fn.metin.trim()));
      if(fn && fn.odak){
        fn.odak = false;
        var inp = kok.querySelector(".fn-input");
        if(inp){ inp.focus(); try{ inp.setSelectionRange(inp.value.length, inp.value.length); }catch(e){} }
      }
    }catch(e){}
  }
  // Gün seçimi değişince pencereyi YERİNDE güncelle (yeniden çizmeden → yazılan not / klavye bozulmaz).
  function uzatPencereGuncelle(kok, elleYaziyor){
    var pop = kok.querySelector(".fn-pop"); if(!pop || !fn) return;
    var g = fn.uzatGun > 0 ? fn.uzatGun : 0, oz = uzatOzeti(g, fn.vadeTs), hazir = [7, 15, 20, 30];
    var y = pop.querySelector(".od-yeni"); if(y) y.textContent = oz.yeni;
    var d = pop.querySelector(".od-btn--uz"); if(d){ d.textContent = oz.dugme; d.disabled = !g; }
    Array.prototype.forEach.call(pop.querySelectorAll(".od-chip[data-gun]"), function(c){ c.classList.toggle("od-chip--sec", parseInt(c.getAttribute("data-gun"), 10) === g); });
    var el = pop.querySelector(".od-chip--elle"), gi = pop.querySelector(".od-gun");
    if(el){ el.classList.toggle("od-chip--sec", g > 0 && hazir.indexOf(g) === -1); }
    if(gi && !elleYaziyor && hazir.indexOf(g) !== -1) gi.value = "";
  }
  function fnKapat(){
    if(!fn) return false;
    var yerel = fn.yerel; fn = null;
    var d = document.getElementById("ovFnDim"); if(d) d.remove();
    if(typeof yerel === "function") yerel();
    return true;
  }
  // Pencere/katman kapanırken: formu hiç çizmeden temizle (üst bar Kaydet pasifleşir).
  function fnIptal(){
    fn = null;
    var d = document.getElementById("ovFnDim"); if(d) d.remove();
    Array.prototype.forEach.call(document.querySelectorAll(".fn-form"), function(el){ el.remove(); });
  }
  // Üst bar Kaydet'in tetikleyeceği gizli düğme (form görünürse), yoksa null.
  function fnKaydetHedef(){
    var b = document.getElementById("ovFnKaydet");
    var f = b && b.closest(".fn-form");
    return (f && f.offsetParent) ? b : null;
  }
  function fnHataGoster(m){ if(typeof hataGoster === "function") hataGoster(m); else alert(m); }
  function fnKaydet(btn){
    if(!fn || btn.disabled) return;
    var f = fn;
    if(f.mod !== "odeme" && !f.metin.trim()) return;
    var metin = notOnEki(f.kod) + f.metin.trim();
    btn.disabled = true;
    function bitti(basarili, err){
      btn.disabled = false;
      if(!basarili){
        fnHataGoster("Açıklama kaydedilemedi: " + (err && err.message ? err.message : "bilinmeyen hata"));
        return;
      }
      if(fn === f) fn = null;
      bellek = {t: 0, h: null, m: {}};
      if(typeof f.tamam === "function") f.tamam();
    }
    // ÖDENDİ (11.11.2026): not fatura numarasıyla kaydedilir, ardından fatura ÖDENDİ olur (kilitlenir).
    // 04.12.2026 (Abdullah isteği): not ZORUNLU DEĞİL — boşsa fatura doğrudan ödendi olur.
    if(f.mod === "odeme"){
      if(!f.metin.trim()){ VadeTakip.odendiToggle(f.ts, true, function(ok2, err2){ bitti(!!ok2, err2); }); return; }
      CustomerData.ziyaretEkle(f.musteriAd, metin, "telefon", null, function(ok, err){
        if(!ok){ bitti(false, err); return; }
        VadeTakip.odendiToggle(f.ts, true, function(ok2, err2){ bitti(!!ok2, err2); });
      }, f.musteriId || undefined, {faturaTs: f.ts, faturaKod: f.kod, odemeNotu: true});
      return;
    }
    // Hatırlatma tarihi seçildiyse kayıt "ödeme planı" sayılır (odeme:true → Vade Takip'te ÖDEME PLANLANDI grubu).
    if(f.mod === "duzelt") CustomerData.ziyaretGuncelle(f.musteriAd, f.kayitTs, {not: metin, hatirlatmaTarihi: f.tarih || null, odemeIsaret: !!f.tarih}, bitti, f.musteriId || undefined);
    else CustomerData.ziyaretEkle(f.musteriAd, metin, "telefon", f.tarih || null, bitti, f.musteriId || undefined, {faturaTs: f.ts, faturaKod: f.kod, odeme: !!f.tarih});
  }
  // VADE UZAT (04.12.2026, Abdullah onayı): vade seçilen gün kadar ileri atılır + not (yazılmadıysa otomatik) fatura notu olarak kaydolur.
  function fnUzat(btn){
    var f = fn, gun = f && f.uzatGun;
    if(!f || f.mod !== "odeme" || !(gun > 0) || btn.disabled) return;
    btn.disabled = true;
    VadeTakip.vadeUzat(f.ts, gun, function(ok, err){
      if(!ok){ btn.disabled = false; fnHataGoster("Vade uzatılamadı: " + (err && err.message ? err.message : (err || "bilinmeyen hata"))); return; }
      var metin = notOnEki(f.kod) + (f.metin.trim() || ("Vade " + gun + " gün uzatıldı"));
      CustomerData.ziyaretEkle(f.musteriAd, metin, "telefon", null, function(ok2, err2){
        if(!ok2) fnHataGoster("Vade uzatıldı ama not kaydedilemedi: " + (err2 && err2.message ? err2.message : "bilinmeyen hata"));
        if(fn === f) fn = null;
        bellek = {t: 0, h: null, m: {}};   // not az önce yazıldı: 80 ms'lik bellek bayat kalmasın
        if(typeof f.tamam === "function") f.tamam();
      }, f.musteriId || undefined, {faturaTs: f.ts, faturaKod: f.kod});
    });
  }
  // Açıklamayı komple sil (iki dokunuş: ilkinde düğme "Silinsin mi?" olur, 4 sn içinde tekrar dokunulursa silinir).
  // Kilitli (ödenmiş) satırda Sil = ödeme notunu siler VE faturayı tekrar AÇIK yapar.
  function fnSil(btn, c){
    var satir = btn.closest(".vt-satir"), kilitli = !!(satir && satir.classList.contains("vt-satir--kilit"));
    if(!btn._onay){
      btn._onay = true; btn.textContent = kilitli ? "Ödeme silinsin mi?" : (btn.getAttribute("data-uz") ? "Uzatma geri alınsın mı?" : "Silinsin mi?"); btn.classList.add("fn-sil--onay");
      setTimeout(function(){ if(btn.isConnected){ btn._onay = false; btn.textContent = "🗑 Sil"; btn.classList.remove("fn-sil--onay"); } }, 4000);
      return;
    }
    btn.disabled = true;
    var kts = parseInt(btn.getAttribute("data-kts"), 10) || 0, fts = satir ? parseInt(satir.getAttribute("data-fts"), 10) : 0;
    var geriUzat = 0;   // silinen not bir VADE UZATMA notuysa (kayıt zamanı yakın) uzatma da geri alınır
    try{
      var oo = (VadeTakip.musteriIcin(c.musteriId, c.musteriAd) || []).filter(function(x){ return x.ts === fts; })[0], uu = oo && sonUzatma(oo);
      if(uu && !kilitli && kts && Math.abs(kts - (uu.ts || 0)) <= 15000) geriUzat = uu.gun || 0;
    }catch(e){}
    function sonra(basarili, err){
      if(basarili && geriUzat && fts){
        VadeTakip.vadeUzat(fts, -geriUzat, function(b3, e3){ bitis(b3, e3); });
        return;
      }
      if(basarili && kilitli && fts){
        VadeTakip.odendiToggle(fts, false, function(b2, e2){ bitis(b2, e2); });
        return;
      }
      bitis(basarili, err);
    }
    if(!kts){ sonra(true); return; }
    CustomerData.ziyaretSil(c.musteriAd, kts, sonra, c.musteriId || undefined);
    return;
    function bitis(basarili, err){
      if(!basarili){
        btn.disabled = false;
        var m = "Açıklama silinemedi: " + (err && err.message ? err.message : "bilinmeyen hata");
        if(typeof hataGoster === "function") hataGoster(m); else alert(m);
        return;
      }
      if(typeof c.tamam === "function") c.tamam();
    }
  }
  // kok: fatura satırlarını içeren element (bir kez bağlanır; her çizimde bağlam güncellenir).
  // yerelCiz: sadece bu listeyi yeniden çizer (form aç/kapa); tamamCiz: kayıttan sonra (dış değişikliği de bildirir).
  function faturaNotBagla(kok, musteriId, musteriAd, yerelCiz, tamamCiz){
    kok._fnCtx = {musteriId: musteriId, musteriAd: musteriAd, yerel: yerelCiz, tamam: tamamCiz || yerelCiz};
    if(kok._fnBagli){ fnSenkron(kok); return; }
    kok._fnBagli = true;
    function ac(satir, mod, kayitTs){
      var c = kok._fnCtx, ts = parseInt(satir.getAttribute("data-fts"), 10), metin = "", tarih = "";
      var kod = String(satir.getAttribute("data-fkod") || "").split(/\s+/)[0];
      if(mod === "duzelt"){
        var z = ((typeof CustomerData !== "undefined" && CustomerData.tumZiyaretTemaslar) ? CustomerData.tumZiyaretTemaslar() : []).filter(function(k){ return k.ts === kayitTs; })[0];
        metin = z ? notMetni(z) : "";
        tarih = (z && z.hatirlatmaTarihi) || "";
        kod = z ? (z.faturaKod || "") : kod;   // müşteri geneli (faturaya bağlanmamış) notta ön ek yok
      }
      fn = {ts: ts, kod: kod, mod: mod, kayitTs: kayitTs, metin: metin, tarih: tarih, uzatGun: 0, vadeTs: parseInt(satir.getAttribute("data-fvade"), 10) || 0,
            musteriId: c.musteriId, musteriAd: c.musteriAd, yerel: c.yerel, tamam: c.tamam, odak: true};
      if(typeof c.yerel === "function") c.yerel();
    }
    kok.addEventListener("click", function(ev){
      var t = ev.target;
      var kay = t.closest && t.closest("#ovFnKaydet");
      if(kay){ fnKaydet(kay); return; }
      var tb = t.closest(".fn-tarih");
      if(tb){
        ev.stopPropagation();
        if(typeof TarihSecici !== "undefined" && fn) TarihSecici.ac({ankaj: tb, secili: fn.tarih || null, secildi: function(a){
          fn.tarih = a; tb.textContent = "🔔 " + planEtiketi(a); tb.classList.add("fn-tarih--secili");
        }});
        return;
      }
      // VADE UZATMA penceresi (04.12.2026): hazır gün düğmeleri / ÖDENDİ / UZAT
      var chip = t.closest && t.closest(".od-chip[data-gun]");
      if(chip && fn){
        ev.stopPropagation();
        var gg = parseInt(chip.getAttribute("data-gun"), 10) || 0;
        fn.uzatGun = (fn.uzatGun === gg) ? 0 : gg;
        uzatPencereGuncelle(kok);
        return;
      }
      var uzb = t.closest && t.closest(".od-btn--uz");
      if(uzb){ ev.stopPropagation(); fnUzat(uzb); return; }
      var okb = t.closest && t.closest(".od-btn--ok");
      if(okb){ ev.stopPropagation(); if(fn && fn.mod === "odeme") fnKaydet(okb); return; }
      if(t.closest && t.closest(".od-chip--elle")) { ev.stopPropagation(); return; }
      // Açık faturanın rozeti: ödeme notu penceresi (kilitli/ödenmiş rozet hiçbir şey yapmaz)
      var ic = t.closest && t.closest(".vt-icerik");
      if(ic){ ev.stopPropagation(); icerikAc(parseInt(ic.getAttribute("data-its"), 10), kok); return; }
      var roz = t.closest(".vt-rozet");
      if(roz && !t.closest(".fn-form")){
        ev.stopPropagation();
        if(roz.getAttribute("data-odendi") === "1") return;
        var rs = roz.closest(".vt-satir");
        if(fn && fn.mod === "odeme" && fn.ts === parseInt(rs.getAttribute("data-fts"), 10)){ fnKapat(); return; }
        ac(rs, "odeme", null);
        return;
      }
      var sil = t.closest(".fn-sil");
      if(sil){ fnSil(sil, kok._fnCtx); return; }
      var duz = t.closest(".fn-duzelt");
      if(duz){ ac(duz.closest(".vt-satir"), "duzelt", parseInt(duz.getAttribute("data-kts"), 10)); return; }
      if(t.closest(".fn-form") || t.closest(".vt-rozet") || t.closest(".fn-not")) return;
      var satir = t.closest(".vt-satir.fn-tikla");
      if(!satir) return;
      if(fn && fn.mod === "yeni" && fn.ts === parseInt(satir.getAttribute("data-fts"), 10)){ fnKapat(); return; }
      ac(satir, "yeni", null);
    });
    kok.addEventListener("input", function(ev){
      if(fn && ev.target.classList && ev.target.classList.contains("od-gun")){
        var temiz = ev.target.value.replace(/\D/g, "").slice(0, 3);
        if(temiz !== ev.target.value) ev.target.value = temiz;
        fn.uzatGun = parseInt(temiz, 10) || 0;
        uzatPencereGuncelle(kok, true);
        return;
      }
      if(fn && ev.target.classList && ev.target.classList.contains("fn-input")){ fn.metin = ev.target.value; fnSenkron(kok); }
    });
    kok.addEventListener("keydown", function(ev){
      if(ev.key === "Enter" && ev.target.classList && ev.target.classList.contains("fn-input")){
        var b = document.getElementById("ovFnKaydet"); if(b && !b.disabled) b.click();
      }
    });
    fnSenkron(kok);
  }
  // Üst bar Geri (‹) / Kapat (✕): açık açıklama formu varsa ÖNCE onu kapatır, sayfa/pencere
  // kapanmaz (11.11.2026: eski yakalama dinleyicisi yerine ortak Nav katman kapatıcısı).
  document.addEventListener("DOMContentLoaded", function(){
    if(window.Nav) Nav.kapaticiEkle(function(){
      try{
        if(fn && fnKaydetHedef()){ fnKapat(); return true; }
        if(pop){ popupKapat(); return true; }
      }catch(e){}
      return false;
    });
  });

  // Fatura sırası: açıklar önce — en çok geciken üstte → en uzak vade altta; ödenenler en altta (en yeni üstte)
  function faturaSirala(ogeler){
    var vadeli = ogeler.filter(function(o){ return o.durum !== "vadesiz"; });
    var acik = vadeli.filter(function(o){ return !o.odendi; }).sort(function(a,b){ return b.farkGun - a.farkGun; });
    var odenen = vadeli.filter(function(o){ return o.odendi; }).sort(function(a,b){ return b.ts - a.ts; });
    return acik.concat(odenen);
  }

  function icerikHTML(musteriId, musteriAd, odenenGizle){
    // Genel Fatura Vade Takip listesi: ÖDENEN fatura listeden kalkar (11.11.2026, Abdullah isteği) — yalnız açıklar.
    var ogeler = VadeTakip.musteriIcin(musteriId, musteriAd);
    var sirali = faturaSirala(ogeler);
    if(odenenGizle) sirali = sirali.filter(function(o){ return !o.odendi; });
    var acik = sirali.filter(function(o){ return !o.odendi; });
    var gecikmis = acik.filter(function(o){ return o.durum === "gecti"; }).length;
    var toplam = acik.reduce(function(s,o){ return s + o.tutar; }, 0);
    var h = "<div class='ov-ozet'><span>" + acik.length + " açık fatura" + (gecikmis ? " · <b>" + gecikmis + " gecikmiş</b>" : "") + "</span><em>" + VadeTakip.tutarSatirHTML(toplam) + "</em></div>";
    h += "<div class='ov-fb'>Faturalar · ödeme tarihine göre</div>";
    h += sirali.length ? "<div class='vt-grup ov-faturalar'>" + sirali.map(function(o){ return faturaSatiri(o); }).join("") + "</div>"
      : "<div class='ov-bos'>Bu müşteride vade günü tanımlı fatura yok.</div>";
    return h;
  }

  // kok: içeriğin çizileceği element. yenidenCiz: veri değişince çağrılır (ödendi, kayıt vb.)
  function ciz(kok, musteriId, musteriAd, yenidenCiz, odenenGizle){
    kok._ovGizle = !!odenenGizle;
    kok.innerHTML = icerikHTML(musteriId, musteriAd, kok._ovGizle);
    kok._ovYc = yenidenCiz;
    if(!kok._ovRozetBagli){ kok._ovRozetBagli = true; VadeTakipUI.baglaRozetler(kok, function(){ if(typeof kok._ovYc === "function") kok._ovYc(); }); }
    faturaNotBagla(kok, musteriId, musteriAd, function(){ ciz(kok, musteriId, musteriAd, kok._ovYc, kok._ovGizle); }, function(){ if(typeof kok._ovYc === "function") kok._ovYc(); });
  }

  // Son İşlemler / İşlem Geçmişi satırı için: "Son ödeme: 12 Kas 2026 · 2 gün kaldı" etiketi (oge = VadeTakip.odemeBilgisiFn()(kayit))
  function odemeEtiketiHTML(o){
    if(!o) return "";
    var h;
    if(o.odendi) h = "<span class='ov-etiket ov-etiket--odendi'>✓ Ödendi</span>";
    else {
      var sinif = o.durum === "gecti" ? "k" : (o.durum === "var" ? "y" : "t");
      var yazi = o.durum === "gecti" ? (o.farkGun + " gün gecikti") : (o.durum === "bugun" ? "bugün" : ((-o.farkGun) + " gün kaldı"));
      h = "<span class='ov-etiket ov-etiket--" + sinif + "'>📅 Son ödeme: " + tarihUzun(o.vadeTs) + " · " + yazi + "</span>";
    }
    // Faturanın açıklaması her listede aynı (faturaNotlari): işlem satırında da görünür.
    try{ var son = faturaNotlari(o)[0]; if(son) h += "<span class='ov-etiket ov-etiket--not'>💬 “" + esc(notMetni(son)) + "”</span>"; }catch(e){}
    return h;
  }

  // KALAN/GEÇEN GÜN YAZISI (10.11.2026, Abdullah onayı): Belge Önizleme "ÖDEME GÜNÜ" panelinin satır sonu.
  function kalanMetni(o){
    if(!o) return {yazi:"", sinif:""};
    if(o.odendi) return {yazi:"✓ Ödendi", sinif:"o"};
    if(o.durum === "gecti") return {yazi: o.farkGun + " gün geçti", sinif:"k"};
    if(o.durum === "bugun") return {yazi:"bugün", sinif:"t"};
    return {yazi: (-o.farkGun) + " gün kaldı", sinif: o.durum === "yaklasiyor" ? "t" : "y"};
  }

  // TEK POPUP (10.11.2026): Cari Bilgi VADE paneli ve Belge Önizleme ÖDEME GÜNÜ paneli aynı pencereyi açar.
  // Şeridin (serit) HEMEN altında, sol/sağ 8px, dışına dokunmak kapatır; ok, ankaj elementinin ortasını gösterir.
  var pop = null;
  function popupKapat(){
    if(!pop) return false;
    if(typeof TarihSecici !== "undefined") TarihSecici.kapat();
    pop.dim.remove(); pop.el.remove(); pop = null;
    fn = null;
    return true;
  }
  function popupCiz(){
    if(!pop) return;
    var o = pop.o;
    ciz(pop.icerik, o.musteriId || null, o.musteriAd, function(){ popupCiz(); if(typeof o.degisti === "function") o.degisti(); });
  }
  function popupAc(o){
    if(pop){ popupKapat(); return; }
    var dim = document.createElement("div"); dim.className = "ov-dim";
    var el = document.createElement("div"); el.className = "ov-pop";
    var icerik = document.createElement("div"); el.appendChild(icerik);
    var sr = o.serit.getBoundingClientRect(), ar = (o.ankaj || o.serit).getBoundingClientRect();
    el.style.left = "8px"; el.style.right = "8px";
    el.style.top = (sr.bottom + window.pageYOffset + 12) + "px";
    el.style.setProperty("--ov-ok", Math.max(14, ar.left + ar.width / 2 - 8 - 6) + "px");
    document.body.appendChild(dim); document.body.appendChild(el);
    dim.onclick = popupKapat;
    pop = {dim: dim, el: el, icerik: icerik, o: o};
    popupCiz();
  }

  // FATURA LİSTESİ (10.11.2026, Abdullah onayı): Müşteri Detay → "Fatura ve Ödeme Takip" penceresi de
  // aynı satırları kullanır: ödeme günü + "N GÜN KALDI / N GÜN GECİKTİ" rozeti + belge kodu · kesim tarihi + tutar.
  // FATURA İÇERİĞİ (11.12.2026, Abdullah): Son İşlemler'deki rota — önce ÜRÜN BİLGİSİ penceresi (üstte vade şeridi),
  // penceredeki "Ayrıntılar ›" işlem formunu (Belge Önizleme) açar. Pencere modülü yoksa doğrudan Belge Önizleme.
  function icerikAc(ts, kok){
    if(!ts) return;
    var o = null;
    o = icerikOgeleri[ts] || null;
    var k = null;
    try{ if(typeof ReportsData !== "undefined") k = ReportsData.sonIslemler().find(function(x){ return x.ts === ts && (!x.tip || x.tip === "siparis"); }) || null; }catch(e){}
    if(k && typeof IslemListesi !== "undefined" && IslemListesi.urunPenceresiAc){
      IslemListesi.urunPenceresiAc(k, {govdeOnce: o ? vadeSeridiHTML(o) : ""});
      return;
    }
    try{ localStorage.setItem("weiconv2_goruntulenen_belge", JSON.stringify({tip:"siparis", ts:ts})); }catch(e){}
    window.location.href = "belge-onizleme.html";
  }
  // Penceredeki vade şeridi: ödeme günü + durum + vade günü (inline stil: pencere gölge DOM'da çizilir).
  function vadeSeridiHTML(o){
    var meta = VadeTakipUI.ROZET_META[o.odendi ? "odendi" : o.durum] || VadeTakipUI.ROZET_META.vadesiz;
    var durum = o.odendi ? "✓ ÖDENDİ" : (o.durum === "gecti" ? o.farkGun + " GÜN GECİKTİ" : (o.durum === "bugun" ? "BUGÜN VADESİ" : (o.durum === "vadesiz" ? "VADESİZ" : (-o.farkGun) + " GÜN KALDI")));
    var vade = (o.vadeGun != null ? "VADE " + o.vadeGun + " GÜN" : "") + (o.vadeUzatGun > 0 ? " +" + o.vadeUzatGun : "");
    return "<div style='display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;margin:0 0 6px;padding:8px 10px;border-radius:11px;"
      + "background:" + meta.bg + ";border-left:5px solid " + meta.serit + ";font-weight:800;font-size:14px;color:#14233a;'>"
      + "<span>📅 Ödeme " + (o.vadeTs ? tarihUzun(o.vadeTs) : "—") + "</span>"
      + "<span style='padding:2px 8px;border-radius:999px;background:#fff;color:" + meta.renk + ";font-weight:900;font-size:13px;'>" + durum + "</span>"
      + (vade ? "<span style='margin-left:auto;padding:2px 8px;border-radius:999px;background:#0d2f5e;color:#fff;font-weight:900;font-size:12px;'>" + vade + "</span>" : "")
      + "</div>";
  }

  function faturaListesiHTML(ogeler, kilit){
    var sirali = faturaSirala(ogeler);
    return sirali.length ? "<div class='vt-grup ov-faturalar'>" + sirali.map(function(o){ return faturaSatiri(o, kilit); }).join("") + "</div>" : "";
  }

  // MÜŞTERİ FATURA VE ÖDEME TAKİP SAYFASI (11.11.2026, Abdullah onayı — mockup): genel Fatura Vade Takip listesiyle
  // AYNI düzen — KDV notu şeridi, "N açık fatura · M gecikmiş + toplam" özeti, durum bölümleri (renkli başlık +
  // fatura sayısı) ve her bölümde aynı fatura satırları. Vade günü tanımsız müşteride "" döner (çağıran eski listeye düşer).
  // 07.12.2026 (Abdullah isteği — yeni tasarım): üstte lacivert ÖZET KARTI (açık fatura sayısı kutusu, açık bakiye
  // KDV dahil EURO + ≈ TL, vade günü ve gecikmiş çipleri), altında KDV/kur notu; durum bölümleri renkli şerit,
  // faturalar ayrı kartlar. Satırların kendisi ve davranışları (ödeme notu, açıklama, Sil) aynı faturaSatiri.
  function musteriSayfasiHTML(ogeler, vadeGun){
    var vadeli = ogeler.filter(function(o){ return o.durum !== "vadesiz"; });
    if(!vadeli.length) return "";
    var acik = vadeli.filter(function(o){ return !o.odendi; });
    var gecikmis = acik.filter(function(o){ return o.durum === "gecti"; }).length;
    var toplam = acik.reduce(function(s,o){ return s + o.tutar; }, 0);
    var kdvliToplam = VadeTakip.kdvli(toplam), kur = VadeTakip.kurDegeri();
    function f2(v){ return (v||0).toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2}); }
    var B = VadeTakipUI.GRUP_BASLIK;
    var h = "<div class='ft-ozet'>"
      + "<div class='ft-ozet-kutu" + (gecikmis ? " ft-ozet-kutu--gecti" : (acik.length ? "" : " ft-ozet-kutu--temiz")) + "'><b>" + acik.length + "</b><i>AÇIK<br>FATURA</i></div>"
      + "<div class='ft-ozet-orta'><span class='ft-ozet-et'>AÇIK BAKİYE <small>· KDV dahil</small></span>"
      +   "<b class='ft-ozet-euro'>" + f2(kdvliToplam) + (" " + PB_FY() + "</b>")
      +   (kur ? "<span class='ft-ozet-tl'>≈ " + Math.round(kdvliToplam * kur).toLocaleString("tr-TR") + (" " + PB_YY() + "</span>") : "") + "</div>"
      + "<div class='ft-ozet-sag'>"
      +   (vadeGun != null ? "<span class='ft-cip'>VADE " + vadeGun + " GÜN</span>" : "")
      +   (gecikmis ? "<span class='ft-cip ft-cip--gecti'>" + gecikmis + " GECİKMİŞ</span>" : "")
      + "</div></div>";
    h += "<div class='ft-not'>" + esc(VadeTakip.kdvNotu()) + "</div>";
    ["gecti","bugun","yaklasiyor","var","odendi"].forEach(function(id){
      var liste = id === "odendi" ? vadeli.filter(function(o){ return o.odendi; }) : acik.filter(function(o){ return o.durum === id; });
      if(!liste.length) return;
      var b = B[id];
      var yazi = String(b.yazi).replace(/^[^A-Za-zÇĞİÖŞÜçğıöşü]+/, "");
      h += "<div class='ft-grup ft-grup--" + id + "'><span>" + esc(yazi) + (b.not ? " <small>· " + esc(b.not) + "</small>" : "") + "</span><span class='ft-grup-say'>" + liste.length + " fatura</span></div>";
      h += faturaListesiHTML(liste, id === "odendi").replace("vt-grup ov-faturalar", "vt-grup vt-grup--m ov-faturalar ft-liste");
    });
    return h;
  }

  return {musteriSayfasiHTML: musteriSayfasiHTML, faturaNotBagla: faturaNotBagla, fnKapat: fnKapat, fnIptal: fnIptal, fnKaydetHedef: fnKaydetHedef, faturaListesiHTML: faturaListesiHTML, popupAc: popupAc, popupKapat: popupKapat, popupCiz: popupCiz, popupAcikMi: function(){ return !!pop; }, kalanMetni: kalanMetni,
    icerikHTML: icerikHTML, ciz: ciz, odemeEtiketiHTML: odemeEtiketiHTML, planEtiketi: planEtiketi, tarihKisa: tarihKisa, anahtarTs: anahtarTs, tarihUzun: tarihUzun};
})();
