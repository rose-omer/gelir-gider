// Yapay zekâya giden harcama ayrıntısı, haftalık özet ve "alırsam" hesabı. Saf.
// İşyeri adı yalnız kredi kartı ve yemek kartı giderinden alınır: banka hesabındaki FAST ve
// havale satırlarında kişi adı olur. Emanet ve transfer hiç girmez. Hesap bakiyesi girmez.

import { giderler, yerAdi } from './akis'
import { adNormal } from './alisveris'
import { kategoriAdlari, tl, type AnalizGirdisi } from './analiz'
import type { Hesap } from './defter'
import { sayiKimlik, type Hatirlatma } from './duzenli'
import { seninPara, type PlanOzeti } from './plan'
import { donemBul, raporHazirla, type Donem } from './rapor'
import { AYLAR, gunEkle, isoCoz, isoTarih } from './tarih'

const EN_COK_SATIR = 200
const KISIYE = /\b(FAST|EFT|HAVALE|TRANSFER|IBAN|GONDEREN|ALICI|PAPARA)\b/
const ODEME: Partial<Record<Hesap['tur'], string>> = { kredi: 'kredi kartı', yemek: 'yemek kartı' }

/** Gönderilebilir işyeri adı. Parantez içi, uzun sayı, IBAN ve hesap adındaki kelimeler atılır. */
export function gidenYer(not: string | undefined, hesap: Hesap | undefined, hesaplar: Hesap[]): string | undefined {
  if (!hesap || !ODEME[hesap.tur]) return undefined
  const ham = yerAdi(not)
  if (KISIYE.test(adNormal(ham))) return undefined
  const hesapKelimeleri = new Set(hesaplar.flatMap((h) => adNormal(h.ad).split(/[^A-Z0-9]+/)).filter((k) => k.length > 2))
  const ad = ham
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/\bTR\s?\d[\d\s]*/gi, ' ')
    .replace(/[^\p{L}\p{N}&.'/ -]/gu, ' ')
    .split(/[\s/]+/)
    .filter((k) => k && !/\d{3}/.test(k) && !hesapKelimeleri.has(adNormal(k)))
    .join(' ')
    .slice(0, 40)
    .trim()
  return /\p{L}{2}/u.test(ad) ? ad : undefined
}

/** Kullanıcının gizlediği işyeri adları (`ayarlar.analizGizliYerler`, JSON metin). */
export function gizliOku(deger: unknown): string[] {
  try {
    const l: unknown = typeof deger === 'string' ? JSON.parse(deger) : []
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

interface Satir {
  tarih: string
  kategori: string
  tutar: number
  odeme: string
  zorunlu: boolean
  yer?: string
}

function satirlar(v: AnalizGirdisi, donem: Donem, gizli: string[]): Satir[] {
  const hh = new Map(v.hesaplar.map((h) => [h.id!, h]))
  const kat = kategoriAdlari(v.kategoriler)
  return giderler(v, donem)
    .map(({ islem: i, zorunlu }) => {
      const hesap = hh.get(i.hesapId)
      const yer = gidenYer(i.not, hesap, v.hesaplar)
      return {
        tarih: i.tarih, kategori: kat.get(i.kategoriId ?? -1) ?? 'Kategorisiz', tutar: i.tutar, zorunlu,
        odeme: ODEME[hesap?.tur ?? 'banka'] ?? 'banka ya da nakit',
        ...(yer && !gizli.includes(adNormal(yer)) ? { yer } : {}),
      }
    })
    .sort((a, b) => b.tarih.localeCompare(a.tarih) || b.tutar - a.tutar)
}

const satirYaz = (s: Satir) =>
  [s.tarih, s.kategori, s.yer, `${tl(s.tutar)} TL`, s.odeme, s.zorunlu ? 'zorunlu' : ''].filter(Boolean).join(' | ')

export interface YerOzeti {
  yer: string
  adet: number
  toplam: number
}

function yerToplamlari(liste: Satir[]): YerOzeti[] {
  const m = new Map<string, YerOzeti>()
  for (const s of liste) {
    if (!s.yer) continue
    const y = m.get(adNormal(s.yer)) ?? { yer: s.yer, adet: 0, toplam: 0 }
    m.set(adNormal(s.yer), { ...y, adet: y.adet + 1, toplam: y.toplam + s.tutar })
  }
  return [...m.values()].sort((a, b) => b.toplam - a.toplam).map((y) => ({ ...y, toplam: tl(y.toplam) }))
}

/** Bu ve önceki maaş döneminin harcama satırları ve işyeri toplamları. Toplamı model değil uygulama yapar. */
export function harcamaDetayi(v: AnalizGirdisi, bugun: Date, gizli: string[] = []) {
  const [bu, onceki] = [0, -1].map((k) => satirlar(v, donemBul('maas', bugun, v.maasGunu, k), gizli))
  const zorunsuz = (l: Satir[]) => tl(l.reduce((t, s) => (s.zorunlu ? t : t + s.tutar), 0))
  return {
    zorunluOlmayanHarcama: { buDonem: zorunsuz(bu), oncekiDonem: zorunsuz(onceki) },
    yerlerBuDonem: yerToplamlari(bu),
    yerlerOncekiDonem: yerToplamlari(onceki),
    harcamalar: [...bu, ...onceki].slice(0, EN_COK_SATIR).map(satirYaz),
  }
}

/** Son biten hafta (pazartesi–pazar); pazar günü o hafta. */
export function sonHafta(bugun: Date, kayma = 0): Donem {
  const son = gunEkle(isoTarih(bugun), kayma * 7 - bugun.getDay())
  const bas = gunEkle(son, -6)
  const kisa = (iso: string) => { const d = isoCoz(iso); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}` }
  return { bas, son, etiket: `${kisa(bas)} – ${kisa(son)}` }
}

/** Haftalık özet: ekran ve yapay zekâ aynı hesabı kullanır. `rapor` ekranda kalır, `giden` gönderilir. */
export function haftaOzeti(v: AnalizGirdisi, bugun: Date, gizli: string[] = []) {
  const hafta = sonHafta(bugun)
  const onceki = sonHafta(bugun, -1)
  const rapor = raporHazirla(v.hesaplar, v.kategoriler, v.islemler, hafta, onceki)
  const liste = satirlar(v, hafta, gizli)
  const vazgecilebilir = liste.reduce((t, s) => (s.zorunlu ? t : t + s.tutar), 0)
  const oncekiTam = v.islemler.some((i) => i.tarih <= onceki.bas)
  const kat = kategoriAdlari(v.kategoriler)
  return {
    hafta, rapor, vazgecilebilir, oncekiTam,
    giden: {
      paraBirimi: 'TL',
      hafta: hafta.etiket,
      harcanan: tl(rapor.gider),
      oncekiHaftaHarcanan: tl(rapor.onceki.gider),
      oncekiHaftaVeriTam: oncekiTam,
      zorunluOlmayanHarcama: tl(vazgecilebilir),
      kategoriler: rapor.kategoriler.map((k) => ({
        kategori: kat.get(k.kategoriId ?? -1) ?? 'Kategorisiz', buHafta: tl(k.tutar), oncekiHafta: tl(k.onceki), fark: tl(k.tutar - k.onceki),
      })),
      yerler: yerToplamlari(liste),
      harcamalar: liste.map(satirYaz),
    },
  }
}

const TUTAR = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(bin\s*)?(?:tl|lira|₺)/i
const ALIRSAM = /(sam|sem|alabilir miyim|alayım mı|alsak)(?=[\s?.,!’']|$)/i

/** "2.000 TL'lik ayakkabı alırsam" → 200000 kuruş. Satın alma sorusu değilse null. */
export function alinacakTutar(soru: string): number | null {
  const m = ALIRSAM.test(soru) ? TUTAR.exec(soru) : null
  if (!m) return null
  const kurus = Number(m[1].replace(/\./g, '')) * 100 * (m[3] ? 1000 : 1) + Number((m[2] ?? '').padEnd(2, '0'))
  return kurus > 0 && Number.isSafeInteger(kurus) ? kurus : null
}

/** Bugün peşin alınırsa Bugün ekranındaki "Senin" ve günlük tutar: şimdi ve sonra. */
export function alirsan(tutar: number, o: PlanOzeti) {
  const senin = seninPara(o)
  const gun = Math.max(1, o.maasaKalanGun || o.gun)
  return { tutar, senin: [senin, senin - tutar], gunluk: [o.maasaKadarGunluk, Math.floor((senin - tutar) / gun)] }
}

/** Modele giden hâli: bakiye yerine yalnız etki. */
export const alirsanGiden = (a: ReturnType<typeof alirsan>) => ({
  tutar: tl(a.tutar),
  maasaKadarGundeHarcanabilirAzalir: tl(a.gunluk[0] - a.gunluk[1]),
  odemelerdenSonraParaYeter: a.senin[1] >= 0,
})

/** Pazar 20:00. Bildirimde tutar yok; dokununca haftalık özet açılır. */
export function haftaHatirlatmalari(simdi: Date, sayi = 4): Hatirlatma[] {
  const out: Hatirlatma[] = []
  for (let n = 0; out.length < sayi; n++) {
    const zaman = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + ((7 - simdi.getDay()) % 7) + n * 7, 20)
    if (zaman <= simdi) continue
    out.push({
      id: sayiKimlik(`hafta/${isoTarih(zaman)}`), zaman, yol: 'analiz/hafta',
      baslik: 'Haftanın özeti hazır', govde: 'Bu hafta paran nereye gitti, bak.',
    })
  }
  return out
}
