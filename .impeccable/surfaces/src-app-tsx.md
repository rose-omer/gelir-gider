---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

## Scope
Uygulamanın tamamı (telefon, ilk aşama): Bugün, İşlemler, Ekle, Hesaplar. Mode: Operate.

## Audience and task
Tek kullanıcı, telefonda, tek elle. Görevler: harcamayı saniyeler içinde eklemek; "maaşa kadar ne kaldı?" sorusunu tek bakışta görmek; hesap ve kart borçlarını izlemek.

## Direction contract
seed: c6083fdb (assigned index 3; decision page atlandı: kullanıcı kuralı bypass modunda soru yasaklıyor; challengers declined)

THESIS: Ay, maaş gününden maaş gününe koparılan bir takvim bloğudur. Ana ekran bugünün yaprağıdır: büyük gün numarası, ve vakit çizelgesinin yerinde paranın çizelgesi. Kategori reddettiği: gri zemin + mor vurgulu "bakiye kartı + pasta grafik" finans paneli.

OWN-WORLD: Duvar takvimi yaprağı. Soğuk beyaz kâğıt zemin (krem değil), mürekkep siyahı, takvim kırmızısı (tatil = ödeme günü, borç). Gelir için tek koyu yeşil durum rengi. Barlow Condensed ağır rakamlar (yaprak numarası, tutarlar), Barlow gövde. Ince yatay çizgiler, keskin köşe (2px), gölge yok; katman yalnız yaprak kenarının alt gölgesinde.

STORY: Açınca bugünün tarihi, maaşa kaç gün kaldığı, hesaplardaki para, maaşa kadar ödenecek kart borçları ve serbest kalan. Altında maaştan maaşa şerit, sonra bu ayın gelir/gider özeti, en altta son işlemler.

FIRST VIEWPORT: Kırmızı yaprak başı bandında ay/yıl ve gün adı; dev gün numarası; sağda "Maaşa N gün". Altında üç sütunlu çizelge (Hesaplarda / Kart borcu / Serbest) — takvimdeki namaz vakitleri tablosunun ritminde, tabular rakamlar. Ekranın altında sekme çubuğu ve ortada kırmızı "Ekle".

SIGNATURE: Maaştan maaşa şerit: önceki maaş gününden sonrakine kadar günler eşit hücreler; kart son ödeme günleri kırmızı hücre, bugün siyah çerçeve, geçmiş günlerde harcama yoğunluğu mürekkep tonu. Dokununca o günün işlemleri açılır.

RAISES:
- Crouwel ızgarasından: tüm tutarlar tabular rakam, tek taban çizgisi ızgarasına oturur.
- Labanotation'dan: zaman tek eksende ve hücre uzunluğu gerçek süre (gün) kadardır.
- Metro karolarından: seçim, vurgu rengiyle tam dolgu; çerçeve süsü yok.

RISK: Takvim dünyası kostüme kayarsa (yırtık kâğıt dokusu, süslü çerçeve) ürün okunmaz. Dünya yalnız tip, palet, yoğunluk ve şerit hareketiyle girer; kontroller standart.
