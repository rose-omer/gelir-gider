import { describe, expect, it } from 'vitest'
import type { Hesap, Islem, Kategori } from './defter'
import { donemBul, raporHazirla } from './rapor'

// Uydurma örnek veri; gerçek hesap verisi değildir.
const hesaplar: Hesap[] = [
  { id: 1, ad: 'Banka', tur: 'banka', acilis: 100_000, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Kart', tur: 'kredi', acilis: -20_000, durum: 'acik', sira: 2 },
  { id: 3, ad: 'Eski', tur: 'banka', acilis: 5_000, durum: 'pasif', sira: 3 },
]
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { id: 2, ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 2 },
  { id: 3, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 3, hesapDisi: true },
  { id: 4, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
]
const i = (p: Partial<Islem>): Islem => ({ tarih: '2026-12-01', tutar: 0, tur: 'gider', hesapId: 1, olusturma: 0, ...p })

describe('donemBul', () => {
  const bugun = new Date(2026, 11, 8)
  it('maaş dönemi: bugünü içeren, bitişi maaş gününden bir gün önce', () => {
    expect(donemBul('maas', bugun, 10)).toEqual({ bas: '2026-11-10', son: '2026-12-09', etiket: '10 Kas – 9 Ara' })
  })
  it('maaş dönemi kaydırılır, yıl değişince etikete yıl eklenir', () => {
    expect(donemBul('maas', bugun, 10, -1)).toMatchObject({ bas: '2026-10-10', son: '2026-11-09' })
    expect(donemBul('maas', bugun, 10, 1)).toEqual({ bas: '2026-12-10', son: '2027-01-09', etiket: '10 Ara – 9 Oca 2027' })
  })
  it('ay sonunu aşan maaş günü son güne çekilir', () => {
    expect(donemBul('maas', new Date(2026, 1, 28), 31)).toMatchObject({ bas: '2026-02-28', son: '2026-03-30' })
    expect(donemBul('maas', new Date(2026, 2, 5), 31, -1)).toMatchObject({ bas: '2026-01-31', son: '2026-02-27' })
  })
  it('takvim ayı', () => {
    expect(donemBul('takvim', bugun, 10)).toEqual({ bas: '2026-12-01', son: '2026-12-31', etiket: 'Aralık 2026' })
    expect(donemBul('takvim', bugun, 10, -12)).toMatchObject({ bas: '2025-12-01', son: '2025-12-31' })
  })
})

describe('raporHazirla', () => {
  const donem = { bas: '2026-11-10', son: '2026-12-09', etiket: '' }
  const onceki = { bas: '2026-10-10', son: '2026-11-09', etiket: '' }
  const islemler: Islem[] = [
    // önceki dönem
    i({ tarih: '2026-10-15', tutar: 30_000, kategoriId: 1 }),
    i({ tarih: '2026-10-20', tutar: 5_000, kategoriId: 2 }),
    // bu dönem
    i({ tarih: '2026-11-10', tutar: 200_000, tur: 'gelir', kategoriId: 4 }),
    i({ tarih: '2026-11-12', tutar: 50_000, kategoriId: 2 }),
    i({ tarih: '2026-11-20', tutar: 10_000, kategoriId: 1, hesapId: 2 }),
    i({ tarih: '2026-11-21', tutar: 15_000, kategoriId: 1 }),
    i({ tarih: '2026-11-22', tutar: 5_000 }),
    i({ tarih: '2026-11-23', tutar: 99_000, kategoriId: 3 }),
    i({ tarih: '2026-11-25', tutar: 20_000, tur: 'transfer', hedefHesapId: 2 }),
    // sonraki dönem
    i({ tarih: '2026-12-10', tutar: 77_000, kategoriId: 1 }),
  ]
  const r = raporHazirla(hesaplar, kategoriler, islemler, donem, onceki)

  it('özet transfer ve emanet saymaz', () => {
    expect(r.gelir).toBe(200_000)
    expect(r.gider).toBe(80_000)
    expect(r.kalan).toBe(120_000)
    expect(r.onceki).toEqual({ gelir: 0, gider: 35_000, kalan: -35_000 })
  })

  it('kategori dağılımı sıralı, paylı, önceki dönemle', () => {
    expect(r.kategoriler.map((k) => [k.ad, k.tutar, k.onceki])).toEqual([
      ['Kira', 50_000, 5_000],
      ['Market', 25_000, 30_000],
      ['Kategorisiz', 5_000, 0],
    ])
    expect(r.kategoriler[0].pay).toBeCloseTo(0.625)
    expect(r.kategoriler.reduce((t, k) => t + k.pay, 0)).toBeCloseTo(1)
  })

  it('önceki dönemde olup bu dönemde olmayan kategori sıfırla gelir', () => {
    const yalnizEski = raporHazirla(hesaplar, kategoriler, islemler.slice(0, 2), donem, onceki)
    expect(yalnizEski.gider).toBe(0)
    expect(yalnizEski.kategoriler.map((k) => [k.ad, k.tutar, k.pay, k.onceki])).toEqual([
      ['Market', 0, 0, 30_000],
      ['Kira', 0, 0, 5_000],
    ])
  })

  it('en büyük 5 gider; emanet ve transfer hariç', () => {
    expect(r.enBuyuk.map((x) => x.tutar)).toEqual([50_000, 15_000, 10_000, 5_000])
  })

  it('hesap bakiyesi dönem başı ve sonu; pasif ve hareketsiz hesap düşer', () => {
    const banka = r.hesaplar.find((h) => h.hesap.id === 1)!
    expect(banka.bas).toBe(100_000 - 35_000)
    expect(banka.son).toBe(65_000 + 200_000 - 50_000 - 15_000 - 5_000 - 99_000 - 20_000)
    expect(banka.degisim).toBe(banka.son - banka.bas)
    const kart = r.hesaplar.find((h) => h.hesap.id === 2)!
    expect([kart.bas, kart.son]).toEqual([-20_000, -10_000])
    expect(r.hesaplar.some((h) => h.hesap.id === 3)).toBe(false)
  })

  it('kart borcu dönem başı ve sonu', () => {
    expect(r.borc).toEqual({ bas: 20_000, son: 10_000 })
  })
})
