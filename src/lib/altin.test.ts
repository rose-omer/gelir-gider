import { describe, expect, it } from 'vitest'
import { adetCoz, altinToplam, fiyatBirlestir, fiyatCoz, fiyatlarOku, fiyatTarihi, kaynakSayisi, type Fiyatlar } from './altin'

// Uydurma örnek yanıt (kaynağın biçiminde; değerler gerçek değil).
const ORNEK = {
  Update_Date: '2026-01-02 10:30:05',
  USD: { Alış: '30,0000', Satış: '30,1000', Tür: 'Döviz' },
  'gram-altin': { Alış: '3.000,00', Satış: '3.010,50', Tür: 'Altın' },
  'ceyrek-altin': { Alış: '4.900,00', Satış: '5.000,00', Tür: 'Altın' },
  'yarim-altin': { Alış: '9.800,00', Satış: '10.000,00', Tür: 'Altın' },
  'tam-altin': { Alış: '19.600,00', Satış: '20.000,00', Tür: 'Altın' },
}

describe('kaynak sayısı', () => {
  it('Türkçe biçimi kuruşa çevirir', () => {
    expect(kaynakSayisi('6.212,54')).toBe(621254)
    expect(kaynakSayisi('41.897,00')).toBe(4189700)
    expect(kaynakSayisi('950,5')).toBe(95050)
    expect(kaynakSayisi('1234')).toBe(123400)
  })

  it('sayı olmayanı ve makul aralık dışını reddeder', () => {
    for (const k of ['', 'abc', '<b>1</b>', '$3.784,80', '-5,00', '1,2,3', '0,50', '99.999.999,00', null, 12, {}]) {
      expect(kaynakSayisi(k)).toBeNull()
    }
  })
})

describe('fiyat ayrıştırma', () => {
  it('dört türün satış fiyatını tarihle alır', () => {
    const f = fiyatCoz(ORNEK)
    expect(f.gram).toEqual({ kurus: 301050, tarih: '2026-01-02 10:30', kaynak: 'truncgil' })
    expect(f.ceyrek?.kurus).toBe(500000)
    expect(f.yarim?.kurus).toBe(1000000)
    expect(f.tam?.kurus).toBe(2000000)
  })

  it('bozuk alanı atlar, diğerlerini alır', () => {
    const f = fiyatCoz({ ...ORNEK, 'yarim-altin': { Satış: '<img src=x>' }, 'tam-altin': 'yok' })
    expect(f.yarim).toBeUndefined()
    expect(f.tam).toBeUndefined()
    expect(f.gram?.kurus).toBe(301050)
  })

  it('tarihsiz ya da JSON olmayan yanıt boş döner', () => {
    expect(fiyatCoz({ ...ORNEK, Update_Date: 'dün' })).toEqual({})
    expect(fiyatCoz(null)).toEqual({})
    expect(fiyatCoz('metin')).toEqual({})
    expect(fiyatCoz([1, 2])).toEqual({})
  })

  it('saklanan kaydı doğrular', () => {
    const iyi: Fiyatlar = { gram: { kurus: 300000, tarih: '2026-01-02 10:30', kaynak: 'elle' } }
    expect(fiyatlarOku(iyi)).toEqual(iyi)
    expect(fiyatlarOku({ gram: { kurus: 1.5, tarih: 'x', kaynak: 'elle' } })).toEqual({})
    expect(fiyatlarOku({ gram: { kurus: 300000, tarih: 'x', kaynak: 'baska' } })).toEqual({})
    expect(fiyatlarOku(5)).toEqual({})
  })

  it('yeni fiyat gelen türü günceller, gelmeyeni korur', () => {
    const eski: Fiyatlar = {
      gram: { kurus: 1000, tarih: '2026-01-01 09:00', kaynak: 'elle' },
      tam: { kurus: 5000, tarih: '2026-01-01 09:00', kaynak: 'elle' },
    }
    const b = fiyatBirlestir(eski, { gram: { kurus: 2000, tarih: '2026-01-02 09:00', kaynak: 'truncgil' } })
    expect(b.gram?.kurus).toBe(2000)
    expect(b.tam?.kurus).toBe(5000)
  })
})

describe('adet', () => {
  it('gramda ondalık, diğerlerinde tam sayı', () => {
    expect(adetCoz('2,5', true)).toBe(2.5)
    expect(adetCoz('2.25', true)).toBe(2.25)
    expect(adetCoz('2,5', false)).toBeNull()
    expect(adetCoz('3', false)).toBe(3)
    expect(adetCoz('', false)).toBe(0)
    expect(adetCoz('-1', true)).toBeNull()
    expect(adetCoz('1e3', true)).toBeNull()
  })
})

describe('toplam', () => {
  const fiyatlar = fiyatCoz(ORNEK)

  it('tür başına değer ve toplam', () => {
    const t = altinToplam([{ tur: 'gram', adet: 2.5 }, { tur: 'ceyrek', adet: 3 }], fiyatlar)
    expect(t.satirlar.find((s) => s.tur === 'gram')?.deger).toBe(752625)
    expect(t.satirlar.find((s) => s.tur === 'ceyrek')?.deger).toBe(1500000)
    expect(t.toplam).toBe(2252625)
    expect(t.eksik).toBe(0)
    expect(t.varMi).toBe(true)
  })

  it('fiyatı olmayan tür toplama girmez, eksik sayılır', () => {
    const t = altinToplam([{ tur: 'tam', adet: 1 }, { tur: 'ceyrek', adet: 1 }], { ceyrek: fiyatlar.ceyrek })
    expect(t.toplam).toBe(500000)
    expect(t.eksik).toBe(1)
  })

  it('varlık yoksa sıfır', () => {
    const t = altinToplam([], fiyatlar)
    expect(t.toplam).toBe(0)
    expect(t.varMi).toBe(false)
    expect(t.satirlar).toHaveLength(4)
  })
})

it('fiyat tarihini kısa yazar', () => {
  expect(fiyatTarihi('2026-12-08 14:15')).toBe('8 Ara 14:15')
  expect(fiyatTarihi('2026-01-03')).toBe('3 Oca')
})
