// Kategori bütçesi: gider kategorisi başına maaş dönemi sınırı (kuruş).
// Sayım rapor.ts ile aynı: transfer ve hesap dışı (emanet) kategori gider sayılmaz.

import type { Islem, Kategori } from './defter'
import type { Donem } from './rapor'
import { gunFarki, isoCoz } from './tarih'

/** Kategori kimliği (metin) → dönem sınırı (kuruş). `ayarlar` içinde `butce` anahtarıyla durur. */
export type Butceler = Record<string, number>

// Makul aralık: 1 TL – 10 milyon TL.
const EN_AZ = 100
const EN_COK = 1_000_000_000

/** Saklanan bütçe kaydını doğrular (ayarlar tablosundan ya da yedekten gelir). */
export function butceOku(deger: unknown): Butceler {
  if (typeof deger !== 'object' || deger === null || Array.isArray(deger)) return {}
  const sonuc: Butceler = {}
  for (const [k, v] of Object.entries(deger)) {
    if (/^\d+$/.test(k) && typeof v === 'number' && Number.isInteger(v) && v >= EN_AZ && v <= EN_COK) sonuc[k] = v
  }
  return sonuc
}

export type ButceDurumu = 'yolunda' | 'hizli' | 'dolmak' | 'asti'

export interface ButceSatiri {
  kategori: Kategori
  sinir: number
  harcanan: number
  /** Sınır − harcanan; aşımda eksi. */
  kalan: number
  /** Harcanan / sınır. */
  oran: number
  /** Dönemin geçen kısmı (0–1), bugün dahil. */
  zamanOrani: number
  /** Bu hızla dönem sonu tahmini; ilk 7 günde null (az veri). */
  tahmin: number | null
  /** Kalan günlere düşen pay (bugün dahil); kalan yoksa null. */
  gunluk: number | null
  durum: ButceDurumu
}

/** Dönemdeki sayılan gider, kategori başına. */
export function kategoriGiderleri(islemler: Islem[], kategoriler: Kategori[], donem: Donem): Map<number, number> {
  const disari = new Set(kategoriler.filter((k) => k.hesapDisi).map((k) => k.id))
  const m = new Map<number, number>()
  for (const i of islemler) {
    if (i.tur !== 'gider' || i.kategoriId == null || disari.has(i.kategoriId)) continue
    if (i.tarih < donem.bas || i.tarih > donem.son) continue
    m.set(i.kategoriId, (m.get(i.kategoriId) ?? 0) + i.tutar)
  }
  return m
}

const DURUM_SIRASI: Record<ButceDurumu, number> = { asti: 0, dolmak: 1, hizli: 2, yolunda: 3 }

/** Bütçesi olan kategorilerin dönem durumu. Önce aşan, sonra dolmak üzere olan, sonra hızlı giden. */
export function butceHesapla(
  kategoriler: Kategori[], islemler: Islem[], butceler: Butceler, donem: Donem, bugun: string,
): ButceSatiri[] {
  const gider = kategoriGiderleri(islemler, kategoriler, donem)
  const toplamGun = gunFarki(isoCoz(donem.bas), isoCoz(donem.son)) + 1
  const gecenGun = Math.min(toplamGun, Math.max(1, gunFarki(isoCoz(donem.bas), isoCoz(bugun)) + 1))
  const kalanGun = toplamGun - gecenGun + 1
  const zamanOrani = gecenGun / toplamGun
  const satirlar: ButceSatiri[] = []
  for (const k of kategoriler) {
    const sinir = k.id != null && k.tur === 'gider' && !k.hesapDisi ? butceler[String(k.id)] : undefined
    if (!sinir) continue
    const harcanan = gider.get(k.id!) ?? 0
    const kalan = sinir - harcanan
    const oran = harcanan / sinir
    const durum: ButceDurumu = harcanan > sinir ? 'asti'
      : oran >= 0.8 ? 'dolmak'
        : gecenGun >= 3 && oran > zamanOrani + 0.1 ? 'hizli'
          : 'yolunda'
    satirlar.push({
      kategori: k, sinir, harcanan, kalan, oran, zamanOrani,
      tahmin: gecenGun >= 7 ? Math.round((harcanan / gecenGun) * toplamGun) : null,
      gunluk: kalan > 0 ? Math.floor(kalan / kalanGun) : null,
      durum,
    })
  }
  return satirlar.sort((a, b) => DURUM_SIRASI[a.durum] - DURUM_SIRASI[b.durum] || b.oran - a.oran)
}

/** Yeni sınır önerisi: bu ve önceki dönemin büyüğü, 100 TL'ye yukarı yuvarlanmış. Gider yoksa null. */
export function sinirOnerisi(bu: number, onceki: number): number | null {
  const en = Math.max(bu, onceki)
  return en > 0 ? Math.ceil(en / 10_000) * 10_000 : null
}

/**
 * Bir gider kaydı eşik geçtiyse kısa uyarı: sınırı aştı ya da %80'i geçti.
 * `once` ve `sonra` kayıttan önceki ve sonraki dönem harcaması (kuruş).
 */
export function esikUyarisi(ad: string, sinir: number, once: number, sonra: number, tl: (k: number) => string): string | null {
  if (sonra > sinir) return `${ad} bütçesi ${tl(sonra - sinir)} TL aşıldı`
  if (sonra >= sinir * 0.8 && once < sinir * 0.8) return `${ad} bütçesi %${Math.floor((sonra / sinir) * 100)} doldu`
  return null
}
