import { describe, expect, it } from 'vitest'
import type { Hesap, Kategori } from './defter'
import type { Duzenli, Odeme } from './duzenli'
import { tlSade, tutarGirdisi, tutarGoster } from './para'
import { gunSonu, odemeKaydi, odemePlani } from './plan'
import { isiDuzeyleri } from './rapor'

// Uydurma örnek veri; gerçek hesap, tutar ya da ad değildir.
const banka: Hesap = { id: 1, ad: 'Banka A', tur: 'banka', acilis: 2_500_000, durum: 'acik', sira: 1 }
const kart: Hesap = { id: 2, ad: 'Kart A', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 3, sonOdemeGunu: 13, sira: 2 }
const kategoriler: Kategori[] = [{ id: 1, ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 1 }]
const kira: Duzenli = {
  id: 5, ad: 'Kira', etiket: 'diger', tur: 'gider', tutar: 800_000, hesapId: 1, kategoriId: 1, siklik: 'aylik',
  gun: 16, baslangic: '2026-11-02', durum: 'etkin', olusturma: new Date(2026, 11, 2).getTime(),
} as Duzenli
const odeme = (p: Partial<Odeme>): Odeme => ({ anahtar: 'x', tarih: '2026-12-16', ad: 'Kira', tutar: 800_000, yaklasik: false, cikis: true, odendi: false, ...p })

describe('tuş takımı girişi', () => {
  it('rakam, tek virgül ve iki kuruş hanesi', () => {
    expect(tutarGirdisi('185,505')).toBe('185,50')
    expect(tutarGirdisi('1,2,3')).toBe('1,23')
    expect(tutarGirdisi(',')).toBe('0,')
    expect(tutarGirdisi('007')).toBe('7')
    expect(tutarGirdisi('0')).toBe('0')
    expect(tutarGirdisi('1.250,50 TL')).toBe('1250,50')
    expect(tutarGirdisi('123456789')).toBe('1234567')
  })
  it('gösterimde binlik nokta, yazılan virgül korunur', () => {
    expect(tutarGoster('')).toBe('0')
    expect(tutarGoster('1250')).toBe('1.250')
    expect(tutarGoster('1234567,5')).toBe('1.234.567,5')
    expect(tutarGoster('12,')).toBe('12,')
  })
  it('sade tutar yalnız sıfır kuruşu atar', () => {
    expect(tlSade(125_000)).toBe('1.250')
    expect(tlSade(125_050)).toBe('1.250,50')
    expect(tlSade(-40_000)).toBe('−400')
  })
})

describe('gunSonu', () => {
  const plan = odemePlani({ hesaplar: [banka, kart], islemler: [], duzenliler: [kira], kategoriler, maasGunu: 11 }, new Date(2026, 11, 12))
  it('ödeme gününden önce değişmez, ödeme günü düşer', () => {
    expect(gunSonu(plan, '2026-12-15')).toBe(2_500_000)
    expect(gunSonu(plan, '2026-12-16')).toBe(1_700_000)
  })
  it('ufkun sonunda özetteki kalanla aynı', () => {
    expect(gunSonu(plan, plan.son)).toBe(plan.ozet.kalan)
  })
})

describe('odemeKaydi', () => {
  it('düzenli ödeme vadeye bağlanır; erken ödeme bugüne yazılır', () => {
    const k = odemeKaydi(odeme({ duzenli: kira }), '2026-12-11', 1, 7)
    expect(k).toMatchObject({ tarih: '2026-12-11', tutar: 800_000, tur: 'gider', hesapId: 1, kategoriId: 1, duzenliId: 5, vade: '2026-12-16', olusturma: 7 })
  })
  it('geciken düzenli ödeme vade gününe yazılır', () => {
    expect(odemeKaydi(odeme({ duzenli: kira }), '2026-12-19', 1, 0)?.tarih).toBe('2026-12-16')
  })
  it('kaydedince plan ödemeyi ikinci kez saymaz', () => {
    const k = odemeKaydi(odeme({ duzenli: kira }), '2026-12-12', 1, 0)!
    const p = odemePlani({ hesaplar: [banka, kart], islemler: [{ ...k, id: 1 }], duzenliler: [kira], kategoriler, maasGunu: 11 }, new Date(2026, 11, 12))
    expect(p.ozet.likit).toBe(1_700_000)
    expect(gunSonu(p, '2026-12-31')).toBe(1_700_000)
  })
  it('kart ödemesi bugünün transferidir', () => {
    const k = odemeKaydi(odeme({ kart, ad: 'Kart A son ödeme', tutar: 125_000, tarih: '2026-12-13' }), '2026-12-11', 1, 0)
    expect(k).toMatchObject({ tarih: '2026-12-11', tur: 'transfer', hesapId: 1, hedefHesapId: 2, tutar: 125_000 })
    expect(k?.kategoriId).toBeUndefined()
  })
  it('yaklaşık, ödenmiş ya da ödeyeni bilinmeyen ödemede kayıt üretmez', () => {
    expect(odemeKaydi(odeme({ duzenli: kira, yaklasik: true }), '2026-12-11', 1, 0)).toBeNull()
    expect(odemeKaydi(odeme({ duzenli: kira, odendi: true }), '2026-12-11', 1, 0)).toBeNull()
    expect(odemeKaydi(odeme({ kart }), '2026-12-11', undefined, 0)).toBeNull()
  })
})

describe('isiDuzeyleri', () => {
  it('tek büyük gün diğerlerini silikleştirmez', () => {
    const m = isiDuzeyleri(new Map([['1', 100], ['2', 200], ['3', 300], ['4', 800_000], ['5', 0]]))
    expect([...m.values()]).toEqual([1, 2, 3, 4])
    expect(m.has('5')).toBe(false)
  })
  it('aynı tutar aynı düzeyi alır', () => {
    const m = isiDuzeyleri(new Map([['1', 50], ['2', 50], ['3', 90], ['4', 100]]))
    expect(m.get('1')).toBe(m.get('2'))
  })
})
