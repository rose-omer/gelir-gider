import { describe, expect, it } from 'vitest'
import { butceHesapla, butceOku, esikUyarisi, kategoriGiderleri, sinirOnerisi } from './butce'
import type { Islem, Kategori } from './defter'

// Uydurma veri.
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { id: 2, ad: 'Yemek', tur: 'gider', ikon: 'yemek', sira: 2 },
  { id: 3, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 3, hesapDisi: true },
  { id: 4, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
  { id: 5, ad: 'Giyim', tur: 'gider', ikon: 'giyim', sira: 4 },
]
const donem = { bas: '2026-03-10', son: '2026-04-09', etiket: '' } // 31 gün
let no = 0
const gider = (tarih: string, tl: number, kategoriId?: number, tur: Islem['tur'] = 'gider'): Islem =>
  ({ id: ++no, tarih, tutar: tl * 100, tur, hesapId: 1, kategoriId, olusturma: no })

describe('bütçe kaydı', () => {
  it('yalnız sayı anahtarlı, makul tam sayı sınırları alır', () => {
    expect(butceOku({ 1: 300000, 2: -5, x: 100, 3: 1.5, 4: 50 })).toEqual({ 1: 300000 })
    expect(butceOku(null)).toEqual({})
    expect(butceOku([1, 2])).toEqual({})
  })
})

describe('kategori gideri', () => {
  it('dönem dışını, transferi, geliri ve emaneti saymaz', () => {
    const m = kategoriGiderleri([
      gider('2026-03-10', 100, 1), gider('2026-04-09', 50, 1), gider('2026-03-09', 999, 1),
      gider('2026-03-15', 70, 3), gider('2026-03-15', 80, undefined, 'transfer'), gider('2026-03-15', 5000, 4, 'gelir'),
    ], kategoriler, donem)
    expect(m.get(1)).toBe(15000)
    expect(m.has(3)).toBe(false)
    expect(m.has(4)).toBe(false)
  })
})

describe('bütçe durumu', () => {
  const butce = { 1: 300000, 2: 100000, 5: 200000, 3: 50000, 4: 50000 }
  const islemler = [
    gider('2026-03-12', 3200, 1), // Market: aştı (3.200 / 3.000)
    gider('2026-03-12', 850, 2), // Yemek: %85
    gider('2026-03-12', 900, 5), // Giyim: %45, zaman %16 → hızlı
  ]

  it('aşan, dolmak üzere ve hızlı giden sırayla gelir; emanet ve gelir kategorisi bütçe almaz', () => {
    const s = butceHesapla(kategoriler, islemler, butce, donem, '2026-03-14')
    expect(s.map((x) => [x.kategori.ad, x.durum])).toEqual([['Market', 'asti'], ['Yemek', 'dolmak'], ['Giyim', 'hizli']])
    expect(s[0].kalan).toBe(-20000)
    expect(s[0].gunluk).toBeNull()
  })

  it('kalan günlere düşen pay bugünü de sayar; ilk haftada tahmin yok', () => {
    const [yemek] = butceHesapla(kategoriler, [gider('2026-03-10', 310, 2)], { 2: 100000 }, donem, '2026-03-10')
    expect(yemek.durum).toBe('yolunda') // ilk gün hızlı sayılmaz
    expect(yemek.gunluk).toBe(Math.floor(69000 / 31))
    expect(yemek.tahmin).toBeNull()
    const [sonra] = butceHesapla(kategoriler, [gider('2026-03-10', 310, 2)], { 2: 100000 }, donem, '2026-03-19')
    expect(sonra.tahmin).toBe(Math.round((31000 / 10) * 31))
    expect(sonra.zamanOrani).toBeCloseTo(10 / 31)
  })

  it('dönem dışındaki bugün sınırlanır', () => {
    const [s] = butceHesapla(kategoriler, [], { 1: 100000 }, donem, '2026-05-01')
    expect(s.zamanOrani).toBe(1)
    expect(s.gunluk).toBe(100000)
  })
})

describe('öneri ve uyarı', () => {
  it('öneri büyük olanı 100 TLye yukarı yuvarlar', () => {
    expect(sinirOnerisi(245010, 180000)).toBe(250000)
    expect(sinirOnerisi(0, 0)).toBeNull()
  })

  const tl = (k: number) => String(k / 100)
  it('eşik geçilince uyarır, geçilmeyince susar', () => {
    expect(esikUyarisi('Market', 100000, 70000, 85000, tl)).toBe('Market bütçesi %85 doldu')
    expect(esikUyarisi('Market', 100000, 85000, 90000, tl)).toBeNull()
    expect(esikUyarisi('Market', 100000, 90000, 112000, tl)).toBe('Market bütçesi 120 TL aşıldı')
    expect(esikUyarisi('Market', 100000, 10000, 20000, tl)).toBeNull()
  })
})
