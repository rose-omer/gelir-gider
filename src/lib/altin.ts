// Fiziki altın: tür başına adet ve son birim fiyat (kuruş).

export type AltinTuru = 'gram' | 'ceyrek' | 'yarim' | 'tam'

export interface Varlik {
  id?: number
  tur: AltinTuru
  /** Gram için ondalıklı olabilir (2,5 g); diğerleri tane. */
  adet: number
  not?: string
}

export interface Fiyat {
  /** Bir birimin TL karşılığı (kuruş). */
  kurus: number
  /** Fiyatın tarihi: "YYYY-AA-GG SS:DD". */
  tarih: string
  kaynak: 'truncgil' | 'elle'
}

export type Fiyatlar = Partial<Record<AltinTuru, Fiyat>>

export const ALTIN_TURLERI: { tur: AltinTuru; ad: string; birim: string; anahtar: string; ondalik: boolean }[] = [
  { tur: 'gram', ad: 'Gram altın', birim: 'g', anahtar: 'gram-altin', ondalik: true },
  { tur: 'ceyrek', ad: 'Çeyrek', birim: 'adet', anahtar: 'ceyrek-altin', ondalik: false },
  { tur: 'yarim', ad: 'Yarım', birim: 'adet', anahtar: 'yarim-altin', ondalik: false },
  { tur: 'tam', ad: 'Tam', birim: 'adet', anahtar: 'tam-altin', ondalik: false },
]

export const FIYAT_ADRESI = 'https://finans.truncgil.com/today.json'

// Makul aralık dışındaki fiyat bozuk veri sayılır (1 TL – 10 milyon TL).
const EN_AZ = 100
const EN_COK = 1_000_000_000

/** "6.212,54" biçimindeki kaynak sayısını kuruşa çevirir. Başka her şey null. */
export function kaynakSayisi(deger: unknown): number | null {
  if (typeof deger !== 'string') return null
  const s = deger.trim()
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,4})?$/.test(s) && !/^\d+(,\d{1,4})?$/.test(s)) return null
  const n = Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100)
  return Number.isFinite(n) && n >= EN_AZ && n <= EN_COK ? n : null
}

/**
 * truncgil today.json yanıtından dört türün satış fiyatını çıkarır.
 * Dışarıdan gelen veri: yalnız beklenen alanlar ve doğrulanmış sayılar alınır.
 */
export function fiyatCoz(json: unknown): Fiyatlar {
  if (typeof json !== 'object' || json === null) return {}
  const kok = json as Record<string, unknown>
  const tarihHam = kok.Update_Date
  const tarih = typeof tarihHam === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d/.test(tarihHam) ? tarihHam.slice(0, 16) : null
  if (!tarih) return {}
  const sonuc: Fiyatlar = {}
  for (const t of ALTIN_TURLERI) {
    const kayit = kok[t.anahtar]
    if (typeof kayit !== 'object' || kayit === null) continue
    const kurus = kaynakSayisi((kayit as Record<string, unknown>)['Satış'])
    if (kurus != null) sonuc[t.tur] = { kurus, tarih, kaynak: 'truncgil' }
  }
  return sonuc
}

/** Saklanan fiyat kaydını doğrular (ayarlar tablosundan ya da yedekten gelir). */
export function fiyatlarOku(deger: unknown): Fiyatlar {
  if (typeof deger !== 'object' || deger === null) return {}
  const sonuc: Fiyatlar = {}
  for (const t of ALTIN_TURLERI) {
    const f = (deger as Record<string, unknown>)[t.tur]
    if (typeof f !== 'object' || f === null) continue
    const { kurus, tarih, kaynak } = f as Record<string, unknown>
    if (typeof kurus === 'number' && Number.isInteger(kurus) && kurus >= EN_AZ && kurus <= EN_COK &&
      typeof tarih === 'string' && (kaynak === 'truncgil' || kaynak === 'elle')) {
      sonuc[t.tur] = { kurus, tarih, kaynak }
    }
  }
  return sonuc
}

/** Yeni çekilen fiyatlar eskisinin yerine geçer; gelmeyen tür eski fiyatını korur. */
export function fiyatBirlestir(eski: Fiyatlar, yeni: Fiyatlar): Fiyatlar {
  return { ...eski, ...yeni }
}

/** Adet girdisi: "2,5" ya da "3". Gram dışı türde yalnız tam sayı. Geçersizse null. */
export function adetCoz(girdi: string, ondalik: boolean): number | null {
  const s = girdi.trim().replace(',', '.')
  if (s === '') return 0
  const kalip = ondalik ? /^\d{1,6}(\.\d{1,3})?$/ : /^\d{1,6}$/
  return kalip.test(s) ? Number(s) : null
}

export interface AltinSatiri {
  tur: AltinTuru
  adet: number
  fiyat?: Fiyat
  /** Kuruş; fiyat yoksa null. */
  deger: number | null
}

/** Tür başına TL karşılığı ve toplam. Fiyatı olmayan tür toplama girmez, `eksik` sayılır. */
export function altinToplam(varliklar: Varlik[], fiyatlar: Fiyatlar) {
  const adetler = new Map<AltinTuru, number>()
  for (const v of varliklar) adetler.set(v.tur, (adetler.get(v.tur) ?? 0) + v.adet)
  let toplam = 0
  let eksik = 0
  const satirlar: AltinSatiri[] = ALTIN_TURLERI.map(({ tur }) => {
    const adet = adetler.get(tur) ?? 0
    const fiyat = fiyatlar[tur]
    const deger = fiyat ? Math.round(adet * fiyat.kurus) : null
    if (adet > 0) {
      if (deger == null) eksik++
      else toplam += deger
    }
    return { tur, adet, fiyat, deger }
  })
  return { satirlar, toplam, eksik, varMi: satirlar.some((s) => s.adet > 0) }
}

/** "2026-12-08 14:15" → "8 Ara 14:15". */
export function fiyatTarihi(tarih: string): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d:\d\d))?/.exec(tarih)
  if (!m) return tarih
  const aylar = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  return `${Number(m[3])} ${aylar[Number(m[2]) - 1]}${m[4] ? ` ${m[4]}` : ''}`
}

/** Fiyatların durumu: en yeni tarih ve kaynak. */
export function fiyatDurumu(fiyatlar: Fiyatlar): string {
  const liste = Object.values(fiyatlar)
  if (liste.length === 0) return 'Fiyat yok. İnternete bağlan ya da birim fiyatı elle gir.'
  const en = liste.reduce((a, b) => (a.tarih >= b.tarih ? a : b))
  const elle = liste.some((f) => f.kaynak === 'elle')
  return `Satış fiyatı, ${fiyatTarihi(en.tarih)}${elle ? ' · bir kısmı elle' : ''}`
}
