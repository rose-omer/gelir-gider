import type { Hesap } from './defter'
import type { Duzenli } from './duzenli'
import { gunFarki, isoCoz } from './tarih'

// Alışveriş listesi: her kalem bir sıklıkla alınır; fiyat Yunus Online arama sayfasından okunur.
// Liste `ayarlar.alisveris` içinde durur, yedeğe girer.

export type Siklik = 7 | 14 | 30

export const SIKLIKLAR: { gun: Siklik; ad: string }[] = [
  { gun: 7, ad: 'Her hafta' },
  { gun: 14, ad: '2 haftada' },
  { gun: 30, ad: 'Ayda bir' },
]

/** Aylık ortalamada bir kalemin kaç kez alındığı. */
const AYDA: Record<Siklik, number> = { 7: 52 / 12, 14: 26 / 12, 30: 1 }

/** Alım günü kaymasına pay: hafta sonu yerine cuma alışverişi de sıradakini sayar. */
const PAY = 2

export interface Kalem {
  id: string
  ad: string
  /** Sitedeki ürün adı. Fiyat yenilemede arama terimi olur. */
  urun?: string
  /** Ürün sayfası yolu, ör. `/ornek-urun-500-gr-p-123`. Eşleşmede önce bu aranır. */
  yol?: string
  /** Kuruş, birim fiyat. */
  fiyat?: number
  /** Bir önceki fiyat; son yenilemede değiştiyse fark gösterilir. */
  oncekiFiyat?: number
  /** Fiyatın okunduğu an (ms). */
  fiyatZamani?: number
  /** Son yenilemede sitede bulunamadı. */
  bulunamadi?: boolean
  /** Kaç birim: 3 paket, 1,5 kg. */
  miktar: number
  siklik: Siklik
  /** YYYY-AA-GG. Son alındığı gün. */
  sonAlim?: string
  /** Bugünkü işaret geri alınırsa dönülecek gün. */
  oncekiAlim?: string
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const sayi = (d: unknown): d is number => typeof d === 'number' && Number.isFinite(d)
const tamKurus = (d: unknown) => (sayi(d) && Number.isInteger(d) && d >= 0 && d <= 1_000_000_00 ? d : undefined)
const metin = (d: unknown, uzunluk = 120) => (typeof d === 'string' && d.trim() ? d.trim().slice(0, uzunluk) : undefined)
const tarih = (d: unknown) => (typeof d === 'string' && ISO.test(d) ? d : undefined)

/** Saklanan değeri doğrular; bozuk kalem atlanır. */
export function listeOku(deger: unknown): Kalem[] {
  if (!Array.isArray(deger)) return []
  const liste: Kalem[] = []
  const goruldu = new Set<string>()
  for (const h of deger) {
    if (!h || typeof h !== 'object') continue
    const k = h as Record<string, unknown>
    const id = metin(k.id, 40)
    const ad = metin(k.ad, 60)
    const siklik = k.siklik === 7 || k.siklik === 14 || k.siklik === 30 ? k.siklik : undefined
    const miktar = sayi(k.miktar) && k.miktar > 0 && k.miktar <= 1000 ? k.miktar : undefined
    if (!id || !ad || !siklik || miktar == null || goruldu.has(id)) continue
    goruldu.add(id)
    liste.push({
      id, ad, miktar, siklik,
      urun: metin(k.urun),
      yol: typeof k.yol === 'string' && /^\/[\w./%-]+$/.test(k.yol) ? k.yol : undefined,
      fiyat: tamKurus(k.fiyat),
      oncekiFiyat: tamKurus(k.oncekiFiyat),
      fiyatZamani: sayi(k.fiyatZamani) ? k.fiyatZamani : undefined,
      bulunamadi: k.bulunamadi === true || undefined,
      sonAlim: tarih(k.sonAlim),
      oncekiAlim: tarih(k.oncekiAlim),
    })
  }
  return liste
}

export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** Kalemin bu alımdaki tutarı (kuruş). Fiyat yoksa 0. */
export const kalemTutari = (k: Kalem) => (k.fiyat != null ? Math.round(k.fiyat * k.miktar) : 0)

/** Bugün alındı mı (işaretli). */
export const alindi = (k: Kalem, bugun: string) => k.sonAlim === bugun

/** Kalemin sırasının gelmesine kaç gün var. 0 ya da eksi: bu alışverişte. */
export function kalanGun(k: Kalem, bugun: string): number {
  if (!k.sonAlim || k.sonAlim === bugun) return 0
  return k.siklik - PAY - gunFarki(isoCoz(k.sonAlim), isoCoz(bugun))
}

export const siradaMi = (k: Kalem, bugun: string) => kalanGun(k, bugun) <= 0

/** İşareti değiştirir: alındıysa geri alır, alınmadıysa bugün alındı yapar. */
export function isaretle(k: Kalem, bugun: string): Kalem {
  if (k.sonAlim === bugun) return { ...k, sonAlim: k.oncekiAlim, oncekiAlim: undefined }
  return { ...k, sonAlim: bugun, oncekiAlim: k.sonAlim }
}

export interface ListeOzeti {
  /** Bu alışverişteki kalemler (sırası gelen ve bugün alınan). */
  sirada: Kalem[]
  sonra: Kalem[]
  /** Kuruş: bu alışverişin tahmini tutarı. */
  alisveris: number
  /** Kuruş: bugün işaretlenenlerin tutarı. */
  alinan: number
  /** Kuruş: aylık ortalama. */
  aylik: number
  fiyatsiz: number
}

export function listeOzeti(liste: Kalem[], bugun: string): ListeOzeti {
  const sirada: Kalem[] = []
  const sonra: Kalem[] = []
  let alisveris = 0, alinan = 0, aylik = 0, fiyatsiz = 0
  for (const k of liste) {
    const t = kalemTutari(k)
    aylik += t * AYDA[k.siklik]
    if (k.fiyat == null) fiyatsiz++
    if (siradaMi(k, bugun)) {
      sirada.push(k)
      alisveris += t
      if (alindi(k, bugun)) alinan += t
    } else sonra.push(k)
  }
  sonra.sort((a, b) => kalanGun(a, bugun) - kalanGun(b, bugun))
  return { sirada, sonra, alisveris, alinan, aylik: Math.round(aylik), fiyatsiz }
}

export const yemekKarti = (hesaplar: Hesap[]) => hesaplar.find((h) => h.tur === 'yemek' && h.durum !== 'pasif')

/** Kuruş: yemek kartına her ay yatan düzenli gelir. */
export function yemekYuklemesi(hesaplar: Hesap[], duzenliler: Duzenli[]): number {
  const kart = yemekKarti(hesaplar)
  return kart ? duzenliler.filter((d) => d.durum === 'etkin' && d.tur === 'gelir' && d.hesapId === kart.id).reduce((t, d) => t + d.tutar, 0) : 0
}

// --- Yunus Online arama sayfası ---

export const ARAMA_ADRESI = 'https://www.yunusonline.com/search-q/'
export const aramaAdresi = (terim: string) => ARAMA_ADRESI + encodeURIComponent(terim.trim())

export interface SiteUrunu {
  ad: string
  /** Kuruş. */
  fiyat: number
  yol: string
}

const VARLIK: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }

export function varlikCoz(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (t, a: string) => VARLIK[a.toLowerCase()] ?? t)
}

/** "44.90", "1.234,56", "44,90" → kuruş; okunamazsa null. */
export function fiyatCoz(s: string): number | null {
  const t = s.trim()
  let n: number
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) n = Number(t.replace(/\./g, '').replace(',', '.'))
  else if (/^\d+,\d{1,2}$/.test(t)) n = Number(t.replace(',', '.'))
  else if (/^\d+(\.\d{1,2})?$/.test(t)) n = Number(t)
  else return null
  return n > 0 ? Math.round(n * 100) : null
}

/** Arama sonucu HTML'inden ürün kartlarını çıkarır. İndirimli kartta düşük fiyat alınır. */
export function urunleriAyikla(html: string): SiteUrunu[] {
  const urunler: SiteUrunu[] = []
  for (const parca of html.split('product-cart-wrap').slice(1)) {
    const kart = parca.split('product-card-bottom')[0]
    const ad = kart.match(/alt="([^"]+)"/)?.[1]
    const yol = kart.match(/href="(\/[^"]*-p-\d+)"/)?.[1]
    const fiyatlar = [...kart.matchAll(/([\d.,]+)\s*(?:₺|TL)/g)].map((m) => fiyatCoz(m[1])).filter((f): f is number => f != null)
    if (!ad || !yol || !fiyatlar.length) continue
    urunler.push({ ad: varlikCoz(ad).replace(/\s+/g, ' ').trim(), fiyat: Math.min(...fiyatlar), yol })
  }
  return urunler
}

const HARF: Record<string, string> = { İ: 'I', I: 'I', Ş: 'S', Ğ: 'G', Ü: 'U', Ö: 'O', Ç: 'C' }

/** Ad karşılaştırması için: büyük harf, Türkçe harf ASCII, tek boşluk, sondaki nokta yok. */
export const adNormal = (s: string) =>
  s.toLocaleUpperCase('tr').replace(/[İIŞĞÜÖÇ]/g, (h) => HARF[h]).replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim()

const BIRIM = /^(G|GR|KG|L|LT|ML|CC|LI|LU|ADET|X)$/

/**
 * Yenileme için arama terimi: ürün adının sayı ve birim olmayan ilk üç kelimesi.
 * Site, sayı içeren çok kelimeli aramada cevap vermiyor; eşleşmeyi `yol` yapar.
 */
export function aramaTerimi(urun: string): string {
  return varlikCoz(urun).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
    .filter((w) => w && !/\d/.test(w) && !BIRIM.test(adNormal(w)))
    .slice(0, 3).join(' ')
}

/** Kalemin ürününü arama sonucunda bulur: önce yol, sonra ad. */
export function eslestir(urunler: SiteUrunu[], k: Pick<Kalem, 'yol' | 'urun'>): SiteUrunu | undefined {
  if (k.yol) {
    const u = urunler.find((x) => x.yol === k.yol)
    if (u) return u
  }
  if (!k.urun) return undefined
  const ad = adNormal(k.urun)
  return urunler.find((x) => adNormal(x.ad) === ad)
}

/** Yenileme sonucunu kaleme işler. */
export function fiyatIsle(k: Kalem, u: SiteUrunu | undefined, zaman: number): Kalem {
  if (!u) return { ...k, bulunamadi: true }
  return {
    ...k, urun: u.ad, yol: u.yol, fiyat: u.fiyat, fiyatZamani: zaman, bulunamadi: undefined,
    oncekiFiyat: k.fiyat != null && k.fiyat !== u.fiyat ? k.fiyat : undefined,
  }
}
