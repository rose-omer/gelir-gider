// Yemek planı: günün menüsü, haftanın malzemesi ve alışveriş listesi.
// Saf: tarih ve kullanıcı seçimi dışarıdan gelir. Seçim `ayarlar.yemekPlan` içinde durur.

import { adNormal, kalemTutari, type Kalem } from './alisveris'
import { sayiKimlik, type Hatirlatma } from './duzenli'
import { gunEkle, gunFarki, isoCoz, isoTarih } from './tarih'
import {
  FIYAT_GUNU, MALZEMELER, MENU, MEYVE, OGLELER, TARIFLER,
  type Aksam, type GunMenusu, type Malzeme, type MalzemeId, type Miktarlar, type Ogle, type Tarif, type TarifId,
} from './yemekVeri'

export interface YemekPlani {
  /** YYYY-AA-GG → o gün için değiştirilen öğünler. */
  degisen: Record<string, Partial<GunMenusu>>
  /** Evde olduğu için listeye girmeyen malzemeler. */
  evde: MalzemeId[]
  bildirim: boolean
}

export const BOS_PLAN: YemekPlani = { degisen: {}, evde: [], bildirim: true }

/** A haftasının ilk cumartesisi. */
export const MENU_BASI = '2026-12-12'

const malzeme = (id: MalzemeId): Malzeme => MALZEMELER[id]
export const tarif = (id: TarifId): Tarif => TARIFLER[id]
const malzemeIdleri = Object.keys(MALZEMELER) as MalzemeId[]
/** Kendi tarifi olan öğle (sandviç gibi); kalan, dışarı ve yok için tanımsız. */
export const ogleTarifi = (o: Ogle): Tarif | undefined => (o === 'kalan' || o === 'disari' || o === 'yok' ? undefined : OGLELER[o])

const varMi = (o: object, k: unknown) => typeof k === 'string' && Object.keys(o).includes(k)
const ogleMi = (d: unknown): d is Ogle => d === 'kalan' || d === 'disari' || d === 'yok' || varMi(OGLELER, d)
const aksamMi = (d: unknown): d is Aksam => d === 'disari' || d === 'yok' || varMi(TARIFLER, d)

/** Saklanan değeri doğrular; tanınmayan öğün ve malzeme atlanır. */
export function planOku(deger: unknown): YemekPlani {
  if (!deger || typeof deger !== 'object') return BOS_PLAN
  const h = deger as Record<string, unknown>
  const degisen: YemekPlani['degisen'] = {}
  if (h.degisen && typeof h.degisen === 'object') {
    for (const [gun, d] of Object.entries(h.degisen as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(gun) || !d || typeof d !== 'object') continue
      const { ogle, aksam } = d as Record<string, unknown>
      const g: Partial<GunMenusu> = {}
      if (ogleMi(ogle)) g.ogle = ogle
      if (aksamMi(aksam)) g.aksam = aksam
      if (g.ogle || g.aksam) degisen[gun] = g
    }
  }
  const evde: unknown[] = Array.isArray(h.evde) ? h.evde : []
  return { degisen, evde: malzemeIdleri.filter((id) => evde.includes(id)), bildirim: h.bildirim !== false }
}

/** Günün bulunduğu haftanın cumartesisi. */
export const haftaBasi = (gun: string) => gunEkle(gun, -((isoCoz(gun).getDay() + 1) % 7))

/** Menüdeki sıra, 0–13. Başlangıçtan önceki günlerde de döner. */
const menuSirasi = (gun: string) => ((gunFarki(isoCoz(MENU_BASI), isoCoz(gun)) % 14) + 14) % 14

export const haftaAdi = (gun: string): 'A' | 'B' => (menuSirasi(gun) < 7 ? 'A' : 'B')

const aksamYemegi = (gun: string, plan: YemekPlani): Aksam => plan.degisen[gun]?.aksam ?? MENU[menuSirasi(gun)].aksam

export const tarifMi = (a: Aksam): a is TarifId => a !== 'disari' && a !== 'yok'

const OGUN_ADI: Record<string, string> = { kalan: 'Akşamdan kalan', disari: 'Dışarıda', yok: 'Yemek yok' }

export const ogunAdi = (o: Ogle | Aksam): string =>
  OGUN_ADI[o] ?? (o in OGLELER ? ogleTarifi(o as Ogle)!.ad : tarif(o as TarifId).ad)

/** Önceki akşam soğuk yenebilen bir yemek pişiyor mu? */
export function kalanYenirMi(gun: string, plan: YemekPlani): boolean {
  const dun = aksamYemegi(gunEkle(gun, -1), plan)
  return tarifMi(dun) && !!tarif(dun).soguk
}

/** Günün menüsü. Önceki akşam soğuk yenebilen bir yemek pişmediyse "kalan" yerine sandviç gelir. */
export function gunMenusu(gun: string, plan: YemekPlani): GunMenusu {
  const ogle = plan.degisen[gun]?.ogle ?? MENU[menuSirasi(gun)].ogle
  return { ogle: ogle === 'kalan' && !kalanYenirMi(gun, plan) ? 'sandvic' : ogle, aksam: aksamYemegi(gun, plan) }
}

/** Günün bir öğününü değiştirir. Menüdeki yemek yeniden seçilirse değişiklik silinir. */
export function ogunDegistir(plan: YemekPlani, gun: string, yeni: Partial<GunMenusu>): YemekPlani {
  const asil = MENU[menuSirasi(gun)]
  const g = { ...plan.degisen[gun], ...yeni }
  if (g.ogle === asil.ogle) delete g.ogle
  if (g.aksam === asil.aksam) delete g.aksam
  const { [gun]: _eski, ...degisen } = plan.degisen
  return { ...plan, degisen: g.ogle || g.aksam ? { ...degisen, [gun]: g } : degisen }
}

/** Akşam kaç porsiyon pişer: ertesi öğle kalan yenecekse iki. */
export function porsiyon(gun: string, plan: YemekPlani): 0 | 1 | 2 {
  if (!tarifMi(aksamYemegi(gun, plan))) return 0
  return gunMenusu(gunEkle(gun, 1), plan).ogle === 'kalan' ? 2 : 1
}

/** Cumartesi `bas` gününden başlayarak `gunSayisi` gün için gereken malzeme. */
export function ihtiyac(bas: string, gunSayisi: number, plan: YemekPlani): Miktarlar {
  const toplam: Miktarlar = {}
  const ekle = (m: Miktarlar, kat = 1) => {
    for (const [id, miktar] of Object.entries(m) as [MalzemeId, number][]) toplam[id] = (toplam[id] ?? 0) + miktar * kat
  }
  for (let n = 0; n < gunSayisi; n++) {
    const gun = gunEkle(bas, n)
    const { ogle, aksam } = gunMenusu(gun, plan)
    ekle(ogleTarifi(ogle)?.malzeme ?? {})
    if (tarifMi(aksam)) ekle(tarif(aksam).malzeme, porsiyon(gun, plan))
    if (n % 7 === 0) ekle(MEYVE[haftaAdi(gun) === 'A' ? 0 : 1])
  }
  return toplam
}

/** Bir porsiyonun malzeme tutarı (kuruş). Paketin yalnız kullanılan kısmı sayılır. */
export const porsiyonTutari = (t: Tarif) =>
  Math.round((Object.entries(t.malzeme) as [MalzemeId, number][]).reduce((s, [id, m]) => s + (malzeme(id).fiyat * m) / malzeme(id).paket, 0))

/** Gereken miktar → alınacak birim: tartılı üründe kg, pakette tam paket. */
export function alinacak(id: MalzemeId, gereken: number): number {
  const m = malzeme(id)
  const adim = m.adim ?? m.paket
  // Ondalık toplamdaki yuvarlama hatası bir adım fazla aldırmasın.
  return (Math.ceil(gereken / adim - 1e-9) * adim) / m.paket
}

const sayi = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })

/** Alışverişte: "1,3 kg", "2 paket", "1 adet". */
export function alinacakMetni(id: MalzemeId, miktar: number): string {
  const m = malzeme(id)
  return `${sayi(miktar)} ${m.adim ? 'kg' : m.paket === 1 ? 'adet' : 'paket'}`
}

/** Tarifte: "200 g", "120 g (≈ 1 adet)", "2 dilim". Adetin küçük parçası (marul, maydanoz) "biraz". */
export function miktarMetni(id: MalzemeId, miktar: number): string {
  const m = malzeme(id)
  if (m.birim === 'adet') return miktar < 1 ? 'biraz' : `${sayi(miktar)} ${m.olcu ?? 'adet'}`
  const adet = m.tane ? Math.round((miktar / m.tane) * 2) / 2 : 0
  return `${sayi(miktar)} ${m.birim}${adet ? ` (≈ ${adet === 0.5 ? 'yarım' : sayi(adet)} adet)` : ''}`
}

/** Liste kaleminin sabit kimliği. */
export const kalemId = (id: MalzemeId) => `yemek-${id}`

/** Haftanın yemeklerinden alışveriş kalemleri. Ürün, kendi sıklığı kadar günün ihtiyacını karşılar (ayda bir: 4 hafta). */
export function haftaListesi(gun: string, plan: YemekPlani): Kalem[] {
  const bas = haftaBasi(gun)
  const gerek = { 7: ihtiyac(bas, 7, plan), 14: ihtiyac(bas, 14, plan), 30: ihtiyac(bas, 28, plan) }
  const fiyatZamani = isoCoz(FIYAT_GUNU).getTime()
  return malzemeIdleri.flatMap((id) => {
    const { ad, urun, yol, fiyat, siklik } = malzeme(id)
    const gereken = gerek[siklik][id]
    if (!gereken || plan.evde.includes(id)) return []
    return [{ id: kalemId(id), ad, urun, yol, fiyat, fiyatZamani, miktar: alinacak(id, gereken), siklik }]
  })
}

/**
 * Haftanın kalemlerini var olan listeye yazar. Kullanıcının kendi kalemleri kalır; aynı adlı
 * kalem yemek kalemine dönüşür ve son alım gününü korur. Daha önce yazılan yemek kaleminde
 * canlı fiyat ve alım günü korunur. Bu hafta gerekmeyen yemek kalemi çıkar.
 */
export function listeyeYaz(mevcut: Kalem[], yeni: Kalem[]): Kalem[] {
  const kalan = new Map(yeni.map((k) => [k.id, k]))
  const adla = new Map(yeni.map((k) => [adNormal(k.ad), k]))
  const yemekIdleri = new Set(malzemeIdleri.map(kalemId))
  const mevcutIdler = new Set(mevcut.map((k) => k.id))
  const sonuc: Kalem[] = []
  for (const k of mevcut) {
    const ayni = kalan.get(k.id)
    if (ayni) {
      kalan.delete(k.id)
      sonuc.push({ ...k, miktar: ayni.miktar, siklik: ayni.siklik })
      continue
    }
    if (yemekIdleri.has(k.id)) continue
    const adas = adla.get(adNormal(k.ad))
    if (adas && kalan.has(adas.id) && !mevcutIdler.has(adas.id)) {
      kalan.delete(adas.id)
      const fiyat = k.yol === adas.yol && k.fiyat != null ? { fiyat: k.fiyat, fiyatZamani: k.fiyatZamani, oncekiFiyat: k.oncekiFiyat } : {}
      sonuc.push({ ...adas, ...fiyat, sonAlim: k.sonAlim, oncekiAlim: k.oncekiAlim })
    } else sonuc.push(k)
  }
  return [...sonuc, ...kalan.values()]
}

export interface YemekTutari {
  /** Kuruş, aylık ortalama market. */
  market: number
  /** Ayda dışarıda yenen öğün sayısı (ortalama). */
  disari: number
}

/** Dört haftalık menüden aylık ortalama. `fiyat` verilirse o kalemde canlı fiyat kullanılır. */
export function aylikTutar(gun: string, plan: YemekPlani, fiyat: (kalemId: string) => number | undefined = () => undefined): YemekTutari {
  const bas = haftaBasi(gun)
  let market = 0
  let disari = 0
  for (let h = 0; h < 4; h++) {
    const hafta = gunEkle(bas, h * 7)
    for (const k of haftaListesi(hafta, plan)) {
      // Aylık ürün ilk haftada, iki haftalık ürün birinci ve üçüncü haftada alınır.
      if (h % (k.siklik === 30 ? 4 : k.siklik / 7) !== 0) continue
      market += kalemTutari({ ...k, fiyat: fiyat(k.id) ?? k.fiyat })
    }
    for (let n = 0; n < 7; n++) {
      const m = gunMenusu(gunEkle(hafta, n), plan)
      disari += Number(m.ogle === 'disari') + Number(m.aksam === 'disari')
    }
  }
  const ayPayi = 52 / 12 / 4
  return { market: Math.round(market * ayPayi), disari: disari * ayPayi }
}

/** Tarifteki çiğ etler, pişecek porsiyon kadar gram. */
function etler(gun: string, plan: YemekPlani): [MalzemeId, number][] {
  const aksam = aksamYemegi(gun, plan)
  if (!tarifMi(aksam)) return []
  const kat = porsiyon(gun, plan)
  return (Object.entries(tarif(aksam).malzeme) as [MalzemeId, number][]).filter(([id]) => malzeme(id).et).map(([id, g]) => [id, g * kat])
}

/** Cumartesi alınan et pazartesiye kadar buzdolabında durur; bu sıradan sonraki günler için dondurulur. */
const DONDUR_SIRASI = 3

const kucuk = (s: string) => s.toLocaleLowerCase('tr')

/** Akşam hazırlığı: yarına kap, dondurulacak ve buzluktan indirilecek et. */
export function aksamNotlari(gun: string, plan: YemekPlani): string[] {
  const notlar: string[] = []
  const bugunku = aksamYemegi(gun, plan)
  if (tarifMi(bugunku) && porsiyon(gun, plan) === 2) {
    notlar.push(`İki porsiyon pişir. ${tarif(bugunku).soguk} En geç 2 saat içinde buzdolabına kaldır.`)
  }
  if (haftaBasi(gun) === gun) {
    const poset = new Map<MalzemeId, number[]>()
    for (let n = DONDUR_SIRASI; n < 7; n++) {
      for (const [id, g] of etler(gunEkle(gun, n), plan)) poset.set(id, [...(poset.get(id) ?? []), g])
    }
    for (const [id, l] of poset) notlar.push(`Dondur, ayrı poşetlerde: ${l.map((g) => `${g} g`).join(', ')} ${kucuk(malzeme(id).ad)}.`)
  }
  const yarin = gunEkle(gun, 1)
  if (gunFarki(isoCoz(haftaBasi(yarin)), isoCoz(yarin)) >= DONDUR_SIRASI) {
    for (const [id, g] of etler(yarin, plan)) notlar.push(`Yarın için ${g} g ${kucuk(malzeme(id).ad)} buzluktan buzdolabına indir.`)
  }
  return notlar
}

/** Bildirimler: cumartesi 10:00 alışveriş, hazırlık notu olan akşam 18:00. Menü başlamadan bildirim yok. */
export function yemekHatirlatmalari(plan: YemekPlani, simdi: Date, gunSayisi = 14): Hatirlatma[] {
  if (!plan.bildirim) return []
  const out: Hatirlatma[] = []
  const ekle = (gun: string, saat: number, baslik: string, govde: string) => {
    const d = isoCoz(gun)
    const zaman = new Date(d.getFullYear(), d.getMonth(), d.getDate(), saat)
    if (zaman > simdi) out.push({ id: sayiKimlik(`yemek/${gun}/${saat}`), baslik, govde, zaman })
  }
  for (let n = 0; n < gunSayisi; n++) {
    const gun = gunEkle(isoTarih(simdi), n)
    if (gun < MENU_BASI) continue
    if (haftaBasi(gun) === gun) ekle(gun, 10, 'Haftalık alışveriş', 'Yemek sayfasından haftanın listesini hazırla.')
    const notlar = aksamNotlari(gun, plan)
    if (notlar.length) ekle(gun, 18, `Akşam: ${ogunAdi(aksamYemegi(gun, plan))}`, notlar.join(' '))
  }
  return out
}
