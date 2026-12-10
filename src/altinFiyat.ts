import { db } from './db'
import { FIYAT_ADRESI, fiyatBirlestir, fiyatCoz, fiyatlarOku, type Fiyatlar } from './lib/altin'

export const FIYAT_ANAHTARI = 'altinFiyat'
const SON_DENEME = 'altinFiyatDeneme'
/** Otomatik çekme en sık bu aralıkta olur; "Yenile" düğmesi beklemez. */
const ARALIK_MS = 30 * 60 * 1000

export async function saklananFiyatlar(): Promise<Fiyatlar> {
  return fiyatlarOku((await db.ayarlar.get(FIYAT_ANAHTARI))?.deger)
}

export async function fiyatKaydet(yeni: Fiyatlar) {
  const eski = await saklananFiyatlar()
  await db.ayarlar.put({ anahtar: FIYAT_ANAHTARI, deger: fiyatBirlestir(eski, yeni) })
}

/**
 * Güncel fiyatı çeker ve önbelleğe yazar. İnternet yoksa ya da kaynak bozuksa
 * önbellek olduğu gibi kalır. Dönen değer: kaç tür güncellendi.
 */
export async function fiyatCek(zorla = false): Promise<number> {
  if (!navigator.onLine) return 0
  if (!zorla) {
    const son = Number((await db.ayarlar.get(SON_DENEME))?.deger ?? 0)
    if (Date.now() - son < ARALIK_MS) return 0
  }
  await db.ayarlar.put({ anahtar: SON_DENEME, deger: Date.now() })
  const iptal = new AbortController()
  const zaman = setTimeout(() => iptal.abort(), 8000)
  try {
    const yanit = await fetch(FIYAT_ADRESI, { signal: iptal.signal, cache: 'no-store' })
    if (!yanit.ok) return 0
    const yeni = fiyatCoz(await yanit.json())
    const sayi = Object.keys(yeni).length
    if (sayi > 0) await fiyatKaydet(yeni)
    return sayi
  } catch {
    return 0
  } finally {
    clearTimeout(zaman)
  }
}
