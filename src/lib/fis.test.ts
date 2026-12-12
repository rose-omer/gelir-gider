import { describe, expect, it } from 'vitest'
import { fisCoz, fisSatirlari, type FisParcasi } from './fis'

// Bütün tutarlar uydurma.
const BUGUN = '2027-01-20'

/** Verilen açıyla döndürülmüş dikdörtgen parça. */
function parca(m: string, x: number, y: number, derece = 0): FisParcasi {
  const a = (derece * Math.PI) / 180
  const nokta = (px: number, py: number) => [px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a)]
  const en = m.length * 12
  return { m, k: [...nokta(x, y), ...nokta(x + en, y), ...nokta(x + en, y + 20), ...nokta(x, y + 20)] }
}

describe('fiş satırları', () => {
  it('eğik fişte etiketle tutar aynı satıra gelir', () => {
    const parcalar = [
      parca('*12,50', 500, 130, 4), parca('TOPLAM', 0, 128, 4),
      parca('TOPKDV', 0, 100, 4), parca('*0,40', 500, 101, 4),
    ]
    expect(fisSatirlari(parcalar)).toEqual(['TOPKDV *0,40', 'TOPLAM *12,50'])
  })
})

describe('fiş çözme', () => {
  it('e-arşiv fişi: ödenecek tutar, market ve tarih', () => {
    const s = [
      'E-Arsiv Fatura', 'BIM BIRLESIK MAGAZALAR A.S.', '14.01.2027 18:05', 'MAKARNA 500G %1 *20.00',
      'TOPLAM KDV *1.10', 'Odenecek KDV Dahil Tutar *111.00', 'Banka Kredi Karti (1) *111.00',
    ]
    expect(fisCoz(s, BUGUN)).toEqual({ tutar: 11100, market: 'BİM', tarih: '2027-01-14' })
  })

  it('yazar kasa fişi: TOPLAM satırı, KDV ve ara toplam değil', () => {
    const s = ['ORNEK BAKKAL', 'TARİH : 05.01.2027', 'ARA TOPLAM *1.250,00', 'TOPKDV *12,00', 'TOPLAM *1.200,50', 'NAKİT *1.200,50']
    expect(fisCoz(s, BUGUN)).toEqual({ tutar: 120050, market: 'ORNEK BAKKAL', tarih: '2027-01-05' })
  })

  it('indirimle sıfırlanan fiş: indirim tutarı yazılır ve uyarılır', () => {
    const s = ['YUNUS MARKET İŞL. TİC. A.Ş', 'ARA TOPLAM *400,50', 'Y. İNDİRİMİ *400,49-G', 'TOPKDV *0,00', 'TOPLAM *0,01']
    const sonuc = fisCoz(s, BUGUN)
    expect(sonuc.tutar).toBe(40049)
    expect(sonuc.market).toBe('Yunus Market')
    expect(sonuc.uyari).toContain('400,49')
  })

  it('tutar alt satıra düşmüşse oradan alınır', () => {
    expect(fisCoz(['MIGROS', 'TOPLAM', '*87, 25'], BUGUN).tutar).toBe(8725)
  })

  it('toplam yoksa ara toplam uyarıyla gelir', () => {
    const sonuc = fisCoz(['A101', 'ARA TOPLAM *45,00'], BUGUN)
    expect(sonuc.tutar).toBe(4500)
    expect(sonuc.uyari).toBeDefined()
  })

  it('tutar yoksa boş döner; gelecek ve geçersiz tarih alınmaz', () => {
    const sonuc = fisCoz(['ŞOK MARKETLER', '31.02.2027', '05.03.2027'], BUGUN)
    expect(sonuc.tutar).toBeUndefined()
    expect(sonuc.tarih).toBeUndefined()
    expect(sonuc.market).toBe('ŞOK')
  })
})
