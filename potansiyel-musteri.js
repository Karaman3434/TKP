/* potansiyel-musteri.js — TKP.30.12.26-14:34.1988
   POTANSİYEL MÜŞTERİ (30.12.2026, Abdullah onayı): sahada görülen firmaları hızlı not etme.
   Veri: potansiyelMusteriler/{id} = {ts, metin, temas:bool, temasTs?, sonuc?:"temas"|"musteri"}
   Yaz ya da 🎤 ile söyle → ✓ Ekle. Satıra dokun → küçük menü (Temas kuruldu / Müşteri oldu / Geri al / Düzelt / Sil).
   İletişim kurulanlar yeşil zeminle en alta iner. Firma adı: ilk "—", "-", "," ya da ":" öncesi; yoksa ilk iki kelime. */
(function(){
  var db = null, kayitlar = {}, tanima = null, dinliyor = false, duzenlenen = null;
  var TanimaSinifi = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]; }); }
  function iki(n){ return String(n).padStart(2, "0"); }
  function zaman(ts){ var d = new Date(ts); return iki(d.getDate()) + "." + iki(d.getMonth() + 1) + " " + iki(d.getHours()) + ":" + iki(d.getMinutes()); }
  function gunAy(ts){ var d = new Date(ts); return iki(d.getDate()) + "." + iki(d.getMonth() + 1); }
  function bildir(m){ var b = document.createElement("div"); b.className = "pt-bildiri"; b.textContent = m; document.body.appendChild(b); setTimeout(function(){ b.remove(); }, 2000); }

  function satirHtml(id, k){
    var m = String(k.metin || "").trim();
    var i = m.search(/\s[—–\-:]\s|,|:/), firma, kalan;
    if(i > 0){ firma = m.slice(0, i).trim(); kalan = m.slice(i).trim(); }
    else { var p = m.split(/\s+/); firma = p.slice(0, 2).join(" "); kalan = p.slice(2).join(" "); }
    var dur = k.temas ? " <span class='d'>✓ " + gunAy(k.temasTs || k.ts) + " " + (k.sonuc === "musteri" ? "müşteri oldu" : "temas") + "</span>" : "";
    return "<div class='pt-r" + (k.temas ? " ok" : "") + "' data-id='" + esc(id) + "'><span class='t'>" + zaman(k.ts) + "</span><span><b>" + esc(firma) + "</b> " + esc(kalan) + dur + "</span></div>";
  }
  function ciz(){
    var l = Object.keys(kayitlar).map(function(id){ return [id, kayitlar[id]]; }).filter(function(x){ return x[1] && x[1].ts; });
    var yeni = l.filter(function(x){ return !x[1].temas; }).sort(function(a, b){ return b[1].ts - a[1].ts; });
    var eski = l.filter(function(x){ return x[1].temas; }).sort(function(a, b){ return (b[1].temasTs || b[1].ts) - (a[1].temasTs || a[1].ts); });
    el("ptIc").innerHTML = "<div class='pt-h'>İletişim kurulmadı <span class='pt-say'>" + yeni.length + " kayıt · yeniden eskiye</span></div>"
      + (yeni.length ? yeni.map(function(x){ return satirHtml(x[0], x[1]); }).join("") : "<div class='pt-bos'>Bekleyen kayıt yok.</div>")
      + "<div class='pt-h g'>İletişim kuruldu <span class='pt-say'>" + eski.length + " kayıt</span></div>"
      + (eski.length ? eski.map(function(x){ return satirHtml(x[0], x[1]); }).join("") : "<div class='pt-bos'>Henüz yok.</div>");
  }

  function tusCiz(){
    var t = el("ptMik"), dolu = el("ptGir").value.trim() !== "";
    t.classList.toggle("dinliyor", dinliyor);
    t.classList.toggle("ekle", dolu && !dinliyor);
    t.textContent = dinliyor ? "■" : (dolu ? "✓" : "🎤");
    t.setAttribute("aria-label", dinliyor ? "Dinlemeyi durdur" : (dolu ? "Ekle" : "Sesle yaz"));
  }
  function boyutla(){ var g = el("ptGir"); g.style.height = "auto"; g.style.height = Math.min(90, g.scrollHeight) + "px"; }
  function kaydet(){
    var g = el("ptGir"), m = g.value.trim().replace(/\s+/g, " ").slice(0, 400);
    if(!m) return;
    var is = duzenlenen
      ? db.ref("potansiyelMusteriler/" + duzenlenen + "/metin").set(m)
      : db.ref("potansiyelMusteriler").push({ts: Date.now(), metin: m, temas: false});
    is.then(function(){ g.value = ""; duzenlenen = null; boyutla(); tusCiz(); bildir("Kaydedildi."); }, function(){ bildir("Kaydedilemedi."); });
  }
  function dinle(){
    if(dinliyor){ try{ tanima.stop(); }catch(e){} return; }
    if(!TanimaSinifi){ bildir("Bu cihazda ses tanıma yok — klavyedeki 🎤 ile söyleyin."); el("ptGir").focus(); return; }
    var g = el("ptGir"), taban = g.value.trim();
    try{
      var r = new TanimaSinifi(); r.lang = "tr-TR"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
      r.onresult = function(ev){
        var s = ""; for(var i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript;
        g.value = (taban ? taban + " " : "") + s.trim(); boyutla();
      };
      r.onerror = function(ev){ if(ev && (ev.error === "not-allowed" || ev.error === "service-not-allowed")) bildir("Mikrofon izni yok."); };
      r.onend = function(){ dinliyor = false; tanima = null; tusCiz(); };
      tanima = r; dinliyor = true; tusCiz(); r.start();
    }catch(e){ dinliyor = false; tusCiz(); bildir("Ses tanıma başlatılamadı."); }
  }

  function menuKapat(){ var a = el("ptGol"); if(a) a.remove(); var k = el("ptKm"); if(k) k.remove(); document.querySelectorAll(".pt-r.sec").forEach(function(x){ x.classList.remove("sec"); }); }
  function menuAc(satir){
    menuKapat();
    var id = satir.getAttribute("data-id"), k = kayitlar[id]; if(!k) return;
    satir.classList.add("sec");
    var g = document.createElement("div"); g.className = "pt-gol"; g.id = "ptGol"; g.onclick = menuKapat;
    var m = document.createElement("div"); m.className = "pt-km"; m.id = "ptKm";
    m.innerHTML = (k.temas
        ? "<button data-e='geri'><i>↺</i>İletişim kurulmadı (geri al)</button>"
        : "<button class='g' data-e='temas'><i>✓</i>Temas kuruldu</button><button class='g' data-e='musteri'><i>★</i>Müşteri oldu</button>")
      + "<button data-e='duzelt'><i>✎</i>Düzelt</button><button class='r' data-e='sil'><i>✕</i>Sil</button>";
    document.body.appendChild(g); document.body.appendChild(m);
    var y = Math.min(satir.getBoundingClientRect().bottom + 2, window.innerHeight - m.offsetHeight - 10); m.style.top = Math.max(8, y) + "px";
    m.onclick = function(e){
      var b = e.target.closest("button[data-e]"); if(!b) return;
      var d = b.getAttribute("data-e"), ref = db.ref("potansiyelMusteriler/" + id); menuKapat();
      if(d === "temas" || d === "musteri") ref.update({temas: true, temasTs: Date.now(), sonuc: d}).catch(function(){ bildir("Kaydedilemedi."); });
      else if(d === "geri") ref.update({temas: false, temasTs: null, sonuc: null}).catch(function(){ bildir("Kaydedilemedi."); });
      else if(d === "duzelt"){ duzenlenen = id; el("ptGir").value = k.metin || ""; boyutla(); tusCiz(); el("ptGir").focus(); }
      else if(d === "sil"){ if(confirm("Bu kayıt silinsin mi?")) ref.remove().catch(function(){ bildir("Silinemedi."); }); }
    };
  }

  function baslat(){
    if(!firebase.apps.length) firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG);
    db = firebase.database();
    ciz(); tusCiz();
    el("ptGir").addEventListener("input", function(){ boyutla(); tusCiz(); });
    el("ptGir").addEventListener("keydown", function(e){ if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); kaydet(); } });
    el("ptMik").onclick = function(){ if(!dinliyor && el("ptGir").value.trim()) kaydet(); else dinle(); };
    el("ptIc").addEventListener("click", function(e){ var s = e.target.closest(".pt-r[data-id]"); if(s) menuAc(s); });
    firebase.auth().onAuthStateChanged(function(u){
      if(!u) return;
      db.ref("potansiyelMusteriler").on("value", function(s){ kayitlar = s.val() || {}; ciz(); }, function(){ el("ptIc").innerHTML = "<div class='pt-bos'>Kayıtlar okunamadı (yetki yok).</div>"; });
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat); else baslat();
})();
