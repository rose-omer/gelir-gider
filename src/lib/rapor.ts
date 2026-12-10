import { bakiyeler, borcHesabi, haritalar, ozet, type Hesap, type Islem, type Kategori } from './defter'
import { AYLAR, ayinGunu, isoTarih, maasDonemi } from './tarih'

export type DonemTuru = 'maas' | 'takvim'

/** Rapor dönemi. `bas` ve `son` dahil, YYYY-AA-GG. */
export interface Donem {
  bas: string
  son: string
  etiket: string
}

const kisa = (d: Date) => `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`
const dunu = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)

/** Bugünü içeren dönemden `kayma` kadar önceki (−) ya da sonraki (+) dönem. */
export function donemBul(tur: DonemTuru, bugun: Date, maasGunu: number, kayma = 0): Donem {
  if (tur === 'takvim') {
    const bas = new Date(bugun.getFullYear(), bugun.getMonth() + kayma, 1)
    const son = new Date(bas.getFullYear(), bas.getMonth() + 1, 0)
    return { bas: isoTarih(bas), son: isoTarih(son), etiket: `${AYLAR[bas.getMonth()]} ${bas.getFullYear()}` }
  }
  const simdiki = maasDonemi(bugun, maasGunu)
  const { bas, son } = kayma === 0
    ? simdiki
    : maasDonemi(ayinGunu(simdiki.bas.getFullYear(), simdiki.bas.getMonth() + kayma, maasGunu), maasGunu)
  const bitis = dunu(son)
  const yil = bas.getFullYear() !== bitis.getFullYear() ? ` ${bitis.getFullYear()}` : ''
  return { bas: isoTarih(bas), son: isoTarih(bitis), etiket: `${kisa(bas)} – ${kisa(bitis)}${yil}` }
}

export interface KategoriPayi {
  /** Kategorisiz gider için null. */
  kategoriId: number | null
  ad: string
  ikon: string
  tutar: number
  /** 0–1 arası, dönem giderine oranı. */
  pay: number
  onceki: number
}

export interface HesapDegisimi {
  hesap: Hesap
  bas: number
  son: number
  degisim: number
}

export interface Rapor {
  gelir: number
  gider: number
  kalan: number
  onceki: { gelir: number; gider: number; kalan: number }
  kategoriler: KategoriPayi[]
  enBuyuk: Islem[]
  hesaplar: HesapDegisimi[]
  borc: { bas: number; son: number }
}

const icinde = (i: Islem, d: Donem) => i.tarih >= d.bas && i.tarih <= d.son

/** Dönem raporu. Transfer ve hesap dışı (emanet) kategori gider sayılmaz. */
export function raporHazirla(
  hesaplar: Hesap[],
  kategoriler: Kategori[],
  islemler: Islem[],
  donem: Donem,
  onceki: Donem,
): Rapor {
  const { kategoriHaritasi } = haritalar(hesaplar, kategoriler)
  const sayilanGider = (i: Islem) =>
    i.tur === 'gider' && !(i.kategoriId != null && kategoriHaritasi.get(i.kategoriId)?.hesapDisi)

  const toplam = (d: Donem) => {
    const m = new Map<number | null, number>()
    for (const i of islemler) {
      if (!icinde(i, d) || !sayilanGider(i)) continue
      const k = i.kategoriId != null && kategoriHaritasi.has(i.kategoriId) ? i.kategoriId : null
      m.set(k, (m.get(k) ?? 0) + i.tutar)
    }
    return m
  }
  const bu = toplam(donem)
  const eski = toplam(onceki)

  const o = ozet(islemler, kategoriler, donem.bas, donem.son)
  const kategoriListesi: KategoriPayi[] = [...new Set([...bu.keys(), ...eski.keys()])]
    .map((id) => {
      const k = id != null ? kategoriHaritasi.get(id) : undefined
      const tutar = bu.get(id) ?? 0
      return {
        kategoriId: id,
        ad: k?.ad ?? 'Kategorisiz',
        ikon: k?.ikon ?? 'diger',
        tutar,
        pay: o.gider > 0 ? tutar / o.gider : 0,
        onceki: eski.get(id) ?? 0,
      }
    })
    .sort((a, b) => b.tutar - a.tutar || b.onceki - a.onceki || a.ad.localeCompare(b.ad, 'tr'))

  const enBuyuk = islemler
    .filter((i) => icinde(i, donem) && sayilanGider(i))
    .sort((a, b) => b.tutar - a.tutar || a.tarih.localeCompare(b.tarih))
    .slice(0, 5)

  const basBakiye = bakiyeler(hesaplar, islemler.filter((i) => i.tarih < donem.bas))
  const sonBakiye = bakiyeler(hesaplar, islemler.filter((i) => i.tarih <= donem.son))
  const hesapListesi: HesapDegisimi[] = []
  const borc = { bas: 0, son: 0 }
  for (const h of hesaplar) {
    if (h.id == null) continue
    const b = basBakiye.get(h.id) ?? 0
    const s = sonBakiye.get(h.id) ?? 0
    if (h.durum === 'pasif' && b === s) continue
    hesapListesi.push({ hesap: h, bas: b, son: s, degisim: s - b })
    if (borcHesabi(h.tur)) {
      borc.bas += Math.max(0, -b)
      borc.son += Math.max(0, -s)
    }
  }

  return {
    ...o,
    onceki: ozet(islemler, kategoriler, onceki.bas, onceki.son),
    kategoriler: kategoriListesi,
    enBuyuk,
    hesaplar: hesapListesi,
    borc,
  }
}

/** Isı takvimi: harcama olan günler tutar sırasına göre dört eşit dilime ayrılır (1 az, 4 çok). */
export function isiDuzeyleri(gunler: Map<string, number>): Map<string, number> {
  const sirali = [...gunler.values()].filter((t) => t > 0).sort((a, b) => a - b)
  return new Map([...gunler].filter(([, t]) => t > 0).map(([g, t]) => [g, Math.ceil(((sirali.lastIndexOf(t) + 1) / sirali.length) * 4)]))
}
