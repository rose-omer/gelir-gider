import { describe, expect, it } from 'vitest'
import type { Hesap, Islem, Kategori } from './defter'
import type { Duzenli } from './duzenli'
import { anaHesap, kesimTarihi, odemeHesabi, odemePlani, type PlanGirdi } from './plan'

// Uydurma örnek veri; gerçek hesap, tutar ya da ad değildir.
const A: Hesap = { id: 1, ad: 'Banka A', tur: 'banka', acilis: -1_000_000, durum: 'acik', sira: 1 }
const B: Hesap = { id: 2, ad: 'Banka B', tur: 'banka', acilis: 10_000, durum: 'acik', sira: 2 }
const N: Hesap = { id: 4, ad: 'Nakit', tur: 'nakit', acilis: 50_000, durum: 'acik', sira: 4 }
const Y: Hesap = { id: 5, ad: 'Yemek', tur: 'yemek', acilis: 20_000, durum: 'acik', sira: 5 }
const P: Hesap = { id: 6, ad: 'Kart P', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 16, sonOdemeGunu: 26, sira: 6 }
const Z: Hesap = { id: 7, ad: 'Kart Z', tur: 'kredi', acilis: -80_000, durum: 'acik', kesimGunu: 3, sonOdemeGunu: 13, sira: 7 }
const X: Hesap = { id: 8, ad: 'Kart X', tur: 'kredi', acilis: 0, durum: 'acik', kesimGunu: 26, sonOdemeGunu: 5, sira: 8, odemeHesabiId: 2 }
const E: Hesap = { id: 9, ad: 'Eski', tur: 'banka', acilis: 9_999_999, durum: 'pasif', sira: 9 }
const T: Hesap = { id: 10, ad: 'Taksit T', tur: 'borc', acilis: -60_000, durum: 'kapanacak', sonOdemeGunu: 3, sira: 10 }
const hesaplar = [A, B, N, Y, P, Z, X, E]
// Borcu açılıştan gelen kartlar: son geçen ekstreleri ödenmemiş.
const PB: Hesap = { ...P, acilis: -300_000 }
const XB: Hesap = { ...X, acilis: -150_000 }
const borclu = [A, B, N, Y, PB, Z, XB, E]

const kategoriler: Kategori[] = [
  { id: 1, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
  { id: 2, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
]
const islem = (p: Partial<Islem>): Islem => ({ id: 100, tarih: '2026-12-02', tutar: 10_000, tur: 'gider', hesapId: 1, olusturma: 0, ...p })
// Maaş 11 Kas'ta geldi (A = 1.000.000), Z'de kesimden sonra (6 Ara) 20.000 harcama.
const temel: Islem[] = [
  islem({ id: 1, tarih: '2026-11-11', tutar: 2_000_000, tur: 'gelir', hesapId: 1, kategoriId: 1 }),
  islem({ id: 2, tarih: '2026-12-06', tutar: 20_000, hesapId: 7, kategoriId: 2 }),
]
// P ve X borcu son geçen kesimden sonraki harcama: geciken yok.
const islemler: Islem[] = [
  ...temel,
  islem({ id: 21, tarih: '2026-11-21', tutar: 300_000, hesapId: 6 }),
  islem({ id: 22, tarih: '2026-11-28', tutar: 150_000, hesapId: 8 }),
]
const d = (p: Partial<Duzenli>): Duzenli => ({
  id: 1, ad: 'Örnek', etiket: 'diger', tur: 'gider', tutar: 10_000, hesapId: 1, siklik: 'aylik',
  gun: 14, baslangic: '2026-11-02', durum: 'etkin', olusturma: new Date(2026, 11, 2).getTime(), ...p,
})
const duzenliler: Duzenli[] = [
  d({ id: 1, ad: 'Maaş', etiket: 'maas', tur: 'gelir', tutar: 2_000_000, gun: 11 }),
  d({ id: 2, ad: 'Kira', etiket: 'kira', tutar: 100_000, gun: 14 }),
  d({ id: 3, ad: 'Abonelik P', etiket: 'abonelik', tutar: 5_000, hesapId: 6, gun: 13 }),
  d({ id: 4, ad: 'Su', etiket: 'fatura', tutar: 30_000, gun: 10, yaklasik: true }),
  d({ id: 5, ad: 'Yemek yükleme', etiket: 'maas', tur: 'gelir', tutar: 150_000, hesapId: 5, gun: 11 }),
  d({ id: 6, ad: 'A → B', tur: 'transfer', tutar: 40_000, hedefHesapId: 2, gun: 21 }),
]
const girdi = (p: Partial<PlanGirdi> = {}): PlanGirdi => ({ hesaplar, islemler, duzenliler, kategoriler, maasGunu: 11, ...p })
const g8 = new Date(2026, 11, 9)

describe('ufuk', () => {
  it('bugünden ikinci maaşın bir gün öncesine', () => {
    expect(odemePlani(girdi(), g8)).toMatchObject({ bugun: '2026-12-09', maas1: '2026-12-11', maas2: '2027-01-11', son: '2027-01-10' })
    expect(odemePlani(girdi(), new Date(2026, 11, 11))).toMatchObject({ maas1: '2026-12-11', son: '2027-01-10' })
    expect(odemePlani(girdi(), new Date(2026, 11, 12))).toMatchObject({ maas1: '2027-01-11', son: '2027-02-10' })
    expect(odemePlani(girdi({ maasGunu: 31 }), new Date(2027, 0, 31))).toMatchObject({ maas1: '2027-01-31', maas2: '2027-02-28' })
  })
})

describe('kart son ödemesi', () => {
  it('kesim tarihi: son ödemeden önceki son kesim', () => {
    expect(kesimTarihi('2026-12-26', 16)).toBe('2026-12-16')
    expect(kesimTarihi('2026-12-13', 3)).toBe('2026-12-03')
    expect(kesimTarihi('2027-01-05', 26)).toBe('2026-12-26')
    expect(kesimTarihi('2027-03-03', 31)).toBe('2027-02-28')
  })
  it('kesim geçti: güncel borç − kesimden sonraki harcama; geçmedi: borç + kesime kadar düzenli kalem (tahmin)', () => {
    const p = odemePlani(girdi(), g8)
    const kart = (id: number) => p.satirlar.find((s) => s.tur === 'kart' && s.odeme?.kart?.id === id)!
    expect(kart(7)).toMatchObject({ tarih: '2026-12-13', tutar: 80_000, tahmin: false, hesapId: 1 })
    expect(kart(7).kart).toEqual({ kesim: '2026-12-03', kesildi: true, duzenli: 0, harcamaVade: '2027-01-13' })
    expect(kart(6)).toMatchObject({ tarih: '2026-12-26', tutar: 305_000, tahmin: true })
    expect(kart(6).kart).toEqual({ kesim: '2026-12-16', kesildi: false, duzenli: 5_000, harcamaVade: '2026-12-26' })
    expect(kart(8)).toMatchObject({ tarih: '2027-01-05', tutar: 150_000, tahmin: true, hesapId: 2 })
    // Karta düşen düzenli kalem ayrı satır olmaz.
    expect(p.satirlar.some((s) => s.anahtar.startsWith('d3/'))).toBe(false)
  })
  it('ufukta ikinci son ödeme: devreden harcama + iki kesim arası düzenli kalem', () => {
    const p = odemePlani(girdi({ duzenliler: [d({ id: 7, ad: 'Abonelik Z', hesapId: 7, tutar: 7_000, gun: 23 })] }), new Date(2026, 11, 12))
    const z = p.kartOdemeleri.filter((o) => o.kart?.id === 7)
    expect(z.map((o) => [o.tarih, o.tutar])).toEqual([['2026-12-13', 80_000], ['2027-01-13', 27_000]])
  })
  it('kartSonu: ufuktan sonraki kart vadesi de hesaplanır; satırlar ve özet değişmez', () => {
    const p0 = odemePlani(girdi(), g8)
    const p1 = odemePlani(girdi(), g8, { kartSonu: '2027-02-07' })
    expect(p1.satirlar).toEqual(p0.satirlar)
    expect(p1.ozet).toEqual(p0.ozet)
    const kart = (id: number) => p1.kartOdemeleri.filter((o) => o.kart?.id === id).map((o) => [o.tarih, o.tutar, o.yaklasik])
    // Z: kesimden (3 Ara) sonraki 20.000 harcama 13 Oca'ya; P: 13 Oca aboneliği 26 Oca'ya.
    expect(kart(7)).toEqual([['2026-12-13', 80_000, false], ['2027-01-13', 20_000, true]])
    expect(kart(6)).toEqual([['2026-12-26', 305_000, true], ['2027-01-26', 5_000, true]])
    expect(kart(8)).toEqual([['2027-01-05', 150_000, true], ['2027-02-05', 0, true]])
  })
  it('kartBasi: geçmiş son ödeme kesimdeki ekstredir; kesimden sonra o kadar para girdiyse ödendi', () => {
    // P'ye 21 Kas'ta 300.000 ödeme: 26 Kas ekstresi (kesim 16 Kas) ödendi.
    const v = girdi({ hesaplar: borclu, islemler: [...temel, islem({ id: 5, tarih: '2026-11-21', tutar: 300_000, tur: 'transfer', hesapId: 1, hedefHesapId: 6 })] })
    const p = odemePlani(v, g8, { kartBasi: '2026-11-11' })
    const k = (a: string) => p.kartOdemeleri.find((o) => o.anahtar === a)
    expect(k('k6/2026-11-26')).toMatchObject({ tutar: 300_000, yaklasik: false, odendi: true })
    // Z: 13 Kas kesimi (3 Kas) ilk kayıttan (11 Kas) önce: ekstre bilinmez; ödeme yok, açılış borcu ≈.
    expect(k('k7/2026-11-13')).toMatchObject({ tutar: 80_000, yaklasik: true, odendi: false })
    expect(k('k8/2026-12-05')).toMatchObject({ tutar: 150_000, odendi: false })
    expect(p.kartOdemeleri.filter((o) => o.tarih < '2026-11-11')).toEqual([])
    expect(p.satirlar).toEqual(odemePlani(v, g8).satirlar)
    expect(p.ozet).toEqual(odemePlani(v, g8).ozet)
  })
  it('kartBasi: kesim ilk kayıttan önceyse kesimden sonraki herhangi bir ödeme yeter', () => {
    // Açılış borcu kesimden sonraki harcamayı da içerebilir: borcun bir kısmı ödense de ödendi.
    const ode = islem({ id: 6, tarih: '2026-11-12', tutar: 70_000, tur: 'transfer', hesapId: 1, hedefHesapId: 7 })
    const p = odemePlani(girdi({ hesaplar: borclu, islemler: [...temel, ode] }), g8, { kartBasi: '2026-11-11' })
    expect(p.kartOdemeleri.find((o) => o.anahtar === 'k7/2026-11-13')).toMatchObject({ tutar: 70_000, yaklasik: true, odendi: true })
    // 26 Kas (kesim 16 Kas) veri içinde: tam kural.
    expect(p.kartOdemeleri.find((o) => o.anahtar === 'k6/2026-11-26')).toMatchObject({ tutar: 300_000, yaklasik: false, odendi: false })
  })
  it('vadesi geçen, kaydedilmemiş taksit ekstresinde kalır; kaydedilince çift sayılmaz', () => {
    const taksit = d({ id: 11, ad: 'Taksit X', etiket: 'taksit', hesapId: 8, tutar: 60_000, gun: 12, baslangic: '2026-12-12', taksitSayisi: 2 })
    const x = (gun: Date, ek: Islem[] = []) => odemePlani(girdi({ duzenliler: [taksit], islemler: [...islemler, ...ek] }), gun)
      .kartOdemeleri.find((o) => o.anahtar === 'k8/2027-01-05')
    const kayit = islem({ id: 30, tarih: '2026-12-12', tutar: 60_000, hesapId: 8 })
    // Vade günü, ertesi gün, kesimden (26 Ara) sonra: hep 210.000.
    for (const gun of [new Date(2026, 11, 12), new Date(2026, 11, 13), new Date(2026, 11, 28)]) {
      expect(x(gun)).toMatchObject({ tutar: 210_000, yaklasik: true })
      expect(x(gun, [kayit])!.tutar).toBe(210_000)
    }
    expect(x(new Date(2026, 11, 28), [kayit])!.yaklasik).toBe(false)
  })
  it('kaydedilmemiş kart kalemi yeni maaş döneminde de sayılır; ekstresinin vadesi geçince düşer', () => {
    const taksit = d({ id: 11, ad: 'Taksit X', hesapId: 8, tutar: 60_000, gun: 8, baslangic: '2026-12-08', taksitSayisi: 1 })
    const x = (gun: Date, a: string) => odemePlani(girdi({ duzenliler: [taksit] }), gun).kartOdemeleri.find((o) => o.anahtar === a)!.tutar
    expect(x(new Date(2026, 11, 13), 'k8/2027-01-05')).toBe(210_000)
    expect(x(new Date(2027, 0, 6), 'k8/2027-02-05')).toBe(0)
  })
  it('ödenmeyen kart vadesi geciken satırdır; sonraki ekstreye ikinci kez yazılmaz', () => {
    const z = (gun: Date, ek: Islem[] = []) => {
      const p = odemePlani(girdi({ duzenliler: [], islemler: [...islemler, ...ek] }), gun, { kartBasi: '2026-11-13' })
      return p.satirlar.filter((s) => s.odeme?.kart?.id === 7).map((s) => [s.vade, s.tutar, s.geciken])
    }
    const ode = (tutar: number) => islem({ id: 31, tarih: '2026-12-13', tutar, tur: 'transfer', hesapId: 1, hedefHesapId: 7 })
    const g13 = new Date(2026, 11, 14)
    expect(z(new Date(2026, 11, 13))).toEqual([['2026-12-13', 80_000, false], ['2027-01-13', 20_000, false]])
    expect(z(g13)).toEqual([['2026-12-13', 80_000, true], ['2027-01-13', 20_000, false]])
    expect(z(g13, [ode(30_000)])).toEqual([['2026-12-13', 50_000, true], ['2027-01-13', 20_000, false]])
    expect(z(g13, [ode(80_000)])).toEqual([['2027-01-13', 20_000, false]])
    // Yeni ekstre kesildikten (3 Oca) sonra da geciken ayrı durur.
    expect(z(new Date(2027, 0, 6))).toEqual([['2026-12-13', 80_000, true], ['2027-01-13', 20_000, false]])
  })
  it('notlu kart kalemi, düştüğü her ekstrenin son ödemesinde yazar; kaydedilmiş olsa da', () => {
    const t = d({ id: 12, ad: 'Ekran', etiket: 'taksit', hesapId: 8, tutar: 60_000, gun: 28, baslangic: '2026-11-28', taksitSayisi: 3, not: 'Parasını iste' })
    const p = odemePlani(girdi({ duzenliler: [t] }), g8, { kartSonu: '2027-04-30' })
    expect(p.kartOdemeleri.filter((o) => o.kart?.id === 8 && o.kartNotlari).map((o) => [o.tarih, o.kartNotlari])).toEqual(
      ['2027-01-05', '2027-02-05', '2027-03-05'].map((x) => [x, ['Ekran: Parasını iste']]))
    expect(p.kartOdemeleri.some((o) => o.kart?.id !== 8 && o.kartNotlari)).toBe(false)
  })
  it('ekstresi bilinmeyen (ilk kayıttan önceki kesim) geçmiş vade geciken sayılmaz', () => {
    expect(odemePlani(girdi(), g8).satirlar.some((s) => s.geciken && s.odeme?.kart?.id === 7)).toBe(false)
  })
  it('borcu kapanmış kart satır olmaz; Bugün için ödendi döner', () => {
    const p = odemePlani(girdi({ islemler: [...islemler, islem({ id: 3, tarih: '2026-12-07', tutar: 80_000, tur: 'transfer', hesapId: 1, hedefHesapId: 7 })] }), g8)
    expect(p.kartOdemeleri.find((o) => o.anahtar === 'k7/2026-12-13')).toMatchObject({ tutar: 0, odendi: true })
    expect(p.satirlar.some((s) => s.anahtar === 'k7/2026-12-13')).toBe(false)
  })
  it('kesim günü olmayan borç: güncel borç bir kez; düzenli transfer varsa tanım kazanır', () => {
    const p = odemePlani(girdi({ hesaplar: [...hesaplar, T], duzenliler: [] }), g8)
    expect(p.satirlar.filter((s) => s.odeme?.kart?.id === 10).map((s) => [s.tarih, s.tutar])).toEqual([['2027-01-03', 60_000]])
    const q = odemePlani(girdi({ hesaplar: [...hesaplar, T], duzenliler: [d({ id: 8, ad: 'Taksit', tur: 'transfer', hedefHesapId: 10, tutar: 30_000, gun: 3 })] }), g8)
    expect(q.satirlar.filter((s) => s.anahtar.includes('2027-01-03')).map((s) => [s.anahtar, s.cikis])).toEqual([['d8/2027-01-03', true]])
  })
})

describe('ödeme hesabı', () => {
  it('seçilen hesap; pasif seçim yok sayılır', () => {
    expect(odemeHesabi(X, hesaplar, islemler)).toBe(2)
    expect(odemeHesabi({ ...X, odemeHesabiId: 9 }, hesaplar, islemler)).toBe(1)
  })
  it('karta en son para gönderen banka hesabı', () => {
    const tr = [
      islem({ id: 10, tarih: '2026-11-05', tur: 'transfer', hesapId: 1, hedefHesapId: 8 }),
      islem({ id: 11, tarih: '2026-12-05', tur: 'transfer', hesapId: 2, hedefHesapId: 8 }),
      islem({ id: 12, tarih: '2026-12-06', tur: 'transfer', hesapId: 4, hedefHesapId: 8 }),
    ]
    expect(odemeHesabi({ ...X, odemeHesabiId: undefined }, hesaplar, tr)).toBe(2)
  })
  it('ana hesap: en çok gelir alan banka; gelir yoksa sıradaki ilk banka', () => {
    expect(anaHesap(hesaplar, [islem({ tur: 'gelir', hesapId: 2, tutar: 5 })])).toBe(2)
    expect(anaHesap(hesaplar, [])).toBe(1)
    expect(odemeHesabi(P, hesaplar, islemler)).toBe(1)
  })
})

describe('yürüyen bakiye ve özet', () => {
  const p = odemePlani(girdi(), g8)
  it('tarih sırası: gün içinde önce gelir; aktarma ödemenin hemen önünde', () => {
    expect(p.satirlar.map((s) => s.anahtar)).toEqual([
      'd4/2026-12-10', 'd1/2026-12-11', 'd5/2026-12-11', 'k7/2026-12-13', 'd2/2026-12-14',
      'd6/2026-12-21', 'k6/2026-12-26', 'aktar/k8/2027-01-05', 'k8/2027-01-05', 'd4/2027-01-10',
    ])
    expect(p.satirlar.map((s) => s.dilim)).toEqual(['once', ...Array(9).fill('sonra')])
  })
  it('para yetmezse o gün en çok parası olan bankadan aktarma; sonrası kalan', () => {
    const aktar = p.satirlar.find((s) => s.tur === 'aktarma')!
    expect(aktar).toMatchObject({ hesapId: 1, hedefId: 2, tutar: 100_000, kalan: 2_345_000, hedefKalan: 150_000, cikis: false })
    const k8 = p.satirlar.find((s) => s.anahtar === 'k8/2027-01-05')!
    expect([k8.kalan, k8.eksik]).toEqual([0, undefined])
    expect(p.satirlar.find((s) => s.anahtar === 'd6/2026-12-21')).toMatchObject({ kalan: 2_750_000, hedefKalan: 50_000, cikis: false })
  })
  it('yemek kartı ayrı: yalnız kendini etkiler', () => {
    expect(p.satirlar.find((s) => s.anahtar === 'd5/2026-12-11')).toMatchObject({ yemek: true, giris: false, kalan: 170_000 })
    expect(p.ozet.yemekKalan).toBe(170_000)
  })
  it('özet: maaştan önce, gelir, bu maaştan, kalan, günlük', () => {
    expect(p.ozet).toEqual({
      likit: 1_060_000,
      maastanOnce: 30_000,
      gelir: 2_000_000,
      maastanSonra: 80_000 + 100_000 + 305_000 + 150_000 + 30_000,
      kalan: 2_365_000,
      gun: 33,
      gunluk: 71_666,
      maasaKalanGun: 2,
      maasaKadarGunluk: 515_000,
      maasaKadarCikis: 30_000,
      yemekKalan: 170_000,
    })
    expect(p.bitis.get(1)).toBe(2_315_000)
    expect(p.hesaplar.map((h) => h.id)).toEqual([1, 2, 4, 5])
  })
  it('hiçbir bankada yetecek para yoksa açık yazılır', () => {
    const q = odemePlani(girdi({ hesaplar: [{ ...A, acilis: -2_000_000 }, B, PB], duzenliler: [], kategoriler: [], islemler: islemler.slice(0, 1) }), g8)
    const k = q.satirlar.find((s) => s.tur === 'kart')!
    expect(q.satirlar.find((s) => s.tur === 'aktarma')).toMatchObject({ hesapId: 2, hedefId: 1, tutar: 10_000 })
    expect(k).toMatchObject({ tutar: 300_000, eksik: 290_000, kalan: -290_000 })
  })
  it('geciken kalem bugüne yazılır, maaştan önceye sayılır', () => {
    const q = odemePlani(girdi({ duzenliler: [d({ id: 9, ad: 'Aidat', gun: 6, tutar: 25_000 })] }), g8)
    expect(q.satirlar[0]).toMatchObject({ anahtar: 'd9/2026-12-06', tarih: '2026-12-09', vade: '2026-12-06', geciken: true, dilim: 'once' })
    expect(q.ozet.maastanOnce).toBe(25_000)
  })
  it('maaş günü: maaşa kadar günde bütün ufka bölünür', () => {
    const q = odemePlani(girdi(), new Date(2026, 11, 11))
    expect(q.ozet.maasaKalanGun).toBe(0)
    expect(q.ozet.gun).toBe(31)
    expect(q.ozet.maasaKadarGunluk).toBe(q.ozet.gunluk)
    expect(q.satirlar[0].anahtar).toBe('d1/2026-12-11')
  })
})

describe('maaş tanımı', () => {
  const tanimsiz = duzenliler.filter((x) => x.id !== 1)
  it('tanım yoksa son maaş kaydından tahmin', () => {
    const p = odemePlani(girdi({ duzenliler: tanimsiz }), g8)
    expect(p.maas).toBe('tahmin')
    expect(p.satirlar.find((s) => s.anahtar === 'maas/2026-12-11')).toMatchObject({ tutar: 2_000_000, hesapId: 1, tahmin: true, giris: true })
  })
  it('bu maaş geldiyse tahmin satırı yok; hiç maaş kaydı yoksa "yok"', () => {
    const geldi = [...islemler, islem({ id: 5, tarih: '2026-12-10', tutar: 2_100_000, tur: 'gelir', hesapId: 1, kategoriId: 1 })]
    expect(odemePlani(girdi({ duzenliler: tanimsiz, islemler: geldi }), g8).satirlar.some((s) => s.tur === 'gelir' && s.hesapId === 1)).toBe(false)
    expect(odemePlani(girdi({ duzenliler: tanimsiz, islemler: islemler.slice(1) }), g8).maas).toBe('yok')
  })
})
