// Düzenli ödemeler: kira, fatura, abonelik, taksit, maaş. Aylık tekrar; ay sonuna kırpılır.
// Bütün hesaplar saf: tarih ve veri dışarıdan gelir.

import { borcHesabi, type Hesap, type Islem, type IslemTuru } from './defter'
import { tlYaz } from './para'
import { ayinGunu, gunEkle, gunFarki, isoCoz, isoTarih } from './tarih'

export type DuzenliEtiket = 'fatura' | 'abonelik' | 'kira' | 'taksit' | 'maas' | 'kart' | 'diger'
export type DuzenliDurumu = 'etkin' | 'durdu'

export const ETIKET_ADI: Record<DuzenliEtiket, string> = {
  kira: 'Kira / aidat',
  fatura: 'Fatura',
  abonelik: 'Abonelik',
  taksit: 'Taksit',
  kart: 'Kart son ödeme',
  maas: 'Maaş / gelir',
  diger: 'Diğer',
}

export interface Duzenli {
  id?: number
  ad: string
  etiket: DuzenliEtiket
  tur: IslemTuru
  /** Kuruş, her zaman artı. Değişken faturada son tahmin. */
  tutar: number
  /** Tutar değişken (fatura): eşleşmede ±%25 kabul edilir. */
  yaklasik?: boolean
  hesapId: number
  hedefHesapId?: number
  kategoriId?: number
  siklik: 'aylik'
  /** Ayın günü (1–31). Kısa ayda son güne çekilir. */
  gun: number
  /** YYYY-AA-GG. İlk vade bu tarihte ya da sonrasındaki ilk `gun`. Taksitte 1. taksit. */
  baslangic: string
  /** YYYY-AA-GG, dahil. Yoksa süresiz. */
  bitis?: string
  /** Toplam taksit sayısı. Bitiş bundan hesaplanır. */
  taksitSayisi?: number
  durum: DuzenliDurumu
  /** Ödeme gününde hatırlatılacak not. Ödeme satırında, kartın son ödemesinde ve bildirimde görünür. */
  not?: string
  olusturma: number
}

/** Bir işlemin elle bağlandığı vade. İşlem kaydında `duzenliId` ve `vade` alanları. */
export const ESLESME_GUN = 3
export const YAKLASIK_PAY = 0.25
/** Kuruş. Banka taksitleri yuvarlar: ilk taksit sonrakilerden birkaç kuruş farklı olabilir. */
export const TAKSIT_PAYI = 100

export const ayKaydir = (iso: string, n: number, gun: number) => {
  const d = isoCoz(iso)
  return isoTarih(ayinGunu(d.getFullYear(), d.getMonth() + n, gun))
}

/** `alt` ile `ust` (dahil) arasında her ayın `gun`ü. */
export function aylikTarihler(gun: number, alt: string, ust: string): string[] {
  const out: string[] = []
  if (alt > ust) return out
  const a = isoCoz(alt)
  for (let k = 0; ; k++) {
    const v = isoTarih(ayinGunu(a.getFullYear(), a.getMonth() + k, gun))
    if (v > ust) break
    if (v >= alt) out.push(v)
  }
  return out
}

export function ilkVade(d: Pick<Duzenli, 'baslangic' | 'gun'>): string {
  const b = isoCoz(d.baslangic)
  const bu = ayinGunu(b.getFullYear(), b.getMonth(), d.gun)
  return isoTarih(gunFarki(b, bu) >= 0 ? bu : ayinGunu(b.getFullYear(), b.getMonth() + 1, d.gun))
}

/** Son vade: bitiş tarihi ya da son taksit (hangisi önceyse). Süresizse undefined. */
export function sonVade(d: Pick<Duzenli, 'baslangic' | 'gun' | 'bitis' | 'taksitSayisi'>): string | undefined {
  let son = d.bitis
  if (d.taksitSayisi && d.taksitSayisi > 0) {
    const t = ayKaydir(ilkVade(d), d.taksitSayisi - 1, d.gun)
    if (!son || t < son) son = t
  }
  return son
}

/** Aralıktaki (dahil) vadeler. Durdurulan tanım vade üretmez. */
export function vadeler(d: Duzenli, bas: string, son: string): string[] {
  if (d.durum !== 'etkin') return []
  const ilk = ilkVade(d)
  const bitis = sonVade(d)
  return aylikTarihler(d.gun, bas > ilk ? bas : ilk, bitis && bitis < son ? bitis : son)
}

/** Vadenin kaçıncı taksit olduğu (1'den başlar). */
export function taksitNo(d: Pick<Duzenli, 'baslangic' | 'gun'>, vade: string): number {
  const a = isoCoz(ilkVade(d))
  const b = isoCoz(vade)
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1
}

/** Taksit özeti: sıradaki taksit no, kalan, son taksit tarihi. Bugünden önceki vadeler ödenmiş sayılır. */
export function taksitDurumu(d: Duzenli, bugun: string) {
  const toplam = d.taksitSayisi ?? 0
  const bitis = sonVade(d)!
  const gelecek = aylikTarihler(d.gun, bugun > ilkVade(d) ? bugun : ilkVade(d), bitis)
  const kalan = Math.min(toplam, gelecek.length)
  return { toplam, kalan, sira: toplam - kalan + 1, bitis, bitti: kalan === 0 }
}

export interface Odeme {
  /** `d<id>/<vade>` ya da `k<hesapId>/<vade>`. Bildirim ve takvim kimliği. */
  anahtar: string
  tarih: string
  ad: string
  tutar: number
  yaklasik: boolean
  /** Para çıkışı mı (gider ya da transfer)? Gelir false. */
  cikis: boolean
  duzenli?: Duzenli
  kart?: Hesap
  /** Bu vadeyi karşılayan işlem (elle bağlı ya da otomatik eşleşen). */
  islem?: Islem
  otomatik?: boolean
  odendi: boolean
  /** Kart son ödemesinde: o ekstreye düşen düzenli kalemlerin notları. */
  kartNotlari?: string[]
}

/** Ödemede gösterilecek notlar: düzenli ödemenin kendi notu ya da kart ekstresindeki kalemlerin notları. */
export const odemeNotlari = (o: Pick<Odeme, 'duzenli' | 'kartNotlari'>): string[] =>
  o.duzenli?.not ? [o.duzenli.not] : o.kartNotlari ?? []

function uyar(d: Duzenli, i: Islem): boolean {
  if (i.tur !== d.tur || i.hesapId !== d.hesapId) return false
  if (d.tur === 'transfer' && i.hedefHesapId !== d.hedefHesapId) return false
  if (d.yaklasik) return Math.abs(i.tutar - d.tutar) <= d.tutar * YAKLASIK_PAY
  if (d.taksitSayisi) return Math.abs(i.tutar - d.tutar) <= TAKSIT_PAYI
  return i.tutar === d.tutar
}

/**
 * Aralıktaki düzenli vadeler ve karşılayan işlemler. Önce elle bağlanan işlem
 * (`duzenliId` + `vade`), sonra otomatik eşleşme: aynı hesap, aynı tür, aynı tutar
 * (yaklaşıkta ±%25, taksitte ±1 TL), ±3 gün. Bir işlem tek vadeyi karşılar; en yakın gün kazanır.
 */
export function duzenliVadeleri(duzenliler: Duzenli[], islemler: Islem[], bas: string, son: string): Odeme[] {
  const liste: Odeme[] = duzenliler.flatMap((d) =>
    vadeler(d, bas, son).map((tarih) => ({
      anahtar: `d${d.id}/${tarih}`,
      tarih,
      ad: d.ad,
      tutar: d.tutar,
      yaklasik: !!d.yaklasik,
      cikis: d.tur !== 'gelir',
      duzenli: d,
      odendi: false,
    })),
  )
  const kullanildi = new Set<number>()
  const bagli = new Map<string, Islem>()
  for (const i of islemler) {
    if (i.duzenliId == null || !i.vade) continue
    bagli.set(`d${i.duzenliId}/${i.vade}`, i)
    if (i.id != null) kullanildi.add(i.id)
  }
  for (const o of liste) {
    const i = bagli.get(o.anahtar)
    if (i) Object.assign(o, { islem: i, odendi: true })
  }
  // Tanım eklenmeden önceki vadeler (ör. ödenmiş taksitler) ödenmiş sayılır; eşleşme yine aranır.
  const onceki = (o: Odeme) => o.tarih < isoTarih(new Date(o.duzenli!.olusturma))
  const alt = gunEkle(bas, -ESLESME_GUN)
  const ust = gunEkle(son, ESLESME_GUN)
  const aday = islemler.filter((i) => i.duzenliId == null && i.id != null && i.tarih >= alt && i.tarih <= ust)
  for (const o of [...liste].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    if (o.odendi) continue
    const vade = isoCoz(o.tarih)
    let enIyi: Islem | undefined
    let enAz = Infinity
    for (const i of aday) {
      if (kullanildi.has(i.id!) || !uyar(o.duzenli!, i)) continue
      const fark = Math.abs(gunFarki(vade, isoCoz(i.tarih)))
      if (fark <= ESLESME_GUN && fark < enAz) {
        enAz = fark
        enIyi = i
      }
    }
    if (enIyi) {
      kullanildi.add(enIyi.id!)
      Object.assign(o, { islem: enIyi, otomatik: true, odendi: true })
    } else if (onceki(o)) {
      o.odendi = true
    }
  }
  return liste
}

/**
 * Kart ve borç hesaplarının son ödeme günleri; tutar güncel borç. Bir düzenli
 * transfer bu hesabı hedefliyorsa (ör. taksit tanımı) kart işareti çıkmaz: tanım kazanır.
 */
export function kartVadeleri(hesaplar: Hesap[], bakiye: Map<number, number>, duzenliler: Duzenli[], bas: string, son: string): Odeme[] {
  const kapsanan = new Set(
    duzenliler.filter((d) => d.durum === 'etkin' && d.tur === 'transfer' && d.hedefHesapId != null).map((d) => d.hedefHesapId!),
  )
  const out: Odeme[] = []
  for (const h of hesaplar) {
    if (h.id == null || !borcHesabi(h.tur) || h.durum === 'pasif' || !h.sonOdemeGunu || kapsanan.has(h.id)) continue
    const borc = Math.max(0, -(bakiye.get(h.id) ?? 0))
    for (const tarih of aylikTarihler(h.sonOdemeGunu, bas, son)) {
      out.push({ anahtar: `k${h.id}/${tarih}`, tarih, ad: `${h.ad} son ödeme`, tutar: borc, yaklasik: false, cikis: true, kart: h, odendi: borc === 0 })
    }
  }
  return out
}

/** Aralıktaki bütün ödemeler (düzenli + kart), tarih sırasıyla. */
export function odemeler(
  duzenliler: Duzenli[], hesaplar: Hesap[], islemler: Islem[], bakiye: Map<number, number>, bas: string, son: string,
): Odeme[] {
  return [...duzenliVadeleri(duzenliler, islemler, bas, son), ...kartVadeleri(hesaplar, bakiye, duzenliler, bas, son)]
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || a.ad.localeCompare(b.ad, 'tr'))
}

/** Kartın en erken kapanabileceği tarih: karta bağlı etkin taksitlerin son taksidi. Taksit yoksa null. */
export function kartKapanis(kartId: number, duzenliler: Duzenli[]): string | null {
  let son: string | null = null
  for (const d of duzenliler) {
    if (d.durum !== 'etkin' || !d.taksitSayisi) continue
    if (d.hesapId !== kartId && d.hedefHesapId !== kartId) continue
    const v = sonVade(d)!
    if (!son || v > son) son = v
  }
  return son
}

/** Ödemeden kaç gün önce hatırlatılır: kart son ödemede 3, diğerlerinde 1. */
export const onceGun = (o: Pick<Odeme, 'kart' | 'duzenli'>) => (o.kart || o.duzenli?.etiket === 'kart' ? 3 : 1)

export interface Hatirlatma {
  id: number
  baslik: string
  govde: string
  zaman: Date
  /** Bildirime dokununca açılacak ekran (#/ sonrası). */
  yol?: string
}

/** 31 bitlik artı tam sayı (bildirim kimliği). */
export function sayiKimlik(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 1) || 1
}

const tutarMetni = (o: Odeme) => (o.tutar > 0 ? ` · ${o.yaklasik ? '≈ ' : ''}${tlYaz(o.tutar)} TL` : '')

/** Ödenmemiş çıkışlar için sabah 09:00 bildirimleri. Geçmiş zaman atlanır. */
export function hatirlatmaPlani(liste: Odeme[], simdi: Date): Hatirlatma[] {
  const out: Hatirlatma[] = []
  for (const o of liste) {
    if (!o.cikis || o.odendi) continue
    const once = onceGun(o)
    const v = isoCoz(o.tarih)
    const zaman = new Date(v.getFullYear(), v.getMonth(), v.getDate() - once, 9, 0, 0)
    if (zaman <= simdi) continue
    out.push({
      id: sayiKimlik(o.anahtar),
      baslik: once === 1 ? `Yarın: ${o.ad}` : `${once} gün sonra: ${o.ad}`,
      govde: `${v.getDate()}.${String(v.getMonth() + 1).padStart(2, '0')} ödemesi${[tutarMetni(o), ...odemeNotlari(o)].join(' · ')}`,
      zaman,
    })
  }
  return out
}

const icsMetin = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
const icsGun = (iso: string) => iso.replace(/-/g, '')
const icsZaman = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/**
 * Takvim dosyası (.ics): her ödeme tüm gün etkinliği; hatırlatma bir gün önce 09:00
 * (kartta 3 gün önce). UID sabit: dosya yeniden eklenince etkinlik güncellenir.
 */
export function icsUret(liste: Odeme[], simdi: Date): string {
  const satirlar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gelir-gider//duzenli//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const o of liste) {
    if (!o.cikis) continue
    const ertesi = gunEkle(o.tarih, 1)
    const once = onceGun(o)
    satirlar.push(
      'BEGIN:VEVENT',
      `UID:${o.anahtar.replace('/', '-')}@gelir-gider`,
      `DTSTAMP:${icsZaman(simdi)}`,
      `DTSTART;VALUE=DATE:${icsGun(o.tarih)}`,
      `DTEND;VALUE=DATE:${icsGun(ertesi)}`,
      `SUMMARY:${icsMetin(o.ad + tutarMetni(o))}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsMetin(o.ad)}`,
      `TRIGGER:-P${once - 1 > 0 ? `${once - 1}D` : ''}T15H`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  satirlar.push('END:VCALENDAR')
  return satirlar.join('\r\n') + '\r\n'
}
