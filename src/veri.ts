import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from './db'
import { hedefOku } from './lib/akis'
import { fiyatlarOku } from './lib/altin'
import { listeOku, type Kalem } from './lib/alisveris'
import { butceOku } from './lib/butce'
import { planOku, type YemekPlani } from './lib/yemek'

export function useVeri() {
  return useLiveQuery(async () => {
    const [hesaplar, kategoriler, islemler, maas, varliklar, fiyat, sonYedek, duzenliler, butce, alisveris, yemekPlan, birikimHedefi] = await Promise.all([
      db.hesaplar.orderBy('sira').toArray(),
      db.kategoriler.orderBy('sira').toArray(),
      db.islemler.orderBy('tarih').reverse().toArray(),
      db.ayarlar.get('maasGunu'),
      db.varliklar.toArray(),
      db.ayarlar.get('altinFiyat'),
      db.ayarlar.get('sonYedek'),
      db.duzenliler.toArray(),
      db.ayarlar.get('butce'),
      db.ayarlar.get('alisveris'),
      db.ayarlar.get('yemekPlan'),
      db.ayarlar.get('birikimHedefi'),
    ])
    return {
      hesaplar, kategoriler, islemler, varliklar, duzenliler,
      maasGunu: Number(maas?.deger ?? 1),
      fiyatlar: fiyatlarOku(fiyat?.deger),
      sonYedek: typeof sonYedek?.deger === 'number' ? sonYedek.deger : undefined,
      butceler: butceOku(butce?.deger),
      alisveris: listeOku(alisveris?.deger),
      yemekPlani: planOku(yemekPlan?.deger),
      birikimHedefi: hedefOku(birikimHedefi?.deger),
    }
  })
}

export type Veri = NonNullable<ReturnType<typeof useVeri>>

/** Listeyi en güncel hâliyle okuyup değiştirir: yenileme sürerken işaretlenen kalem kaybolmaz. */
export const listeDegistir = (f: (liste: Kalem[]) => Kalem[]) =>
  db.transaction('rw', db.ayarlar, async () => {
    const liste = listeOku((await db.ayarlar.get('alisveris'))?.deger)
    await db.ayarlar.put({ anahtar: 'alisveris', deger: f(liste) })
  })

export const yemekDegistir = (f: (plan: YemekPlani) => YemekPlani) =>
  db.transaction('rw', db.ayarlar, async () => {
    const plan = planOku((await db.ayarlar.get('yemekPlan'))?.deger)
    await db.ayarlar.put({ anahtar: 'yemekPlan', deger: f(plan) })
  })

// Basit hash yönlendirme: #/islemler, #/ekle, #/ekle/12, #/hesaplar, #/hesap/3
let icGecis = 0

export function useRota(): string[] {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const f = () => setHash(location.hash)
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

export function git(yol: string) {
  icGecis++
  location.hash = '/' + yol
}

/** Android geri tuşu: ana ekrandaysa false (uygulama kapanır), değilse bir adım geri. */
export function donanimGeri(gecmisVar: boolean): boolean {
  if (location.hash.replace(/^#\/?/, '') === '') return false
  if (gecmisVar) {
    if (icGecis > 0) icGecis--
    history.back()
  } else {
    location.replace('#/')
  }
  return true
}

/** Uygulama içinden gelindiyse bir adım geri; doğrudan açıldıysa ana ekrana. */
export function geri() {
  if (icGecis > 0) {
    icGecis--
    history.back()
  } else {
    location.replace('#/')
  }
}
