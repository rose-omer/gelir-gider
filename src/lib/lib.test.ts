import { describe, expect, it } from 'vitest'
import { bakiyeler, durum, gunlukGider, ozet, type Hesap, type Islem, type Kategori } from './defter'
import { tlCoz, tlYaz } from './para'
import { ayinGunuMu, gunListesi, isoTarih, maasDonemi } from './tarih'

// Uydurma örnek veri; gerçek hesap verisi değildir.
const hesaplar: Hesap[] = [
  { id: 1, ad: 'Banka', tur: 'banka', acilis: 100_000, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Kart', tur: 'kredi', acilis: -20_000, durum: 'acik', sonOdemeGunu: 25, sira: 2 },
  { id: 3, ad: 'Yemek', tur: 'yemek', acilis: 0, durum: 'acik', sira: 3 },
  { id: 4, ad: 'Eski', tur: 'banka', acilis: 50_000, durum: 'pasif', sira: 4 },
]
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { id: 2, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
  { id: 3, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 2, hesapDisi: true },
]
const i = (p: Partial<Islem>): Islem => ({ tarih: '2026-12-01', tutar: 0, tur: 'gider', hesapId: 1, olusturma: 0, ...p })

describe('para', () => {
  it('Türkçe tutarları kuruşa çevirir', () => {
    expect(tlCoz('1.234,56')).toBe(123456)
    expect(tlCoz('245,5')).toBe(24550)
    expect(tlCoz('12.000')).toBe(1200000)
    expect(tlCoz('99.95')).toBe(9995)
    expect(tlCoz(' 300 TL ')).toBe(30000)
    expect(tlCoz('')).toBeNull()
    expect(tlCoz('abc')).toBeNull()
    expect(tlCoz('1,234')).toBeNull()
  })
  it('kuruşu Türkçe biçimde yazar', () => {
    expect(tlYaz(123456)).toBe('1.234,56')
    expect(tlYaz(-500)).toBe('−5,00')
    expect(tlYaz(500, true)).toBe('+5,00')
    expect(tlYaz(0)).toBe('0,00')
  })
})

describe('defter', () => {
  const islemler = [
    i({ tur: 'gelir', tutar: 4_000_000, kategoriId: 2, tarih: '2026-12-10' }),
    i({ tur: 'gider', tutar: 13_000, kategoriId: 1, hesapId: 2, tarih: '2026-12-11' }),
    i({ tur: 'transfer', tutar: 20_000, hesapId: 1, hedefHesapId: 2, tarih: '2026-12-12' }),
    i({ tur: 'gider', tutar: 118_300, kategoriId: 3, tarih: '2026-12-04' }),
  ]

  it('bakiyeyi açılış ve hareketlerden hesaplar; transfer iki yana yazılır', () => {
    const b = bakiyeler(hesaplar, islemler)
    expect(b.get(1)).toBe(100_000 + 4_000_000 - 20_000 - 118_300)
    expect(b.get(2)).toBe(-20_000 - 13_000 + 20_000)
  })

  it('özet transferi ve emaneti saymaz', () => {
    const o = ozet(islemler, kategoriler, '2026-12-01', '2026-12-31')
    expect(o).toEqual({ gelir: 4_000_000, gider: 13_000, kalan: 3_987_000 })
  })

  it('özet tarih aralığına uyar', () => {
    expect(ozet(islemler, kategoriler, '2026-12-11', '2026-12-31').gelir).toBe(0)
  })

  it('günlük gider transferi ve emaneti içermez', () => {
    const g = gunlukGider(islemler, kategoriler)
    expect([...g]).toEqual([['2026-12-11', 13_000]])
  })

  it('durum pasif hesabı dışarıda bırakır, borcu artı gösterir', () => {
    const d = durum(hesaplar, bakiyeler(hesaplar, []))
    expect(d).toEqual({ hesaplarda: 100_000, borclar: 20_000, net: 80_000, yemek: 0 })
  })
})

describe('tarih', () => {
  const t = (s: string) => { const [y, a, g] = s.split('-').map(Number); return new Date(y, a - 1, g) }

  it('maaş günü öncesi: önceki ayın maaşından bu ayınkine', () => {
    const { bas, son } = maasDonemi(t('2026-12-08'), 10)
    expect([isoTarih(bas), isoTarih(son)]).toEqual(['2026-11-10', '2026-12-10'])
  })
  it('maaş günü dahil yeni dönem başlar', () => {
    const { bas, son } = maasDonemi(t('2026-12-10'), 10)
    expect([isoTarih(bas), isoTarih(son)]).toEqual(['2026-12-10', '2027-01-10'])
  })
  it('ay sonunu aşan maaş günü son güne çekilir', () => {
    const { bas, son } = maasDonemi(t('2027-02-15'), 31)
    expect([isoTarih(bas), isoTarih(son)]).toEqual(['2027-01-31', '2027-02-28'])
  })
  it('gün listesi uçları içerir', () => {
    expect(gunListesi(t('2026-11-10'), t('2026-12-10'))).toHaveLength(31)
  })
  it('son ödeme günü ay sonuna çekilir', () => {
    expect(ayinGunuMu(t('2027-02-28'), 30)).toBe(true)
    expect(ayinGunuMu(t('2027-02-27'), 30)).toBe(false)
  })
})
