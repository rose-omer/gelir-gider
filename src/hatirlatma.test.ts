import { beforeEach, describe, expect, it, vi } from 'vitest'

const { kontrol, istek } = vi.hoisted(() => ({
  kontrol: vi.fn(async () => ({ display: 'prompt' })),
  istek: vi.fn(async () => ({ display: 'granted' })),
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
// Capacitor eklentisi bir Proxy'dir: bilinmeyen her alan (then dahil) yerel çağrıya döner.
// Promise sonucu olarak dönerse `then` çağrılır ve "not implemented" hatası verir.
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: new Proxy({ checkPermissions: kontrol, requestPermissions: istek } as Record<string, unknown>, {
    get: (h, ad: string) => ad === 'then'
      ? () => { throw new Error('"LocalNotifications.then()" is not implemented on android') }
      : h[ad],
  }),
}))

import { ilkIzin, yakinOdemeler } from './hatirlatma'
import type { Hesap, Islem } from './lib/defter'
import { hatirlatmaPlani } from './lib/duzenli'
import { tlYaz } from './lib/para'

const depo = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => depo.get(k) ?? null,
  setItem: (k: string, v: string) => void depo.set(k, String(v)),
})

describe('açılışta bildirim izni', () => {
  beforeEach(() => {
    depo.clear()
    istek.mockClear()
    kontrol.mockResolvedValue({ display: 'prompt' })
  })

  it('düzenli ödeme yoksa sormaz', async () => {
    await ilkIzin(0)
    expect(istek).not.toHaveBeenCalled()
  })

  it('düzenli ödeme varsa ve hiç sorulmadıysa bir kez sorar', async () => {
    await ilkIzin(13)
    await ilkIzin(13)
    expect(istek).toHaveBeenCalledTimes(1)
  })

  it('sorma hata verirse sonraki açılışta yeniden sorar', async () => {
    istek.mockRejectedValueOnce(new Error('yerel hata'))
    await expect(ilkIzin(13)).rejects.toThrow('yerel hata')
    await ilkIzin(13)
    expect(istek).toHaveBeenCalledTimes(2)
  })

  it('pencere açıkken bayrak yazılmaz; aynı anda ikinci kez sormaz', async () => {
    let bitir: (d: { display: string }) => void = () => undefined
    istek.mockReturnValueOnce(new Promise((r) => { bitir = r }))
    const ilk = ilkIzin(13)
    await new Promise((r) => setTimeout(r, 0))
    // Uygulama bu anda kapanırsa bayrak yok: sonraki açılışta yeniden sorulur.
    expect(depo.has('bildirimIzniSoruldu')).toBe(false)
    await ilkIzin(13)
    expect(istek).toHaveBeenCalledTimes(1)
    bitir({ display: 'granted' })
    await ilk
    expect(depo.has('bildirimIzniSoruldu')).toBe(true)
  })

  it('izin zaten verildiyse sormaz', async () => {
    kontrol.mockResolvedValue({ display: 'granted' })
    await ilkIzin(13)
    expect(istek).not.toHaveBeenCalled()
  })
})

// Uydurma örnek veri; gerçek hesap, tutar ya da ad değildir.
describe('kart hatırlatması ekstre tutarıyla', () => {
  const A: Hesap = { id: 1, ad: 'Banka A', tur: 'banka', acilis: 1_000_000, durum: 'acik', sira: 1 }
  const Z: Hesap = { id: 7, ad: 'Kart Z', tur: 'kredi', acilis: -80_000, durum: 'acik', kesimGunu: 3, sonOdemeGunu: 13, sira: 7 }
  const P: Hesap = { id: 6, ad: 'Kart P', tur: 'kredi', acilis: -300_000, durum: 'acik', kesimGunu: 16, sonOdemeGunu: 26, sira: 6 }
  // Z'de kesimden (3 Ara) sonra 20.000 harcama: güncel borç 100.000, 13 Ara ekstresi 80.000.
  const islemler: Islem[] = [{ id: 1, tarih: '2026-12-06', tutar: 20_000, tur: 'gider', hesapId: 7, olusturma: 0 }]
  const veri = (hesaplar: Hesap[], i = islemler) => ({ hesaplar, islemler: i, duzenliler: [], kategoriler: [], maasGunu: 11 })
  const simdi = new Date(2026, 11, 9, 10)
  const kart = (liste: ReturnType<typeof yakinOdemeler>, anahtar: string) => liste.find((o) => o.anahtar === anahtar)

  it('kesilmiş ekstre: güncel borç değil, kesime kadarki borç', () => {
    const liste = yakinOdemeler(veri([A, Z, P]), simdi, 60)
    expect(kart(liste, 'k7/2026-12-13')).toMatchObject({ tutar: 80_000, yaklasik: false, odendi: false })
    const h = hatirlatmaPlani(liste, simdi).find((x) => x.baslik.includes('Kart Z'))!
    expect(h.govde).toContain(`${tlYaz(80_000)} TL`)
    expect(h.govde).not.toContain(tlYaz(100_000))
  })

  it('kesilmemiş ekstre: tahmin (≈) olarak yazılır', () => {
    const liste = yakinOdemeler(veri([A, Z, P]), simdi, 60)
    expect(kart(liste, 'k6/2026-12-26')).toMatchObject({ tutar: 300_000, yaklasik: true })
    expect(hatirlatmaPlani(liste, simdi).find((x) => x.baslik.includes('Kart P'))!.govde).toContain(`≈ ${tlYaz(300_000)} TL`)
  })

  it('borcun hepsi kesimden sonraysa bu vadede hatırlatma yok', () => {
    const liste = yakinOdemeler(veri([A, { ...Z, acilis: 0 }]), simdi, 60)
    expect(kart(liste, 'k7/2026-12-13')).toMatchObject({ tutar: 0, odendi: true })
    expect(hatirlatmaPlani(liste, simdi).some((x) => x.baslik.includes('Kart Z') && x.govde.startsWith('12.12'))).toBe(false)
  })

  it('ikinci maaştan sonraki vade de tutarla: kesimden sonraki harcama (≈)', () => {
    const liste = yakinOdemeler(veri([A, Z]), simdi, 60)
    expect(kart(liste, 'k7/2027-01-13')).toMatchObject({ tutar: 20_000, yaklasik: true, odendi: false })
    const h = hatirlatmaPlani(liste, simdi).filter((x) => x.baslik.includes('Kart Z'))
    expect(h.map((x) => x.govde)).toEqual([`13.12 ödemesi · ${tlYaz(80_000)} TL`, `13.01 ödemesi · ≈ ${tlYaz(20_000)} TL`])
  })

  it('kesilmemiş ekstre şimdilik boşsa tutarsız hatırlatılır', () => {
    const liste = yakinOdemeler(veri([A, P]), simdi, 60)
    expect(kart(liste, 'k6/2027-01-26')).toMatchObject({ tutar: 0, odendi: false })
    const h = hatirlatmaPlani(liste, simdi).filter((x) => x.baslik.includes('Kart P'))
    expect(h.map((x) => x.govde)).toEqual([`26.12 ödemesi · ≈ ${tlYaz(300_000)} TL`, '26.01 ödemesi'])
  })
})
