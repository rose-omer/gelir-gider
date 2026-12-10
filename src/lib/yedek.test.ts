import { describe, expect, it } from 'vitest'
import { BICIM, coz, dosyaAdi, sayilar, sifrele, TEKRAR, YEDEK_SURUM, yedekYasi, zarfOku, type Tablolar } from './yedek'

// Uydurma örnek veri.
const ORNEK: Tablolar = {
  hesaplar: [{ id: 1, ad: 'Örnek banka', tur: 'banka', acilis: 1000, durum: 'acik', sira: 1 }],
  islemler: [
    { id: 1, tarih: '2026-01-05', tutar: 250, tur: 'gider', hesapId: 1, kategoriId: 1, olusturma: 0 },
    { id: 2, tarih: '2026-01-06', tutar: 900, tur: 'gelir', hesapId: 1, olusturma: 0 },
  ],
  kategoriler: [{ id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 }],
  ayarlar: [{ anahtar: 'maasGunu', deger: 7 }],
  varliklar: [{ id: 1, tur: 'ceyrek', adet: 2 }],
  duzenliler: [{
    id: 1, ad: 'Örnek fatura', etiket: 'fatura', tur: 'gider', tutar: 500, yaklasik: true, hesapId: 1,
    siklik: 'aylik', gun: 7, baslangic: '2026-01-01', durum: 'etkin', olusturma: 0,
  }],
}
const PAROLA = 'örnek-parola-çğ'
const T = 210_000

describe('şifreli yedek', () => {
  it('varsayılan tekrar en az 210 bin', () => {
    expect(TEKRAR).toBeGreaterThanOrEqual(210_000)
  })

  it('şifreler ve aynı parolayla geri açar', async () => {
    const metin = await sifrele(ORNEK, PAROLA, new Date('2026-01-07T10:00:00Z'), T)
    const z = zarfOku(metin)
    expect(z.bicim).toBe(BICIM)
    expect(z.surum).toBe(YEDEK_SURUM)
    expect(z.kdf.tekrar).toBe(T)
    expect(metin).not.toContain('Örnek banka')
    expect(metin).not.toContain('Market')
    const { olusturma, tablolar } = await coz(metin, PAROLA)
    expect(olusturma).toBe('2026-01-07T10:00:00.000Z')
    expect(tablolar).toEqual(ORNEK)
    expect(sayilar(tablolar)).toEqual({ hesap: 1, islem: 2, kategori: 1, altin: 1, duzenli: 1 })
  })

  it('her yedekte tuz ve iv farklı', async () => {
    const a = zarfOku(await sifrele(ORNEK, PAROLA, undefined, T))
    const b = zarfOku(await sifrele(ORNEK, PAROLA, undefined, T))
    expect(a.kdf.tuz).not.toBe(b.kdf.tuz)
    expect(a.sifre.iv).not.toBe(b.sifre.iv)
  })

  it('yanlış parola reddedilir', async () => {
    const metin = await sifrele(ORNEK, PAROLA, undefined, T)
    await expect(coz(metin, 'yanlis')).rejects.toMatchObject({ kod: 'parola' })
  })

  it('boş parolayla yedek alınmaz', async () => {
    await expect(sifrele(ORNEK, '', undefined, T)).rejects.toMatchObject({ kod: 'parola' })
  })

  it('değiştirilmiş şifreli veri reddedilir', async () => {
    const z = JSON.parse(await sifrele(ORNEK, PAROLA, undefined, T))
    const bayt = Uint8Array.from(atob(z.veri), (c) => c.charCodeAt(0))
    bayt[5] ^= 1
    z.veri = btoa(String.fromCharCode(...bayt))
    await expect(coz(JSON.stringify(z), PAROLA)).rejects.toMatchObject({ kod: 'parola' })
  })

  it('değiştirilmiş başlık (tarih) reddedilir', async () => {
    const z = JSON.parse(await sifrele(ORNEK, PAROLA, undefined, T))
    z.olusturma = '2020-01-01T00:00:00.000Z'
    await expect(coz(JSON.stringify(z), PAROLA)).rejects.toMatchObject({ kod: 'parola' })
  })

  it('bozuk ya da yabancı dosya reddedilir', async () => {
    for (const m of ['', 'merhaba', '{}', '[]', 'null', JSON.stringify({ bicim: 'baska', surum: 1 })]) {
      await expect(coz(m, PAROLA)).rejects.toMatchObject({ kod: 'bicim' })
    }
    const z = JSON.parse(await sifrele(ORNEK, PAROLA, undefined, T))
    await expect(coz(JSON.stringify({ ...z, kdf: { ...z.kdf, tekrar: 1000 } }), PAROLA)).rejects.toMatchObject({ kod: 'bicim' })
    await expect(coz(JSON.stringify({ ...z, veri: '***' }), PAROLA)).rejects.toMatchObject({ kod: 'bicim' })
  })

  it('daha yeni sürüm yedeği açılmaz, eski/geçersiz sürüm bozuk sayılır', async () => {
    const z = JSON.parse(await sifrele(ORNEK, PAROLA, undefined, T))
    await expect(coz(JSON.stringify({ ...z, surum: YEDEK_SURUM + 1 }), PAROLA)).rejects.toMatchObject({ kod: 'surum' })
    await expect(coz(JSON.stringify({ ...z, surum: 0 }), PAROLA)).rejects.toMatchObject({ kod: 'bicim' })
  })

  it('altın tablosu olmayan eski içerik boş liste ile açılır', async () => {
    const { varliklar: _, ...eski } = ORNEK
    const metin = await sifrele(eski as Tablolar, PAROLA, undefined, T)
    expect((await coz(metin, PAROLA)).tablolar.varliklar).toEqual([])
  })

  it('düzenli ödeme tablosu taşınır; olmayan eski içerik boş liste ile açılır', async () => {
    expect((await coz(await sifrele(ORNEK, PAROLA, undefined, T), PAROLA)).tablolar.duzenliler).toEqual(ORNEK.duzenliler)
    const { duzenliler: _, ...eski } = ORNEK
    const metin = await sifrele(eski as Tablolar, PAROLA, undefined, T)
    expect((await coz(metin, PAROLA)).tablolar.duzenliler).toEqual([])
  })

  it('içinde bozuk kayıt olan yedek yazılmaz', async () => {
    const bozuk = { ...ORNEK, islemler: [{ id: 1, tarih: 'dün', tutar: 5, tur: 'gider', hesapId: 1 }] } as unknown as Tablolar
    const metin = await sifrele(bozuk, PAROLA, undefined, T)
    await expect(coz(metin, PAROLA)).rejects.toMatchObject({ kod: 'icerik' })
  })
})

describe('yardımcılar', () => {
  it('dosya adı tarih taşır', () => {
    expect(dosyaAdi(new Date(2026, 0, 3))).toBe('gelir-gider-yedek-2026-01-03.ggy')
  })

  it('yedek yaşı gün olarak', () => {
    const simdi = new Date(2026, 0, 31).getTime()
    expect(yedekYasi(undefined, simdi)).toBeNull()
    expect(yedekYasi(new Date(2026, 0, 1).getTime(), simdi)).toBe(30)
  })
})
