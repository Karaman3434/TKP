# Yıl Geçişi Rotası

Program 2026 başında kuruldu. Bu dosya, yeni yıla girildiğinde neyin kendiliğinden çalıştığını ve elle yapılması gereken tek işi anlatır.

## Kendiliğinden çalışanlar

Yıl listeleri elle yazılmaz. Tek kaynak `yil-secici.js` dosyasıdır. Listede 2026'dan bugünün yılına kadar her yıl ve verilerde geçen diğer yıllar bulunur. Yeni yıl, 1 Ocak'ta seçeneklere kendisi eklenir.

| Ekran | Yeni yılda ne olur |
|---|---|
| **İstatistikler** | Üstte yıl seçici var: "Son 12 Ay", 2027, 2026 ve sonrası. "Son 12 Ay" yıl sınırını aşar; örneğin Ocak 2027'de Şubat 2026'dan Ocak 2027'ye kadarki ayları gösterir. Bir yıl seçilince o yılın Ocak–Aralık ayları listelenir. |
| **Son İşlemler, Satışlarım, Kaçan Satışlar** | Filtre penceresinin TARİH bölümünde yıl çipleri var: 2027, 2026 ve sonrası. "Bu Yıl" çipi her zaman içinde bulunulan yılı seçer. |
| **Müşteri Geçmişi, Bakiyedeki Ürünler** | 📅 Tarih penceresinde "Yıl" satırı var. |
| **Yıllık KM Ödeme** | Yıl seçici var ve varsayılan olarak bu yıl açılır. Geçen yılın tablosu kaybolmaz. Yeni yılın KM Çarpanı ve Şirket KM Hakkı boşsa, en son girilen yılın değeri kendiliğinden kopyalanır. Gerekirse sayfadan değiştirilebilir. |
| **Araç KM Kayıtları** | Ay seçici kayıtlı aylardan oluşur. Yıllık toplam, seçilen ayın yılını gösterir. |
| **Ana Sayfa** (bu ay, bugün, takvim), **Avans, Maaş, Ödenebilir Komisyon** dönemleri | Ay ve yıl tarihten hesaplanır. Aralık'tan sonra Ocak'a, yeni yıla geçilir. |
| **Net Maaş** | Ocak'ta birikmiş vergi matrahı sıfırdan başlar. |

## Her yıl elle yapılacak tek iş

**Maaş vergi parametreleri.** Gelir vergisi dilimleri ve brüt asgari ücret her yıl resmî olarak açıklanır, genelde Aralık'ta. Program bu değerleri tahmin etmez.

- Değerler `maas-hesaplama-data.js` dosyasındaki `YIL_PARAMETRELERI` tablosuna yeni yıl olarak eklenir. 2027 için bir `2027: {...}` bloğu yazılır.
- Eklenmezse program çökmez. Son tanımlı yılın değerleri kullanılır ve Net Maaş ekranında "⚠️ 2027 vergi dilimleri / asgari ücret henüz tanımlı değil" uyarısı görünür.

## Yeni bir ekran eklerken

- Sabit yıl yazmayın; `new Date().getFullYear()` kullanın.
- Yıl seçimi gerekiyorsa `YilSecici.yillar()` ve `YilSecici.ciz()` kullanın.
- Tarih filtresi gerekiyorsa `TarihFiltre` kullanın. Bu filtre "yil:YYYY" seçimini zaten destekler.
