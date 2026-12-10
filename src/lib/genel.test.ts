import { describe, expect, it } from 'vitest'
import type { Hesap, Kategori } from './defter'
import {
  ayracBul, belgeBul, csvTablo, dosyaTuru, eslesmeTahmin, genelPdf, genelTablo, imzaYap, kurumBul, metinCoz, metinTablo,
  pdfDokum, profilBul, profilEkle, profilleriOku, profilYap, tabloDokum, tabloOku, tarihCoz, TARANMIS, tutarCoz,
  type Eslesme,
} from './genel'
import { eslestir, kaynakTahmin } from './iceAktar'

// Bütün veri uydurmadır. Biçimler "genel biçim çeşitleri"dir: hiçbir bankanın birebir dökümü değildir.
// IBAN'larda yalnız banka kodu (5–9. hane) anlamlıdır; geri kalanı sıfırdır.

const CP1254: Record<string, number> = {
  ç: 0xe7, Ç: 0xc7, ğ: 0xf0, Ğ: 0xd0, ı: 0xfd, İ: 0xdd, ö: 0xf6, Ö: 0xd6, ş: 0xfe, Ş: 0xde, ü: 0xfc, Ü: 0xdc,
}
const cp1254 = (s: string) => Uint8Array.from([...s].map((c) => CP1254[c] ?? c.charCodeAt(0)))
const utf8 = (s: string) => new TextEncoder().encode(s)

const hesaplar: Hesap[] = [
  { id: 1, ad: 'Halkbank', tur: 'banka', acilis: 0, durum: 'acik', sira: 1 },
  { id: 3, ad: 'Akbank', tur: 'banka', acilis: 0, durum: 'acik', sira: 3 },
  { id: 6, ad: 'Paraf (Halkbank)', tur: 'kredi', acilis: 0, durum: 'acik', sira: 6 },
  { id: 8, ad: 'Axess (Akbank)', tur: 'kredi', acilis: 0, durum: 'acik', sira: 8 },
]
const KAT: [string, 'gider' | 'gelir'][] = [['Market', 'gider'], ['Yemek', 'gider'], ['Diğer', 'gider'], ['Maaş', 'gelir'], ['Diğer gelir', 'gelir']]
const kategoriler: Kategori[] = KAT.map(([ad, tur], i) => ({ id: i + 1, ad, tur, ikon: 'diger', sira: i }))

/* Çeşit 1: ";" ayraç, UTF-8 BOM, eksi işaretli tutar, bakiye, dekont no; IBAN döküm başında. */
const CESIT_1 = '﻿' + [
  'Hesap Hareketleri;;;;',
  'IBAN;TR00 0004 6000 0000 0000 0000 00;;;',
  'Tarih;Açıklama;Tutar;Bakiye;Dekont No',
  '01.11.2026;Devreden bakiye;10.000,00;10.000,00;',
  '05.11.2026;ÖRNEK MARKET İZMİR;-245,50;9.754,50;D-1001',
  '06.11.2026;Gelen FAST Ziraat Bankası ÖRNEK KİŞİ;1.500,00;11.254,50;D-1002',
  '07.11.2026;KREDİ KARTI ÖDEMESİ;-1.000,00;10.254,50;D-1003',
  '07.11.2026;ÖRNEK KAFE;-45,00;10.209,50;D-1004',
  ';Toplam;;;',
].join('\r\n')

/* Çeşit 2: "," ayraç, tırnaklı alan, İngilizce başlık, ayrı borç/alacak, "1,234.56", ISO tarih. */
const CESIT_2 = [
  '"Date","Description","Debit","Credit","Balance"',
  '"2026-11-05","SAMPLE STORE, IZMIR","1,234.56","","8,765.44"',
  '"2026-11-06","SALARY","","30,000.00","38,765.44"',
  '"2026-11-07 14:35","CAFE ""ORNEK""","45.00","","38,720.44"',
].join('\n')

/* Çeşit 3: sekme ayraç, Windows-1254, B/A sütunu, saatli tarih, "TL" ekli tutar. */
const CESIT_3 = [
  'İşlem Tarihi\tİşlem Açıklaması\tİşlem Tutarı\tB/A\tReferans',
  '05/11/2026 14:35\tÇİĞ KÖFTE ÖRNEK\t120,00 TL\tB\t5001',
  '06/11/2026 09:00\tMAAŞ ÖDEMESİ\t30.000,00 TL\tA\t5002',
].join('\r\n')

/* Çeşit 4: Excel'den gelen kart ekstresi: tarih seri sayı, "+" ödeme, parantezli iade, devir ve özet satırı. */
const CESIT_4: string[][] = [
  ['Örnek Kart Ekstresi'],
  ['Hesap Kesim Tarihi', '15.11.2026'],
  ['Son Ödeme Tarihi', '25.11.2026'],
  ['İşlem Tarihi', 'Açıklama', 'Tutar', 'Bonus'],
  ['46331', 'ÖRNEK ONLINE ALISVERIS (02/06)', '500', '5'],
  ['46332', 'ÖDEME - TEŞEKKÜRLER', '+1.000,00', ''],
  ['46333', 'İADE ÖRNEK MAĞAZA', '(80,00)', ''],
  ['46334', 'ÖNCEKİ DÖNEMDEN DEVİR', '1.234,56', ''],
  ['', 'Dönem Borcu', '1.000,00'],
]

describe('dosya ve kodlama', () => {
  it('türü içerikten anlar', () => {
    expect(dosyaTuru(utf8('%PDF-1.7\n'))).toBe('pdf')
    expect(dosyaTuru(Uint8Array.from([0x50, 0x4b, 3, 4]))).toBe('xlsx')
    expect(dosyaTuru(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0]))).toBe('xls')
    expect(dosyaTuru(utf8('Tarih;Tutar'))).toBe('metin')
  })

  it('UTF-8, BOM, UTF-16 ve Windows-1254', () => {
    expect(metinCoz(utf8('İşlem'))).toBe('İşlem')
    expect(metinCoz(Uint8Array.from([0xef, 0xbb, 0xbf, ...utf8('Çığ')]))).toBe('Çığ')
    expect(metinCoz(Uint8Array.from([0xff, 0xfe, 0x5e, 0x01, 0x31, 0x01]))).toBe('Şı')
    expect(metinCoz(cp1254('İşlem Açıklaması ÇİĞ'))).toBe('İşlem Açıklaması ÇİĞ')
  })

  it('ayraç ve tırnaklı alan', () => {
    expect(ayracBul(CESIT_1)).toBe(';')
    expect(ayracBul(CESIT_2)).toBe(',')
    expect(ayracBul(CESIT_3)).toBe('\t')
    const t = csvTablo(CESIT_2)
    expect(t[1][1]).toBe('SAMPLE STORE, IZMIR')
    expect(t[3][1]).toBe('CAFE "ORNEK"')
    expect(csvTablo('a;"iki\nsatır";c\nd;e;f')).toEqual([['a', 'iki\nsatır', 'c'], ['d', 'e', 'f']])
  })

  it('HTML tablosu ve Excel 2003 XML', () => {
    const html = '<html><body><table><tr><th>Tarih</th><th>Açıklama</th><th>Tutar</th></tr>' +
      '<tr><td>05.11.2026</td><td>ÖRNEK&nbsp;MARKET &amp; ŞARKÜTERİ</td><td>-245,50</td></tr></table></body></html>'
    expect(metinTablo(html)).toEqual([['Tarih', 'Açıklama', 'Tutar'], ['05.11.2026', 'ÖRNEK MARKET & ŞARKÜTERİ', '-245,50']])
    const xml = '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
      '<Worksheet><Table><Row><Cell><Data ss:Type="String">Tarih</Data></Cell><Cell ss:Index="3"><Data ss:Type="String">Tutar</Data></Cell></Row>' +
      '<Row><Cell><Data ss:Type="DateTime">2026-11-05T00:00:00.000</Data></Cell><Cell><Data ss:Type="String">ÖRNEK</Data></Cell><Cell><Data ss:Type="Number">-245.5</Data></Cell></Row>' +
      '</Table></Worksheet></Workbook>'
    expect(metinTablo(xml)).toEqual([['Tarih', '', 'Tutar'], ['2026-11-05T00:00:00.000', 'ÖRNEK', '-245.5']])
  })
})

describe('tutar ve tarih', () => {
  const t = (s: string, o?: ',' | '.') => {
    const x = tutarCoz(s, o)
    return x && x.kurus * (x.isaret < 0 ? -1 : 1)
  }

  it('tutar biçimleri', () => {
    expect(t('1.234,56')).toBe(123_456)
    expect(t('1,234.56')).toBe(123_456)
    expect(t('-1.234,56')).toBe(-123_456)
    expect(t('−245,50')).toBe(-24_550)
    expect(t('1.234,56 TL')).toBe(123_456)
    expect(t('₺ 1 234,56')).toBe(123_456)
    expect(t('(1.234,56)')).toBe(-123_456)
    expect(t('1.234,56-')).toBe(-123_456)
    expect(tutarCoz('1.234,56+')).toEqual({ kurus: 123_456, isaret: 1 })
    expect(tutarCoz('+1.500,00TL ')).toEqual({ kurus: 150_000, isaret: 1 })
    expect(t('1234.5')).toBe(123_450)
    expect(t('33.299999999999997')).toBe(3_330)
    expect(t('1.234')).toBe(123_400)
    expect(t('1.234', '.')).toBe(123)
    expect(t('0,00')).toBe(0)
    expect(tutarCoz('')).toBeNull()
    expect(tutarCoz('ÖRNEK')).toBeNull()
    expect(tutarCoz('1.2.3,4,5')).toBeNull()
  })

  it('tarih biçimleri', () => {
    expect(tarihCoz('05.11.2026')).toBe('2026-11-05')
    expect(tarihCoz('5/11/2026')).toBe('2026-11-05')
    expect(tarihCoz('05-11-26')).toBe('2026-11-05')
    expect(tarihCoz('2026-11-05')).toBe('2026-11-05')
    expect(tarihCoz('2026-11-05T13:45:00')).toBe('2026-11-05')
    expect(tarihCoz('05.11.2026 14:35:12')).toBe('2026-11-05')
    expect(tarihCoz('46331')).toBe('2026-11-05')
    expect(tarihCoz('46331.5')).toBe('2026-11-05')
    expect(tarihCoz('5 Kasım 2026')).toBe('2026-11-05')
    expect(tarihCoz('05 Kas 2026')).toBe('2026-11-05')
    expect(tarihCoz('11/25/2026')).toBe('2026-11-25')
    expect(tarihCoz('31.02.2026')).toBeNull()
    expect(tarihCoz('Son Ödeme')).toBeNull()
    expect(tarihCoz('1.234,56')).toBeNull()
  })
})

describe('banka ve belge türü', () => {
  it('IBAN banka kodundan', () => {
    expect(kurumBul('IBAN: TR12 0006 2000 0000 0000 0000 00')).toBe('garanti')
    expect(kurumBul('TR120001000000000000000000')).toBe('ziraat')
    expect(kurumBul('TR12 0020 9000 0000 0000 0000 00')).toBe('ziraatkatilim')
    expect(kurumBul('TR00**********0000')).toBeUndefined()
  })

  it('banka adından', () => {
    expect(kurumBul('T. İŞ BANKASI A.Ş.')).toBe('isbank')
    expect(kurumBul('Yapı ve Kredi Bankası')).toBe('yapikredi')
    expect(kurumBul('QNB Bank A.Ş.')).toBe('qnb')
    expect(kurumBul('Ziraat Katılım Bankası')).toBe('ziraatkatilim')
    expect(kurumBul('garanti_bbva_hareketler.xlsx')).toBe('garanti')
    expect(kurumBul('Örnek Market')).toBeUndefined()
  })

  it('döküm başı açıklamadaki karşı bankadan önce gelir', () => {
    expect(kurumBul('Akbank T.A.Ş. Akbank T.A.Ş. Akbank', 'Türkiye Halk Bankası')).toBe('halkbank')
  })

  it('kart ekstresi sözcükleri', () => {
    expect(belgeBul('Hesap Kesim Tarihi 15.11.2026')).toBe('kart')
    expect(belgeBul('Asgari Ödeme Tutarı')).toBe('kart')
    expect(belgeBul('Kart Ekstresi')).toBe('kart')
    expect(belgeBul('Hesap Ekstresi')).toBe('hesap')
    expect(belgeBul('HESAPEKSTRE_0001')).toBe('hesap')
    expect(belgeBul('IBAN Bakiye')).toBe('hesap')
  })
})

describe('genel tablo okuyucu', () => {
  it('çeşit 1: eksi işaret, bakiye; devir ve toplam satırı atlanır', () => {
    const { dokum, taslak } = tabloDokum(metinTablo(metinCoz(utf8(CESIT_1))))
    expect(taslak?.neden).toBeUndefined()
    expect(dokum).toMatchObject({ banka: 'genel', kurum: 'akbank', belge: 'hesap', atlanan: 0 })
    expect(dokum!.satirlar.map((s) => [s.tarih, s.tutar, s.yon])).toEqual([
      ['2026-11-05', 24_550, 'cikis'], ['2026-11-06', 150_000, 'giris'], ['2026-11-07', 100_000, 'cikis'], ['2026-11-07', 4_500, 'cikis'],
    ])
    expect(dokum!.satirlar[0].ref).toBe('akbank:D-1001')
    expect(dokum!.satirlar[2]).toMatchObject({ transfer: 'kart-odeme' })
    expect(taslak!.eslesme.isaret).toBe('eksi-cikis')
  })

  it('çeşit 2: ayrı borç/alacak, tırnaklı alan; referans yoksa tarih + tutar + açıklama', () => {
    const { dokum, taslak } = tabloDokum(metinTablo(CESIT_2))
    expect(taslak!.eslesme.isaret).toBe('ayri')
    expect(dokum!.satirlar.map((s) => [s.tutar, s.yon])).toEqual([[123_456, 'cikis'], [3_000_000, 'giris'], [4_500, 'cikis']])
    expect(dokum!.satirlar[0]).toMatchObject({ aciklama: 'SAMPLE STORE, IZMIR', ref: 'genel:2026-11-05:-123456:sample store izmir' })
    expect(dokum!.satirlar[2].tarih).toBe('2026-11-07')
  })

  it('çeşit 3: Windows-1254, sekme, B/A, saatli tarih', () => {
    const { dokum, taslak } = tabloDokum(metinTablo(metinCoz(cp1254(CESIT_3))))
    expect(taslak!.eslesme.isaret).toBe('ba')
    expect(dokum!.satirlar).toMatchObject([
      { tarih: '2026-11-05', tutar: 12_000, yon: 'cikis', aciklama: 'ÇİĞ KÖFTE ÖRNEK', ref: 'genel:5001' },
      { tarih: '2026-11-06', tutar: 3_000_000, yon: 'giris', aciklama: 'MAAŞ ÖDEMESİ' },
    ])
  })

  it('çeşit 4: kart ekstresi; işaretsiz harcama, "+" ödeme, parantez iade, Excel seri tarih', () => {
    const { dokum, taslak } = tabloDokum(CESIT_4)
    expect(taslak!.eslesme).toMatchObject({ belge: 'kart', isaret: 'arti-cikis', baslik: 3 })
    expect(dokum!.satirlar).toMatchObject([
      { tarih: '2026-11-05', tutar: 50_000, yon: 'cikis', ek: 'Taksit 2/6' },
      { tarih: '2026-11-06', tutar: 100_000, yon: 'giris', transfer: 'kart-odeme', aciklama: 'Kart borcu ödemesi' },
      { tarih: '2026-11-07', tutar: 8_000, yon: 'giris', ek: 'İade' },
    ])
    expect(dokum!.satirlar).toHaveLength(3)
  })

  it('başlıksız tablo: içerikten tahmin eder ama sorar', () => {
    const tablo = csvTablo('05.11.2026;ÖRNEK MARKET;-245,50;1.000,00\n06.11.2026;ÖRNEK MAAŞ;30.000,00;31.000,00')
    const { dokum, taslak } = genelTablo(tablo, undefined)
    expect(dokum).toBeUndefined()
    expect(taslak!.neden).toMatch(/Başlık/)
    expect(taslak!.eslesme.roller).toEqual(['tarih', 'aciklama', 'tutar', 'bakiye'])
  })

  it('tanınmayan başlık: kullanıcı eşleştirir, profil kaydolur, ikinci kez sorulmaz', () => {
    const tablo = csvTablo('Gün;Ne;Ne kadar\n05.11.2026;ÖRNEK MARKET;-245,50\n06.11.2026;ÖRNEK MAAŞ;30.000,00')
    const ilk = genelTablo(tablo, 'teb')
    expect(ilk.dokum).toBeUndefined()
    // Tanınmayan başlık satırı içerik tahminini bozmaz: roller hazır gelir, kullanıcı yalnız onaylar.
    expect(ilk.taslak!.eslesme.roller).toEqual(['tarih', 'aciklama', 'tutar'])
    const e: Eslesme = { baslik: 0, roller: ['tarih', 'aciklama', 'tutar'], isaret: 'eksi-cikis', belge: 'hesap' }
    const p = profilYap(tablo, 'teb', e, 1)
    expect(p).toMatchObject({ imza: 'teb|gun|ne|ne kadar', basliklar: ['Gün', 'Ne', 'Ne kadar'] })
    const ikinci = genelTablo([['Örnek döküm başı'], ...tablo], 'teb', [p])
    expect(ikinci.taslak!.profil).toBe(true)
    expect(ikinci.dokum!.satirlar.map((s) => s.yon)).toEqual(['cikis', 'giris'])
    // Başka bankanın aynı başlığı bu profile uymaz.
    expect(profilBul(tablo, 'akbank', [p])).toBeNull()
  })

  it('başlıksız profil sütun sayısıyla eşleşir', () => {
    const tablo = csvTablo('05.11.2026;ÖRNEK;-245,50\n06.11.2026;ÖRNEK 2;-10,00')
    const p = profilYap(tablo, undefined, { baslik: -1, roller: ['tarih', 'aciklama', 'tutar'], isaret: 'eksi-cikis', belge: 'hesap' })
    expect(p.imza).toBe(imzaYap(undefined, null, 3))
    expect(p.basliklar).toEqual(['Sütun 1', 'Sütun 2', 'Sütun 3'])
    expect(genelTablo(tablo, undefined, [p]).dokum!.satirlar).toHaveLength(2)
  })

  it('işaretsiz tutar ve bakiye: yön bakiyedeki değişimden; yeniden eskiye sıralı döküm de olur', () => {
    const satirlar = [
      ['Tarih', 'Açıklama', 'Tutar', 'Bakiye'],
      ['05.11.2026', 'ÖRNEK MARKET', '245,50', '9.754,50'],
      ['06.11.2026', 'GELEN FAST', '1.500,00', '11.254,50'],
      ['07.11.2026', 'ÖRNEK FATURA', '300,00', '10.954,50'],
    ]
    const ileri = tabloDokum(satirlar)
    expect(ileri.taslak!.eslesme.isaret).toBe('bakiye')
    expect(ileri.dokum!.satirlar.map((s) => s.yon)).toEqual(['cikis', 'giris', 'cikis'])
    expect(ileri.dokum!.satirlar[0].ek).toBe('Yönü kontrol et')
    const geri = tabloOku([satirlar[0], ...satirlar.slice(1).reverse()], ileri.taslak!.eslesme)
    expect(geri.satirlar.map((s) => s.yon)).toEqual(['cikis', 'giris', 'cikis'])
  })

  it('işaret ve bakiye yoksa sorar', () => {
    const { taslak } = tabloDokum([['Tarih', 'Açıklama', 'Tutar'], ['05.11.2026', 'ÖRNEK', '245,50']])
    expect(taslak!.neden).toMatch(/işaret/)
  })

  it('eşleştirme tahmini başlık satırı zorlanınca o satırdan okur', () => {
    const t = eslesmeTahmin(CESIT_4, 3)
    expect(t.eslesme.roller).toEqual(['tarih', 'aciklama', 'tutar', 'yok'])
  })
})

describe('yönlendirici: önce özel okuyucu', () => {
  const HALKBANK = [
    'IBAN No:            ;TR00 0001 2000 0000 0000 0000 00;;;;',
    ';;;;;;;;',
    'İŞLEM TARİHİ;BİM REF;TUTAR;B/A;BAKİYE;AÇIKLAMA;VALOR;REFERANS;MENÜ',
    '10.11.2026;R-0001;30.000,00;A;30.000,00;MAAŞ 10. Ay;;;BODR',
    '13.11.2026;R-0002;1.200,00;B;28.800,00;Kira,Örnek Ev Sahibi,Akbank T.A.Ş.,TR000000;;;AFTG',
  ].join('\r\n')

  it('Halkbank CSV özel okuyucuya gider; genel okuyucu aynı sayı, tutar ve anahtarı verir', () => {
    const ozel = tabloDokum(csvTablo(HALKBANK), { ham: HALKBANK }).dokum!
    expect(ozel.banka).toBe('halkbank')
    const genel = genelTablo(csvTablo(HALKBANK), 'halkbank').dokum!
    expect(genel.banka).toBe('genel')
    const ozet = (d: typeof ozel) => d.satirlar.map((s) => [s.tarih, s.tutar, s.yon, s.ref])
    expect(ozet(genel)).toEqual(ozet(ozel))
  })

  it('döküm başı başka bankayı gösteriyorsa özel okuyucu denenmez', () => {
    const akbank = HALKBANK.replace('0001 2000', '0004 6000')
    const d = tabloDokum(csvTablo(akbank), { ham: akbank }).dokum!
    expect(d).toMatchObject({ banka: 'genel', kurum: 'akbank' })
  })

  it('Paraf tablosu özel okuyucuya gider', () => {
    const tablo = [
      ['İşlem Tarihi', 'Referans', 'Açıklama', 'Sektör', 'Orjinal Tutar', 'Tutar', 'Kalan Borç / Taksit', 'ParafPara(TL)'],
      ['18.11.2026', '1001', 'ÖRNEK MARKET', 'Market', '', '1.340,00TL ', '', '0,00 TL '],
      ['Son Ödeme Tarihi', '25.11.2026'],
    ]
    expect(tabloDokum(tablo).dokum!.banka).toBe('paraf')
    expect(genelTablo(tablo, undefined).dokum!.satirlar[0]).toMatchObject({ tutar: 134_000, yon: 'cikis', ipucu: 'Market', ref: 'genel:1001' })
  })
})

describe('genel PDF okuyucu', () => {
  it('kart ekstresi: "+" ödeme ve iade, ikinci sayı puan; özet satırı atlanır', () => {
    const d = genelPdf([[
      'ÖRNEK BANKASI KREDİ KARTI HESAP ÖZETİ',
      'Hesap Kesim Tarihi : 15.11.2026  Son Ödeme Tarihi : 25.11.2026',
      'İşlem Tarihi  Açıklama  Tutar  Puan',
      '05.11.2026  ÖRNEK MARKET İZMİR  245,50 TL  2,45',
      '06.11.2026  ÖDEME TEŞEKKÜRLER  1.000,00+',
      '07.11.2026  İADE ÖRNEK  80,00+',
      '08.11.2026  ÖRNEK ONLINE (03/06)  150,00',
      '09.11.2026  ÖNCEKİ DÖNEM BAKİYESİ  1.234,56',
    ]], 'akbank')
    expect(d).toMatchObject({ banka: 'genel', belge: 'kart', kurum: 'akbank' })
    expect(d.satirlar).toMatchObject([
      { tarih: '2026-11-05', tutar: 24_550, yon: 'cikis', aciklama: 'ÖRNEK MARKET İZMİR' },
      { tutar: 100_000, yon: 'giris', transfer: 'kart-odeme' },
      { tutar: 8_000, yon: 'giris', ek: 'İade' },
      { tutar: 15_000, yon: 'cikis', ek: 'Taksit 3/6' },
    ])
  })

  it('hesap dökümü: tutar işaretsizse yön bakiyeden; valör tarihi atlanır', () => {
    const satirlar = [
      '05.11.2026  05.11.2026  ÖRNEK MARKET  245,50  9.754,50',
      '06.11.2026  06.11.2026  GELEN FAST ÖRNEK  1.500,00  11.254,50',
      '07.11.2026  07.11.2026  ÖRNEK FATURA  300,00  10.954,50',
    ]
    const d = genelPdf([['HESAP HAREKETLERİ', 'IBAN : TR00 0001 5000 0000 0000 0000 00', ...satirlar]])
    expect(d.belge).toBe('hesap')
    expect(d.satirlar.map((s) => [s.aciklama, s.yon])).toEqual([['ÖRNEK MARKET', 'cikis'], ['GELEN FAST ÖRNEK', 'giris'], ['ÖRNEK FATURA', 'cikis']])
    expect(pdfDokum([['HESAP HAREKETLERİ', 'IBAN : TR00 0001 5000 0000 0000 0000 00', ...satirlar]]).kurum).toBe('vakifbank')
  })

  it('eksi işaretli tutar', () => {
    const d = genelPdf([['Tarih Açıklama Tutar', '05.11.2026 ÖRNEK MARKET -245,50 TL', '06.11.2026 MAAŞ 30.000,00 TL']])
    expect(d.satirlar.map((s) => [s.tutar, s.yon])).toEqual([[24_550, 'cikis'], [3_000_000, 'giris']])
  })

  it('dekont: her sayfa bir işlem, etiket alanları', () => {
    const d = pdfDokum([
      ['ÖRNEK BANKASI', 'DEKONT', 'İşlem Tarihi : 13.11.2026 10:15', 'İşlem Türü : Giden EFT', 'Alıcı : ÖRNEK KİŞİ',
        'Tutar : 1.250,00 TL', 'Açıklama : Kira', 'Referans No : EFT-0001'],
      ['ÖRNEK BANKASI', 'DEKONT', 'İşlem Tarihi : 14.11.2026', 'İşlem Türü : Gelen FAST', 'Gönderen : ÖRNEK GÖNDEREN',
        'Tutar : 500,00 TL', 'Masraf Tutarı : 5,00 TL', 'Referans No : FAST-0002'],
    ])
    expect(d.banka).toBe('genel')
    expect(d.satirlar).toMatchObject([
      { tarih: '2026-11-13', tutar: 125_000, yon: 'cikis', aciklama: 'Kira', ref: 'genel:EFT-0001' },
      { tarih: '2026-11-14', tutar: 50_000, yon: 'giris', aciklama: 'ÖRNEK GÖNDEREN' },
    ])
  })

  it('taranmış PDF açık hata verir', () => {
    expect(() => genelPdf([[], ['  ']])).toThrow(TARANMIS)
    expect(() => pdfDokum([[]])).toThrow(TARANMIS)
  })

  it('Ziraat adı geçen ekstre özel okuyucuya, geçmeyen genel okuyucuya gider', () => {
    const satirlar = ['KART NO : 0000########1111', '20.11.2026  ÖRNEK MARKET  45,00  0,00', '23.11.2026  şubehesaptan ödeme  50,00+']
    expect(pdfDokum([['T.C. ZİRAAT BANKASI A.Ş.', ...satirlar]]).banka).toBe('ziraat')
    expect(pdfDokum([['Örnek Kart Ekstresi', ...satirlar]]).banka).toBe('genel')
  })

  it('Halkbank dekontu özel okuyucuya gider', () => {
    const d = pdfDokum([[
      'DEKONT', 'MÜŞTERİ NO  : 00000000  İŞLEM TARİHİ : 13/11/2026 - 10:15', 'İŞLEM TÜRÜ : KURUM ÖDEMESİ',
      'ALICI : ÖRNEK KURUM', 'İŞLEM TUTARI (TL) :  310.75', 'AÇIKLAMA : 000 REF NO', 'BİMREF-SERİSIRANO : -  REFERANS : -',
    ]])
    expect(d.banka).toBe('dekont')
  })
})

describe('kaynak hesap ve eşleştirme', () => {
  it('bankaya ve belge türüne göre hesap önerir', () => {
    expect(kaynakTahmin('genel', hesaplar, 'akbank', 'kart')).toBe(8)
    expect(kaynakTahmin('genel', hesaplar, 'akbank', 'hesap')).toBe(3)
    expect(kaynakTahmin('genel', hesaplar, 'halkbank', 'kart')).toBe(6)
    expect(kaynakTahmin('genel', hesaplar, 'garanti', 'hesap')).toBeUndefined()
    expect(kaynakTahmin('genel', hesaplar, undefined, 'hesap')).toBeUndefined()
  })

  it('kart ödemesi aynı bankanın hesabına transfer; ikinci okumada hepsi "zaten var"', () => {
    const d = tabloDokum(CESIT_4).dokum!
    const kart = { ...d, kurum: 'akbank' }
    const ilk = eslestir(kart, 8, hesaplar, kategoriler, [], 1)
    expect(ilk[1].islem).toMatchObject({ tur: 'transfer', hesapId: 3, hedefHesapId: 8 })
    expect(ilk[0].islem).toMatchObject({ tur: 'gider', hesapId: 8 })
    const ikinci = eslestir(kart, 8, hesaplar, kategoriler, ilk.map((o) => o.islem))
    expect(ikinci.every((o) => o.durum === 'ayni')).toBe(true)
  })

  it('banka tanınmadıysa kart ödemesinin karşı hesabı kaynak hesabın bankasından', () => {
    const d = tabloDokum(CESIT_4).dokum!
    expect(d.kurum).toBeUndefined()
    // "Axess (Akbank)" → Akbank hesabı, "Paraf (Halkbank)" → Halkbank hesabı.
    expect(eslestir(d, 8, hesaplar, kategoriler, [])[1].islem).toMatchObject({ tur: 'transfer', hesapId: 3, hedefHesapId: 8 })
    expect(eslestir(d, 6, hesaplar, kategoriler, [])[1].islem).toMatchObject({ tur: 'transfer', hesapId: 1, hedefHesapId: 6 })
    // Adında banka geçmeyen kart: karşı hesap yok, ödeme gelir kalır.
    const bankasiz: Hesap = { id: 11, ad: 'Ortak kart', tur: 'kredi', acilis: 0, durum: 'acik', sira: 11 }
    expect(eslestir(d, 11, [...hesaplar, bankasiz], kategoriler, [])[1].islem).toMatchObject({ tur: 'gelir', hesapId: 11 })
  })

  it('hesap dökümündeki kart ödemesi aynı bankanın kartına gider', () => {
    const d = tabloDokum(metinTablo(metinCoz(utf8(CESIT_1)))).dokum!
    const o = eslestir(d, 3, hesaplar, kategoriler, [])
    expect(o[2].islem).toMatchObject({ tur: 'transfer', hesapId: 3, hedefHesapId: 8 })
  })
})

describe('profil kaydı', () => {
  it('bozuk kayıtları atar, aynı imzalıyı değiştirir', () => {
    const p = profilYap(CESIT_4, 'akbank', eslesmeTahmin(CESIT_4).eslesme, 1)
    expect(profilleriOku([p, { imza: 'x' }, null, 'metin'])).toEqual([p])
    expect(profilleriOku('bozuk')).toEqual([])
    const yeni = { ...p, isaret: 'eksi-cikis' as const, zaman: 2 }
    expect(profilEkle([p], yeni)).toEqual([yeni])
  })
})
