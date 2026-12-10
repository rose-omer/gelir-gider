import { describe, expect, it } from 'vitest'
import {
  adNormal, aramaTerimi, eslestir, fiyatCoz, fiyatIsle, isaretle, kalanGun, listeOku, listeOzeti, urunleriAyikla, varlikCoz, type Kalem,
} from './alisveris'

// Uydurma örnek veri: ürün adları ve fiyatlar gerçek değil.

const kart = (ad: string, yol: string, fiyat: string) => `
<div class="item product-cart-wrap mb-30">
  <div class="product-img-action-wrap"><a href="${yol}"><img class="default-img" src="x.jpg" alt="${ad}"></a></div>
  <div class="product-content-wrap"><div class="product-rate-cover">${fiyat}</div>
  <div class="product-card-bottom"><a href="/gsm-account">Giriş</a></div></div>
</div>`

const SAYFA = `<html><body>
${kart('ORNEK TAVUK BONF&#x130;LE KG', '/ornek-tavuk-bonfile-kg-p-11', '<span>199.90 ₺</span>')}
${kart('ORNEK YO&#x11E;URT 1 KG', '/ornek-yogurt-1-kg-p-12', '<del>120.00 ₺</del> <span>99.50 ₺</span>')}
${kart('BOZUK KART', '/bozuk-p-13', '<span>fiyat yok</span>')}
<footer>Ücretsiz teslimat 800,00₺</footer>
</body></html>`

const kalem = (o: Partial<Kalem> = {}): Kalem => ({ id: 'a', ad: 'Tavuk', miktar: 1, siklik: 7, ...o })

describe('fiyat okuma', () => {
  it('fiyat biçimlerini kuruşa çevirir', () => {
    expect(fiyatCoz('44.90')).toBe(4490)
    expect(fiyatCoz('44,9')).toBe(4490)
    expect(fiyatCoz('1.234,56')).toBe(123456)
    expect(fiyatCoz('800')).toBe(80000)
    expect(fiyatCoz('abc')).toBeNull()
    expect(fiyatCoz('0')).toBeNull()
  })

  it('HTML karakter kodlarını çözer', () => {
    expect(varlikCoz('PR&#x130;NÇ &amp; S&#252;T')).toBe('PRİNÇ & SüT')
  })

  it('kartları ayıklar; indirimli kartta düşük fiyatı, sayfa sonundaki tutarı almaz', () => {
    expect(urunleriAyikla(SAYFA)).toEqual([
      { ad: 'ORNEK TAVUK BONFİLE KG', fiyat: 19990, yol: '/ornek-tavuk-bonfile-kg-p-11' },
      { ad: 'ORNEK YOĞURT 1 KG', fiyat: 9950, yol: '/ornek-yogurt-1-kg-p-12' },
    ])
  })

  it('önce yol, sonra Türkçe harften bağımsız adla eşleştirir', () => {
    const urunler = urunleriAyikla(SAYFA)
    expect(eslestir(urunler, { yol: '/ornek-yogurt-1-kg-p-12', urun: 'başka' })?.fiyat).toBe(9950)
    expect(eslestir(urunler, { urun: 'Ornek Tavuk Bonfile KG.' })?.fiyat).toBe(19990)
    expect(eslestir(urunler, { yol: '/yok-p-1', urun: 'yok' })).toBeUndefined()
    expect(adNormal('şiş köfte ı')).toBe('SIS KOFTE I')
  })

  it('arama terimi sayı ve birimleri atar, en çok üç kelime alır', () => {
    expect(aramaTerimi('ORNEK PILIC FUME 150 GR')).toBe('ORNEK PILIC FUME')
    expect(aramaTerimi('ÖRNEK YUMURTA KAPAKLI 10LU')).toBe('ÖRNEK YUMURTA KAPAKLI')
    expect(aramaTerimi('ELMA ORNEK KG')).toBe('ELMA ORNEK')
    expect(aramaTerimi('S.ORNEK TON 2*135 GR')).toBe('S ORNEK TON')
  })

  it('yenilemede fiyat değiştiyse eski fiyatı tutar, bulunamazsa işaretler', () => {
    const u = { ad: 'ORNEK', fiyat: 5000, yol: '/ornek-p-1' }
    expect(fiyatIsle(kalem({ fiyat: 4500 }), u, 7)).toMatchObject({ fiyat: 5000, oncekiFiyat: 4500, fiyatZamani: 7, urun: 'ORNEK' })
    expect(fiyatIsle(kalem({ fiyat: 5000, oncekiFiyat: 4000 }), u, 8).oncekiFiyat).toBeUndefined()
    expect(fiyatIsle(kalem({ fiyat: 4500 }), undefined, 9)).toMatchObject({ fiyat: 4500, bulunamadi: true })
  })
})

describe('liste', () => {
  it('bozuk kalemleri ve tekrar eden kimliği atlar', () => {
    const liste = listeOku([
      kalem(),
      kalem({ ad: 'Tekrar' }),
      { id: 'b', ad: 'Sıklık yok', miktar: 1 },
      { id: 'c', ad: 'Eksi miktar', miktar: -1, siklik: 7 },
      { id: 'd', ad: 'Yumurta', miktar: 1, siklik: 14, fiyat: 12.5, sonAlim: '2026-13', yol: 'javascript:x' },
      null,
    ])
    expect(liste.map((k) => k.ad)).toEqual(['Tavuk', 'Yumurta'])
    expect(liste[1]).toMatchObject({ fiyat: undefined, sonAlim: undefined, yol: undefined })
    expect(listeOku('bozuk')).toEqual([])
  })

  it('sıra: haftalık kalem 5. günden sonra gelir; bugün alınan listede kalır', () => {
    const bugun = '2026-12-12'
    expect(kalanGun(kalem(), bugun)).toBe(0)
    expect(kalanGun(kalem({ sonAlim: '2026-12-08' }), bugun)).toBe(1)
    expect(kalanGun(kalem({ sonAlim: '2026-12-07' }), bugun)).toBe(0)
    expect(kalanGun(kalem({ sonAlim: '2026-12-05', siklik: 30 }), bugun)).toBe(21)
    expect(kalanGun(kalem({ sonAlim: bugun }), bugun)).toBe(0)
  })

  it('işaret geri alınınca önceki alım günü döner', () => {
    const bugun = '2026-12-12'
    const k = kalem({ sonAlim: '2026-12-05' })
    const alinan = isaretle(k, bugun)
    expect(alinan).toMatchObject({ sonAlim: bugun, oncekiAlim: '2026-12-05' })
    expect(isaretle(alinan, bugun)).toMatchObject({ sonAlim: '2026-12-05', oncekiAlim: undefined })
  })

  it('özet: bu alışveriş, alınan, aylık ortalama ve fiyatsız kalem', () => {
    const bugun = '2026-12-12'
    const o = listeOzeti([
      kalem({ id: '1', fiyat: 10000, miktar: 1.5 }),
      kalem({ id: '2', fiyat: 6000, siklik: 14, sonAlim: bugun }),
      kalem({ id: '3', fiyat: 30000, siklik: 30, sonAlim: '2026-12-01' }),
      kalem({ id: '4', ad: 'Fiyatsız', siklik: 30, sonAlim: '2026-11-20' }),
    ], bugun)
    expect(o.sirada.map((k) => k.id)).toEqual(['1', '2'])
    expect(o.sonra.map((k) => k.id)).toEqual(['4', '3'])
    expect(o.alisveris).toBe(21000)
    expect(o.alinan).toBe(6000)
    expect(o.aylik).toBe(Math.round(15000 * 52 / 12 + 6000 * 26 / 12 + 30000))
    expect(o.fiyatsiz).toBe(1)
  })
})
