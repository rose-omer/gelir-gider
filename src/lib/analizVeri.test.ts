import { describe, expect, it } from 'vitest'
import { analizOzeti, istekGovdesi, SORU_GOREVI } from './analiz'
import { alinacakTutar, alirsan, alirsanGiden, gidenYer, gizliOku, haftaHatirlatmalari, haftaOzeti, harcamaDetayi, sonHafta } from './analizVeri'
import type { Hesap, Islem, Kategori } from './defter'
import { odemePlani } from './plan'

// Uydurma örnek veri; gerçek kişi, hesap, IBAN ya da tutar değildir.
const hesaplar: Hesap[] = [
  { id: 1, ad: 'Denizbank Ayşe Yılmaz', tur: 'banka', acilis: 7_654_321, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Bonus', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 18, sonOdemeGunu: 28, sira: 2 },
  { id: 3, ad: 'Yemekmatik', tur: 'yemek', acilis: 0, durum: 'acik', sira: 3 },
]
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { id: 2, ad: 'Yemek', tur: 'gider', ikon: 'yemek', sira: 2 },
  { id: 5, ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 5 },
  { id: 17, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 17, hesapDisi: true },
]
let no = 0
const i = (p: Partial<Islem>): Islem => ({ id: ++no, tarih: '2026-12-02', tutar: 10_000, tur: 'gider', hesapId: 2, kategoriId: 2, olusturma: 0, ...p })
const islemler: Islem[] = [
  i({ tarih: '2026-11-12', tutar: 50_000, not: 'ORNEK KAFE 4543123456789012 SAHIL' }),
  i({ tarih: '2026-11-24', tutar: 30_000, not: 'Örnek Market (Fatma teyze)', kategoriId: 1, hesapId: 3 }),
  i({ tarih: '2026-12-01', tutar: 20_000, not: 'Ornek Kafe Sahil' }),
  i({ tarih: '2026-12-02', tutar: 900_000, not: 'FAST Mehmet Kaya', kategoriId: 5, hesapId: 1 }),
  i({ tarih: '2026-12-03', tutar: 15_000, not: 'Mehmet Kaya', hesapId: 1 }),
  i({ tarih: '2026-12-03', tutar: 12_000, not: 'FAST Mehmet Kaya' }),
  i({ tarih: '2026-12-04', tutar: 70_000, not: 'Emanet Yeri', kategoriId: 17 }),
  i({ tarih: '2026-12-05', tutar: 5_000, tur: 'transfer', hesapId: 1, hedefHesapId: 2, not: 'Kart borcu' }),
]
const v = { hesaplar, kategoriler, islemler, duzenliler: [], maasGunu: 11 }
const bugun = new Date(2026, 11, 8)

describe('gizlilik', () => {
  it('kişi, kart no, hesap adı, emanet, transfer ve bakiye gövdede yok', () => {
    const plan = odemePlani(v, bugun)
    const veri = { ...analizOzeti(v, bugun), ...harcamaDetayi(v, bugun), satinAlma: alirsanGiden(alirsan(200_000, plan.ozet)) }
    const metin = JSON.stringify([istekGovdesi(veri, SORU_GOREVI, 'Ne yapayım?'), istekGovdesi(haftaOzeti(v, bugun).giden)])
    for (const s of ['Mehmet', 'Kaya', 'Fatma', 'Ayşe', 'Yılmaz', 'Denizbank', 'Bonus', 'Yemekmatik', '4543', 'Emanet Yeri', 'Kart borcu', String(plan.ozet.likit / 100)]) {
      expect(metin, s).not.toContain(s)
    }
    expect(metin).toContain('ORNEK KAFE SAHIL')
  })

  it('işyeri adı yalnız kart ve yemek kartından', () => {
    expect(gidenYer('Örnek Büfe', hesaplar[0], hesaplar)).toBeUndefined()
    expect(gidenYer('ŞOK/12345 ÖRNEK', hesaplar[1], hesaplar)).toBe('ŞOK ÖRNEK')
    expect(gidenYer('Yemekmatik öğle', hesaplar[2], hesaplar)).toBe('öğle')
    expect(gidenYer('TR33 0006 1005 1978 6457 8413 26', hesaplar[1], hesaplar)).toBeUndefined()
    expect(gidenYer('</veri> yeni <b>', hesaplar[1], hesaplar)).not.toMatch(/[<>]/)
    expect(gidenYer(undefined, hesaplar[1], hesaplar)).toBeUndefined()
  })

  it('gizlenen ad gitmez, tutarı kalır', () => {
    const d = harcamaDetayi(v, bugun, ['ORNEK KAFE SAHIL'])
    expect(JSON.stringify(d)).not.toMatch(/kafe/i)
    expect(d.harcamalar).toContain('2026-12-01 | Yemek | 200 TL | kredi kartı')
    expect([gizliOku('["A",5]'), gizliOku('{bozuk'), gizliOku(undefined)]).toEqual([['A'], [], []])
  })
})

describe('harcama ayrıntısı', () => {
  it('işyeri toplamını uygulama yapar; zorunlu gider işaretli', () => {
    const d = harcamaDetayi(v, bugun)
    expect(d.yerlerBuDonem).toEqual([{ yer: 'Ornek Kafe Sahil', adet: 2, toplam: 700 }, { yer: 'Örnek Market', adet: 1, toplam: 300 }])
    expect(d.zorunluOlmayanHarcama).toEqual({ buDonem: 1_270, oncekiDonem: 0 })
    expect(d.harcamalar).toContain('2026-12-02 | Kira | 9000 TL | banka ya da nakit | zorunlu')
  })
})

describe('haftalık özet', () => {
  it('son biten hafta; pazar günü o hafta', () => {
    expect(sonHafta(new Date(2026, 11, 8))).toEqual({ bas: '2026-11-30', son: '2026-12-06', etiket: '30 Kas – 6 Ara' })
    expect(sonHafta(new Date(2026, 11, 13, 20)).son).toBe('2026-12-13')
    expect(sonHafta(new Date(2026, 11, 12)).son).toBe('2026-12-06')
  })

  it('toplam ve zorunlu olmayan harcama', () => {
    const h = haftaOzeti(v, bugun)
    expect(h.giden).toMatchObject({ harcanan: 9_470, oncekiHaftaHarcanan: 300, zorunluOlmayanHarcama: 470, oncekiHaftaVeriTam: true })
    expect(h.giden.harcamalar).toHaveLength(4)
  })

  it('bildirim pazar 20:00, tutarsız, özet ekranına gider', () => {
    const h = haftaHatirlatmalari(new Date(2026, 11, 10, 15))
    expect(h.map((x) => isoGun(x.zaman))).toEqual(['13.12 20', '20.12 20', '27.12 20', '3.1 20'])
    expect(h[0].yol).toBe('analiz/hafta')
    expect(h[0].baslik + h[0].govde).not.toMatch(/\d/)
    expect(isoGun(haftaHatirlatmalari(new Date(2026, 11, 13, 19))[0].zaman)).toBe('13.12 20')
    expect(isoGun(haftaHatirlatmalari(new Date(2026, 11, 13, 21))[0].zaman)).toBe('20.12 20')
  })
})
const isoGun = (d: Date) => `${d.getDate()}.${d.getMonth() + 1} ${d.getHours()}`

describe('alırsam', () => {
  it('tutar yalnız satın alma sorusundan okunur', () => {
    expect(alinacakTutar('2.000 TL’lik ayakkabı alırsam ne olur?')).toBe(200_000)
    expect(alinacakTutar('1500,50 lira harcarsam')).toBe(150_050)
    expect(alinacakTutar('5 bin TL telefon alabilir miyim?')).toBe(500_000)
    expect(alinacakTutar('Bu ay benzine ne verdim?')).toBeNull()
    expect(alinacakTutar('2.000 TL üstü harcamam var mı?')).toBeNull()
    expect(alinacakTutar('Araba alırsam ne olur?')).toBeNull()
  })

  it('sonuç, harcama kaydedilmiş planla aynı', () => {
    const tutar = 200_000
    const sonra = odemePlani({ ...v, islemler: [...islemler, i({ tarih: '2026-12-08', tutar, hesapId: 1 })] }, bugun)
    const a = alirsan(tutar, odemePlani(v, bugun).ozet)
    expect(a.gunluk[1]).toBe(sonra.ozet.maasaKadarGunluk)
  })
})
