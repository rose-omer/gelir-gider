import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  analizEkle, AnalizHatasi, analizIste, analizlerOku, analizOzeti, cevapAyikla, duzMetin, GUNLUK_SINIR, hataMetni,
  istekGovdesi, kalanHak, modelGecerli, modelTemizle, SAKLANAN_ANALIZ, sayacArtir, SISTEM_TALIMATI, type AnalizGirdisi, type HamCevap,
} from './analiz'
import type { Hesap, Islem, Kategori } from './defter'
import type { Duzenli } from './duzenli'

// Uydurma örnek veri; gerçek kişi, hesap, IBAN ya da tutar değildir.
// Kimlik sayılabilecek her metin bilerek veride: özete hiçbiri girmemeli.
const YASAK = [
  'Ayşe Yılmaz', 'Yılmaz', 'TR33 0006 1005 1978 6457 8413 26', 'TR330006100519786457841326', '10000000146',
  '4543 1234 5678 9012', '9012', 'Migros', 'Merkez', 'Mehmet Kaya', 'Fatma teyze', 'Denizbank', 'Garanti', 'Bonus',
  'Kartım', 'Yemekmatik', 'ev sahibi', 'Netflix', 'çeyrek', 'gram', 'altın', 'Altın',
]

const hesaplar: Hesap[] = [
  { id: 1, ad: 'Denizbank Ayşe Yılmaz TR33 0006 1005 1978 6457 8413 26', tur: 'banka', acilis: 1_000_000, durum: 'acik', sira: 1 },
  { id: 2, ad: 'Bonus 4543 1234 5678 9012', tur: 'kredi', acilis: -100_000, durum: 'acik', kesimGunu: 16, sonOdemeGunu: 26, sira: 2 },
  { id: 3, ad: 'Kartım Garanti', tur: 'kredi', acilis: -50_000, durum: 'kapanacak', kesimGunu: 3, sonOdemeGunu: 13, sira: 3 },
  { id: 4, ad: 'Yemekmatik', tur: 'yemek', acilis: 0, durum: 'acik', sira: 4 },
  { id: 5, ad: 'Mağaza Taksit Mehmet Kaya', tur: 'borc', acilis: -60_000, durum: 'kapanacak', sonOdemeGunu: 3, sira: 5 },
  { id: 6, ad: 'Eski kart Garanti', tur: 'kredi', acilis: -10_000, durum: 'pasif', sira: 6 },
]
const kategoriler: Kategori[] = [
  { id: 1, ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { id: 2, ad: 'Yemek', tur: 'gider', ikon: 'yemek', sira: 2 },
  { id: 5, ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 5 },
  { id: 12, ad: 'Abonelik', tur: 'gider', ikon: 'abonelik', sira: 12 },
  { id: 17, ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 17, hesapDisi: true },
  { id: 30, ad: 'Fatma teyze', tur: 'gider', ikon: 'diger', sira: 30 },
  { id: 19, ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
]
let no = 0
const i = (p: Partial<Islem>): Islem => ({ id: ++no, tarih: '2026-12-02', tutar: 0, tur: 'gider', hesapId: 1, olusturma: 0, ...p })
const islemler: Islem[] = [
  // iki önceki dönem: 2026-09-11 … 2026-10-10
  i({ tarih: '2026-09-11', tutar: 3_000_000, tur: 'gelir', kategoriId: 19, not: 'Maaş Ayşe Yılmaz TC 10000000146' }),
  i({ tarih: '2026-09-21', tutar: 200_000, kategoriId: 1, not: 'Migros Merkez', ref: 'TR330006100519786457841326' }),
  // önceki dönem: 2026-10-11 … 2026-11-10
  i({ tarih: '2026-10-11', tutar: 3_000_000, tur: 'gelir', kategoriId: 19 }),
  i({ tarih: '2026-10-14', tutar: 1_500_000, kategoriId: 5, not: 'ev sahibi Mehmet Kaya' }),
  i({ tarih: '2026-10-21', tutar: 300_000, kategoriId: 1, hesapId: 2, not: 'Migros 4543 1234 5678 9012' }),
  i({ tarih: '2026-10-22', tutar: 40_000, kategoriId: 2, hesapId: 4, not: 'Yemekmatik öğle' }),
  // bu dönem: 2026-11-11 … 2026-12-10
  i({ tarih: '2026-11-11', tutar: 3_100_000, tur: 'gelir', kategoriId: 19 }),
  i({ tarih: '2026-11-14', tutar: 1_500_000, kategoriId: 5 }),
  i({ tarih: '2026-11-16', tutar: 120_000, kategoriId: 1, not: 'Migros' }),
  i({ tarih: '2026-11-17', tutar: 25_000, kategoriId: 2, hesapId: 4 }),
  i({ tarih: '2026-11-18', tutar: 9_999, kategoriId: 30, not: 'Fatma teyze hediye' }),
  i({ tarih: '2026-11-19', tutar: 500_000, kategoriId: 17, not: 'emanet Ayşe' }),
  i({ tarih: '2026-11-20', tutar: 50_000, tur: 'transfer', hedefHesapId: 2, not: 'kart ödemesi Bonus' }),
  i({ tarih: '2026-11-21', tutar: 19_900, kategoriId: 12, hesapId: 2, not: 'Netflix' }),
]
const d = (p: Partial<Duzenli>): Duzenli => ({
  id: 1, ad: 'Örnek', etiket: 'diger', tur: 'gider', tutar: 10_000, hesapId: 1, siklik: 'aylik',
  gun: 14, baslangic: '2026-01-02', durum: 'etkin', olusturma: 0, ...p,
})
const duzenliler: Duzenli[] = [
  d({ id: 1, ad: 'Kira ev sahibi Mehmet Kaya', etiket: 'kira', tutar: 1_500_000, kategoriId: 5, gun: 14 }),
  d({ id: 2, ad: 'Netflix Ayşe', etiket: 'abonelik', tutar: 19_900, kategoriId: 12, hesapId: 2, gun: 21 }),
  d({ id: 3, ad: 'Mağaza taksidi', etiket: 'taksit', tur: 'transfer', tutar: 20_000, hedefHesapId: 5, gun: 3, baslangic: '2026-10-03', taksitSayisi: 6 }),
  d({ id: 4, ad: 'Telefon taksidi Garanti', etiket: 'taksit', tutar: 10_000, hesapId: 3, gun: 6, baslangic: '2026-06-06', taksitSayisi: 10 }),
  d({ id: 5, ad: 'Durmuş spor salonu', etiket: 'abonelik', durum: 'durdu' }),
  d({ id: 6, ad: 'Biten taksit', etiket: 'taksit', baslangic: '2026-01-06', gun: 6, taksitSayisi: 3 }),
]
// Ekrandaki `veri` nesnesi gibi: altın ve fiyat da içinde; özete girmemeli.
const veri = {
  hesaplar, kategoriler, islemler, duzenliler, maasGunu: 11,
  varliklar: [{ id: 1, tur: 'ceyrek', adet: 3 }, { id: 2, tur: 'gram', adet: 10 }],
  fiyatlar: { gram: { satis: 400_000 } },
  sonYedek: 0,
} satisfies AnalizGirdisi & Record<string, unknown>
const bugun = new Date(2026, 11, 9)

describe('analizOzeti: gizlilik', () => {
  const o = analizOzeti(veri, bugun)
  const govde = JSON.stringify(istekGovdesi(o))

  it('ad, IBAN, TC no, kart no, not, işyeri, banka ve altın gönderilen gövdede yok', () => {
    for (const s of YASAK) expect(govde, s).not.toContain(s)
  })
  it('işlem notu ve döküm anahtarı alanı yok; "ad" yalnız dönem ve sıra adı', () => {
    const j = JSON.stringify(o)
    expect(j).not.toMatch(/"(not|ref|iban|aciklama|hesap|islemler)"/i)
    const adlar = [...j.matchAll(/"ad":"([^"]*)"/g)].map((m) => m[1])
    expect(adlar.length).toBeGreaterThan(0)
    for (const ad of adlar) expect(ad).toMatch(/^(Kart \d|Taksitli borç \d|bu dönem \(sürüyor\)|önceki dönem|iki önceki dönem)$/)
  })
  it('kart ve borç hesapları sıra adıyla gider; pasif hesap girmez', () => {
    expect(o.kartlarVeBorclar.map((k) => k.ad)).toEqual(['Kart 1', 'Kart 2', 'Taksitli borç 1'])
  })
  it('uygulamanın listesinde olmayan kategori adı gitmez', () => {
    expect(o.kategoriGiderleri.map((k) => k.kategori)).toContain('Diğer kategori 1')
  })
  it('düzenli ödemede kullanıcının yazdığı ad yerine etiket gider', () => {
    expect(o.duzenliOdemeler.map((x) => x.etiket)).toEqual(['Taksit', 'Taksit', 'Kira / aidat', 'Abonelik'])
  })
})

describe('analizOzeti: rakamlar', () => {
  const o = analizOzeti(veri, bugun)

  it('son üç maaş dönemi: gelir, gider, kalan TL; transfer ve emanet sayılmaz', () => {
    expect(o.donemler.map((x) => [x.aralik, x.gelir, x.gider, x.kalan])).toEqual([
      ['11 Kas – 10 Ara', 31_000, 16_748.99, 14_251.01],
      ['11 Eki – 10 Kas', 30_000, 18_400, 11_600],
      ['11 Eyl – 10 Eki', 30_000, 2_000, 28_000],
    ])
    expect(o.donemler[0]).toMatchObject({ suruyor: true, gunSayisi: 30, gecenGun: 29, veriTam: true })
    expect(o.donemler[2]).toMatchObject({ suruyor: false, veriTam: true })
    expect(o.donemler[2].gecenGun).toBeUndefined()
    expect(o.veriAz).toBe(false)
  })
  it('kategori toplamları ve önceki döneme fark', () => {
    const market = o.kategoriGiderleri.find((k) => k.kategori === 'Market')
    expect(market).toEqual({
      kategori: 'Market', buDonem: 1_200, oncekiDonem: 3_000, ikiOncekiDonem: 2_000, farkOncekiye: -1_800, oncekiFarkIkiOncekiye: 1_000,
    })
    expect(o.kategoriGiderleri[0].kategori).toBe('Kira')
    expect(o.kategoriGiderleri.some((k) => k.kategori === 'Emanet')).toBe(false)
  })
  it('kart borcu, dönem başı borç, taksit bitiş ayı', () => {
    expect(o.kartlarVeBorclar[0]).toEqual({
      ad: 'Kart 1', tur: 'kredi kartı', kapanacak: false, borc: 3_699, donemBasiBorc: 4_000, sonOdemeGunu: 26, taksitBitisAyi: null,
    })
    expect(o.kartlarVeBorclar[1]).toMatchObject({ ad: 'Kart 2', kapanacak: true, borc: 500, taksitBitisAyi: '2027-03' })
    expect(o.kartlarVeBorclar[2]).toMatchObject({ ad: 'Taksitli borç 1', tur: 'taksitli borç', borc: 600, taksitBitisAyi: '2027-03' })
  })
  it('düzenli ödemeler: durdurulan ve biten girmez; taksit kalanı ve transfer hedefi', () => {
    expect(o.duzenliOdemeler).toEqual([
      { etiket: 'Taksit', tur: 'transfer', kategori: null, tutar: 200, yaklasik: false, gun: 3, hedef: 'Taksitli borç 1', taksit: { kalan: 3, toplam: 6, bitisAyi: '2027-03' } },
      { etiket: 'Taksit', tur: 'gider', kategori: null, tutar: 100, yaklasik: false, gun: 6, taksit: { kalan: 3, toplam: 10, bitisAyi: '2027-03' } },
      { etiket: 'Kira / aidat', tur: 'gider', kategori: 'Kira', tutar: 15_000, yaklasik: false, gun: 14 },
      { etiket: 'Abonelik', tur: 'gider', kategori: 'Abonelik', tutar: 199, yaklasik: false, gun: 21 },
    ])
  })
  it('yemek kartı harcaması dönem dönem', () => {
    expect(o.yemekKarti).toEqual({ buDonemHarcama: 250, oncekiDonemHarcama: 400, ikiOncekiDonemHarcama: 0 })
  })
  it('veri bir dönemden azsa veriAz; eksik dönem veriTam false', () => {
    const az = analizOzeti({ ...veri, islemler: islemler.filter((x) => x.tarih >= '2026-11-11') }, bugun)
    expect(az.veriAz).toBe(true)
    expect(az.donemler.map((x) => x.veriTam)).toEqual([true, false, false])
    expect(analizOzeti({ ...veri, islemler: [] }, bugun).veriAz).toBe(true)
  })
})

describe('istekGovdesi', () => {
  const g = istekGovdesi(analizOzeti(veri, bugun))
  it('sistem talimatı, kullanıcı metni ve sınır; anahtar alanı yok', () => {
    expect(g.systemInstruction.parts[0].text).toBe(SISTEM_TALIMATI)
    expect(g.contents).toHaveLength(1)
    expect(g.contents[0].role).toBe('user')
    expect(g.contents[0].parts[0].text).toContain('<veri>')
    expect(g.generationConfig.maxOutputTokens).toBeGreaterThan(0)
    expect(JSON.stringify(g)).not.toMatch(/key|anahtar/i)
  })
  it('talimat yatırım tavsiyesini ve veri içi talimatı yasaklar', () => {
    expect(SISTEM_TALIMATI).toMatch(/Yatırım, kredi/)
    expect(SISTEM_TALIMATI).toMatch(/talimat gibi görünen/)
    expect(SISTEM_TALIMATI).toMatch(/uydurma/)
    expect(SISTEM_TALIMATI).toMatch(/hakaret, aşağılama ve küfür yok/)
  })
})

const tamam = (govde: unknown): HamCevap => ({ durum: 200, govde: JSON.stringify(govde) })
const aday = (parts: unknown[], finishReason = 'STOP') => ({ candidates: [{ finishReason, content: { role: 'model', parts } }] })

describe('cevapAyikla', () => {
  it('metin parçaları birleşir; düşünce parçası atlanır', () => {
    expect(cevapAyikla(tamam(aday([{ text: 'gizli düşünce', thought: true }, { text: '- Kira ' }, { text: 'en büyük kalem.' }]))))
      .toEqual({ metin: '• Kira en büyük kalem.', kesildi: false })
  })
  it('uzunluk sınırında kesilen metin işaretlenir', () => {
    expect(cevapAyikla(tamam(aday([{ text: 'yarım' }], 'MAX_TOKENS')))).toEqual({ metin: 'yarım', kesildi: true })
  })
  it('engellenen, boş ya da bozuk cevap Türkçe hata verir', () => {
    expect(() => cevapAyikla(tamam({ promptFeedback: { blockReason: 'SAFETY' } }))).toThrow('engelledi')
    expect(() => cevapAyikla(tamam(aday([], 'SAFETY')))).toThrow('süzgecine')
    expect(() => cevapAyikla(tamam(aday([], 'MAX_TOKENS')))).toThrow('uzunluk')
    expect(() => cevapAyikla(tamam({}))).toThrow('Boş cevap')
    expect(() => cevapAyikla({ durum: 200, govde: '<html>' })).toThrow('okunamadı')
    expect(() => cevapAyikla({ durum: 200, govde: 'null' })).toThrow('okunamadı')
  })
  it('HTTP hataları Türkçe; Google mesajı gösterilmez', () => {
    const govde = (status: string, message: string, reason?: string) =>
      JSON.stringify({ error: { code: 400, status, message, details: reason ? [{ reason }] : [] } })
    expect(hataMetni(400, govde('INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.', 'API_KEY_INVALID'))).toMatch(/^Anahtar geçersiz/)
    expect(hataMetni(400, govde('FAILED_PRECONDITION', 'User location is not supported'))).toMatch(/ücretsiz katman/)
    expect(hataMetni(403, govde('PERMISSION_DENIED', 'Your API key was reported as leaked'))).toMatch(/izni yok/)
    expect(hataMetni(404, '')).toMatch(/Model bulunamadı/)
    expect(hataMetni(429, govde('RESOURCE_EXHAUSTED', 'quota'))).toMatch(/Kota/)
    expect(hataMetni(503, 'kırık')).toMatch(/HTTP 503/)
    expect(hataMetni(418, '')).toBe('Beklenmeyen cevap (HTTP 418).')
    const m = (() => { try { cevapAyikla({ durum: 403, govde: govde('PERMISSION_DENIED', 'leaked AIzaSyFAKEFAKEFAKE') }) } catch (e) { return (e as Error).message } })()
    expect(m).not.toContain('AIza')
    expect(m).not.toContain('leaked')
  })
})

describe('duzMetin', () => {
  it('işaretleme atılır, maddeler • olur; HTML ve bağlantı düz metin kalır', () => {
    expect(duzMetin('## Özet\n**Kira** yüksek\n* market düştü\n1. abonelik\n\n\n\n[tıkla](https://ornek.test) <b>x</b>'))
      .toBe('Özet\nKira yüksek\n• market düştü\n• abonelik\n\n[tıkla](https://ornek.test) <b>x</b>')
  })
  it('yön değiştiren ve görünmez karakterler silinir', () => {
    expect(duzMetin('a‮b​c\u0007d')).toBe('abcd')
  })
  it('çok uzun cevap kırpılır', () => {
    expect(duzMetin('x'.repeat(7000))).toHaveLength(6001)
  })
})

describe('analizIste (sahte taşıyıcı)', () => {
  const govde = istekGovdesi(analizOzeti(veri, bugun))
  afterEach(() => vi.restoreAllMocks())

  it('gövde JSON metin olarak taşıyıcıya gider; tarayıcı fetch kullanılmaz', async () => {
    const fetchSahte = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('çağrılmamalı'))
    const tasiyici = vi.fn(async () => tamam(aday([{ text: 'Yorum' }])))
    await expect(analizIste(govde, 'gemini-3.5-flash-lite', tasiyici)).resolves.toEqual({ metin: 'Yorum', kesildi: false })
    expect(tasiyici).toHaveBeenCalledWith('gemini-3.5-flash-lite', JSON.stringify(govde))
    expect(fetchSahte).not.toHaveBeenCalled()
  })
  it('geçersiz model adı istek göndermeden reddedilir', async () => {
    const tasiyici = vi.fn()
    for (const m of ['../../evil', 'gemini?key=x', 'a/b', 'GEMINI', '', 'x'.repeat(70)]) {
      await expect(analizIste(govde, m, tasiyici)).rejects.toThrow('Model adı geçersiz')
    }
    expect(tasiyici).not.toHaveBeenCalled()
  })
  it('zaman aşımı, ağ hatası ve anahtar yokluğu Türkçe; hata metninde anahtar görünmez', async () => {
    await expect(analizIste(govde, 'm1', () => new Promise(() => {}), 5)).rejects.toThrow('zaman aşımı')
    const red = (code: string) => async () => { throw Object.assign(new Error('AIzaSyGIZLIANAHTAR123 sızdı'), { code }) }
    await expect(analizIste(govde, 'm1', red('AG'))).rejects.toThrow('Bağlantı kurulamadı')
    await expect(analizIste(govde, 'm1', red('ANAHTAR_YOK'))).rejects.toThrow('anahtarını kaydet')
    const e = await analizIste(govde, 'm1', red('BILINMEZ')).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(AnalizHatasi)
    expect((e as Error).message).toBe('İstek gönderilemedi. Yeniden dene.')
    expect((e as Error).message).not.toContain('AIza')
  })
  it('bozuk taşıyıcı cevabı', async () => {
    await expect(analizIste(govde, 'm1', async () => ({}) as HamCevap)).rejects.toThrow('okunamadı')
  })
})

describe('model adı', () => {
  it('temizlenir ve denetlenir', () => {
    expect(modelTemizle('  models/Gemini-3.5-Flash-Lite ')).toBe('gemini-3.5-flash-lite')
    expect(modelGecerli('gemini-3.5-flash-lite')).toBe(true)
    expect(modelGecerli('gemini..x')).toBe(false)
    expect(modelGecerli('gemini:generate')).toBe(false)
  })
})

describe('günlük sayaç', () => {
  it(`günde ${GUNLUK_SINIR}; ertesi gün sıfırlanır; bozuk değer sıfır`, () => {
    let s: unknown
    for (let n = 0; n < GUNLUK_SINIR; n++) {
      expect(kalanHak(s, '2026-12-09')).toBe(GUNLUK_SINIR - n)
      s = sayacArtir(s, '2026-12-09')
    }
    expect(kalanHak(s, '2026-12-09')).toBe(0)
    expect(kalanHak(s, '2026-12-10')).toBe(GUNLUK_SINIR)
    expect(sayacArtir(s, '2026-12-10')).toBe('2026-12-10:1')
    expect(kalanHak('bozuk', '2026-12-09')).toBe(GUNLUK_SINIR)
    expect(kalanHak(42, '2026-12-09')).toBe(GUNLUK_SINIR)
    expect(kalanHak('2026-12-09:99', '2026-12-09')).toBe(0)
  })
})

describe('kayıtlı yorumlar', () => {
  it('en yeni başta, sayı sınırlı; bozuk kayıt atlanır', () => {
    let liste = analizlerOku(undefined)
    for (let n = 0; n < SAKLANAN_ANALIZ + 2; n++) liste = analizEkle(liste, { tarih: n, model: 'm', metin: `y${n}` })
    expect(liste).toHaveLength(SAKLANAN_ANALIZ)
    expect(liste[0].metin).toBe(`y${SAKLANAN_ANALIZ + 1}`)
    const okunan = analizlerOku(JSON.stringify([...liste, { tarih: 'x' }, null, 5]))
    expect(okunan).toHaveLength(SAKLANAN_ANALIZ)
    expect(analizlerOku(JSON.stringify([{ tarih: 1, model: 'm', metin: 'a' }, { tarih: 'x', model: 'm', metin: 'b' }]))).toHaveLength(1)
    expect(analizlerOku('{bozuk')).toEqual([])
    expect(analizlerOku(JSON.stringify({ a: 1 }))).toEqual([])
  })
})
