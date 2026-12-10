// Yemek: malzemeler, tarifler ve iki haftalık menü. Sabit veri; hesap `yemek.ts` içinde.
// Tarif metinleri bize ait. Dış siteden metin ya da fotoğraf alınmaz, yalnız bağlantı verilir.

import type { Siklik } from './alisveris'

export interface Malzeme {
  /** Alışveriş listesindeki ad. */
  ad: string
  birim: 'g' | 'ml' | 'adet'
  /** Fiyatın karşılığı olan miktar: paket 500 g, tartılı üründe 1000 g. */
  paket: number
  /** Tartılı ürün: en küçük alım (g). Yoksa tam paket alınır. */
  adim?: number
  siklik: Siklik
  urun: string
  yol: string
  /** Kuruş, paket fiyatı (`FIYAT_GUNU`). Telefonda canlı fiyatla yenilenir. */
  fiyat: number
  /** Tarifte adetin adı: dilim, kutu. */
  olcu?: string
  /** Bir tanesinin yaklaşık ağırlığı (g): tarifte "≈ 1 adet" yazılır. */
  tane?: number
  /** Çiğ et: pazartesiden sonrası için dondurulur. */
  et?: true
}

/** Aşağıdaki fiyatların Yunus Online'dan okunduğu gün. */
export const FIYAT_GUNU = '2026-12-10'

export const MALZEMELER = {
  bonfile: { ad: 'Tavuk bonfile', birim: 'g', paket: 1000, adim: 100, siklik: 7, urun: 'HAS TAVUK BONFILE TABAKLI', yol: '/has-tavuk-bonfile-tabakli-p-165461', fiyat: 17990, et: true },
  but: { ad: 'Tavuk but', birim: 'g', paket: 1000, adim: 100, siklik: 7, urun: 'HAS TAVUK BUT TABAKLI', yol: '/has-tavuk-but-tabakli-p-164607', fiyat: 7790, et: true },
  kiyma: { ad: 'Dana kıyma', birim: 'g', paket: 1000, adim: 100, siklik: 7, urun: 'DANA RULO KIYMALIK KG..', yol: '/dana-rulo-kiymalik-kg-p-18481', fiyat: 79500, et: true },
  fume: { ad: 'Piliç füme', birim: 'g', paket: 150, siklik: 7, urun: 'POLONEZ PILIC FUME 150 GR', yol: '/polonez-pilic-fume-150-gr-p-29789', fiyat: 4995 },
  ton: { ad: 'Ton balığı', birim: 'adet', paket: 2, olcu: 'kutu', siklik: 7, urun: 'S.FRESH TON BALIGI EKO 2*135 GR', yol: '/s-fresh-ton-baligi-eko-2135-gr-p-176079', fiyat: 14990 },
  yumurta: { ad: 'Yumurta', birim: 'adet', paket: 30, siklik: 14, urun: 'TURE YUMURTA MEDIUM SILINKLI 30 LU', yol: '/ture-yumurta-medium-silinkli-30-lu-p-20368', fiyat: 13990 },
  lor: { ad: 'Lor', birim: 'g', paket: 500, siklik: 7, urun: 'TEKSUT YAGSIZ LOR PEYNIRI 500 GR', yol: '/teksut-yagsiz-lor-peyniri-500-gr-p-24290', fiyat: 6490 },
  yogurt: { ad: 'Yoğurt', birim: 'g', paket: 1000, siklik: 7, urun: 'SÜTAŞ KAYMAKSIZ YOĞURT 1000 GR', yol: '/sutas-kaymaksiz-yogurt-1000-gr-p-17698', fiyat: 9500 },
  peynir: { ad: 'Beyaz peynir', birim: 'g', paket: 800, siklik: 30, urun: 'AYCA BEYAZ PEYNIR 800 GR', yol: '/ayca-beyaz-peynir-800-gr-p-24126', fiyat: 17900 },
  // 800 g konservede süzülmüş nohut yaklaşık 480 g (tahmin).
  nohut: { ad: 'Haşlanmış nohut', birim: 'g', paket: 480, siklik: 7, urun: 'AKFA HASLANMIS NOHUT 800 GR', yol: '/akfa-haslanmis-nohut-800-gr-p-177012', fiyat: 3990 },
  mercimek: { ad: 'Kırmızı mercimek', birim: 'g', paket: 1000, adim: 100, siklik: 14, urun: 'MERCIMEK KIRMIZI KG', yol: '/mercimek-kirmizi-kg-p-17395', fiyat: 4990 },
  bulgur: { ad: 'Bulgur', birim: 'g', paket: 1000, siklik: 30, urun: 'ARCAM PILAVLIK BULGUR 1 KG', yol: '/arcam-pilavlik-bulgur-1-kg-p-175427', fiyat: 4190 },
  pirinc: { ad: 'Pirinç', birim: 'g', paket: 1000, siklik: 30, urun: 'ARCAM PIRINC OSMANCIK 1 KG', yol: '/arcam-pirinc-osmancik-1-kg-p-175422', fiyat: 6590 },
  makarna: { ad: 'Makarna', birim: 'g', paket: 500, siklik: 14, urun: 'FİLİZ MAKARNA BURGU 500 GR', yol: '/filiz-makarna-burgu-500-gr-p-18573', fiyat: 2950 },
  // 400 g ekmek yaklaşık 11 dilim (tahmin).
  ekmek: { ad: 'Ekmek', birim: 'adet', paket: 11, olcu: 'dilim', siklik: 7, urun: 'YUNUS TAM BUGDAY EKMEK 400 GR', yol: '/yunus-tam-bugday-ekmek-400-gr-p-23372', fiyat: 6000 },
  lavas: { ad: 'Lavaş', birim: 'adet', paket: 5, siklik: 7, urun: 'KOKLU ADIYAMAN LAVAS EKMEGI 5 LI', yol: '/koklu-adiyaman-lavas-ekmegi-5-li-p-34052', fiyat: 5950 },
  misir: { ad: 'Mısır', birim: 'g', paket: 220, siklik: 7, urun: 'TUKAS MISIR KONSERVE 220 GR', yol: '/tukas-misir-konserve-220-gr-p-35989', fiyat: 2500 },
  zeytinyagi: { ad: 'Zeytinyağı', birim: 'ml', paket: 500, siklik: 30, urun: 'KRISTAL DOLGUN SIZMA 500 ML', yol: '/kristal-dolgun-sizma-500-ml-p-22694', fiyat: 18990 },
  domates: { ad: 'Domates', birim: 'g', paket: 1000, adim: 250, tane: 120, siklik: 7, urun: 'DOMATES EKO KG.', yol: '/domates-eko-kg-p-18532', fiyat: 8995 },
  salatalik: { ad: 'Salatalık', birim: 'g', paket: 1000, adim: 250, tane: 120, siklik: 7, urun: 'SALATALIK KG', yol: '/salatalik-kg-p-18359', fiyat: 13995 },
  biber: { ad: 'Sivri biber', birim: 'g', paket: 1000, adim: 100, tane: 30, siklik: 7, urun: 'SİVRİ BİBER KG', yol: '/sivri-biber-kg-p-18416', fiyat: 13995 },
  marul: { ad: 'Marul', birim: 'adet', paket: 1, siklik: 7, urun: 'AYSBERG', yol: '/aysberg-p-18306', fiyat: 8995 },
  maydanoz: { ad: 'Maydanoz', birim: 'adet', paket: 1, siklik: 7, urun: 'MAYDANOZ.', yol: '/maydanoz-p-18680', fiyat: 2495 },
  havuc: { ad: 'Havuç', birim: 'g', paket: 1000, adim: 250, tane: 80, siklik: 7, urun: 'HAVUÇ KG', yol: '/havuc-kg-p-18463', fiyat: 4995 },
  patates: { ad: 'Patates', birim: 'g', paket: 1000, adim: 250, tane: 125, siklik: 14, urun: 'PATATES TAZE KG', yol: '/patates-taze-kg-p-18301', fiyat: 4495 },
  sogan: { ad: 'Soğan', birim: 'g', paket: 1000, adim: 250, tane: 100, siklik: 14, urun: 'KURU SOĞAN KG', yol: '/kuru-sogan-kg-p-18422', fiyat: 3995 },
  limon: { ad: 'Limon', birim: 'g', paket: 1000, adim: 250, tane: 100, siklik: 14, urun: 'LİMON FİLE KG', yol: '/limon-file-kg-p-18310', fiyat: 3995 },
  elma: { ad: 'Elma', birim: 'g', paket: 1000, adim: 250, siklik: 7, urun: 'ELMA GALA KG', yol: '/elma-gala-kg-p-21824', fiyat: 5995 },
  ispanak: { ad: 'Ispanak', birim: 'g', paket: 1000, adim: 250, siklik: 7, urun: 'ISPANAK KG', yol: '/ispanak-kg-p-18721', fiyat: 5995 },
  kabak: { ad: 'Kabak', birim: 'g', paket: 1000, adim: 250, tane: 200, siklik: 7, urun: 'KABAK YEMEKLİK KG', yol: '/kabak-yemeklik-kg-p-18464', fiyat: 12995 },
  karnabahar: { ad: 'Karnabahar', birim: 'g', paket: 1000, adim: 500, siklik: 7, urun: 'KARNABAHAR KG', yol: '/karnabahar-kg-p-18467', fiyat: 9995 },
  mantar: { ad: 'Mantar', birim: 'g', paket: 400, siklik: 7, urun: 'MANTAR PAKET 400 GR', yol: '/mantar-paket-400-gr-p-17316', fiyat: 8995 },
  // 800 g konservede süzülmüş fasulye yaklaşık 480 g, 680 g camda süzülmüş bezelye yaklaşık 450 g (tahmin).
  fasulye: { ad: 'Haşlanmış kuru fasulye', birim: 'g', paket: 480, siklik: 7, urun: 'AKFA HASLANMIS KURU FASULYE 800 GR', yol: '/akfa-haslanmis-kuru-fasulye-800-gr-p-177015', fiyat: 3990 },
  bezelye: { ad: 'Bezelye', birim: 'g', paket: 450, siklik: 7, urun: 'TAT BEZELYE CAM 680 GR', yol: '/tat-bezelye-cam-680-gr-p-17986', fiyat: 4990 },
  sehriye: { ad: 'Tel şehriye', birim: 'g', paket: 500, siklik: 30, urun: 'FİLİZ MAKARNA TEL ŞEHRİYE 500 GR', yol: '/filiz-makarna-tel-sehriye-500-gr-p-17481', fiyat: 2950 },
  salca: { ad: 'Domates salçası', birim: 'g', paket: 830, siklik: 30, urun: 'TAMEK DOMATES SALÇASI 830 GR.', yol: '/tamek-domates-salcasi-830-gr-p-18116', fiyat: 6490 },
  mandalina: { ad: 'Mandalina', birim: 'g', paket: 1000, adim: 250, siklik: 7, urun: 'MANDALINA IZMIR KG', yol: '/mandalina-izmir-kg-p-18312', fiyat: 7995 },
} as const satisfies Record<string, Malzeme>

export type MalzemeId = keyof typeof MALZEMELER
export type Miktarlar = Partial<Record<MalzemeId, number>>

export const TARIF_TURLERI = [
  { tur: 'tavuk', ad: 'Tavuk' },
  { tur: 'et', ad: 'Kırmızı et' },
  { tur: 'balik', ad: 'Balık' },
  { tur: 'yumurta', ad: 'Yumurta' },
  { tur: 'bakliyat', ad: 'Çorba ve bakliyat' },
] as const

export interface Tarif {
  ad: string
  /** Akşam yemeğinin grubu. Öğlede yok. */
  tur?: (typeof TARIF_TURLERI)[number]['tur']
  /** Toplam süre, dakika. */
  sure: number
  /** Tek porsiyon. */
  malzeme: Miktarlar
  /** Alışveriş listesine girmeyen baharat. */
  baharat?: string
  adimlar: readonly string[]
  /** Ertesi öğlen soğuk yenebilir: iki porsiyon pişirilir. Değer, kaba koyma notudur. */
  soguk?: string
  baglanti?: string
}

const NYT = 'https://www.nefisyemektarifleri.com/'

export const TARIFLER = {
  'tavuk-but': {
    tur: 'tavuk', ad: 'Airfryer tavuk but, patates, cacık', sure: 25, baharat: 'tuz, pul biber',
    malzeme: { but: 500, patates: 250, yogurt: 200, salatalik: 120, zeytinyagi: 5 },
    adimlar: [
      'Patatesi dilimle. But ve patatesi yağ, tuz ve pul biberle karıştır.',
      '200 °C’de 22–25 dakika pişir; yarısında çevir. Kemiğin yanında pembe kalmasın.',
      'Salatalığı rendele; yoğurt, biraz su ve tuzla karıştırıp cacık yap.',
    ],
    baglanti: `${NYT}airfryer-de-tavuk-baget/`,
  },
  'tavuklu-makarna': {
    tur: 'tavuk', ad: 'Tavuklu makarna', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 200, makarna: 90, salatalik: 60, havuc: 40, yogurt: 100, limon: 25, zeytinyagi: 5 },
    adimlar: [
      'Makarnayı haşla, süz.',
      'Tavuğu kuşbaşı doğra; yağla yüksek ateşte 8–10 dakika, içi pişene kadar çevir.',
      'Salatalığı doğra, havucu rendele; yoğurt, limon ve tuzla sos yap.',
      'Makarna, tavuk ve sosu karıştır.',
    ],
    soguk: 'Yarısını kaba koy.',
    baglanti: `${NYT}tavuklu-makarna-salatasi/`,
  },
  menemen: {
    tur: 'yumurta', ad: 'Menemen, lor', sure: 15, baharat: 'tuz, pul biber',
    malzeme: { yumurta: 4, domates: 300, biber: 60, sogan: 100, lor: 100, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Soğanı ve biberi doğra, yağda 4 dakika kavur.',
      'Domatesi ekle, suyu azalana kadar pişir.',
      'Yumurtaları kır, az karıştır. Lor ve ekmekle ye.',
    ],
    baglanti: `${NYT}menemen-tarifi/`,
  },
  'tavuk-sote': {
    tur: 'tavuk', ad: 'Tavuk sote, pirinç', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 250, sogan: 100, biber: 30, domates: 120, pirinc: 80, yogurt: 150, zeytinyagi: 5 },
    adimlar: [
      'Önce pirinci ocağa koy.',
      'Tavuğu kuşbaşı doğra, yüksek ateşte suyunu çekene kadar çevir.',
      'Soğan ve biberi ekle, 4 dakika; domatesi ekle, 5 dakika daha pişir. Tavuğun içi pembe kalmasın.',
      'Pirinç ve yoğurtla ye.',
    ],
    baglanti: `${NYT}tavada-kolay-tavuk-sote/`,
  },
  'nohutlu-bulgur': {
    tur: 'tavuk', ad: 'Tavuklu nohutlu bulgur', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 200, bulgur: 80, nohut: 150, sogan: 50, limon: 25, zeytinyagi: 5 },
    adimlar: [
      'Soğanı yağda kavur. Bulguru, nohudu ve bulgurun iki katı sıcak suyu ekle.',
      'Kısık ateşte 12 dakika pişir, ocağı kapatıp demlendir.',
      'O sırada tavuğu doğra, tavada 8–10 dakika, içi pişene kadar çevir.',
    ],
    soguk: 'Yarısına limon sık, tavukla birlikte kaba koy.',
    baglanti: `${NYT}nohutlu-bulgur-pilavi/`,
  },
  mercimek: {
    tur: 'bakliyat', ad: 'Mercimek çorbası, lorlu ekmek', sure: 25, baharat: 'tuz, kimyon',
    malzeme: { mercimek: 100, sogan: 100, havuc: 80, limon: 25, lor: 100, ekmek: 2 },
    adimlar: [
      'Mercimeği yıka. Soğan ve havucu küçük doğra.',
      'Hepsini 700 ml suda, mercimek dağılana kadar 18–20 dakika pişir.',
      'Ez ya da blenderdan geçir; tuz, kimyon ve limon ekle. Loru ekmeğe sür.',
    ],
    baglanti: `${NYT}kolay-mercimek-corbasi/`,
  },
  'tavuk-durum': {
    tur: 'tavuk', ad: 'Tavuk dürüm', sure: 15, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 250, lavas: 2, marul: 0.15, domates: 120, yogurt: 100, zeytinyagi: 5 },
    adimlar: [
      'Tavuğu ince şerit kes, baharatla; tavada 8 dakika, içi pişene kadar çevir.',
      'Lavaşı tavada 20 saniye ısıt.',
      'Yoğurt, marul, domates ve tavuğu koy, sar.',
    ],
    baglanti: `${NYT}lavasta-tavuk-durum/`,
  },
  kofte: {
    tur: 'et', ad: 'Airfryer köfte, bulgur, salata', sure: 20, baharat: 'tuz, kimyon',
    malzeme: { kiyma: 200, sogan: 50, ekmek: 1, bulgur: 80, marul: 0.25, domates: 120, zeytinyagi: 10 },
    adimlar: [
      'Bulguru iki katı suyla ocağa koy.',
      'Kıymayı rende soğan, ufalanmış ekmek, tuz ve kimyonla yoğur; 5–6 köfte yap.',
      '200 °C’de 8–10 dakika pişir. Ortası pembe kalmasın.',
      'Marul ve domatesle salata yap.',
    ],
    baglanti: `${NYT}airfryer-kofte-tarifi/`,
  },
  'tonlu-makarna': {
    tur: 'balik', ad: 'Ton balıklı makarna', sure: 15, baharat: 'tuz, pul biber',
    malzeme: { ton: 1, makarna: 90, misir: 110, salatalik: 60, yogurt: 100, limon: 25 },
    adimlar: [
      'Makarnayı haşla, soğuk sudan geçir, süz.',
      'Ton balığını ve mısırı süz, salatalığı doğra.',
      'Yoğurt ve limonla hepsini karıştır.',
    ],
    soguk: 'Yarısını kaba koy.',
    baglanti: `${NYT}nefis-sosuyla-ton-balikli-makarna-salatasi/`,
  },
  'bonfile-bulgur': {
    tur: 'tavuk', ad: 'Airfryer bonfile, bulgur, salata', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 250, bulgur: 80, marul: 0.25, domates: 120, havuc: 40, yogurt: 150, zeytinyagi: 10 },
    adimlar: [
      'Bonfileyi yağ, tuz ve pul biberle ov.',
      '200 °C’de 15–18 dakika pişir. İçi pembe kalmasın.',
      'O sırada bulguru iki katı suyla pişir, salatayı doğra.',
    ],
  },
  omlet: {
    tur: 'yumurta', ad: 'Sebzeli omlet, lor', sure: 12, baharat: 'tuz, pul biber',
    malzeme: { yumurta: 4, biber: 30, domates: 120, sogan: 50, lor: 100, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Soğan, biber ve domatesi doğra, yağda 4 dakika kavur.',
      'Yumurtaları çırp, üstüne dök; kapağı kapalı, kısık ateşte 4 dakika pişir.',
      'Loru üstüne koy, ekmekle ye.',
    ],
    baglanti: `${NYT}sebzeli-omlet/`,
  },
  'bulgur-salatasi': {
    tur: 'tavuk', ad: 'Tavuklu bulgur salatası', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 200, bulgur: 80, salatalik: 60, domates: 120, maydanoz: 0.25, limon: 25, zeytinyagi: 5 },
    adimlar: [
      'Bulguru iki katı suyla pişir, tepsiye yayıp soğut.',
      'Tavuğu doğra, yağla 8–10 dakika, içi pişene kadar çevir.',
      'Sebzeyi doğra; bulgur, tavuk ve limonla karıştır.',
    ],
    soguk: 'Yarısını kaba koy.',
    baglanti: `${NYT}tavuklu-bulgur-salatasi-5270658/`,
  },
  'mantarli-tavuk': {
    tur: 'tavuk', ad: 'Mantarlı tavuk, bulgur', sure: 20, baharat: 'tuz, karabiber',
    malzeme: { bonfile: 250, mantar: 200, sogan: 50, biber: 30, bulgur: 80, zeytinyagi: 5 },
    adimlar: [
      'Bulguru iki katı suyla ocağa koy.',
      'Tavuğu kuşbaşı doğra, yağla yüksek ateşte 6 dakika çevir.',
      'Dilimlenmiş mantar, soğan ve biberi ekle; mantar suyunu çekene kadar 6–7 dakika pişir. Tavuğun içi pembe kalmasın.',
    ],
    baglanti: `${NYT}tavuklu-mantar-sote-tarifi/`,
  },
  'korili-tavuk': {
    tur: 'tavuk', ad: 'Yoğurtlu körili tavuk, pirinç', sure: 20, baharat: 'tuz, köri',
    malzeme: { bonfile: 250, sogan: 100, yogurt: 150, pirinc: 80, zeytinyagi: 5 },
    adimlar: [
      'Önce pirinci ocağa koy.',
      'Soğanı ve kuşbaşı tavuğu yağda 8–10 dakika, tavuğun içi pişene kadar çevir.',
      'Bir tatlı kaşığı köri ekle, 1 dakika çevir. Ocağı kapat, yoğurdu karıştır.',
    ],
    baglanti: `${NYT}yogurtlu-korili-tavuk-tarifi/`,
  },
  'tavuk-sis': {
    tur: 'tavuk', ad: 'Airfryer tavuk şiş, lavaş', sure: 25, baharat: 'tuz, pul biber, kekik',
    malzeme: { bonfile: 250, yogurt: 100, salca: 10, biber: 60, domates: 120, lavas: 1, zeytinyagi: 5 },
    adimlar: [
      'Tavuğu kuşbaşı doğra; iki kaşık yoğurt, salça, yağ ve baharatla karıştır.',
      'Biber ve domatesle şişe diz; şiş yoksa sepete yay.',
      '200 °C’de 12–16 dakika pişir; yarısında çevir. İçi pembe kalmasın. Lavaş ve kalan yoğurtla ye.',
    ],
    baglanti: `${NYT}video/airfryer-tavuk-cop-sis/`,
  },
  'karnabahar-tavuk': {
    tur: 'tavuk', ad: 'Airfryer tavuk, karnabahar', sure: 25, baharat: 'tuz, pul biber, kimyon',
    malzeme: { bonfile: 250, karnabahar: 300, yogurt: 150, limon: 25, zeytinyagi: 10 },
    adimlar: [
      'Karnabaharı küçük parçalara ayır. Tavuğu iri doğra. İkisini yağ ve baharatla karıştır.',
      '190 °C’de 15–18 dakika pişir; yarısında salla. Tavuğun içi pembe kalmasın.',
      'Yoğurt ve limonla sos yap, üstüne dök.',
    ],
    baglanti: `${NYT}airfryer-karnabahar-tarifi/`,
  },
  'kabakli-tavuk': {
    tur: 'tavuk', ad: 'Kabaklı tavuk sote', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 250, kabak: 200, sogan: 50, domates: 120, yogurt: 100, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Tavuğu kuşbaşı doğra, yüksek ateşte suyunu çekene kadar çevir.',
      'Soğanı ekle, 3 dakika. Küp kabak ve domatesi ekle.',
      'Kapağı kapat, 8 dakika pişir. Yoğurt ve ekmekle ye.',
    ],
    baglanti: `${NYT}kabakli-tavuk-sote/`,
  },
  'bezelyeli-tavuk': {
    tur: 'tavuk', ad: 'Tavuklu bezelye', sure: 20, baharat: 'tuz, karabiber',
    malzeme: { bonfile: 200, bezelye: 225, havuc: 80, sogan: 50, salca: 15, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Soğanı ve küçük doğranmış havucu yağda 4 dakika kavur.',
      'Kuşbaşı tavuğu ekle, rengi dönene kadar çevir. Salçayı ekle, 1 dakika.',
      'Süzülmüş bezelyeyi ve bir bardak sıcak suyu ekle; 10 dakika pişir. Tavuğun içi pembe kalmasın.',
    ],
    baglanti: `${NYT}tavuklu-bezelye-yemegi/`,
  },
  'tavuklu-nohut': {
    tur: 'tavuk', ad: 'Tavuklu nohut yemeği', sure: 20, baharat: 'tuz, pul biber, kimyon',
    malzeme: { bonfile: 200, nohut: 240, sogan: 100, biber: 30, salca: 15, yogurt: 100, zeytinyagi: 5 },
    adimlar: [
      'Soğan ve biberi yağda 4 dakika kavur. Kuşbaşı tavuğu ekle, rengi dönene kadar çevir.',
      'Salçayı ekle, 1 dakika. Süzülmüş nohudu ve bir bardak sıcak suyu ekle.',
      '10 dakika pişir. Tavuğun içi pembe kalmasın. Yoğurtla ye.',
    ],
    baglanti: `${NYT}tavuklu-nohut-yemegi/`,
  },
  'nohutlu-tavuk-salata': {
    tur: 'tavuk', ad: 'Nohutlu tavuk salata', sure: 15, baharat: 'tuz, pul biber',
    malzeme: { bonfile: 200, nohut: 150, misir: 55, salatalik: 120, domates: 120, maydanoz: 0.25, limon: 25, zeytinyagi: 5 },
    adimlar: [
      'Tavuğu küçük doğra, yağla 8–10 dakika, içi pişene kadar çevir.',
      'Nohut ve mısırı süz. Salatalık, domates ve maydanozu doğra.',
      'Limon ve tuzla hepsini karıştır.',
    ],
    soguk: 'Yarısını kaba koy.',
    baglanti: `${NYT}nohutlu-tavuk-salata/`,
  },
  'lavas-pizza': {
    tur: 'tavuk', ad: 'Tavuklu lavaş pizza', sure: 20, baharat: 'tuz, kekik',
    malzeme: { bonfile: 200, lavas: 2, salca: 15, peynir: 60, biber: 30, domates: 60, zeytinyagi: 5 },
    adimlar: [
      'Tavuğu küçük doğra, yağla 8 dakika, içi pişene kadar çevir.',
      'Salçayı iki kaşık su ve kekikle aç, lavaşa sür. Tavuk, biber, domates ve ufalanmış peyniri koy.',
      'Airfryer’da 180 °C’de ya da kapaklı tavada 4–5 dakika pişir.',
    ],
    baglanti: `${NYT}muthis-lavas-pizza/`,
  },
  'sehriye-corbasi': {
    tur: 'bakliyat', ad: 'Tavuklu şehriye çorbası', sure: 25, baharat: 'tuz, karabiber',
    malzeme: { bonfile: 200, sehriye: 40, havuc: 80, sogan: 50, salca: 10, limon: 25, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Soğan ve havucu küçük doğra, yağda 3 dakika kavur. Salçayı ekle.',
      'Küçük doğranmış tavuğu ve 700 ml sıcak suyu ekle, 10 dakika kaynat.',
      'Şehriyeyi ekle, 7 dakika daha pişir. Tavuğun içi pembe kalmasın. Limon sık.',
    ],
    baglanti: `${NYT}tavuklu-sebzeli-sehriye-corbasi/`,
  },
  'kiymali-makarna': {
    tur: 'et', ad: 'Kıymalı makarna', sure: 20, baharat: 'tuz, karabiber',
    malzeme: { kiyma: 150, makarna: 90, sogan: 100, domates: 120, salca: 15, yogurt: 100 },
    adimlar: [
      'Makarnayı haşla, süz.',
      'Kıymayı yağsız tavada suyunu çekene kadar kavur. Soğanı ekle, 4 dakika.',
      'Salça, rende domates ve yarım bardak su ekle; 7 dakika pişir. Makarnaya karıştır, yoğurtla ye.',
    ],
    baglanti: `${NYT}kiymali-makarna/`,
  },
  'kiymali-ispanak': {
    tur: 'et', ad: 'Kıymalı ıspanak, yoğurt', sure: 25, baharat: 'tuz, pul biber',
    malzeme: { kiyma: 150, ispanak: 400, sogan: 100, salca: 15, yogurt: 200, ekmek: 2 },
    adimlar: [
      'Ispanağı bol suda birkaç kez yıka, iri doğra.',
      'Kıymayı suyunu çekene kadar kavur. Soğanı ekle, 4 dakika; salçayı ekle, 1 dakika.',
      'Ispanağı ekle, kapağı kapat, 10 dakika pişir. Yoğurtla ye.',
    ],
    baglanti: `${NYT}kiymali-ispanak/`,
  },
  'kofte-durum': {
    tur: 'et', ad: 'Köfte dürüm', sure: 20, baharat: 'tuz, kimyon, pul biber',
    malzeme: { kiyma: 200, sogan: 100, lavas: 2, marul: 0.15, domates: 120, yogurt: 100 },
    adimlar: [
      'Kıymayı yarım rende soğan ve baharatla yoğur, ince uzun köfte yap.',
      'Tavada ya da airfryer’da 200 °C’de 8–10 dakika pişir. Ortası pembe kalmasın.',
      'Lavaşı ısıt; yoğurt, marul, domates, kalan soğan ve köfteyi koy, sar.',
    ],
    baglanti: `${NYT}kofte-durumum/`,
  },
  'tonlu-piyaz': {
    tur: 'balik', ad: 'Ton balıklı piyaz', sure: 10, baharat: 'tuz, pul biber, sumak',
    malzeme: { ton: 1, fasulye: 240, sogan: 50, domates: 120, maydanoz: 0.25, limon: 25, zeytinyagi: 5 },
    adimlar: [
      'Fasulyeyi süz, yıka. Ton balığını süz.',
      'Soğanı ince doğra, tuz ve sumakla ov. Domates ve maydanozu doğra.',
      'Limon ve yağla hepsini karıştır.',
    ],
    soguk: 'Yarısını kaba koy.',
    baglanti: `${NYT}kuru-fasulye-piyazi-ton-balikli/`,
  },
  'tonlu-lavas-pizza': {
    tur: 'balik', ad: 'Ton balıklı lavaş pizza', sure: 12, baharat: 'kekik',
    malzeme: { ton: 1, lavas: 2, salca: 15, misir: 55, biber: 30, peynir: 60 },
    adimlar: [
      'Salçayı iki kaşık su ve kekikle aç, lavaşa sür.',
      'Süzülmüş ton balığı, mısır, biber ve ufalanmış peyniri koy.',
      'Airfryer’da 180 °C’de ya da kapaklı tavada 4–5 dakika pişir.',
    ],
    baglanti: `${NYT}tonbalikli-lavas-pizza/`,
  },
  'ispanakli-yumurta': {
    tur: 'yumurta', ad: 'Ispanaklı yumurta, yoğurt', sure: 15, baharat: 'tuz, pul biber',
    malzeme: { yumurta: 4, ispanak: 300, sogan: 100, yogurt: 150, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Ispanağı bol suda birkaç kez yıka, doğra.',
      'Soğanı yağda 3 dakika kavur. Ispanağı ekle, suyunu çekene kadar 5 dakika pişir.',
      'Dört çukur aç, yumurtaları kır; kapağı kapalı 4–5 dakika pişir. Yoğurtla ye.',
    ],
    baglanti: `${NYT}yumurtaliispanak/`,
  },
  cilbir: {
    tur: 'yumurta', ad: 'Çılbır', sure: 10, baharat: 'tuz, pul biber, sirke',
    malzeme: { yumurta: 4, yogurt: 200, ekmek: 2, zeytinyagi: 10 },
    adimlar: [
      'Yoğurdu tuzla çırp, tabağa yay.',
      'Suyu kaynat, bir kaşık sirke ekle. Yumurtaları tek tek kır, 4–5 dakika pişir.',
      'Yumurtaları yoğurdun üstüne koy. Yağı pul biberle ısıt, üstüne gezdir.',
    ],
    baglanti: `${NYT}cilbir-tarifi/`,
  },
  'patatesli-yumurta': {
    tur: 'yumurta', ad: 'Patatesli yumurta, lor', sure: 25, baharat: 'tuz, pul biber',
    malzeme: { yumurta: 4, patates: 250, sogan: 50, lor: 100, domates: 120, zeytinyagi: 10 },
    adimlar: [
      'Patatesi küçük küp doğra, yağla karıştır; airfryer’da 200 °C’de 15 dakika pişir.',
      'Soğanı tavada 3 dakika kavur, patatesi ekle.',
      'Yumurtaları üstüne kır, kapağı kapalı 4 dakika pişir. Lor ve domatesle ye.',
    ],
    baglanti: `${NYT}tarif-patatesli-yumurta/`,
  },
  'mantarli-omlet': {
    tur: 'yumurta', ad: 'Mantarlı omlet, peynir', sure: 15, baharat: 'tuz, karabiber',
    malzeme: { yumurta: 4, mantar: 200, biber: 30, peynir: 40, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Mantarı dilimle, biberle birlikte yağda suyunu çekene kadar 6 dakika kavur.',
      'Yumurtaları çırp, üstüne dök; kapağı kapalı, kısık ateşte 4 dakika pişir.',
      'Peyniri üstüne ufala, ekmekle ye.',
    ],
    baglanti: `${NYT}mantarli-omlet-tarifi/`,
  },
  'kuru-fasulye': {
    tur: 'bakliyat', ad: 'Hızlı kuru fasulye, pirinç', sure: 20, baharat: 'tuz, pul biber',
    malzeme: { fasulye: 240, sogan: 100, biber: 30, salca: 20, pirinc: 60, yogurt: 200, zeytinyagi: 5 },
    adimlar: [
      'Önce pirinci ocağa koy. Fasulyeyi süz, yıka.',
      'Soğan ve biberi yağda 4 dakika kavur. Salçayı ekle, 1 dakika.',
      'Fasulyeyi ve bir bardak sıcak suyu ekle, 10 dakika pişir. Pirinç ve yoğurtla ye.',
    ],
    baglanti: `${NYT}hizli-kuru-fasulye/`,
  },
  ezogelin: {
    tur: 'bakliyat', ad: 'Ezogelin çorbası, yumurta', sure: 25, baharat: 'tuz, nane, pul biber',
    malzeme: { mercimek: 80, bulgur: 20, sogan: 100, salca: 15, limon: 25, yumurta: 2, ekmek: 2, zeytinyagi: 5 },
    adimlar: [
      'Soğanı yağda 3 dakika kavur. Salça, nane ve pul biberi ekle, 1 dakika.',
      'Yıkanmış mercimek, bulgur ve 700 ml sıcak suyu ekle; 18–20 dakika pişir.',
      'O sırada yumurtaları haşla. Çorbaya limon sık; yumurta ve ekmekle ye.',
    ],
    baglanti: `${NYT}ezogelin-corbasi-tarifi/`,
  },
} as const satisfies Record<string, Tarif>

export type TarifId = keyof typeof TARIFLER

/** Evden götürülen ya da evde yenen basit öğleler. */
export const OGLELER = {
  sandvic: {
    ad: 'Sandviç, 2 yumurta', sure: 10,
    malzeme: { ekmek: 4, fume: 75, peynir: 40, marul: 0.1, domates: 100, yumurta: 2 },
    adimlar: ['Yumurtaları akşamdan haşla.', 'Sabah iki sandviçi hazırla. İşte buzdolabına koy.'],
  },
  'ton-sandvic': {
    ad: 'Ton balıklı sandviç', sure: 10,
    malzeme: { ekmek: 4, ton: 1, yogurt: 50, marul: 0.1, salatalik: 60 },
    adimlar: ['Ton balığını süz, yoğurtla karıştır.', 'İki sandviçi hazırla. İşte buzdolabına koy.'],
  },
  'lor-durum': {
    ad: 'Lorlu yumurtalı dürüm', sure: 10,
    malzeme: { lavas: 2, yumurta: 3, lor: 100, domates: 100, marul: 0.1 },
    adimlar: ['Yumurtaları akşamdan haşla.', 'Sabah dilimle; lor, domates ve marulla lavaşa sar. İşte buzdolabına koy.'],
  },
  evde: {
    ad: 'Yumurta, lor, ekmek', sure: 10,
    malzeme: { yumurta: 3, lor: 60, ekmek: 2, domates: 100 },
    adimlar: ['Yumurtayı haşla ya da yağsız tavada pişir. Lor, domates ve ekmekle ye.'],
  },
} as const satisfies Record<string, Tarif>

export type Ogle = keyof typeof OGLELER | 'kalan' | 'disari' | 'yok'
export type Aksam = TarifId | 'disari' | 'yok'
export interface GunMenusu { ogle: Ogle; aksam: Aksam }

/** Hafta cumartesi başlar: 0–6 A haftası, 7–13 B haftası. */
export const MENU: readonly GunMenusu[] = [
  { ogle: 'evde', aksam: 'tavuk-but' },
  { ogle: 'evde', aksam: 'tavuklu-makarna' },
  { ogle: 'kalan', aksam: 'menemen' },
  { ogle: 'sandvic', aksam: 'tavuk-sote' },
  { ogle: 'sandvic', aksam: 'nohutlu-bulgur' },
  { ogle: 'kalan', aksam: 'mercimek' },
  { ogle: 'disari', aksam: 'tavuk-durum' },
  { ogle: 'evde', aksam: 'kofte' },
  { ogle: 'evde', aksam: 'tonlu-makarna' },
  { ogle: 'kalan', aksam: 'bonfile-bulgur' },
  { ogle: 'sandvic', aksam: 'omlet' },
  { ogle: 'sandvic', aksam: 'bulgur-salatasi' },
  { ogle: 'kalan', aksam: 'tavuk-but' },
  { ogle: 'disari', aksam: 'tavuk-sote' },
]

/** Haftalık meyve: A haftası elma, B haftası mandalina. */
export const MEYVE: readonly [Miktarlar, Miktarlar] = [{ elma: 1000 }, { mandalina: 1000 }]
