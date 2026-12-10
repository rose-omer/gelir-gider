import { describe, expect, it } from 'vitest'
import type { Dokum, HamSatir } from './banka'
import type { Hesap, Islem, Kategori } from './defter'
import { duzenliVadeleri, sonVade, taksitNo } from './duzenli'
import { tabloDokum } from './genel'
import { eslestir, taksitOnerileri } from './iceAktar'

// Uydurma örnek veri; gerçek alışveriş, tutar ya da ad değildir.
const hesaplar: Hesap[] = [
  { id: 3, ad: 'Akbank', tur: 'banka', acilis: 0, durum: 'acik', sira: 1 },
  { id: 8, ad: 'Axess', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 20, sonOdemeGunu: 30, sira: 2 },
]
const kategoriler: Kategori[] = [{ id: 1, ad: 'Diğer', tur: 'gider', ikon: 'diger', sira: 1 }, { id: 2, ad: 'Diğer gelir', tur: 'gelir', ikon: 'diger', sira: 2 }]
const satir = (tarih: string, tutar: number, no?: number, toplam?: number, p: Partial<HamSatir> = {}): HamSatir => ({
  tarih, tutar, yon: 'cikis', aciklama: no ? `ORNEK MAGAZA (0${no}/0${toplam})` : 'ORNEK MARKET',
  ref: `${tarih}:${tutar}:${no}:${Math.random()}`, taksit: no ? { no, toplam: toplam! } : undefined, ...p,
})
const oner = (satirlar: HamSatir[], mevcut: Islem[] = []) =>
  eslestir({ banka: 'genel', satirlar, atlanan: 0, kurum: 'akbank', belge: 'kart' } satisfies Dokum, 8, hesaplar, kategoriler, mevcut, 1)
const plan = (satirlar: HamSatir[], duzenliler = [] as ReturnType<typeof taksitOnerileri>, bugun = '2026-12-10') =>
  taksitOnerileri(oner(satirlar), 8, duzenliler, bugun)

describe('ekstreden taksit planı', () => {
  it('kalan taksitler: başlangıç, gün, son taksit; ad taksit yazısı olmadan', () => {
    const [d, ...baska] = plan([satir('2026-12-02', 10_000, 2, 6), satir('2026-12-05', 500)])
    expect(baska).toEqual([])
    expect(d).toMatchObject({ ad: 'ORNEK MAGAZA', tutar: 10_000, hesapId: 8, gun: 2, baslangic: '2026-11-02', taksitSayisi: 6, etiket: 'taksit', tur: 'gider' })
    expect(sonVade(d)).toBe('2027-04-02')
    expect(taksitNo(d, '2026-12-02')).toBe(2)
  })
  it('ekstredeki taksit ödenmiş, sonrakiler bekler; ekstre geç yüklense de', () => {
    const [d] = plan([satir('2026-11-07', 10_000, 5, 9)])
    const v = duzenliVadeleri([{ ...d, id: 1 }], [], '2026-11-01', '2027-01-31')
    expect(v.map((o) => [o.tarih, o.odendi])).toEqual([['2026-11-07', true], ['2026-12-07', false], ['2027-01-07', false]])
  })
  it('son taksit, iade ve süresi geçmiş alışveriş önerilmez', () => {
    expect(plan([satir('2026-12-02', 10_000, 3, 3)])).toEqual([])
    expect(plan([satir('2026-12-02', 10_000, 2, 3, { yon: 'giris' })])).toEqual([])
    expect(plan([satir('2026-03-02', 10_000, 2, 3)])).toEqual([])
  })
  it('planda varsa yeniden önerilmez; kuruş farkı ve durdurulmuş tanım dahil', () => {
    const [d] = plan([satir('2026-11-02', 10_002, 1, 6)])
    expect(plan([satir('2026-12-02', 10_000, 2, 6)], [{ ...d, id: 1 }])).toEqual([])
    expect(plan([satir('2026-12-02', 10_000, 2, 6)], [{ ...d, id: 1, durum: 'durdu' }])).toEqual([])
    expect(plan([satir('2026-12-02', 10_000, 2, 6)], [{ ...d, id: 1, hesapId: 3 }])).toHaveLength(1)
  })
  it('çok aylı dosyada aynı alışveriş tek plan; satır sırası fark etmez', () => {
    const s = [satir('2026-10-07', 10_002, 4, 9), satir('2026-11-07', 10_000, 5, 9), satir('2026-12-07', 10_000, 6, 9)]
    for (const l of [s, [...s].reverse()]) {
      expect(plan(l).map((d) => [d.baslangic, d.tutar])).toEqual([['2026-07-07', 10_000]])
    }
  })
  it('aynı gün aynı tutarda iki alışveriş iki plan', () => {
    expect(plan([satir('2026-12-02', 10_000, 1, 3), satir('2026-12-02', 10_000, 1, 3)])).toHaveLength(2)
  })
  it('banka ilk alışveriş gününü yazıyorsa taksit ayı dökümün sonundan bulunur', () => {
    const [d, ...baska] = plan([satir('2026-09-20', 10_000, 3, 6), satir('2026-12-01', 500)])
    expect(baska).toEqual([])
    // 3. taksit 20 Kasım'da çekildi.
    expect(d).toMatchObject({ gun: 20, baslangic: '2026-09-20' })
    expect(sonVade(d)).toBe('2027-02-20')
  })
})

describe('içe aktarmada taksit tekrarı', () => {
  const kayit = (p: Partial<Islem>): Islem => ({ id: 1, tarih: '2026-12-02', tutar: 10_002, tur: 'gider', hesapId: 8, olusturma: 0, ...p })
  it('plandan kaydedilen taksit kuruş ve gün farkıyla tanınır', () => {
    expect(oner([satir('2026-12-03', 10_000, 2, 6)], [kayit({})])[0].durum).toBe('benzer')
    expect(oner([satir('2026-12-03', 10_000, 2, 6)], [kayit({ tutar: 10_200 })])[0].durum).toBeUndefined()
    expect(oner([satir('2026-12-03', 10_000)], [kayit({})])[0].durum).toBeUndefined()
  })
  it('notunda taksit yazan kayıt: numara tutmalı', () => {
    expect(oner([satir('2026-12-02', 10_000, 2, 6)], [kayit({ ref: 'x', not: 'ORNEK (02/06)' })])[0].durum).toBe('benzer')
    expect(oner([satir('2026-12-02', 10_000, 2, 6)], [kayit({ ref: 'x', not: 'ORNEK (02/03)' })])[0].durum).toBeUndefined()
  })
})

it('kart ekstresi tablosundan plana uçtan uca', () => {
  const { dokum } = tabloDokum([
    ['Axess Kart Ekstresi'], ['Tarih', 'Açıklama', 'Tutar'],
    ['02.12.2026', 'ORNEK MAGAZA (02/06)', '100,00'], ['05.12.2026', 'ORNEK MARKET', '50,00'], ['07.12.2026', 'ORNEK SITE (03/03)', '70,00'],
  ], { dosyaAdi: 'axess.xlsx' })
  expect(dokum?.satirlar.map((s) => s.taksit)).toEqual([{ no: 2, toplam: 6 }, undefined, { no: 3, toplam: 3 }])
  expect(taksitOnerileri(eslestir(dokum!, 8, hesaplar, kategoriler, []), 8, [], '2026-12-10').map((d) => d.ad)).toEqual(['ORNEK MAGAZA'])
})
