/*
  customer-add-render.js — TKP.10.12.26-14:12.1816
  =======================
  Sadece yeni müşteri ekleme formunun mantığı. customer-render.js'ten
  ayrı — o dosya artık sadece LİSTE ile ilgileniyor.
*/

// Sadece alan boşsa doldurur — kullanıcının elle yazdığı bir şeyin
// üzerine yazmaz (foto-doldur.js tarafından çağrılır).
function doldurBosIse(id, deger){
  if(!deger) return;
  var el = document.getElementById(id);
  if(el && !el.value.trim()) el.value = deger;
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  var btnMenuEl = document.getElementById("btnMenu");
  if(btnMenuEl) btnMenuEl.onclick = function(){ window.location.href = "menu.html"; };

  // MÜŞTERİ KODU (09.11.2026, Abdullah isteği): sıradaki kod forma açılır
  // açılmaz yazılır; liste Firebase'den (yeniden) gelince tazelenir. Kayıt
  // anında bu kod gönderilir (customer-data.js kodSec) — başka cihaz aynı
  // kodu bu arada aldıysa otomatik bir sonrakine geçilir.
  function kodTazele(){
    try{
      var el = document.getElementById("yeniMusteriKod");
      if(el && CustomerData.sonrakiKodOnizle && CustomerData.uzunluk() > 0) el.textContent = CustomerData.sonrakiKodOnizle();  // liste gelmeden "M-0001" yanlış önizlemesi gösterilmez
    }catch(e){}
  }
  kodTazele();
  if(CustomerData.listeDegistiginde) CustomerData.listeDegistiginde(kodTazele);

  // VADE · FATURA · KARGO (01.12.2026, Abdullah onayı): İşlem paneliyle aynı ortak seçici (kosul-secici.js).
  // Kullanıcı dokunmadığı alan boş kaydedilir (eskiden de boş bırakılabiliyordu).
  var kosulKap = document.getElementById("yeniMusteriKosul");
  var kosul = null;
  if(kosulKap && typeof KosulSecici !== "undefined"){
    kosulKap.innerHTML = KosulSecici.html({}, {});
    kosul = KosulSecici.bagla(kosulKap, {});
  }

  // İL KUTUSU (09.11.2026, Abdullah isteği): artık seçim kutusu DEĞİL — ilçe
  // gibi elle yazılan metin kutusu (eski 81 il listesi doldurması kaldırıldı).

  // YENİ (15.10.2026, Abdullah'ın isteğiyle): "📷 Fotoğraf/Ekran
  // Görüntüsünden Doldur" — kartvizit/tabela fotoğrafı veya ekran
  // görüntüsünden AI ile okunan bilgileri forma otomatik dağıtır.
  // Zaten bir şey yazılmış alanların üzerine YAZILMAZ (kullanıcı elle
  // girdiyse korunur) — sadece boş alanlar doldurulur.
  document.getElementById("btnYeniMusteriFotoDoldur").onclick = function(){
    FotoDoldur.ac(function(veri){
      doldurBosIse("yeniMusteriAdi", veri.firmaAdi);
      // İLÇE / İL OTOMATİK AYRIMI (09.11.2026, Abdullah isteği): AI'nin
      // okuduğu konum ("Altınordu/Ordu", "Sincan - Temelli / Ankara"...)
      // FotoDoldur.konumAyir ile ilçe ve il olarak ayrılıp ilgili iki kutuya
      // yazılır. Elle doldurulmuş kutunun üzerine yazılmaz (doldurBosIse).
      var konum = FotoDoldur.konumAyir(veri.sehir, veri.il);
      doldurBosIse("yeniMusteriSehir", [konum.ilce, konum.il].filter(Boolean).join(" - "));
      doldurBosIse("yeniMusteriAcikAdres", veri.acikAdres);
      doldurBosIse("yeniMusteriTelefon", veri.telefon);
      doldurBosIse("yeniMusteriEposta", veri.eposta);
      doldurBosIse("yeniMusteriTeslimatAdresi", veri.teslimatAdresi);
      // EKLENDİ (20.10.2026, Abdullah onayı): aynı fotoğrafta yetkili kişi
      // bilgisi de varsa (örn. kartvizitteki isim/unvan), Yetkili Kişi
      // kutusu da aynı anda dolsun — ayrıca fotoğraf çekmeye gerek kalmaz.
      // 10.12.2026: firma telefonu/e-postası, yetkili ismi okunmadıysa Yetkili kutusuna KOPYALANMAZ
      // (isimsiz yetkili kaydedilmiyordu; kutuda görünen bilgi sessizce kayboluyordu).
      if(veri.yetkiliIsim){
        doldurBosIse("yeniMusteriYIsim", veri.yetkiliIsim);
        doldurBosIse("yeniMusteriYGorev", veri.yetkiliGorev);
        doldurBosIse("yeniMusteriYTelefon", veri.telefon);
        doldurBosIse("yeniMusteriYEposta", veri.eposta);
      }
    });
  };

  // EKLENDİ (20.10.2026, Abdullah onayı — "Yeni Müşteri'de Yetkili Kişi"
  // turu): Teslimat Adresi ve Yetkili Kişi kutularının artık KENDİ ayrı
  // 📷 butonu var — üstteki ana kartvizit fotoğrafından farklı, ayrı bir
  // belge (örn. kargo etiketi) yüklenmek istenirse diye. Cari Kart'taki
  // aynı mantığın (formAlanlariniFotoIleDoldur) birebir karşılığı.
  var btnTeslimatFoto = document.getElementById("btnTeslimatFotoDoldur");
  if(btnTeslimatFoto) btnTeslimatFoto.onclick = function(){
    FotoDoldur.ac(function(veri){
      doldurBosIse("yeniMusteriTeslimatAdresi", veri.teslimatAdresi || veri.acikAdres);
    });
  };

  var btnYetkiliFoto = document.getElementById("btnYetkiliFotoDoldur");
  if(btnYetkiliFoto) btnYetkiliFoto.onclick = function(){
    FotoDoldur.ac(function(veri){
      doldurBosIse("yeniMusteriYIsim", veri.yetkiliIsim);
      doldurBosIse("yeniMusteriYGorev", veri.yetkiliGorev);
      doldurBosIse("yeniMusteriYTelefon", veri.telefon);
      doldurBosIse("yeniMusteriYEposta", veri.eposta);
    });
  };

  document.getElementById("btnYeniMusteriKaydet").onclick = function(){
    if(typeof kayitYetkisiYok === "function" && kayitYetkisiYok("musteriKaydet", "Müşteri kaydetmek")) return;
    var bilgi = {
      kod: (document.getElementById("yeniMusteriKod")||{}).textContent,
      ad: document.getElementById("yeniMusteriAdi").value,
      sehir: document.getElementById("yeniMusteriSehir").value,
      il: "", // ilçe+il tek kutuda (yeniMusteriSehir)
      acikAdres: document.getElementById("yeniMusteriAcikAdres").value,
      vade: (kosul && kosul.degerler().vade) || "",
      fatura: (kosul && kosul.degerler().fatura) || "",
      telefon: document.getElementById("yeniMusteriTelefon").value,
      eposta: document.getElementById("yeniMusteriEposta").value,
      kargo: (kosul && kosul.degerler().kargo) || "",
      teslimatAdresi: document.getElementById("yeniMusteriTeslimatAdresi").value,
      // EKLENDİ (20.10.2026, Abdullah onayı): Yetkili Kişi kutusu artık
      // Yeni Müşteri formunda da var — doluysa customer-data.js kayda
      // ilk iletişim kaydı olarak ekliyor.
      yIsim: document.getElementById("yeniMusteriYIsim").value,
      yGorev: document.getElementById("yeniMusteriYGorev").value,
      yTelefon: document.getElementById("yeniMusteriYTelefon").value,
      yEposta: document.getElementById("yeniMusteriYEposta").value
    };

    // KAYIT ÖNCESİ KONTROL (10.12.2026, Abdullah onayı): eksik / kaybolacak bilgi varsa tek uyarı.
    var eksik = [];
    if(!String(bilgi.sehir || "").trim()) eksik.push("• İlçe - İl girilmedi");
    if(!bilgi.vade) eksik.push("• Vade seçilmedi");
    if(!bilgi.fatura) eksik.push("• Fatura türü (TL / EURO) seçilmedi");
    if(!bilgi.kargo) eksik.push("• Kargo seçilmedi");
    if(!String(bilgi.yIsim || "").trim() && (String(bilgi.yTelefon || "").trim() || String(bilgi.yEposta || "").trim())){
      eksik.push("• Yetkili kişinin ismi boş — Yetkili kutusundaki telefon / e-posta KAYDEDİLMEYECEK");
    }
    if(eksik.length && !confirm("Kaydetmeden önce kontrol et:\n\n" + eksik.join("\n") + "\n\nYine de kaydedilsin mi?")) return;

    var benzerler = CustomerData.benzerMusterileriBul(bilgi.ad);
    if(benzerler.length > 0){
      var isimler = benzerler.map(function(m){ return m.ad + (m.sehir?" ("+m.sehir+")":""); }).join("\n");
      var devamEt = confirm("Benzer isimli müşteri(ler) zaten kayıtlı:\n\n" + isimler + "\n\nYine de yeni bir müşteri olarak eklemek istiyor musunuz?");
      if(!devamEt) return;
    }

    var btn = document.getElementById("btnYeniMusteriKaydet");
    btn.disabled = true;
    btn.textContent = "Kaydediliyor...";
    CustomerData.yeniMusteriKaydet(bilgi, function(basarili, sonuc){
      btn.disabled = false;
      btn.textContent = "YENİ MÜŞTERİ BİLGİLERİNİ KAYDET";
      if(basarili){
        alert("✓ " + sonuc.id + " - " + sonuc.ad + " kaydedildi.");
        window.location.href = "customer.html";
      } else {
        hataGoster(typeof sonuc === "string" ? sonuc : "Kaydedilemedi: " + (sonuc && sonuc.message ? sonuc.message : "bilinmeyen hata"));
      }
    });
  };
});
