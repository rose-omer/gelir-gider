# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Stack
Vite + React + TypeScript, Dexie (IndexedDB), vite-plugin-pwa. Barındırma: GitHub Pages (private depo, Pro plan). Kullanıcı mimariyi (çevrimdışı PWA, veri telefonda) planlama görüşmesinde onayladı; kütüphane seçimi delege edildi.

## Users
Tek kullanıcı: uygulamanın sahibi. Telefonda kullanır; harcamayı anında girer, ay sonunda ne kaldığını görmek ister.

## Product Purpose
Kişisel gelir-gider ve birikim takibi. Maaş ve yemek kartı gelirini, kira, aidat, fatura, kart ve taksit giderlerini tek yerde gösterir. Başarı: kullanıcı her ay ne kaldığını bilir, kart borçlarını zamanında öder, düzenli birikim yapar.

## Positioning
Banka uygulaması değil; birden çok bankayı, yemek kartını, nakdi ve taksitli borcu tek hesap defterinde birleştirir. Kart borcu ödemesi ve hesaplar arası para gider sayılmaz (transfer). Veri yalnız telefonda durur.

## Operating Context
- Telefonda, tek elle, çoğu zaman markette ya da kasada: hızlı ekleme saniyeler içinde bitmeli.
- Ayda bir: maaş ve yemek kartı yatar; kira, aidat ve faturalar ödenir.
- Her kartın kendi kesim ve son ödeme günü var; kullanıcı uygulamada girer.
- İkinci aşamada banka dökümleri (Halkbank CSV, Paraf Excel, Ziraat PDF) içe aktarılır.

## Capabilities and Constraints
- Hesap türleri: banka, kredi kartı, nakit, yemek kartı, taksitli borç, birikim. Hesap durumu: açık / kapanacak / pasif.
- Arayüz dili Türkçe. Para birimi TL, `1.234,56` biçimi.
- Sunucu yok; çevrimdışı çalışır. PIN yok (şimdilik).
- Gerçek finans verisi depoya, koda, teste girmez.
- Açık karar: bütçe sınırları, birikim hedefi tutarı (aşama 4).

## Evidence on Hand
Gerçek dökümler kullanıcının bilgisayarında; depoya girmez. Arayüzde ve testte yalnız uydurma örnek veri kullanılır ve öyle işaretlenir.

## Product Principles
1. Hızlı ekleme her şeyden önce gelir: üç dokunuşta kayıt.
2. Transfer gider değildir: kart ödemesi, hesaplar arası para ve borç ödemesi raporu şişirmez.
3. Ay ortası "ne kaldı?" sorusu tek bakışta cevaplanır.
4. Veri kullanıcının cihazında kalır.

## Accessibility & Inclusion
Telefon öncelikli: dokunma hedefi en az 44px, tek elle erişim (ana eylemler ekranın altında). Ürüne özel ek gereksinim belirlenmedi.
