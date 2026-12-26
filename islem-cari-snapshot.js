/*
 * islem-cari-snapshot.js — TKP.26.12.26-23:06.1912
 * 30.11.2026 (Abdullah): İşlem Yap panelinde seçilen İŞLEME ÖZEL vade/fatura/kargo snapshot'a yazılır;
 * hangileri özel seçildiyse snapshot.ozelKosul {vade,fatura,kargo:true} ile işaretlenir (Vade Takip bunu okur).
 * Müşteri kartındaki sabit değerler DEĞİŞMEZ.
 *
 * İşlem bazlı Cari Bilgi Snapshot yardımcıları.
 * Test dalı: işlem kayıtlarında müşteri bilgilerini bağımsız kopyaya dönüştürür.
 * send-data.js üzerinden yeni işlem kaydına bağlanır; canlı veri bu test dalında değiştirilmez.
 */
var IslemCariSnapshot = (function(){
  "use strict";
  var ZORUNLU = ["musteriKodu","musteriAdi","vade","fatura","kargo"];
  function temiz(v){ if(v && typeof v==="object" && v.adres!=null) v=v.adres; return v == null ? "" : String(v).trim(); }
  function kopyala(v){ return v == null ? null : JSON.parse(JSON.stringify(v)); }
  function olustur(alanlar){
    alanlar = alanlar || {};
    var snapshot = {schemaVersion:1,capturedAt:Number(alanlar.capturedAt)||Date.now(),musteriKodu:temiz(alanlar.musteriKodu),musteriAdi:temiz(alanlar.musteriAdi),ilce:temiz(alanlar.ilce),sehir:temiz(alanlar.sehir),vade:temiz(alanlar.vade),fatura:temiz(alanlar.fatura),kargo:temiz(alanlar.kargo),faturaAdresi:temiz(alanlar.faturaAdresi),teslimatAdresi:temiz(alanlar.teslimatAdresi),yetkililer:Array.isArray(alanlar.yetkililer)?kopyala(alanlar.yetkililer):[],not:temiz(alanlar.not)};
    if(alanlar.ozelKosul && typeof alanlar.ozelKosul==='object'){ var oz={}; ['vade','fatura','kargo'].forEach(function(k){ if(alanlar.ozelKosul[k]===true) oz[k]=true; }); if(Object.keys(oz).length) snapshot.ozelKosul=oz; }
    // 26.12.2026 (Abdullah — NET KURAL): işlemde seçilmeyen vade/fatura/kargo belgede gösterilmez (değer kayıtta kalır, Vade Takip için).
    if(alanlar.gizli && typeof alanlar.gizli==='object'){ var gz={}; ['vade','fatura','kargo'].forEach(function(k){ if(alanlar.gizli[k]===true) gz[k]=true; }); if(Object.keys(gz).length) snapshot.gizli=gz; }
    var eksik=ZORUNLU.filter(function(k){return !snapshot[k];});return {snapshot:snapshot,eksik:eksik,gecerli:eksik.length===0};
  }
  // Master alanları ve açık seçimleri eşler; send-data.js yeni işlem snapshot'ı için kullanır.
  function musteridenOlustur(m,secilen,ek){
    if(!m)return olustur({});secilen=secilen||{};ek=ek||{};
    // Fatura adresi: işlemde seçilen adres > Cari Kart fatura adresleri > eski Açık Adres.
    // 24.12.2026: işlemde fatura adresi bilerek BOŞ bırakıldıysa (secilen.faturaBos) Cari Kart adresine düşülmez.
    var fatura = secilen.faturaBos ? "" : secilen.faturaAdresi || (Array.isArray(m.faturaAdresleri) && m.faturaAdresleri.length ? m.faturaAdresleri[0] : null) || m.acikAdres || "";
    var oz = ek.ozelKosul || {};
    return olustur({musteriKodu:m.id,musteriAdi:m.ad,ilce:m.sehir,sehir:m.il,vade:(oz.vade||m.vade),fatura:(oz.fatura||m.fatura),kargo:(oz.kargo||m.kargo),ozelKosul:{vade:!!oz.vade,fatura:!!oz.fatura,kargo:!!oz.kargo},gizli:oz.gizli||null,faturaAdresi:fatura,teslimatAdresi:ek.teslimatSecildi?(secilen.teslimatAdresi||""):"",yetkililer:ek.yetkililerSecildi&&Array.isArray(secilen.yetkililer)?secilen.yetkililer:[],not:ek.notSecildi?ek.not:""});
  }
  function kayittanOku(kayit){return kayit&&kayit.transactionCustomerInfo?kopyala(kayit.transactionCustomerInfo):null;}
  return {olustur:olustur,musteridenOlustur:musteridenOlustur,kayittanOku:kayittanOku,zorunluAlanlar:ZORUNLU.slice()};
})();
