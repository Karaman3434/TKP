/* gunun-ozeti.js — TKP.01.01.27-16:35.2001
   GÜNÜN ÖZETİ sayfası (30.12.2026, Abdullah onayı — "p9" ajanda taslağı + uzun bas küçük menü).
   Veri: gunlukOzet/{YYYY-MM-DD} (sunucu her gün 08:00'de yazar — functions/gunun-ozeti.js; burada SALT OKUNUR).
   İşaretler: gunlukOzetIsaret/{YYYY-MM-DD}/{maddeId} = {d:"ok"|"yarin"|"ileri"|"temas"|"hat"|"sil", t?:"YYYY-MM-DD", z:ts}
   Müşteri adına dokun → Temas sayfası; uzun bas → Cari Kart. Maddeye uzun bas → küçük menü.
   ?tarih=YYYY-MM-DD → önceki gün (bkz. bağlantıları ve "Önceki günler"). */
(function(){
  var HAZIRLA_URL = "https://europe-west1-weicon-asist.cloudfunctions.net/gununOzetiHazirla";
  var BOLUM = {
    once: {ad: "Önce bunlar", s: "dk4"}, hatirlatma: {ad: "Randevu ve hatırlatmalar", s: "dk4"}, bugun: {ad: "Bugün", s: "on4"},
    teklif: {ad: "Teklifler", s: "mr4"}, sessiz: {ad: "Sessizleşenler", s: "dk4"}, plan: {ad: "Planlama", s: "on4"},
    potansiyel: {ad: "Potansiyel müşteriler", s: "on4"}, hedef: {ad: "Hedef", s: "yg4"}, dun: {ad: "Dün", s: ""}
  };
  var GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var ISARET_SINIF = {ok: "ok", yarin: "yr", ileri: "il", temas: "tm", hat: "ht"};

  function gunAnahtari(d){ d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function anahtarTarih(a){ var p = a.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function uzunTarih(a){ var d = anahtarTarih(a); return d.getDate() + " " + AYLAR[d.getMonth()] + " " + d.getFullYear() + ", " + GUNLER[d.getDay()]; }
  function bkzTarih(a){ var d = anahtarTarih(a); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear() + " " + GUNLER[d.getDay()]; }
  function kisaTarih(a){ var p = a.split("-"); return p[2] + "." + p[1]; }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]; }); }
  function el(id){ return document.getElementById(id); }

  var bugun = gunAnahtari();
  var q = new URLSearchParams(location.search).get("tarih");
  var tarih = /^\d{4}-\d{2}-\d{2}$/.test(q || "") ? q : bugun;
  var ozet = null, isaret = {}, db = null;

  function bildir(m){
    var b = document.createElement("div"); b.className = "go-bildiri"; b.textContent = m;
    document.body.appendChild(b); setTimeout(function(){ b.remove(); }, 2200);
  }

  // Metin → HTML: müşteri adları dokunulabilir, sayılar renkli.
  function metinHtml(md){
    var h = esc(md.metin || "");
    var adlar = (md.musteriler || []).filter(function(m){ return m && m.ad; }).sort(function(a, b){ return b.ad.length - a.ad.length; });
    var yer = [];
    adlar.forEach(function(m, i){
      var e = esc(m.ad); if(!e || h.indexOf(e) === -1) return;
      var j = "\u0001" + i + "\u0002";
      h = h.split(e).join(j);
      yer.push([j, "<b class='m' data-mid='" + esc(m.id || "") + "' data-ad='" + e + "'>" + e + "</b>"]);
    });
    // Potansiyel firmalar müşteri kaydında olmadığından yalnız kalın yazılır (dokununca bir şey açılmaz).
    (md.vurgu || []).filter(Boolean).sort(function(a, b){ return b.length - a.length; }).forEach(function(v, i){
      var e = esc(v); if(!e || h.indexOf(e) === -1) return;
      var j = "\u0003" + i + "\u0004";
      h = h.split(e).join(j);
      yer.push([j, "<b>" + e + "</b>"]);
    });
    if(md.bolum === "hedef"){
      h = h.replace(/^([^/]*?)([\d.,]+ €) \//, "$1<span class='yg'>$2</span> /").replace(/kalan ([\d.,]+ €)/, "kalan <span class='kr'>$1</span>");
    }else if(md.dikkat || md.bolum === "sessiz"){
      h = h.replace(/(\d+ gündür|%\d+)/g, "<span class='kr'>$1</span>");
    }
    yer.forEach(function(y){ h = h.split(y[0]).join(y[1]); });
    var bas = md.dikkat ? "<span class='dk'>DİKKAT</span>" : "";
    var on = md.oneri ? " <span class='on'>" + esc(md.oneri) + "</span>" : "";
    var bkz = md.bkz && md.bkz !== tarih ? " <span class='bkz' data-bkz='" + esc(md.bkz) + "'>bkz. " + bkzTarih(md.bkz) + "</span>" : "";
    var link = md.link === "potansiyel" ? " <span class='bkz' data-git='potansiyel-musteri.html'>Potansiyel Müşteri ›</span>" : "";
    return bas + h + on + bkz + link;
  }

  // 01.01.2027 (Abdullah): sağa/sola kaydırınca (ya da başlıktaki ‹ › ile) bir önceki / sonraki günün özeti; bugünden ileri gidilmez.
  function gunKaydir(n){
    var d = anahtarTarih(tarih); d.setDate(d.getDate() + n);
    var y = gunAnahtari(d);
    if(y > bugun) return;
    location.replace("gunun-ozeti.html" + (y === bugun ? "" : "?tarih=" + y));
  }
  function kaydirmaKur(){
    var x0 = null, y0 = 0;
    document.addEventListener("touchstart", function(e){
      if(e.touches.length !== 1 || el("goKm")){ x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, {passive: true});
    document.addEventListener("touchend", function(e){
      if(x0 === null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if(Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      gunKaydir(dx < 0 ? 1 : -1);
    }, {passive: true});
  }
  var goFiltre = null; // 01.01.2027: sayaç kutucuğu filtresi (dk / on / ok / bk)
  function ciz(){
    var bas = el("goBas"), ic = el("goIc");
    bas.innerHTML = "<div class='t'><button type='button' class='go-gun-ok' data-gun='-1' aria-label='Önceki gün'>‹</button><span>" + uzunTarih(tarih) + "</span>"
      + (tarih < bugun ? "<button type='button' class='go-gun-ok' data-gun='1' aria-label='Sonraki gün'>›</button>" : "") + "</div><div class='g'>" + (tarih === bugun
      ? "Günaydın Abdullah Bey, dünü inceledim. Altı çizili müşteriye dokunun: Temas sayfası açılır."
      : "Önceki gün özeti. Altı çizili müşteriye dokunun: Temas sayfası açılır.") + "</div>";
    bas.querySelectorAll("[data-gun]").forEach(function(b){ b.onclick = function(){ gunKaydir(+b.getAttribute("data-gun")); }; });
    if(!ozet || !Array.isArray(ozet.maddeler)){
      ic.innerHTML = "<div class='go-bos'>" + (tarih === bugun
        ? "Bugünün özeti henüz hazırlanmadı. Özet her sabah 08:00'de kendiliğinden hazırlanır.<br><button type='button' id='goHazirla'>Şimdi hazırla</button>"
        : "Bu güne ait özet yok.") + "</div>" + rotaHtml();
      var hb = el("goHazirla"); if(hb) hb.onclick = hazirla;
      return;
    }
    var html = "", son = null;
    // 01.01.2027 (Abdullah): sayfanın üstünde kısa özet — sayaç kutucukları + bölüm satırı (bölüme dokun → oraya kayar)
    var say = {dikkat: 0, oneri: 0, okundu: 0, bekleyen: 0}, bolumSay = [], bolumNo = 0;
    ozet.maddeler.forEach(function(md){
      if(!md || !md.id) return;
      var i = isaret[md.id];
      if(i && i.d === "sil") return;
      if(md.dikkat) say.dikkat++; else say.oneri++;
      if(i && i.d === "ok") say.okundu++; else if(!(i && (i.d === "yarin" || i.d === "ileri"))) say.bekleyen++;
      var sonB = bolumSay[bolumSay.length - 1];
      if(!sonB || sonB.b !== md.bolum) bolumSay.push({b: md.bolum, n: 1}); else sonB.n++;
    });
    // Kutucuğa dokun → yalnız o maddeler gösterilir; aynı kutucuğa yeniden dokun → tümü.
    var kutu = function(s, ad, n){ return "<div class='go-say-k " + s + (goFiltre === s ? " sec" : "") + "' role='button' tabindex='0' data-f='" + s + "'><b>" + n + "</b><span>" + ad + "</span></div>"; };
    var uyar = function(md, i){
      if(!goFiltre) return true;
      var d = i && i.d;
      if(goFiltre === "dk") return !!md.dikkat;
      if(goFiltre === "on") return !md.dikkat;
      if(goFiltre === "ok") return d === "ok";
      return d !== "ok" && d !== "yarin" && d !== "ileri";
    };
    var FILTRE_AD = {dk: "DİKKAT", on: "ÖNERİ", ok: "OKUNDU", bk: "BEKLEYEN"};
    html += "<div class='go-say'>" + kutu("dk", "DİKKAT", say.dikkat) + kutu("on", "ÖNERİ", say.oneri) + kutu("ok", "OKUNDU", say.okundu) + kutu("bk", "BEKLEYEN", say.bekleyen) + "</div>"
      + (goFiltre
        ? "<div class='go-say-f'>Yalnız <b>" + FILTRE_AD[goFiltre] + "</b> maddeleri gösteriliyor · <span data-f='" + goFiltre + "'>Tümünü göster</span></div>"
        : "<div class='go-say-b'>" + bolumSay.map(function(x, j){ return "<span data-git-b='" + j + "'>" + esc((BOLUM[x.b] || {ad: x.b}).ad) + " <b>" + x.n + "</b></span>"; }).join(" · ") + "</div>");
    html += rotaHtml();
    var gosterilen = 0;
    ozet.maddeler.forEach(function(md){
      if(!md || !md.id) return;
      var i = isaret[md.id];
      if(i && i.d === "sil") return;
      if(!uyar(md, i)) return;
      gosterilen++;
      if(md.bolum !== son){ son = md.bolum; var b = BOLUM[son] || {ad: son, s: ""}; html += "<h4 class='" + b.s + "' data-b='" + (bolumNo++) + "'>" + esc(b.ad) + "</h4>"; }
      var sinif = (md.dikkat ? "d" : "n") + (i && ISARET_SINIF[i.d] ? " " + ISARET_SINIF[i.d] : "");
      html += "<p class='" + sinif + "' data-id='" + esc(md.id) + "'" + (i && i.t ? " data-t='" + kisaTarih(i.t) + "'" : "") + ">" + metinHtml(md) + "</p>";
    });
    if(goFiltre && !gosterilen) html += "<div class='go-bos'>Bu grupta madde yok.</div>";
    ic.innerHTML = html || "<div class='go-bos'>Bugün için not yok.</div>";
    ic.querySelectorAll("[data-f]").forEach(function(x){
      x.onclick = function(){ var f = x.getAttribute("data-f"); goFiltre = goFiltre === f ? null : f; ciz(); window.scrollTo(0, 0); };
    });
    ic.querySelectorAll("[data-git-b]").forEach(function(x){
      x.onclick = function(){ var h = ic.querySelector("h4[data-b='" + x.getAttribute("data-git-b") + "']"); if(h) h.scrollIntoView({behavior: "smooth", block: "start"}); };
    });
    var saat = ozet.olusturma ? new Date(ozet.olusturma) : null;
    el("goDip").innerHTML = (saat ? "Hazırlandı " + String(saat.getHours()).padStart(2, "0") + ":" + String(saat.getMinutes()).padStart(2, "0") : "")
      + (tarih === bugun ? " · <a href='#' id='goYeniden'>yeniden hazırla</a>" : "");
    var y = el("goYeniden"); if(y) y.onclick = function(e){ e.preventDefault(); hazirla(); };
  }

  function hazirla(){
    var u = firebase.auth().currentUser;
    if(!u){ bildir("Oturum bulunamadı."); return; }
    bildir("Özet hazırlanıyor… (1 dakika sürebilir)");
    u.getIdToken().then(function(t){
      return fetch(HAZIRLA_URL, {method: "POST", headers: {"Authorization": "Bearer " + t, "Content-Type": "application/json"}, body: "{}"});
    }).then(function(r){ if(!r.ok) throw new Error(r.status); bildir("Özet hazır."); })
      .catch(function(){ bildir("Özet hazırlanamadı. Sunucu kurulumu tamamlanmamış olabilir."); });
  }

  function isaretle(id, d, t){
    var v = {d: d, z: Date.now()}; if(t) v.t = t;
    isaret[id] = v; ciz();
    db.ref("gunlukOzetIsaret/" + tarih + "/" + id).set(v).catch(function(){ bildir("Kaydedilemedi."); });
  }

  // ---------------- dokunma / uzun basma
  var basTimer = null, basHedef = null, uzunOldu = false, basX = 0, basY = 0;
  function menuKapat(){ var g = el("goGol"); if(g) g.remove(); var k = el("goKm"); if(k) k.remove(); document.querySelectorAll(".go-ic p.sec").forEach(function(p){ p.classList.remove("sec"); }); }
  function menuAc(icerik, ustY){
    menuKapat();
    var g = document.createElement("div"); g.className = "go-gol"; g.id = "goGol"; g.onclick = menuKapat;
    var k = document.createElement("div"); k.className = "go-km"; k.id = "goKm"; k.innerHTML = icerik;
    document.body.appendChild(g); document.body.appendChild(k);
    var y = Math.min(ustY, window.innerHeight - k.offsetHeight - 70); k.style.top = Math.max(8, y) + "px";
    return k;
  }
  function maddeMenusu(p){
    var id = p.getAttribute("data-id");
    p.classList.add("sec");
    var k = menuAc("<button class='g' data-e='ok'><i>✓</i>Okudum</button><button data-e='yarin'><i>→</i>Yarına at</button>"
      + "<button data-e='ileri'><i>📅</i>İleri tarihe at…</button><button data-e='temas'><i>●</i>Temas ekledim</button>"
      + "<button data-e='hat'><i>⏰</i>Hatırlatma kurdum</button><button class='r' data-e='sil'><i>✕</i>Sil</button>", p.getBoundingClientRect().bottom + 2);
    k.onclick = function(e){
      var b = e.target.closest("button[data-e]"); if(!b) return;
      var d = b.getAttribute("data-e"); menuKapat();
      if(d === "ileri"){ tarihSor(function(t){ isaretle(id, "ileri", t); }); return; }
      isaretle(id, d);
    };
  }
  function tarihSor(cb){
    var inp = document.createElement("input"); inp.type = "date"; inp.className = "go-tarih-gizli";
    var yarin = new Date(); yarin.setDate(yarin.getDate() + 2); inp.min = gunAnahtari(yarin); inp.value = gunAnahtari(yarin);
    document.body.appendChild(inp);
    inp.onchange = function(){ if(inp.value) cb(inp.value); inp.remove(); };
    inp.onblur = function(){ setTimeout(function(){ inp.remove(); }, 400); };
    try{ inp.showPicker(); }catch(e){ inp.focus(); inp.click(); }
  }
  function musteriyeGit(m, sayfa){
    var mus = (m.mid && CustomerData.musteriIdIleBul(m.mid)) || CustomerData.musteriBul(m.ad);
    if(!mus){ bildir("Müşteri listesi yükleniyor, tekrar deneyin."); return; }
    CustomerData.sec(mus);
    location.href = sayfa;
  }

  // ---------- ROTA ÖNERİLERİ (01.01.2027, Abdullah onayı — "seçim sizde") ----------
  // Program rota dayatmaz: bölgeler öneri olarak sıralanır, müşterileri kullanıcı işaretler (farklı bölgelerden de).
  // Otomatik işaretli gelen tek satır o günün randevusu. Hesap rota-oneri.js'te; seçim rotaPlan/{tarih} altına yazılır.
  var rMus = null, rSip = null, rPlan, rSecim = null, rAcik = {}, rDiger = false, rDuzenle = false, rOneri = null;
  function rotaHesapla(){
    if(!rMus || !rSip || typeof RotaOneri === "undefined"){ rOneri = null; return; }
    try{ rOneri = RotaOneri.hesapla(rMus, rSip, Date.now()); }catch(e){ rOneri = null; }
    if(rOneri && !rSecim){
      rSecim = {};
      rOneri.bolgeler.forEach(function(b, i){
        b.musteriler.forEach(function(m){ if(m.randevu) rSecim[m.id || m.ad] = 1; });
        if(i === 0) rAcik[b.anahtar] = 1;
      });
    }
  }
  function rotaSecililer(){
    var l = [];
    if(!rOneri) return l;
    rOneri.bolgeler.forEach(function(b){ b.musteriler.forEach(function(m){ if(rSecim[m.id || m.ad]) l.push(m); }); });
    return l;
  }
  function rotaHtml(){
    if(tarih !== bugun || rPlan === undefined) return "";
    var bas = function(t, k){ return "<div class='gp-bas'>📍 " + t + "<small>" + k + "</small></div>"; };
    if(rPlan && !rDuzenle){
      if(rPlan.yok) return "<div class='gp gp-kapali'>" + bas("ROTA ÖNERİLERİ", "bugün rota yok") + "<div class='gp-sec'>Bugün için rota oluşturmadınız.<button type='button' class='yok' data-rota='duzenle'>Önerileri göster</button></div></div>";
      var pl = Array.isArray(rPlan.musteriler) ? rPlan.musteriler : [];
      return "<div class='gp'>" + bas("BUGÜNÜN ROTASI", pl.length + " durak")
        + pl.map(function(m, i){ return "<div class='gp-s'><div class='gp-no'>" + (i + 1) + "</div><div class='x'><b class='m' data-mid='" + esc(m.id || "") + "' data-ad='" + esc(m.ad) + "'>" + esc(m.ad) + "</b><span>" + esc(m.bolge || "") + "</span></div></div>"; }).join("")
        + "<div class='gp-sec'>Rotayı siz oluşturdunuz; istediğiniz zaman değiştirebilirsiniz.<button type='button' class='yok' data-rota='duzenle'>Değiştir</button></div></div>";
    }
    if(!rOneri) return "<div class='gp'>" + bas("ROTA ÖNERİLERİ", "seçim sizde") + "<div class='gp-a'>Müşteri ve sipariş kayıtları yükleniyor…</div></div>";
    var bl = rOneri.bolgeler;
    if(!bl.length) return "<div class='gp'>" + bas("ROTA ÖNERİLERİ", "seçim sizde") + "<div class='gp-a'>Bugün önerilecek müşteri yok (son " + rOneri.filtreGun + " günde ziyaret edilenler çıkarıldı).</div></div>";
    var satir = function(m){
      var k = m.id || m.ad, sec = !!rSecim[k];
      return "<div class='gp-s" + (m.randevu ? " saat" : "") + "'><div class='gp-c" + (sec ? " on" : "") + "' role='checkbox' aria-checked='" + sec + "' data-sec='" + esc(k) + "'>" + (sec ? "✓" : "") + "</div>"
        + "<div class='gp-n " + m.not + "'>" + m.not + "</div><div class='x'><b class='m' data-mid='" + esc(m.id || "") + "' data-ad='" + esc(m.ad) + "'>" + esc(m.ad) + "</b><span>" + esc(m.neden) + "</span></div></div>";
    };
    var grup = function(b, no){
      var acik = !!rAcik[b.anahtar];
      return "<div class='gr" + (acik ? "" : " kapali") + "'><div class='gr-b' data-bolge='" + esc(b.anahtar) + "'><span class='o'>" + (acik ? "▾" : "▸") + "</span>" + (no ? no + ". " : "") + esc(b.ad.toLocaleUpperCase("tr-TR"))
        + " <small>· " + b.musteriler.length + " bekleyen · " + ["A", "B", "C"].filter(function(n){ return b.sayi[n]; }).map(function(n){ return b.sayi[n] + n; }).join(" ")
        + (b.sonGidis !== null ? " · son gidiş " + b.sonGidis + " gün" : "") + "</small>" + (no === 1 ? "<span class='tag'>ÖNERİ</span>" : "") + "</div>"
        + (acik ? b.musteriler.map(satir).join("") : "") + "</div>";
    };
    var ilk = bl.slice(0, 3), kalan = bl.slice(3);
    var sl = rotaSecililer(), bs = {};
    sl.forEach(function(m){ bs[m.bolge] = (bs[m.bolge] || 0) + 1; });
    return "<div class='gp'>" + bas("ROTA ÖNERİLERİ", "seçim sizde")
      + "<div class='gp-a'>Bugün için " + ilk.length + " bölge öneriliyor. Bölgeyi açın, gitmek istediğiniz müşterileri işaretleyin; farklı bölgelerden de seçebilirsiniz. Son " + rOneri.filtreGun + " günde ziyaret edilen " + rOneri.cikarilan.length + " müşteri çıkarıldı.</div>"
      + ilk.map(function(b, i){ return grup(b, i + 1); }).join("")
      + (kalan.length ? (rDiger ? kalan.map(function(b){ return grup(b, 0); }).join("")
        : "<div class='gr kapali'><div class='gr-b' data-bolge='~diger'><span class='o'>▸</span>Diğer bölgeler <small>· " + kalan.slice(0, 4).map(function(b){ return esc(b.ad) + " " + b.musteriler.length; }).join(" · ") + (kalan.length > 4 ? " …" : "") + "</small></div></div>") : "")
      + "<div class='gp-sec'>" + (sl.length ? "Seçili: " + sl.length + " müşteri · " + Object.keys(bs).map(function(k){ return esc(k) + " " + bs[k]; }).join(", ") : "Henüz müşteri seçmediniz")
      + "<button type='button' class='yok' data-rota='yok'>Bugün rota yok</button><button type='button' class='ok' data-rota='olustur'" + (sl.length ? "" : " disabled") + ">Rotamı oluştur</button></div></div>";
  }
  function rotaKaydet(v, mesaj){
    db.ref("rotaPlan/" + bugun).set(v).then(function(){ rDuzenle = false; bildir(mesaj); }, function(){ bildir("Kaydedilemedi, bağlantıyı kontrol edin."); });
  }
  function rotaTikla(e){
    var c = e.target.closest(".gp-c");
    if(c){ var k = c.getAttribute("data-sec"); if(rSecim[k]) delete rSecim[k]; else rSecim[k] = 1; ciz(); return true; }
    var g = e.target.closest(".gr-b");
    if(g && !e.target.closest(".m")){
      var b = g.getAttribute("data-bolge");
      if(b === "~diger") rDiger = true; else if(rAcik[b]) delete rAcik[b]; else rAcik[b] = 1;
      ciz(); return true;
    }
    var r = e.target.closest("[data-rota]");
    if(!r) return false;
    var t = r.getAttribute("data-rota");
    if(t === "duzenle"){
      rDuzenle = true;
      if(rPlan && Array.isArray(rPlan.musteriler)){ rSecim = {}; rPlan.musteriler.forEach(function(m){ rSecim[m.id || m.ad] = 1; }); }
      ciz();
    } else if(t === "yok") rotaKaydet({yok: true, zaman: Date.now()}, "Bugün rota yok olarak kaydedildi.");
    else if(t === "olustur"){
      var sl = rotaSecililer();
      if(sl.length) rotaKaydet({zaman: Date.now(), musteriler: sl.map(function(m){ return {id: m.id || "", ad: m.ad, bolge: m.bolge}; })}, "Rotanız oluşturuldu: " + sl.length + " müşteri.");
    }
    return true;
  }
  function rotaDinle(){
    if(tarih !== bugun) return;
    var diz = function(v){ return v ? (Array.isArray(v) ? v : Object.keys(v).map(function(k){ return v[k]; })) : []; };
    db.ref("musteriler").on("value", function(s){ rMus = diz(s.val()); rotaHesapla(); ciz(); }, function(){});
    db.ref("arsiv/siparis").on("value", function(s){ rSip = diz(s.val()); rotaHesapla(); ciz(); }, function(){});
    db.ref("rotaPlan/" + bugun).on("value", function(s){ rPlan = s.val(); ciz(); }, function(){ rPlan = null; ciz(); });
  }

  function dokunmaKur(){
    var ic = el("goIc");
    ic.addEventListener("contextmenu", function(e){ e.preventDefault(); });
    ic.addEventListener("pointerdown", function(e){
      basHedef = e.target; uzunOldu = false; basX = e.clientX; basY = e.clientY;
      clearTimeout(basTimer);
      basTimer = setTimeout(function(){
        uzunOldu = true;
        var m = basHedef.closest && basHedef.closest(".m");
        if(m){ musteriyeGit({mid: m.getAttribute("data-mid"), ad: m.getAttribute("data-ad")}, "customer-cari-kart.html"); return; }
        var p = basHedef.closest && basHedef.closest(".go-ic p[data-id]");
        if(p) maddeMenusu(p);
      }, 520);
    });
    ic.addEventListener("pointermove", function(e){ if(Math.abs(e.clientX - basX) > 10 || Math.abs(e.clientY - basY) > 10) clearTimeout(basTimer); });
    ["pointerup", "pointercancel"].forEach(function(t){ ic.addEventListener(t, function(){ clearTimeout(basTimer); }); });
    ic.addEventListener("click", function(e){
      if(uzunOldu){ uzunOldu = false; return; }
      if(rotaTikla(e)) return;
      var m = e.target.closest(".m");
      if(m){ musteriyeGit({mid: m.getAttribute("data-mid"), ad: m.getAttribute("data-ad")}, "customer-temas.html"); return; }
      var b = e.target.closest(".bkz");
      if(b && b.getAttribute("data-git")){ location.href = b.getAttribute("data-git"); return; }
      if(b){ location.href = "gunun-ozeti.html?tarih=" + b.getAttribute("data-bkz"); }
    });
  }

  function oncekiGunler(){
    db.ref("gunlukOzet").orderByKey().limitToLast(60).once("value").then(function(s){
      var l = []; s.forEach(function(c){ var v = c.val() || {}; l.push([c.key, (v.sayac && v.sayac.toplam) || (v.maddeler || []).length]); });
      l.reverse();
      var k = menuAc("<div class='go-km-b'>Önceki günler</div><div class='go-km-liste'>" + (l.length ? l.map(function(x){
        return "<button data-t='" + x[0] + "'" + (x[0] === tarih ? " class='g'" : "") + ">" + bkzTarih(x[0]) + "<small>" + x[1] + " not</small></button>"; }).join("") : "<button disabled>Henüz kayıt yok</button>") + "</div>",
        Math.round(window.innerHeight * 0.2));
      k.onclick = function(e){ var b = e.target.closest("button[data-t]"); if(b) location.href = "gunun-ozeti.html?tarih=" + b.getAttribute("data-t"); };
    }).catch(function(){ bildir("Liste okunamadı."); });
  }

  function altKur(){
    el("goErtele").onclick = function(){
      try{ localStorage.setItem("weiconv2_go_ertele", String(Date.now() + 3600000)); sessionStorage.removeItem("weiconv2_go_oto"); }catch(e){}
      location.href = "home.html";
    };
    el("goOnceki").onclick = oncekiGunler;
    // 30.12.2026 (Abdullah onayı): Kapat — maddeleri işaretlemeden Ana Sayfa'ya döner; bugün açılış penceresi bir daha sorulmaz.
    el("goKapat").onclick = function(){
      try{ localStorage.setItem("weiconv2_go_sorma", bugun); }catch(e){}
      location.href = "home.html";
    };
    el("goOkudum").onclick = function(){
      if(!ozet || !Array.isArray(ozet.maddeler)){ location.href = "home.html"; return; }
      var g = {}, z = Date.now();
      ozet.maddeler.forEach(function(md){ if(md && md.id && !isaret[md.id]){ g[md.id] = {d: "ok", z: z}; isaret[md.id] = g[md.id]; } });
      ciz();
      var bitti = function(){ location.href = "home.html"; };
      if(Object.keys(g).length) db.ref("gunlukOzetIsaret/" + tarih).update(g).then(bitti, function(){ bildir("Kaydedilemedi."); });
      else bitti();
    };
  }

  function baslat(){
    if(!firebase.apps.length) firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG);
    db = firebase.database();
    ciz(); dokunmaKur(); altKur(); kaydirmaKur();
    try{ sessionStorage.setItem("weiconv2_go_oto", bugun); }catch(e){}
    firebase.auth().onAuthStateChanged(function(u){
      if(!u) return;
      db.ref("gunlukOzet/" + tarih).on("value", function(s){ ozet = s.val(); ciz(); }, function(){ el("goIc").innerHTML = "<div class='go-bos'>Özet okunamadı (yetki yok).</div>"; });
      db.ref("gunlukOzetIsaret/" + tarih).on("value", function(s){ isaret = s.val() || {}; ciz(); });
      rotaDinle();
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat); else baslat();
})();
