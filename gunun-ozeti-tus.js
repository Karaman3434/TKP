/* gunun-ozeti-tus.js — TKP.30.12.26-19:53.1993
   Ana Sayfa GÜNÜN ÖZETİ tuşu + açılışta otomatik gösterme (30.12.2026, Abdullah onayı).
   - Yalnız kısıtsız hesapta görünür (veri kuralı da yalnız onlara okuma izni verir).
   - Bugünün özetinde okunmamış not varsa: program açılışında (oturum başına bir kez) Günün Özeti sayfası açılır.
     "1 saat ertele" (gunun-ozeti.js) → 1 saat boyunca açılmaz, sonra Ana Sayfa'ya ilk gelişte yeniden açılır.
   - 30.12.2026 (Abdullah onayı, A+B): sayfa artık kendiliğinden AÇILMAZ; Ana Sayfa üstünde KM penceresi gibi küçük
     "Günün Özeti hazır" penceresi çıkar: Günün Özetini Oku / 1 Saat Ertele / Bugün bir daha sorma.
     "Bugün bir daha sorma" ve özet sayfasındaki "Kapat" → localStorage weiconv2_go_sorma = bugün. */
(function(){
  var YUKLENME = Date.now();
  function gunAnahtari(d){ d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function izinBekle(cb, n){
    if(window.ISTAKIP_IZINLER !== undefined){ cb(window.ISTAKIP_IZINLER === null); return; }
    if((n || 0) > 100) return;
    setTimeout(function(){ izinBekle(cb, (n || 0) + 1); }, 200);
  }
  function baslat(){
    var tus = document.getElementById("goTus"); if(!tus || typeof firebase === "undefined") return;
    izinBekle(function(kisitsiz){
      if(!kisitsiz) return;
      tus.hidden = false;
      var db = firebase.database(), bugun = gunAnahtari(), ozet = null, isaret = {}, otoBakildi = false;
      function ciz(){
        var k = document.getElementById("goTusK"), alt = document.getElementById("goTusAlt");
        if(!ozet || !Array.isArray(ozet.maddeler)){ k.innerHTML = ""; alt.textContent = "Her sabah 08:00'de hazırlanır"; return; }
        var ac = ozet.maddeler.filter(function(m){ return m && m.id && !isaret[m.id]; });
        var dk = ac.filter(function(m){ return m.dikkat; }).length, on = ac.length - dk;
        alt.textContent = "Asistanınızın bugünkü notları";
        k.innerHTML = ac.length ? (dk ? "<span>" + dk + " DİKKAT</span>" : "") + (on ? "<em>" + on + " öneri</em>" : "") : "<em class='yg'>✓ okundu</em>";
        if(!otoBakildi){ otoBakildi = true; otoAc(ac.length, dk, on); }
      }
      function otoAc(acik, dk, on){
        if(!acik) return;
        try{
          if(localStorage.getItem("weiconv2_go_sorma") === bugun) return;
          if(sessionStorage.getItem("weiconv2_go_oto") === bugun) return;
          if(Date.now() < (parseInt(localStorage.getItem("weiconv2_go_ertele"), 10) || 0)) return;
        }catch(e){ return; }
        if(Date.now() - YUKLENME > 10000) return;   // geç geldiyse kullanıcının işini bölme
        pencere(dk, on);
      }
      function pencere(dk, on){
        if(document.getElementById("goPencere")) return;
        try{ sessionStorage.setItem("weiconv2_go_oto", bugun); }catch(e){}
        var o = document.createElement("div"); o.id = "goPencere"; o.className = "go-pen-zemin";
        o.innerHTML = "<div class='go-pen' role='dialog' aria-modal='true' aria-label='Günün Özeti'>"
          + "<div class='go-pen-ik' aria-hidden='true'>📋</div>"
          + "<div class='go-pen-bas'>Günün Özeti hazır</div>"
          + "<p class='go-pen-m'>Asistanınız bugün için notlarınızı hazırladı.</p>"
          + "<div class='go-pen-say'>" + (dk ? "<span>" + dk + " DİKKAT</span>" : "") + (on ? "<em>" + on + " öneri</em>" : "") + "</div>"
          + "<button type='button' class='go-pen-oku'>📋  Günün Özetini Oku</button>"
          + "<button type='button' class='go-pen-ert'>◷  1 Saat Ertele</button>"
          + "<button type='button' class='go-pen-sorma'>Bugün bir daha sorma</button>"
          + "</div>";
        o.querySelector(".go-pen-oku").onclick = function(){ location.href = "gunun-ozeti.html"; };
        o.querySelector(".go-pen-ert").onclick = function(){
          try{ localStorage.setItem("weiconv2_go_ertele", String(Date.now() + 3600000)); sessionStorage.removeItem("weiconv2_go_oto"); }catch(e){}
          o.remove();
        };
        o.querySelector(".go-pen-sorma").onclick = function(){
          try{ localStorage.setItem("weiconv2_go_sorma", bugun); }catch(e){}
          o.remove();
        };
        document.body.appendChild(o);
      }
      var n = 0;
      function hazir(){ if(++n >= 2) ciz(); }
      db.ref("gunlukOzet/" + bugun).on("value", function(s){ ozet = s.val(); n >= 2 ? ciz() : hazir(); }, function(){});
      db.ref("gunlukOzetIsaret/" + bugun).on("value", function(s){ isaret = s.val() || {}; n >= 2 ? ciz() : hazir(); }, function(){});
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", baslat); else baslat();
})();
