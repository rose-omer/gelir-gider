import { describe, expect, it } from 'vitest'
import { halkbankCsv, halkbankDekont, parafTablo, taksitBul, trTarih, ziraatSatirlar } from './banka'
import { eslestir, kategoriTahmin, katla, KAYIT_BASLANGICI, kaynakTahmin } from './iceAktar'
import type { Hesap, Islem, Kategori } from './defter'
import { satirlaraDiz } from './pdfSatir'
import { xlsxSatirlar } from './xlsx'

// Bütün veri uydurmadır: ad, IBAN, kart no, referans ve tutarlar gerçek değildir.
const SAHIP = 'DENEME KULLANICI'
const IBAN = 'TR000000000000000000000000'

const HALKBANK_CSV = [
  'Şube Kodu:          ;0000                     ;;;;;',
  'Şube Ad:            ;ÖRNEK ŞUBESİ             ;;;;;',
  'Hesap No:           ;00000000                 ;;;;;',
  `IBAN No:            ;${IBAN}                  ;;;;;`,
  'Müşteri No:         ;00000000                 ;;;;;',
  'Sorgu Başlangıç Tarihi: ;2026-11-01           ;;;;;',
  'Sorgu Bitiş Tarihi: ;2026-12-01               ;;;;;',
  ';;;;;;;;',
  'İŞLEM TARİHİ;BİM REF        ;TUTAR       ;B/A;BAKİYE      ;AÇIKLAMA        ;VALOR;REFERANS;MENÜ',
  `10.11.2026  ;R-0001         ;  29.000,00 ;A  ;  29.000,00 ;MAAŞ     10. Ay      ${SAHIP}    ;;;BODR`,
  `12.11.2026  ;R-0002         ;  11.000,00 ;B  ;  18.000,00 ;Kira,Örnek Ev Sahibi,Örnek Bankası A.Ş.,${IBAN};;;AFTG`,
  `14.11.2026  ;R-0003         ;   2.000,00 ;B  ;  16.000,00 ;GİDEN FAST - ${SAHIP} TARAFINDAN GÖNDERİLEN,${SAHIP},Akbank T.A.Ş.,${IBAN};;;AFTG`,
  '16.11.2026  ;R-0004         ;   1.500,00 ;B  ;  14.500,00 ;0000000000000000 KREDİ KARTI ODEME ÖK;;;HBBO',
  '26.11.2026  ;R-0005         ;     812,40 ;B  ;  13.687,60 ;000000000000   ,Örnek Doğalgaz ,OTOMATİK ÖDEME,X000;;;KOTV',
  `05.12.2026  ;R-0006         ;     420,00 ;B  ;  13.267,60 ;000000000000,Hepsi Finansman A.Ş.,Örnek Bankası A.Ş.,${IBAN};;;AFTG`,
  `06.12.2026  ;R-0007         ;      10,00 ;A  ;  13.277,60 ;HESAPLAR ARASI TRANSFER,${SAHIP},TR00**********0000,${SAHIP},${IBAN};;;HVLE`,
  `07.12.2026  ;R-0008         ;     250,00 ;A  ;  13.527,60 ;Örnek Gönderen,Örnek Bankası A.Ş.,${IBAN};;;AFTI`,
  'Ticaret Unvanı: Örnek;;;;',
  '',
].join('\r\n')

const PARAF_TABLO: string[][] = [
  ['ÖRNEK KİŞİ'],
  ['Kredi Kartı Bilgileri'],
  ['Önceki Dönem Bakiyesi', '0,00 TL '],
  ['İşlem Tarihi', 'Referans', 'Açıklama', 'Sektör', 'Orjinal Tutar', 'Tutar', 'Kalan Borç / Taksit', 'ParafPara(TL)'],
  ['0000 00** **** 0000', '', '', '', '', '', '', ''],
  ['18.11.2026', '1001', 'ÖRNEK MARKET       İZMİR', 'Market', '', '1.340,00TL ', '', '0,00 TL '],
  ['19.11.2026', '1002', 'Hesaptan Ödeme - Teşekkür Ederiz -', '', '', '+1.500,00TL ', '', '0,00 TL '],
  ['20.11.2026', '1003', 'Paraf ile Size Özel ParafPara', '', '', '0,00TL ', '', '5,00 TL '],
  ['21.11.2026', '1004', 'ÖRNEK OYUN MAĞAZASI   DOVER', '', '9.99', '420,00TL ', '', '0,00 TL '],
  ['22.11.2026', '1005', 'ÖRNEK SEYAHAT   İSTANBUL', 'Seyahat Acenteleri/Taşımacılık', '', '+300,00TL ', '', '0,00 TL '],
  ['23.11.2026', '1006', 'Talimatlı Fatura Faizi', '', '', '12,30TL ', '', '0,00 TL '],
  ['23.11.2026', '1006', 'Talimatlı Fatura BSMV', '', '', '1,85TL ', '', '0,00 TL '],
  [''],
  ['Son Ekstre Bakiyesi', '1.000,00 TL '],
  ['Son Ödeme Tarihi', '28.11.2026'],
]

const ZIRAAT_SATIRLAR = [
  'Hesap Kesim Tarihi  :  05.12.2026  Nakit Avans Limiti  :  0,00 TL',
  'İşlem Tarihi  İşlem Açıklaması  TL Tutar  USD Tutar  Bankkart Lira',
  'KART NO : 0000########1111 / Ö*** K***',
  '24.11.2026  IYZICO/AmznPrime İSTANBUL TR  49,50  0,00',
  'KART NO : 0000########2222 / Ö*** K***',
  '11.11.2026  BİM A.S./U000/ÖRNEK İZMİR  245,50  0,00',
  '11.11.2026  BİM A.S./U000/ÖRNEK İZMİR  245,50  0,00',
  '12.11.2026  0000 şubehesaptan ödemeteşekkür ederiz  1.250,00+',
  '13.11.2026  0000 subehesaptan odemetesekkur ederiz  50,00+',
  '15.11.2026  Sonradan Taksit 000000 ABONE 4. Taksit  (400.00 TL İşlemin 4/4 Taksidi)  100,00  0,00',
  '01.12.2026  ÖRNEK PETROL İZMİR  1.000,00  0,00',
  '02.12.2026  Kredi faizi  50,00  0,00',
  'ÖNCEKİ AYDAN DEVİR  1.234,56  0,00',
  'SÖZLEŞME DEĞİŞİKLİĞİ: 01.01.2026 itibarıyla örnek metin',
]

const hesaplar: Hesap[] = [
  { id: 1, ad: 'Halkbank', tur: 'banka', acilis: 0, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Ziraat', tur: 'banka', acilis: 0, durum: 'acik', sira: 2 },
  { id: 3, ad: 'Akbank', tur: 'banka', acilis: 0, durum: 'acik', sira: 3 },
  { id: 6, ad: 'Paraf (Halkbank)', tur: 'kredi', acilis: 0, durum: 'acik', sira: 6 },
  { id: 7, ad: 'Bankkart (Ziraat)', tur: 'kredi', acilis: 0, durum: 'acik', sira: 7 },
  { id: 9, ad: 'Hepsi borcu', tur: 'borc', acilis: 0, durum: 'acik', sira: 9 },
  { id: 10, ad: 'Halkbank ikinci', tur: 'banka', acilis: 0, durum: 'pasif', sira: 10 },
]
const KAT: [string, 'gider' | 'gelir'][] = [
  ['Market', 'gider'], ['Yemek', 'gider'], ['Akaryakıt', 'gider'], ['Ulaşım', 'gider'], ['Kira', 'gider'],
  ['Doğalgaz', 'gider'], ['Abonelik', 'gider'], ['Banka masrafı / faiz', 'gider'], ['Eğlence', 'gider'],
  ['Diğer', 'gider'], ['Maaş', 'gelir'], ['Diğer gelir', 'gelir'],
]
const kategoriler: Kategori[] = KAT.map(([ad, tur], i) => ({ id: i + 1, ad, tur, ikon: 'diger', sira: i }))
const katAdi = (id?: number) => kategoriler.find((k) => k.id === id)?.ad

describe('yardımcılar', () => {
  it('tarih ve taksit kalıpları', () => {
    expect(trTarih('05.01.2027')).toBe('2027-01-05')
    expect(trTarih('2027-01-05')).toBeNull()
    expect(taksitBul('N11 ONLINE ALISVERIS (05/09)')).toEqual({ no: 5, toplam: 9 })
    expect(taksitBul('İADE(02/03)')).toEqual({ no: 2, toplam: 3 })
    expect(taksitBul('(400.00 TL İşlemin 4/4 Taksidi)')).toEqual({ no: 4, toplam: 4 })
    expect(taksitBul('ÖRNEK MARKET')).toBeNull()
  })

  it('Türkçe harfleri katlar: BIM, BİM ve bım aynı', () => {
    expect(katla('BIM')).toBe('bim')
    expect(katla('BİM')).toBe('bim')
    expect(katla('ŞOK ÇİĞ KÖFTE')).toBe('sok cig kofte')
  })

  it('kategori tahmini işyeri adına bakar', () => {
    const t = (m: string, tur: 'gider' | 'gelir' = 'gider') => katAdi(kategoriTahmin(m, tur, kategoriler))
    expect(t('BIM A.S./U000/ORNEK İZMİR')).toBe('Market')
    expect(t('ŞOK00000 ÖRNEK İZMİR')).toBe('Market')
    expect(t('ÖRNEK PETROL-OPET İZMİR')).toBe('Akaryakıt')
    expect(t('IYZICO/AmznPrime İSTANBUL')).toBe('Abonelik')
    expect(t('İZMİRİMKART SANAL')).toBe('Ulaşım')
    expect(t('ÖRNEK KÖFTECİ İZMİR')).toBe('Yemek')
    expect(t('Talimatlı Fatura KKDF')).toBe('Banka masrafı / faiz')
    expect(t('Kiraz Manavı')).toBe('Diğer')
    expect(t('Bilinmeyen işyeri')).toBe('Diğer')
    expect(t('MAAŞ 10. Ay', 'gelir')).toBe('Maaş')
    expect(t('Örnek Gönderen', 'gelir')).toBe('Diğer gelir')
  })
})

describe('Halkbank CSV', () => {
  const d = halkbankCsv(HALKBANK_CSV)

  it('başlığı bulur, bütün satırları okur', () => {
    expect(d.banka).toBe('halkbank')
    expect(d.satirlar).toHaveLength(8)
    expect(d.atlanan).toBe(0)
  })

  it('B/A yönü ve tutar', () => {
    expect(d.satirlar[0]).toMatchObject({ tarih: '2026-11-10', tutar: 2_900_000, yon: 'giris', ref: 'halkbank:R-0001' })
    expect(d.satirlar[1]).toMatchObject({ tutar: 1_100_000, yon: 'cikis' })
  })

  it('MENŞ koduna göre açıklama ve transfer önerisi', () => {
    const [maas, kira, kendi, kart, fatura, hepsi, hesaplar, gelen] = d.satirlar
    expect(maas.aciklama).toBe('MAAŞ 10. Ay')
    expect(kira.aciklama).toBe('Kira · Örnek Ev Sahibi')
    expect(kira.transfer).toBeUndefined()
    expect(kendi).toMatchObject({ aciklama: 'Kendi hesabına', transfer: 'kendi-hesap', karsiBanka: 'akbank' })
    expect(kart).toMatchObject({ transfer: 'kart-odeme', aciklama: 'Kredi kartı ödemesi' })
    expect(fatura.aciklama).toBe('Örnek Doğalgaz · otomatik ödeme')
    expect(hepsi.transfer).toBe('borc-odeme')
    expect(hesaplar.transfer).toBe('eski-hesap')
    expect(gelen.aciklama).toBe('Örnek Gönderen')
    expect(gelen.transfer).toBeUndefined()
  })

  it('açıklamaya IBAN yazmaz', () => {
    expect(d.satirlar.some((s) => s.aciklama.includes('TR0000'))).toBe(false)
  })

  it('başlığı olmayan dosyayı reddeder', () => {
    expect(() => halkbankCsv('a;b;c\n1;2;3')).toThrow(/Halkbank/)
  })
})

describe('Paraf Excel', () => {
  const d = parafTablo(PARAF_TABLO)

  it('puan satırını (0,00 TL) atlar, kart no ve alt bilgi satırlarını okumaz', () => {
    expect(d.satirlar).toHaveLength(6)
    expect(d.atlanan).toBe(1)
  })

  it('ödeme transfer, başka "+" tutar iadedir', () => {
    const odeme = d.satirlar.find((s) => s.tarih === '2026-11-19')!
    expect(odeme).toMatchObject({ yon: 'giris', transfer: 'kart-odeme', tutar: 150_000 })
    const iade = d.satirlar.find((s) => s.tarih === '2026-11-22')!
    expect(iade).toMatchObject({ yon: 'giris', ek: 'İade' })
    expect(iade.transfer).toBeUndefined()
  })

  it('yabancı para ve sektör ipucu', () => {
    expect(d.satirlar[0]).toMatchObject({ aciklama: 'ÖRNEK MARKET İZMİR', tutar: 134_000, ipucu: 'Market' })
    expect(d.satirlar.find((s) => s.tarih === '2026-11-21')!.ek).toBe('Yabancı para 9.99')
  })

  it('aynı referanslı iki satırın anahtarı ayrıdır', () => {
    const refler = d.satirlar.map((s) => s.ref)
    expect(new Set(refler).size).toBe(refler.length)
  })
})

describe('Ziraat PDF satırları', () => {
  const d = ziraatSatirlar(ZIRAAT_SATIRLAR)

  it('işlem satırlarını okur; devir ve açıklama satırlarını atlar', () => {
    expect(d.satirlar).toHaveLength(8)
  })

  it('"+" ile biten tutar kart ödemesidir', () => {
    const [odeme, harfsiz] = d.satirlar.filter((s) => s.transfer)
    expect(odeme).toMatchObject({ tarih: '2026-11-12', tutar: 125_000, yon: 'giris', aciklama: 'Kart borcu ödemesi' })
    expect(harfsiz).toMatchObject({ tarih: '2026-11-13', transfer: 'kart-odeme' })
  })

  it('kart bloğu anahtara girer; aynı gün aynı harcama iki ayrı satırdır', () => {
    expect(d.satirlar[0].ref).toContain('ziraat:1111:')
    const [a, b] = d.satirlar.filter((s) => s.aciklama.startsWith('BİM'))
    expect(a.ref).not.toBe(b.ref)
    expect(b.ref.startsWith(a.ref)).toBe(true)
  })

  it('sonradan taksit kalıbı', () => {
    const t = d.satirlar.find((s) => s.aciklama.includes('Taksit'))!
    expect(t).toMatchObject({ tutar: 10_000, ek: 'Taksit 4/4' })
  })

  it('işlem satırı olmayan metni reddeder', () => {
    expect(() => ziraatSatirlar(['Merhaba', 'dünya'])).toThrow(/Ziraat/)
  })
})

describe('eşleştirme', () => {
  const csv = halkbankCsv(HALKBANK_CSV)
  const ilk = eslestir(csv, 1, hesaplar, kategoriler, [], 1)

  it('kaynak hesabı döküm türünden tahmin eder', () => {
    expect(kaynakTahmin('halkbank', hesaplar)).toBe(1)
    expect(kaynakTahmin('paraf', hesaplar)).toBe(6)
    expect(kaynakTahmin('ziraat', hesaplar)).toBe(7)
  })

  it('transferleri doğru hesaplara bağlar', () => {
    const tr = ilk.filter((o) => o.islem.tur === 'transfer').map((o) => [o.islem.hesapId, o.islem.hedefHesapId])
    expect(tr).toEqual([[1, 3], [1, 6], [1, 9], [10, 1]])
  })

  it('kategori tahmini ve not', () => {
    const maas = ilk[0].islem
    expect(maas).toMatchObject({ tur: 'gelir', hesapId: 1, ref: 'halkbank:R-0001', not: 'MAAŞ 10. Ay' })
    expect(katAdi(maas.kategoriId)).toBe('Maaş')
    expect(katAdi(ilk[1].islem.kategoriId)).toBe('Kira')
    expect(katAdi(ilk[4].islem.kategoriId)).toBe('Doğalgaz')
  })

  it('aynı dökümü ikinci kez okuyunca hepsi "zaten var" olur', () => {
    const ikinci = eslestir(csv, 1, hesaplar, kategoriler, ilk.map((o) => o.islem))
    expect(ikinci.every((o) => o.durum === 'ayni')).toBe(true)
  })

  it('kart ödemesi banka ve kart dökümünde iki kez sayılmaz', () => {
    const paraf = eslestir(parafTablo(PARAF_TABLO), 6, hesaplar, kategoriler, ilk.map((o) => o.islem))
    const odeme = paraf.find((o) => o.islem.tur === 'transfer')!
    expect(odeme.islem).toMatchObject({ hesapId: 1, hedefHesapId: 6 })
    expect(odeme.durum).toBe('ayni')
  })

  it('elle girilmiş aynı gün aynı tutarlı kayıt "benzer" olur', () => {
    const elle: Islem = { tarih: '2026-11-12', tutar: 1_100_000, tur: 'gider', hesapId: 1, kategoriId: 5, olusturma: 0 }
    const o = eslestir(csv, 1, hesaplar, kategoriler, [elle])
    expect(o[1].durum).toBe('benzer')
    expect(o.filter((x) => x.durum === 'benzer')).toHaveLength(1)
  })

  it('başlangıçtan önceki satır seçilmemiş gelir', () => {
    const z = eslestir(ziraatSatirlar(ZIRAAT_SATIRLAR), 7, hesaplar, kategoriler, [])
    expect(z.filter((o) => o.durum === 'once').every((o) => o.islem.tarih < KAYIT_BASLANGICI)).toBe(true)
    expect(z.find((o) => o.islem.tarih === '2026-12-01')!.durum).toBeUndefined()
  })
})

describe('xlsx okuyucu', () => {
  // Uydurma, en küçük xlsx: bir dosya sıkıştırılmış (deflate), biri sıkıştırılmamış.
  async function zip(dosyalar: [string, string, boolean][]): Promise<ArrayBuffer> {
    const enc = new TextEncoder()
    const yerel: Uint8Array[] = []
    const dizin: Uint8Array[] = []
    let yer = 0
    for (const [ad, icerik, sikistir] of dosyalar) {
      const ham = enc.encode(icerik)
      const veri = sikistir
        ? new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
        : ham
      const adB = enc.encode(ad)
      const y = new DataView(new ArrayBuffer(30))
      y.setUint32(0, 0x04034b50, true); y.setUint16(8, sikistir ? 8 : 0, true)
      y.setUint32(18, veri.length, true); y.setUint32(22, ham.length, true); y.setUint16(26, adB.length, true)
      const m = new DataView(new ArrayBuffer(46))
      m.setUint32(0, 0x02014b50, true); m.setUint16(10, sikistir ? 8 : 0, true)
      m.setUint32(20, veri.length, true); m.setUint32(24, ham.length, true); m.setUint16(28, adB.length, true)
      m.setUint32(42, yer, true)
      yerel.push(new Uint8Array(y.buffer), adB, veri)
      dizin.push(new Uint8Array(m.buffer), adB)
      yer += 30 + adB.length + veri.length
    }
    const dizinBoy = dizin.reduce((t, p) => t + p.length, 0)
    const son = new DataView(new ArrayBuffer(22))
    son.setUint32(0, 0x06054b50, true); son.setUint16(8, dosyalar.length, true); son.setUint16(10, dosyalar.length, true)
    son.setUint32(12, dizinBoy, true); son.setUint32(16, yer, true)
    return new Blob([...yerel, ...dizin, new Uint8Array(son.buffer)] as BlobPart[]).arrayBuffer()
  }

  it('ortak metinleri, satır içi metni ve boş hücreyi okur', async () => {
    const sst = '<x:sst xmlns:x="m"><x:si><x:t>İşlem Tarihi</x:t></x:si><x:si><x:t>A &amp; B</x:t></x:si></x:sst>'
    const sayfa = '<x:worksheet xmlns:x="m"><x:sheetData>' +
      '<x:row><x:c r="A1" t="s"><x:v>0</x:v></x:c><x:c r="C1" t="s"><x:v>1</x:v></x:c></x:row>' +
      '<x:row><x:c r="B2" t="inlineStr"><x:is><x:t>satır içi</x:t></x:is></x:c><x:c r="C2"><x:v>12.5</x:v></x:c></x:row>' +
      '</x:sheetData></x:worksheet>'
    const tampon = await zip([['xl/sharedStrings.xml', sst, true], ['xl/worksheets/sheet.xml', sayfa, false]])
    expect(await xlsxSatirlar(tampon)).toEqual([['İşlem Tarihi', '', 'A & B'], ['', 'satır içi', '12.5']])
  })

  it('zip olmayan dosyayı reddeder', async () => {
    await expect(xlsxSatirlar(new TextEncoder().encode('düz metin').buffer as ArrayBuffer)).rejects.toThrow(/Excel/)
  })
})

describe('PDF satır dizici', () => {
  const p = (str: string, x: number, y: number, width = str.length * 5) => ({ str, transform: [1, 0, 0, 1, x, y], width })

  it('aynı yükseklikteki parçaları soldan sağa birleştirir, satırları yukarıdan aşağı dizer', () => {
    const satirlar = satirlaraDiz([
      p('245,50', 300, 500), p('01.12.2026', 20, 500.8), p('ÖRNEK', 100, 500), p('MARKET', 132, 500),
      p('Başlık', 20, 700), p(' ', 50, 700),
    ])
    expect(satirlar).toEqual(['Başlık', '01.12.2026  ÖRNEK MARKET  245,50'])
  })
})

describe('Halkbank dekontu', () => {
  // Uydurma dekont sayfaları: alan düzeni gerçek dekontu izler, değerler uydurmadır.
  const IB = 'TR00 0000 0000 0000 0000 0000 00'
  const sayfa = (tur: string, alanlar: string[], tutar: string, ac: string, bim: string) => [
    'DEKONT',
    'MÜŞTERİ NO  : 00000000  İŞLEM TARİHİ : 12/11/2026 - 10:15',
    'TCKN/VKN/YKN : 0000000****  VALÖR TARİHİ : 12/11/2026',
    `IBAN : ${IB}  BELGE NO  : -`,
    `İŞLEM TÜRÜ : ${tur}`,
    ...alanlar,
    `İŞLEM TUTARI (TL) :  ${tutar}`,
    `AÇIKLAMA : ${ac}`,
    `AD SOYAD : ${SAHIP}`,
    `BİMREF-SERİSIRANO : ${bim}  REFERANS : -`,
    'Bu dekont bilgi amaçlıdır.',
  ]
  const d = halkbankDekont([
    ...sayfa('PARA TRANSFERİ - GİDEN FAST', [`GÖNDEREN : ${SAHIP}`, 'ALICI : ÖRNEK EV SAHİBİ', 'ALICI BANKA : Örnek Bankası A.Ş.'],
      '11,000.00', 'GİDEN FAST - KİRA ÖDEME - 12.11.2026,Kira', 'M-R-0002'),
    ...sayfa('PARA TRANSFERİ - GİDEN FAST', [`GÖNDEREN : ${SAHIP}`, 'ALICI : ÖRNEK YÖNETİM', 'ALICI BANKA : Örnek Bankası A.Ş.'],
      '1,250.00', 'Aidat', 'M-R-0100'),
    ...sayfa('PARA TRANSFERİ - GİDEN FAST', [`GÖNDEREN : ${SAHIP}`, `ALICI : ${SAHIP}`, 'ALICI BANKA : Akbank T.A.Ş.'],
      '2,000.00', `GİDEN FAST - ${SAHIP} TARAFINDAN GÖNDERİLEN`, 'M-R-0003'),
    ...sayfa('KREDİ KARTI BORÇ ÖDEMESİ', [`KREDİ KARTI SAHİBİ : ${SAHIP}`], '1,500.00', '000000******0000 NUMARALI KREDİ KARTI ÖDEMESİ', 'M-R-0004'),
    ...sayfa('KURUM ÖDEMESİ', ['ALICI : ÖRNEK SU VE KANALİZASYON İDARESİ'], '310.75', '000 REF NO', '-'),
    ...sayfa('PARA TRANSFERİ - HAVALE', [`GÖNDEREN : ${SAHIP}`, `ALICI : ${SAHIP}`], '10.00', 'HESAPLAR ARASI TRANSFER', 'M-R-0007'),
    ...sayfa('PARA TRANSFERİ - GELEN FAST', ['GÖNDEREN : ÖRNEK GÖNDEREN', `ALICI : ${SAHIP}`], '250.00', '', 'M-R-0008'),
    ...sayfa('PARA TRANSFERİ - GİDEN FAST', [`GÖNDEREN : ${SAHIP}`, 'ALICI : ÖRNEK EV SAHİBİ'], '11,000.00', 'Kira', 'M-R-0002'),
  ])

  it('her DEKONT başlığı bir işlem; tutar İngilizce biçimde', () => {
    expect(d.banka).toBe('dekont')
    expect(d.satirlar).toHaveLength(8)
    expect(d.satirlar[0]).toMatchObject({ tarih: '2026-11-12', tutar: 1_100_000, yon: 'cikis' })
    expect(d.satirlar[4].tutar).toBe(31_075)
  })

  it('BİM REF hesap dökümüyle aynı anahtarı verir; yoksa tarih+tutar+açıklama', () => {
    expect(d.satirlar[0].ref).toBe('halkbank:R-0002')
    expect(d.satirlar[4].ref).toBe('dekont:2026-11-12:31075:000 REF NO')
  })

  it('tür ve alıcıya göre transfer önerisi', () => {
    expect(d.satirlar[2]).toMatchObject({ aciklama: 'Kendi hesabına', transfer: 'kendi-hesap', karsiBanka: 'akbank' })
    expect(d.satirlar[3]).toMatchObject({ aciklama: 'Kredi kartı ödemesi', transfer: 'kart-odeme' })
    expect(d.satirlar[5]).toMatchObject({ transfer: 'eski-hesap', ek: 'Yönü kontrol et' })
    expect(d.satirlar[6]).toMatchObject({ yon: 'giris', aciklama: 'ÖRNEK GÖNDEREN' })
  })

  it('kira ve aidat açıklamadaki sözcükle, fatura kurum adıyla kategorilenir', () => {
    const o = eslestir(d, 1, hesaplar, [...kategoriler, { id: 50, ad: 'Aidat', tur: 'gider', ikon: 'aidat', sira: 50 },
      { id: 51, ad: 'Su', tur: 'gider', ikon: 'su', sira: 51 }], [])
    const kat = (i: number) => [...kategoriler, { id: 50, ad: 'Aidat' }, { id: 51, ad: 'Su' }].find((k) => k.id === o[i].islem.kategoriId)?.ad
    expect(kat(0)).toBe('Kira')
    expect(kat(1)).toBe('Aidat')
    expect(kat(4)).toBe('Su')
  })

  it('aynı dekont iki kez gelirse ikincisi "zaten var"; CSV ile okunmuş işlem de "zaten var"', () => {
    const o = eslestir(d, 1, hesaplar, kategoriler, [])
    expect(o[7].durum).toBe('ayni')
    const csv = eslestir(halkbankCsv(HALKBANK_CSV), 1, hesaplar, kategoriler, []).map((x) => x.islem)
    const sonra = eslestir(d, 1, hesaplar, kategoriler, csv)
    expect(sonra[0].durum).toBe('ayni')
    expect(sonra[3].durum).toBe('ayni')
  })

  it('DEKONT başlığı olmayan metni reddeder', () => {
    expect(() => halkbankDekont(['Merhaba'])).toThrow(/dekont/)
  })
})
