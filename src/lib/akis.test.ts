import { describe, expect, it } from 'vitest'
import { almasaydin, birikimDurumu, enCokYerler, hedefOku, paraAkisi, vazgecilebilir, yerAdi } from './akis'
import type { Hesap, Islem, Kategori } from './defter'
import type { Duzenli } from './duzenli'
import { odemePlani, seninPara } from './plan'
import { donemBul, raporHazirla } from './rapor'

// Uydurma örnek veri; gerçek hesap, tutar ya da ad değildir.
const hesaplar: Hesap[] = [
  { id: 1, ad: 'Banka A', tur: 'banka', acilis: 1_000_000, durum: 'acik', sira: 1 },
  { id: 5, ad: 'Yemek', tur: 'yemek', acilis: 100_000, durum: 'acik', sira: 5 },
  { id: 6, ad: 'Kart P', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 16, sonOdemeGunu: 26, sira: 6 },
  { id: 7, ad: 'Kenar', tur: 'birikim', acilis: 250_000, durum: 'acik', sira: 7 },
]
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
  { id: 2, ad: 'Yemek', tur: 'gider', ikon: 'yemek', sira: 2 },
  { id: 3, ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 3 },
  { id: 4, ad: 'Diğer', tur: 'gider', ikon: 'diger', sira: 4 },
  { id: 5, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 5, hesapDisi: true },
]
const islem = (p: Partial<Islem>): Islem => ({ tarih: '2026-11-21', tutar: 10_000, tur: 'gider', hesapId: 1, kategoriId: 4, olusturma: 0, ...p })
const islemler: Islem[] = [
  islem({ id: 1, tarih: '2026-11-11', tutar: 2_000_000, tur: 'gelir', kategoriId: 1 }),
  islem({ id: 2, tarih: '2026-11-14', tutar: 600_000, kategoriId: 3 }),
  islem({ id: 3, tarih: '2026-11-19', tutar: 90_000, hesapId: 6, kategoriId: 2, not: 'ORNEK KAFE · öğle' }),
  islem({ id: 4, tarih: '2026-11-26', tutar: 30_000, hesapId: 6, kategoriId: 2, not: 'Örnek Kafe' }),
  islem({ id: 5, tarih: '2026-11-27', tutar: 50_000, hesapId: 6, not: 'ORNEK MAGAZA (02/06)' }),
  islem({ id: 6, tarih: '2026-11-28', tutar: 40_000, hesapId: 5, kategoriId: 2, not: 'ORNEK PIDE' }),
  islem({ id: 7, tarih: '2026-11-28', tutar: 70_000, kategoriId: 5, not: 'emanet' }),
  islem({ id: 8, tarih: '2026-11-29', tutar: 20_000, tur: 'transfer', hedefHesapId: 6, kategoriId: undefined }),
]
const duzenliler: Duzenli[] = [
  { id: 1, ad: 'Maaş', etiket: 'maas', tur: 'gelir', tutar: 2_000_000, hesapId: 1, siklik: 'aylik', gun: 11, baslangic: '2026-11-02', durum: 'etkin', olusturma: new Date(2026, 10, 2).getTime() },
  { id: 2, ad: 'Kira', etiket: 'kira', tur: 'gider', tutar: 600_000, hesapId: 1, siklik: 'aylik', gun: 14, baslangic: '2026-11-02', durum: 'etkin', olusturma: new Date(2026, 10, 2).getTime() },
]
const v = { hesaplar, kategoriler, islemler, duzenliler, maasGunu: 11 }
const g = new Date(2026, 11, 6)
const donem = donemBul('maas', g, 11)

describe('para akışı', () => {
  it('gruplara ayrılır; toplam rapordaki gelir ve giderle aynı', () => {
    const a = paraAkisi(v, donem)
    expect(a.adimlar.map((x) => [x.id, x.tutar, x.kalan])).toEqual([
      ['ev', 600_000, 1_400_000], ['taksit', 50_000, 1_350_000], ['mutfak', 160_000, 1_190_000],
    ])
    const r = raporHazirla(hesaplar, kategoriler, islemler, donem, donemBul('maas', g, 11, -1))
    expect([a.gelir, a.kalan]).toEqual([r.gelir, r.kalan])
  })

  it('aynı yer harf farkına rağmen birleşir; zorunlu gider ve emanet yer sayılmaz', () => {
    expect(yerAdi('ORNEK MAGAZA (02/06) · taksit')).toBe('ORNEK MAGAZA')
    expect(enCokYerler(v, donem)).toEqual([{ ad: 'ORNEK KAFE', tutar: 120_000, adet: 2 }, { ad: 'ORNEK PIDE', tutar: 40_000, adet: 1 }])
  })
})

describe('almasaydın', () => {
  it('yalnız vazgeçilebilir giderler listelenir', () => {
    expect(vazgecilebilir(v, donem).map((i) => i.id)).toEqual([3, 6, 4])
  })

  it('maaş gününden önce: ekstresi maaştan sonra ödenen kart harcaması sonraya kalır', () => {
    const plan = odemePlani(v, g)
    // Kart harcamaları 16 Aralık'ta kesilir, 26 Aralık'ta ödenir; maaş 11 Aralık.
    const e = almasaydin(islemler.filter((i) => [3, 6].includes(i.id!)), hesaplar, plan)
    expect(e).toMatchObject({ simdi: 0, sonra: 90_000, yemek: 40_000, toplam: 130_000 })
    expect(e.senin[1]).toBe(e.senin[0])
    expect(e.gunluk).toEqual([plan.ozet.maasaKadarGunluk, plan.ozet.maasaKadarGunluk])
  })

  it('maaş günü: sonuç, harcama olmadan kurulan planla aynı', () => {
    const maasGunu = new Date(2026, 11, 11)
    const plan = odemePlani(v, maasGunu)
    const olmadan = odemePlani({ ...v, islemler: islemler.filter((i) => i.id !== 3) }, maasGunu)
    const e = almasaydin([islemler[2]], hesaplar, plan)
    expect(e.simdi).toBe(90_000)
    expect(e.senin).toEqual([seninPara(plan.ozet), seninPara(olmadan.ozet)])
    expect(e.gunluk).toEqual([plan.ozet.maasaKadarGunluk, olmadan.ozet.maasaKadarGunluk])
  })

  it('banka harcaması hemen etkiler', () => {
    const nakit = islem({ id: 9, tarih: '2026-12-02', tutar: 50_000 })
    const hepsi = { ...v, islemler: [...islemler, nakit] }
    const e = almasaydin([nakit], hesaplar, odemePlani(hepsi, g))
    expect(e.senin[1]).toBe(seninPara(odemePlani(v, g).ozet))
    expect(e.gunluk[1]).toBe(odemePlani(v, g).ozet.maasaKadarGunluk)
  })
})

describe('birikim', () => {
  it('hedef doğrulanır', () => {
    expect([hedefOku(500_000), hedefOku(0), hedefOku(-1), hedefOku('5'), hedefOku(undefined)]).toEqual([500_000, undefined, undefined, undefined, undefined])
  })

  it('kenardaki para, öneri ve ayrılabilecek para', () => {
    const maasGunu = new Date(2026, 11, 11)
    const plan = odemePlani(v, maasGunu)
    const b = birikimDurumu(v, donemBul('maas', maasGunu, 11, -1), plan)
    // 30 günde yemek kartı dışında 120.000 düzensiz harcama.
    expect(b).toMatchObject({ kenarda: 250_000, hesapVar: true, gunlukHarcama: 4_000, oneri: 800_000 })
    expect(b.ayrilabilir).toBe(seninPara(plan.ozet) - 4_000 * plan.ozet.gun)
  })

  it('önceki dönemde bir haftadan az kayıt varsa tahmin yok', () => {
    const az = { ...v, hesaplar: hesaplar.slice(0, 3), islemler: [islem({ id: 1, tarih: '2026-12-08' })] }
    const maasGunu = new Date(2026, 11, 11)
    expect(birikimDurumu(az, donemBul('maas', maasGunu, 11, -1), odemePlani(az, maasGunu))).toEqual({ kenarda: 0, hesapVar: false })
  })
})
