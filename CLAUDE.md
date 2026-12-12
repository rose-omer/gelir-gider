# gelir-gider — Claude Code kuralları

Kişisel gelir-gider uygulaması: Vite + React + TypeScript, Dexie (IndexedDB), Capacitor (Android).
Ürün bağlamı: `PRODUCT.md`. Temel komutlar: `README.md` → Kurulum.

## Dil
- Cevap, arayüz metni, commit ve PR Türkçe. Kısa ve maddeli yaz.

## Veri
- Gerçek veri yalnız telefonda durur.
- Gerçek finans verisi (bakiye, işlem, hesap numarası, IBAN) depoya, koda, teste, commit'e, PR'a girmez.
  Testlerde uydurma veri kullan.
- Depo ve web sürümü herkese açık. Koda, teste, belgeye, PR metnine kullanıcının bankası, kartı, kart günü, maaş
  günü yazılmaz; `src/db.ts` başlangıç hesapları genel adlıdır.
- Telefondan okuduğun veriyi geçici dosyaya yazdıysan iş bitince sil.
- Fiş fotoğrafı telefonda okunur (ML Kit); resim hiçbir sunucuya gitmez, geçici çekim dosyası silinir.
- Anahtar ve jeton koda girmez. Gemini anahtarı yalnız telefonda durur (Android Keystore).

## Git
- Akış: dal → commit → push → PR → `gh pr merge --merge --delete-branch` → yerel dalı sil.
  Yerel `git merge` ile `main`e alma.
- Commit Türkçe, kapsam önekiyle (`alisveris:`, `android:`, `stil:`). Her konu ayrı commit.
- Commit mesajına `Co-Authored-By` satırı yazma. Yazar yalnız git kimliğidir.
- Depo iki bilgisayarda kullanılıyor: işe başlamadan önce `git pull --ff-only`.
- Force push ve `reset --hard` için önce kullanıcıya sor.
- `main`e birleştirme GitHub Pages'e web sürümünü yayınlar.

## APK derleme
- Gerekenler: Node 22 ya da üstü, JDK 21 (`JAVA_HOME`), Android SDK platform 37 (`ANDROID_HOME`).
- `npm run apk`. Betik `gradlew.bat` çağırır; Windows dışında `android` klasöründe `./gradlew assembleDebug`.
- Derlemeden sonra iki dosyada yalnız satır sonu farkı kalır. Geri al:
  `git checkout -- android/app/capacitor.build.gradle android/capacitor.settings.gradle`
- Paketteki sürümü denetle:
  `unzip -p android/app/build/outputs/apk/debug/app-debug.apk assets/public/index.html | grep -o 'assets/index[^"]*js'`

### İmza anahtarı
- Projede ayrı imza ayarı yok. APK, derleyen bilgisayarın `%USERPROFILE%\.android\debug.keystore`
  dosyasıyla imzalanır.
- Telefondaki uygulamanın anahtarı (SHA-256):
  `4B:AE:4C:CC:58:85:45:2E:C5:01:04:58:94:E2:AE:DA:2F:C9:67:DA:AC:AC:76:C1:F5:D0:F1:67:09:69:27:36`
- Başka anahtarla imzalı APK güncelleme olarak kurulmaz (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`).
- Yeni bilgisayarda ilk derlemeden önce aynı `debug.keystore` dosyasını kopyala. Denetim:
  `keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -storepass android`
- Anahtar dosyası depoya girmez.
- Kurulum imza hatası verirse dur. Uygulamayı silme; kullanıcıya bildir.

## Telefon: gerçek veri
- Paket: `io.github.roseomer.gelirgider`.
- Yalnız `adb install -r` kullan.
- Yasak: `adb uninstall`, `pm clear`, uygulama verisini silme, imza değiştiren kurulum. Bunlar bütün
  kayıtları siler.
- Kurmadan önce ön plandaki uygulamaya ayrı komutla bak ve sonucu oku:
  `adb shell dumpsys window | grep mCurrentFocus`
- Kullanıcı uygulamada form ya da pencere açıkken kurma, uygulamayı zorla durdurma.
- Kullanıcı başka uygulamadaysa uygulamayı sebepsiz öne alma.
- Telefonun ekran görüntüsünü alma: bildirimlerde banka SMS'i var. Doğrulamayı CDP ile yap.
- Aynı telefona başka oturum APK kurmuş olabilir. Denetim:
  `adb shell dumpsys package io.github.roseomer.gelirgider | grep lastUpdateTime`
- Veri yapısını değiştiren sürümden önce kullanıcıdan Yedek ekranından yedek almasını iste.

### CDP ile doğrulama
```
PID=$(adb shell pidof io.github.roseomer.gelirgider | tr -d '\r')
adb forward tcp:9231 localabstract:webview_devtools_remote_$PID
curl -s http://127.0.0.1:9231/json     # webSocketDebuggerUrl → Runtime.evaluate
adb forward --remove-all               # iş bitince
```
- Uygulama arka plandayken WebView sayfası yoktur.
- Okuma betiği ekranı değiştirirse sonunda eski `location.hash` değerine dön.

## Bilinen tuzaklar
- Capacitor eklenti nesnesini Promise ya da async fonksiyondan döndürme: `then` eklenti metodu sanılır.
- Yunus Online ara sertifikayı göndermiyor. `res/xml/ag_guvenligi.xml` ve `res/raw/sectigo_dv_r36.pem`
  bu yüzden var. Canlı fiyat yeniden kırılırsa zinciri denetle:
  `openssl s_client -connect www.yunusonline.com:443 -servername www.yunusonline.com`
- Yunus Online sayı içeren çok kelimeli aramada cevap vermiyor; `aramaTerimi` sayıları atar.
- Yunus Online CORS başlığı göndermiyor: web sürümünde canlı fiyat yok, yalnız APK'da var.
- Gemini talimatı ve özeti `src/lib/analiz.ts`, harcama ayrıntısı `src/lib/analizVeri.ts` içinde. Giden: işyeri adı,
  tutar, tarih, kategori. İşyeri adı yalnız kredi kartı ve yemek kartı giderinden.
  Gitmez: kişi adı, IBAN, kart no, hesap bakiyesi, emanet, banka hesabı notu. Önizlenmeyen metin gönderilmez.

## Arayüz
- Ürün dünyası: gökyüzü takvimi. Açık gök, beyaz yüzey, mavi takvim yaprağı, Nunito.
  Telefon öncelikli, tek elle kullanım.
- Renk anlamı: mavi takvim ve kullanıcının parası, şeftali ödeme ve uyarı, güneş sarısı seçili olan ve
  maaş, yeşil gelen para ve ödendi. Değerler `src/index.css` `:root` içinde; gece görünümü `data-gece`.
- Sahne ve hareket stilleri `src/gokyuzu.css`, ortak parçalar `src/sahne.tsx`. Her hareket
  `prefers-reduced-motion` ile durur; JS ile yürüyen hareket `azHareket()` sorar.
- Önizleme: `npm run dev -- --host 127.0.0.1 --port 8230`
