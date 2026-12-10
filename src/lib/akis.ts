// Para nereye gitti, almasaydın ne olurdu ve birikim hedefi.
// Saf: veri ve bugün dışarıdan gelir. Kalan para ödeme planından okunur; yatırım önerisi vermez.

import { adNormal } from './alisveris'
import { taksitBul } from './banka'
import { bakiyeler, borcHesabi, haritalar, ozet, type Hesap, type Islem } from './defter'
import { aylikTarihler, duzenliVadeleri, type Duzenli } from './duzenli'
import { kesimTarihi, seninPara, type Plan, type PlanGirdi } from './plan'
import type { Donem } from './rapor'
import { gunEkle, gunFarki, isoCoz } from './tarih'

type Girdi = Pick<PlanGirdi, 'hesaplar' | 'kategoriler' | 'islemler' | 'duzenliler'>

const EV = new Set(['kira', 'aidat', 'elektrik', 'dogalgaz', 'su', 'internet'])
const GRUP_IKON: Record<string, GrupId> = { market: 'mutfak', yemek: 'mutfak', yakit: 'yol', ulasim: 'yol', abonelik: 'taksit' }

export type GrupId = 'ev' | 'taksit' | 'mutfak' | 'yol' | 'diger'
export const GRUPLAR: { id: GrupId; ad: string; ikon: string }[] = [
  { id: 'ev', ad: 'Ev ve faturalar', ikon: 'kira' },
  { id: 'taksit', ad: 'Taksit ve abonelik', ikon: 'abonelik' },
  { id: 'mutfak', ad: 'Market ve yemek', ikon: 'market' },
  { id: 'yol', ad: 'Yol ve yakıt', ikon: 'yakit' },
  { id: 'diger', ad: 'Diğer', ikon: 'diger' },
]

/** Dönemin sayılan giderleri; transfer ve emanet yok. `duzenli`: kira, fatura, taksit gibi bir tanımı karşılıyor. */
export function giderler(v: Girdi, donem: Donem) {
  const { kategoriHaritasi } = haritalar(v.hesaplar, v.kategoriler)
  const eslesen = new Map<number, Duzenli>()
  for (const o of duzenliVadeleri(v.duzenliler, v.islemler, gunEkle(donem.bas, -31), gunEkle(donem.son, 31))) {
    if (o.islem?.id != null) eslesen.set(o.islem.id, o.duzenli!)
  }
  return v.islemler.flatMap((i) => {
    if (i.tur !== 'gider' || i.tarih < donem.bas || i.tarih > donem.son) return []
    const kategori = i.kategoriId != null ? kategoriHaritasi.get(i.kategoriId) : undefined
    if (kategori?.hesapDisi) return []
    const d = i.id != null ? eslesen.get(i.id) : undefined
    const taksit = d?.etiket === 'taksit' || d?.etiket === 'abonelik' || taksitBul(i.not ?? '') != null
    const ikon = kategori?.ikon ?? 'diger'
    const grup: GrupId = taksit ? 'taksit' : EV.has(ikon) ? 'ev' : GRUP_IKON[ikon] ?? 'diger'
    return [{ islem: i, grup, zorunlu: !!d || taksit || grup === 'ev' || ikon === 'saglik' }]
  })
}

export interface AkisAdimi {
  id: GrupId
  ad: string
  ikon: string
  tutar: number
  /** Bu adımdan sonra gelirden kalan; eksiye düşebilir. */
  kalan: number
}

/** Gelirden başlayıp her grupta azalan para. Toplamlar rapordaki gelir ve giderle aynıdır. */
export function paraAkisi(v: Girdi, donem: Donem): { gelir: number; kalan: number; adimlar: AkisAdimi[] } {
  const { gelir } = ozet(v.islemler, v.kategoriler, donem.bas, donem.son)
  const toplam = new Map<GrupId, number>()
  for (const g of giderler(v, donem)) toplam.set(g.grup, (toplam.get(g.grup) ?? 0) + g.islem.tutar)
  let kalan = gelir
  const adimlar = GRUPLAR.flatMap((g) => {
    const tutar = toplam.get(g.id) ?? 0
    if (!tutar) return []
    kalan -= tutar
    return [{ ...g, tutar, kalan }]
  })
  return { gelir, kalan, adimlar }
}

/** Kaydın notundaki yer: " · " sonrası ve taksit numarası atılır. */
export const yerAdi = (not: string | undefined) => (not ?? '').split(' · ')[0].replace(/\(\d+\/\d+\)/g, '').replace(/\s+/g, ' ').trim()

export interface Yer {
  ad: string
  tutar: number
  adet: number
}

/** En çok para giden yerler. Notu olmayan ve zorunlu gider sayılmaz. */
export function enCokYerler(v: Girdi, donem: Donem, sinir = 5): Yer[] {
  const m = new Map<string, Yer>()
  for (const { islem, zorunlu } of giderler(v, donem)) {
    const ad = yerAdi(islem.not)
    if (zorunlu || !ad) continue
    const y = m.get(adNormal(ad)) ?? { ad, tutar: 0, adet: 0 }
    m.set(adNormal(ad), { ...y, tutar: y.tutar + islem.tutar, adet: y.adet + 1 })
  }
  return [...m.values()].sort((a, b) => b.tutar - a.tutar).slice(0, sinir)
}

/** Vazgeçilebilir giderler, büyükten küçüğe. Kira, fatura, taksit, abonelik, sağlık ve emanet yok. */
export const vazgecilebilir = (v: Girdi, donem: Donem): Islem[] =>
  giderler(v, donem).filter((g) => !g.zorunlu).map((g) => g.islem).sort((a, b) => b.tutar - a.tutar || b.tarih.localeCompare(a.tarih))

export interface Etki {
  /** Maaşa kadar cepte kalacak paraya eklenirdi. */
  simdi: number
  /** Sonraki maaştan ödenecek kart borcundan düşerdi. */
  sonra: number
  /** Yemek kartında kalırdı. */
  yemek: number
  toplam: number
  /** Bugün ekranındaki "Senin" ve günlük harcanabilir: şimdiki hâl ve almasaydın. */
  senin: [number, number]
  gunluk: [number, number]
}

/** Kart harcamasının ödendiği gün; kart değilse ya da günleri yoksa harcama günü. */
function odendigiGun(i: Islem, h: Hesap | undefined): string {
  if (!h || !borcHesabi(h.tur) || !h.kesimGunu || !h.sonOdemeGunu) return i.tarih
  return aylikTarihler(h.sonOdemeGunu, i.tarih, gunEkle(i.tarih, 75)).find((t) => kesimTarihi(t, h.kesimGunu!) >= i.tarih) ?? i.tarih
}

/** Seçilen giderler hiç yapılmasaydı bugün ne değişirdi. */
export function almasaydin(secilen: Islem[], hesaplar: Hesap[], plan: Pick<Plan, 'ozet' | 'maas1' | 'son'>): Etki {
  const hh = new Map(hesaplar.map((h) => [h.id!, h]))
  const { ozet: o } = plan
  // "Senin" maaş gününde bütün ufku, başka gün ilk maaşın öncesini kapsar.
  const sinir = o.maasaKalanGun === 0 ? plan.son : gunEkle(plan.maas1, -1)
  let simdi = 0, sonra = 0, yemek = 0
  for (const i of secilen) {
    const h = hh.get(i.hesapId)
    if (h?.tur === 'yemek') yemek += i.tutar
    else if (odendigiGun(i, h) <= sinir) simdi += i.tutar
    else sonra += i.tutar
  }
  const senin = seninPara(o)
  const gun = o.maasaKalanGun === 0 ? o.gun : o.maasaKalanGun
  return {
    simdi, sonra, yemek, toplam: simdi + sonra + yemek,
    senin: [senin, senin + simdi],
    gunluk: [o.maasaKadarGunluk, Math.floor((senin + simdi) / Math.max(1, gun))],
  }
}

/** Kuruş. Geçersiz ya da boş değer: hedef yok. */
export const hedefOku = (d: unknown): number | undefined => (typeof d === 'number' && Number.isInteger(d) && d > 0 ? d : undefined)

export interface Birikim {
  /** Birikim hesaplarındaki para. */
  kenarda: number
  hesapVar: boolean
  /** Önerilen nakit hedefi: önceki dönemin bir aya tamamlanmış gideri, 1.000 TL'ye yuvarlı. */
  oneri?: number
  /** Önceki dönemde düzenli olmayan günlük harcama (yemek kartı hariç). */
  gunlukHarcama?: number
  /** Maaşa kadar "Senin" − aynı hızla harcama. Eksi olabilir. */
  ayrilabilir?: number
}

export function birikimDurumu(v: Girdi, onceki: Donem, plan: Pick<Plan, 'ozet'>): Birikim {
  const bakiye = bakiyeler(v.hesaplar, v.islemler)
  const hesaplar = v.hesaplar.filter((h) => h.tur === 'birikim' && h.durum !== 'pasif')
  const sonuc: Birikim = { kenarda: hesaplar.reduce((t, h) => t + (bakiye.get(h.id!) ?? 0), 0), hesapVar: hesaplar.length > 0 }

  // Kayıtlar dönemin ortasında başladıysa yalnız kayıtlı günler sayılır; bir haftadan azı yetmez.
  const ilk = v.islemler.reduce((m, i) => (!m || i.tarih < m ? i.tarih : m), '')
  if (!ilk || ilk > onceki.son) return sonuc
  const gun = gunFarki(isoCoz(ilk > onceki.bas ? ilk : onceki.bas), isoCoz(onceki.son)) + 1
  if (gun < 7) return sonuc
  const yemek = new Set(v.hesaplar.filter((h) => h.tur === 'yemek').map((h) => h.id))
  const liste = giderler(v, onceki).filter((g) => !yemek.has(g.islem.hesapId))
  const topla = (l: typeof liste) => l.reduce((t, g) => t + g.islem.tutar, 0)
  const donemGunu = gunFarki(isoCoz(onceki.bas), isoCoz(onceki.son)) + 1
  const zorunlu = topla(liste.filter((g) => g.zorunlu))
  sonuc.gunlukHarcama = Math.round((topla(liste) - zorunlu) / gun)
  const aylik = zorunlu + sonuc.gunlukHarcama * donemGunu
  if (aylik > 0) sonuc.oneri = Math.ceil(aylik / 100_000) * 100_000
  const kalanGun = plan.ozet.maasaKalanGun || plan.ozet.gun
  sonuc.ayrilabilir = seninPara(plan.ozet) - sonuc.gunlukHarcama * kalanGun
  return sonuc
}
