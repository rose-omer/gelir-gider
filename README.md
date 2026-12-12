# Gelir Gider

[![Yayın](https://github.com/rose-omer/gelir-gider/actions/workflows/yayin.yml/badge.svg)](https://github.com/rose-omer/gelir-gider/actions/workflows/yayin.yml)

Telefonda çalışan kişisel gelir-gider defteri. Maaşa kadar günde ne kadar harcayabileceğini gösterir, kart ve fatura
günlerini takip eder. Veri yalnız cihazda durur; sunucu ve hesap yok, internetsiz de açılır.

**Canlı demo:** https://rose-omer.github.io/gelir-gider/

## Ekran görüntüleri

Görüntüler uydurma veriyle alındı.

| Bugün | Yeni kayıt | Ödeme planı |
|---|---|---|
| ![Bugün: günde harcanabilir para ve sıradaki ödemeler](docs/ekran/1-bugun.png) | ![Yeni kayıt: kategori ve tuş takımı](docs/ekran/2-ekle.png) | ![Ödeme planı: takvimde ödeme günleri](docs/ekran/3-plan.png) |

| Rapor | Almasaydın | Birikim |
|---|---|---|
| ![Rapor: harcama takvimi](docs/ekran/4-rapor.png) | ![Almasaydın: seçilen harcamaların etkisi](docs/ekran/5-almasaydin.png) | ![Birikim: nakit hedefi](docs/ekran/6-birikim.png) |

| Yemek menüsü | Hesaplar | Gece görünümü |
|---|---|---|
| ![Yemek: haftalık menü](docs/ekran/7-yemek.png) | ![Hesaplar: banka, kart ve nakit](docs/ekran/8-hesaplar.png) | ![Gece görünümü](docs/ekran/9-gece.png) |

## Kullanım

1. Canlı demoyu Chrome'da açıp **Ana ekrana ekle**'yi seç ya da APK'yı kur.
2. **Hesaplar**'da her hesabın bugünkü bakiyesini, kart borcunu ve maaş gününü gir.
3. Kira, fatura, abonelik ve taksitleri **Düzenli ödemeler**'e ekle.
4. Alttaki **+** ile gider, gelir ya da transfer kaydet. Kart borcu ödemesi banka → kart transferidir.
5. APK'da **+** ekranında **Fiş çek** ya da **Galeriden** ile tutar, market ve tarih dolar. Fotoğraf telefondan çıkmaz.
6. Banka dökümünü **İşlemler → İçe aktar** ile yükle (CSV, Excel, PDF). Dosya cihazda okunur.
7. **Hesaplar → Yedek** ile parolalı yedek al.

Fiş okuma, canlı market fiyatı, bildirimler ve yapay zekâ yorumu yalnız APK'da çalışır.

## Nasıl çalışır

1. **Kayıt**: tutarlar kuruş olarak IndexedDB'de durur. Transfer ve emanet para gelir-gider toplamına girmez.
2. **Plan**: bugünden ikinci maaşa kadar ödemeler gün gün yürütülür; kartın ekstre borcu kesim gününe göre hesaplanır.
   Günlük pay = (banka + nakit − maaştan önce ödenecekler) / maaşa kalan gün.
3. **Eşleştirme**: içe aktarılan işlem düzenli ödemeyle hesap, tutar ve tarihe göre eşleşir; aynı satır iki kez eklenmez.
4. **Rapor**: harcama takvimi, kategori toplamları, paranın nereye gittiği ve bütçe sınırları.
5. **Yemek**: iki haftalık menüden haftanın alışveriş listesi çıkar.
6. **Yorum**: istenirse harcama özeti Gemini'ye gönderilir. Giden metin önce gösterilir; kişi adı, IBAN, kart numarası
   ve hesap bakiyesi gitmez.

Hesap kuralları ve ekranların ayrıntısı: [NOTLAR.md](NOTLAR.md).

## Kurulum

1. Node 22 ya da üstü gerekir. `npm install`
2. `npm run dev -- --host 127.0.0.1 --port 8230` → `http://127.0.0.1:8230`
3. Denetim: `npm run lint`, `npm test`, `npm run build`

APK için JDK 21 ve Android SDK (`JAVA_HOME`, `ANDROID_HOME`) gerekir:

```
npm run apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

APK'daki veri tarayıcıdaki sürümle paylaşılmaz. `main` dalına her birleştirmede GitHub Actions derler, test eder ve
Pages'e yayınlar.

## Dosyalar

| Dosya | İş |
|---|---|
| `src/db.ts` | Dexie veritabanı, başlangıç hesapları ve kategorileri |
| `src/lib/` | Para, tarih ve defter hesapları (testli) |
| `src/ekranlar/` | Bugün, İşlemler, Ekle, Hesaplar, Rapor, Düzenli ödemeler, Bütçe, Alışveriş ekranları |
| `src/lib/duzenli.ts` | Vade, taksit, eşleşme, bildirim planı ve .ics (saf, testli) |
| `src/lib/plan.ts` | Ödeme planı: yürüyen bakiye, kart ekstresi, aktarma önerisi (saf, testli) |
| `src/lib/butce.ts`, `src/ekranlar/Butce.tsx` | Kategori bütçesi: dönem hesabı, durum, öneri, eşik uyarısı (saf, testli) ve ekranı |
| `src/lib/alisveris.ts`, `src/yunusFiyat.ts`, `src/ekranlar/Alisveris.tsx` | Alışveriş listesi: sıra, özet, site HTML okuyucu (saf, testli); yerel istek; ekran |
| `src/hatirlatma.ts` | APK yerel bildirimleri ve .ics indirme |
| `src/lib/banka.ts`, `src/lib/genel.ts` | Özel döküm okuyucuları; genel okuyucu, banka tanıma, biçim profilleri (saf, testli) |
| `src/lib/iceAktar.ts` | Kaynak hesap önerisi, mükerrer ve transfer eşleştirme |
| `src/ekranlar/IceAktar.tsx`, `SutunEsle.tsx` | İçe aktar, sütun eşleştirme ve kayıtlı biçimler ekranları |
| `src/lib/analiz.ts` | Yapay zekâ özeti, istek gövdesi, cevap ayıklama, günlük sayaç (saf, testli) |
| `src/lib/analizVeri.ts` | Giden harcama satırları, işyeri adı süzgeci, haftalık özet, "alırsam" hesabı (saf, testli) |
| `src/gizliAnahtar.ts`, `android/.../GizliAnahtarPlugin.java` | Gemini anahtarı (Keystore) ve isteği gönderen yerel eklenti |
| `src/lib/fis.ts` | Fiş satırlarından tutar, market ve tarih (saf, testli) |
| `src/fisOku.ts`, `android/.../FisOkuPlugin.java` | Fiş fotoğrafını telefonda okuyan yerel eklenti (ML Kit) |
| `src/index.css` | Bütün stil ve renk değişkenleri |
| `scripts/ikon-uret.mjs` | Uygulama ve APK simgelerini (PNG) üretir |
| `capacitor.config.ts`, `android/` | APK paketi |
| `NOTLAR.md` | Hesap kuralları ve ekranların ayrıntısı |
| `PRODUCT.md` | Ürün amacı ve tasarım ilkeleri |

## Lisans

Kişisel kullanım; lisans yok.
