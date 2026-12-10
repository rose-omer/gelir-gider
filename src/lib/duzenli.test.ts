import { describe, expect, it } from 'vitest'
import type { Hesap, Islem } from './defter'
import {
  duzenliVadeleri, hatirlatmaPlani, icsUret, ilkVade, kartKapanis, kartVadeleri,
  odemeler, sayiKimlik, sonVade, taksitDurumu, taksitNo, vadeler, type Duzenli,
} from './duzenli'

// Uydurma örnek veri; gerçek ödeme, tutar ya da ad değildir.
const hesaplar: Hesap[] = [
  { id: 1, ad: 'Banka A', tur: 'banka', acilis: 1_000_000, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Kart B', tur: 'kredi', acilis: -50_000, durum: 'acik', kesimGunu: 16, sonOdemeGunu: 26, sira: 2 },
  { id: 3, ad: 'Taksit C', tur: 'borc', acilis: -60_000, durum: 'kapanacak', sonOdemeGunu: 3, sira: 3 },
  { id: 4, ad: 'Yemek D', tur: 'yemek', acilis: 0, durum: 'acik', sira: 4 },
]
const d = (p: Partial<Duzenli>): Duzenli => ({
  id: 1, ad: 'Örnek', etiket: 'diger', tur: 'gider', tutar: 10_000, hesapId: 1, siklik: 'aylik',
  gun: 14, baslangic: '2026-11-02', durum: 'etkin', olusturma: 0, ...p,
})
const islem = (p: Partial<Islem>): Islem => ({ id: 100, tarih: '2026-12-14', tutar: 10_000, tur: 'gider', hesapId: 1, olusturma: 0, ...p })

describe('vadeler', () => {
  it('her ay aynı gün; ay sonuna kırpılır', () => {
    expect(vadeler(d({ gun: 31 }), '2027-01-02', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })
  it('başlangıçtan önce vade yok; başlangıç günü geçmişse ilk vade sonraki ay', () => {
    expect(ilkVade(d({ baslangic: '2026-12-21' }))).toBe('2027-01-14')
    expect(ilkVade(d({ baslangic: '2026-12-14' }))).toBe('2026-12-14')
    expect(vadeler(d({ baslangic: '2026-12-21' }), '2026-12-02', '2027-01-31')).toEqual(['2027-01-14'])
  })
  it('durdurulan tanım vade üretmez; bitiş dahil', () => {
    expect(vadeler(d({ durum: 'durdu' }), '2026-12-02', '2027-12-31')).toEqual([])
    expect(vadeler(d({ bitis: '2027-01-14' }), '2026-12-02', '2027-12-31')).toEqual(['2026-12-14', '2027-01-14'])
  })
})

describe('taksit', () => {
  const t = d({ etiket: 'taksit', gun: 3, baslangic: '2026-09-03', taksitSayisi: 6 })
  it('son taksit tarihi hesaplanır', () => {
    expect(sonVade(t)).toBe('2027-02-03')
    expect(vadeler(t, '2026-12-02', '2027-12-31')).toEqual(['2026-12-03', '2027-01-03', '2027-02-03'])
  })
  it('kalan ve sıradaki taksit bugüne göre', () => {
    expect(taksitDurumu(t, '2026-12-09')).toMatchObject({ toplam: 6, kalan: 2, sira: 5, bitis: '2027-02-03', bitti: false })
    expect(taksitDurumu(t, '2027-02-04')).toMatchObject({ kalan: 0, bitti: true })
    expect(taksitNo(t, '2027-01-03')).toBe(5)
  })
  it('bitiş ile taksit birlikteyse erken olan geçer', () => {
    expect(sonVade({ ...t, bitis: '2026-12-31' })).toBe('2026-12-31')
  })
  it('kartın en erken kapanışı: karta bağlı son taksit', () => {
    const liste = [
      d({ id: 1, hesapId: 2, taksitSayisi: 3, baslangic: '2026-11-26', gun: 26 }),
      d({ id: 2, hesapId: 2, taksitSayisi: 9, baslangic: '2026-07-26', gun: 26 }),
      d({ id: 3, hesapId: 2, taksitSayisi: 12, baslangic: '2026-07-26', gun: 26, durum: 'durdu' }),
      d({ id: 4, hesapId: 1, tur: 'transfer', hedefHesapId: 3, taksitSayisi: 2, baslangic: '2027-01-03', gun: 3 }),
    ]
    expect(kartKapanis(2, liste)).toBe('2027-03-26')
    expect(kartKapanis(3, liste)).toBe('2027-02-03')
    expect(kartKapanis(1, [])).toBeNull()
  })
})

describe('eşleşme', () => {
  const tanim = d({})
  it('elle bağlanan işlem vadeyi karşılar', () => {
    const [o] = duzenliVadeleri([tanim], [islem({ tutar: 9_000, tarih: '2026-12-21', duzenliId: 1, vade: '2026-12-14' })], '2026-12-02', '2026-12-31')
    expect(o).toMatchObject({ odendi: true }); expect(o.otomatik).toBeUndefined()
  })
  it('aynı hesap, aynı tutar, ±3 gün otomatik eşleşir', () => {
    expect(duzenliVadeleri([tanim], [islem({ tarih: '2026-12-17' })], '2026-12-02', '2026-12-31')[0]).toMatchObject({ odendi: true, otomatik: true })
    expect(duzenliVadeleri([tanim], [islem({ tarih: '2026-12-18' })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
    expect(duzenliVadeleri([tanim], [islem({ hesapId: 2 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
    expect(duzenliVadeleri([tanim], [islem({ tutar: 10_001 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
  })
  it('yaklaşık tutarda ±%25 kabul', () => {
    const f = d({ yaklasik: true })
    expect(duzenliVadeleri([f], [islem({ tutar: 12_400 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(true)
    expect(duzenliVadeleri([f], [islem({ tutar: 13_000 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
  })
  it('taksitte kuruş farkı kabul; 1 TL üstü değil', () => {
    const t = d({ etiket: 'taksit', taksitSayisi: 6, baslangic: '2026-11-14' })
    expect(duzenliVadeleri([t], [islem({ tutar: 9_998 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(true)
    expect(duzenliVadeleri([t], [islem({ tutar: 10_101 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
  })
  it('aralığın kenarındaki vade, aralık dışındaki işlemle eşleşir', () => {
    expect(duzenliVadeleri([tanim], [islem({ tarih: '2026-12-16' })], '2026-12-02', '2026-12-14')[0].odendi).toBe(true)
  })
  it('bir işlem tek vadeyi karşılar; başka vadeye bağlı işlem otomatik eşleşmez', () => {
    const iki = [d({ id: 1 }), d({ id: 2, ad: 'İkinci' })]
    const r = duzenliVadeleri(iki, [islem({})], '2026-12-02', '2026-12-31')
    expect(r.filter((o) => o.odendi)).toHaveLength(1)
    const bagli = duzenliVadeleri([d({ id: 2 })], [islem({ duzenliId: 1, vade: '2026-12-14' })], '2026-12-02', '2026-12-31')
    expect(bagli[0].odendi).toBe(false)
  })
  it('tanım eklenmeden önceki vade ödenmiş sayılır', () => {
    const t = d({ olusturma: new Date(2026, 11, 21).getTime() })
    const r = duzenliVadeleri([t], [], '2026-11-02', '2027-01-31')
    expect(r.map((o) => [o.tarih, o.odendi])).toEqual([['2026-11-14', true], ['2026-12-14', true], ['2027-01-14', false]])
  })
  it('transferde hedef hesap da tutmalı', () => {
    const t = d({ tur: 'transfer', hedefHesapId: 3 })
    expect(duzenliVadeleri([t], [islem({ tur: 'transfer', hedefHesapId: 3 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(true)
    expect(duzenliVadeleri([t], [islem({ tur: 'transfer', hedefHesapId: 2 })], '2026-12-02', '2026-12-31')[0].odendi).toBe(false)
  })
})

describe('kart ve birleşik liste', () => {
  const bakiye = new Map([[1, 1_000_000], [2, -50_000], [3, -60_000], [4, 0]])
  it('kart son ödeme günü güncel borçla gelir', () => {
    const k = kartVadeleri(hesaplar, bakiye, [], '2026-12-02', '2026-12-31')
    expect(k.map((o) => [o.ad, o.tarih, o.tutar])).toEqual([
      ['Kart B son ödeme', '2026-12-26', 50_000],
      ['Taksit C son ödeme', '2026-12-03', 60_000],
    ])
  })
  it('hesabı hedefleyen düzenli transfer kart işaretinin yerini alır', () => {
    const t = d({ tur: 'transfer', hedefHesapId: 3, gun: 3 })
    const liste = odemeler([t], hesaplar, [], bakiye, '2026-12-02', '2026-12-31')
    expect(liste.map((o) => o.anahtar)).toEqual(['d1/2026-12-03', 'k2/2026-12-26'])
  })
  it('borcu olmayan kart ödenmiş sayılır', () => {
    const k = kartVadeleri(hesaplar, new Map([[2, 0]]), [], '2026-12-02', '2026-12-31')
    expect(k[0].odendi).toBe(true)
  })
})

describe('hatırlatma', () => {
  const bakiye = new Map([[2, -50_000]])
  const liste = odemeler([d({})], hesaplar.slice(0, 2), [], bakiye, '2026-12-02', '2026-12-31')
  it('düzenli ödemede 1 gün, kartta 3 gün önce 09:00; geçmiş atlanır', () => {
    const p = hatirlatmaPlani(liste, new Date(2026, 11, 9, 12))
    expect(p.map((h) => [h.baslik, h.zaman.getDate(), h.zaman.getHours()])).toEqual([
      ['Yarın: Örnek', 13, 9],
      ['3 gün sonra: Kart B son ödeme', 23, 9],
    ])
    expect(p[0].govde).toBe('14.12 ödemesi · 100,00 TL')
    expect(hatirlatmaPlani(liste, new Date(2026, 11, 13, 10))).toHaveLength(1)
  })
  it('not bildirimde yazar', () => {
    const l = odemeler([d({ not: 'Parasını iste' })], [], [], bakiye, '2026-12-02', '2026-12-31')
    expect(hatirlatmaPlani(l, new Date(2026, 11, 9, 12))[0].govde).toBe('14.12 ödemesi · 100,00 TL · Parasını iste')
  })
  it('kimlik kararlı ve artı', () => {
    expect(sayiKimlik('d1/2026-12-14')).toBe(sayiKimlik('d1/2026-12-14'))
    expect(sayiKimlik('d1/2026-12-14')).not.toBe(sayiKimlik('d1/2027-01-14'))
    expect(sayiKimlik('x')).toBeGreaterThan(0)
  })
  it('ics: tüm gün etkinlik, sabit UID, önceki gün 09:00 alarmı', () => {
    const ics = icsUret(liste, new Date(Date.UTC(2026, 11, 8, 9)))
    expect(ics).toContain('UID:d1-2026-12-14@gelir-gider')
    expect(ics).toContain('DTSTART;VALUE=DATE:20261214')
    expect(ics).toContain('DTEND;VALUE=DATE:20261215')
    expect(ics).toContain('SUMMARY:Örnek · 100\\,00 TL')
    expect(ics).toContain('TRIGGER:-PT15H')
    expect(ics).toContain('TRIGGER:-P2DT15H')
    expect(ics.split('\r\n').filter((s) => s === 'BEGIN:VEVENT')).toHaveLength(2)
  })
})
