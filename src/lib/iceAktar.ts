// Okunan döküm satırlarını kayda çevirir: kategori tahmini, transfer eşleşmesi, tekrar önleme.
import { KURUMLAR, taksitBul, type BelgeTuru, type Dokum, type HamSatir } from './banka'
import type { Hesap, Islem, Kategori } from './defter'
import { ayKaydir, aylikTarihler, ilkVade, sonVade, TAKSIT_PAYI, type Duzenli } from './duzenli'
import { gunEkle, gunFarki, isoCoz } from './tarih'

/** Kayıtlar bu tarihte başlar; daha eski satırlar seçilmemiş gelir. */
export const KAYIT_BASLANGICI = '2026-11-10'

/** Küçük harf ve Türkçe harfsiz yazım: "BİM", "BIM", "bım" hepsi "bim" olur. */
export function katla(s: string): string {
  return s.toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a')
}

/** Açıklama ya da sektör metni → kategori adı. Desenler katlanmış metne uyar. Sıra önemli: ilk uyan kazanır. */
export const KURALLAR: [RegExp, string][] = [
  [/maas/, 'Maaş'],
  [/multinet/, 'Yemek kartı yüklemesi'],
  [/\bkira\b/, 'Kira'],
  [/aidat/, 'Aidat'],
  [/faiz|bsmv|kkdf|kart ucret|uyelik ucret|masraf|komisyon/, 'Banka masrafı / faiz'],
  [/dogalgaz|baskentgaz|igdas/, 'Doğalgaz'],
  [/enerjisa|elektrik|\bedas\b/, 'Elektrik'],
  [/\baski\b|su idaresi|kanalizasyon|\bisu\b/, 'Su'],
  [/turkcell|vodafone|turk telekom|superonline|turknet|internet/, 'İnternet / telefon'],
  [/amznprime|amazon ?prime|netflix|spotify|youtube|disney|exxen|blutv|apple\.com|icloud|hepsiburada premium/, 'Abonelik'],
  [/akaryakit|benzin|petrol|opet|shell|\bbp\b|aytemiz|lukoil|\bpoas\b|totalenergies/, 'Akaryakıt'],
  [/eczane|hastane|saglik|klinik|\bdis /, 'Sağlık'],
  [/yemek|restoran|restora\b|lokanta|kafe|cafe|kahve|starbucks|burger|pizza|doner|kebap|kofte|aspava|getir|pide|simit|firin|pastane|unlu mamul/, 'Yemek'],
  [/market|\bbim\b|\bsok(\b|\d)|a101|migros|carrefour|yunus|altunbilek|happy center|macro ?center|\bfile\b|\bgida\b|tekel/, 'Market'],
  [/\bego\b|ulasim|toplu tasima|izmirimkart|kentkart|taksi|\buber\b|scooter|\bhop\b|bilet|seyahat|tasimacilik|turizm|tcdd|metro|otobus/, 'Ulaşım'],
  [/giyim|lc ?waikiki|koton|defacto|zara|\bmavi\b|boyner|\bflo\b/, 'Giyim'],
  [/steam|csfloat|sinema|playstation|epic games|biletix/, 'Eğlence'],
  [/cicek|hediye/, 'Hediye'],
]

export function kategoriTahmin(metin: string, tur: 'gider' | 'gelir', kategoriler: Kategori[]): number | undefined {
  const k = katla(metin)
  const uygun = kategoriler.filter((x) => x.tur === tur)
  for (const [desen, ad] of KURALLAR) {
    if (!desen.test(k)) continue
    const bulunan = uygun.find((x) => x.ad === ad)
    if (bulunan) return bulunan.id
  }
  const diger = tur === 'gider' ? 'Diğer' : 'Diğer gelir'
  return (uygun.find((x) => x.ad === diger) ?? uygun[uygun.length - 1])?.id
}

const ad = (h: Hesap) => katla(h.ad)

/** Hesap adı bankanın sözcüklerinden birini (sözcük başında) taşıyor mu: "Axess (Akbank)" → akbank. */
function kurumHesabi(h: Hesap, kurum?: string): boolean {
  const sozler = KURUMLAR.find((k) => k.anahtar === kurum)?.hesap ?? []
  return sozler.some((s) => new RegExp(`(^|[^a-z])${s}`).test(ad(h)))
}

/** Döküm türüne göre içe aktarılacak hesabın tahmini. Genel dökümde banka ve belge türüne bakar. */
export function kaynakTahmin(
  dokum: Dokum['banka'], hesaplar: Hesap[], kurum?: string, belge?: BelgeTuru,
): number | undefined {
  const acik = hesaplar.filter((h) => h.durum !== 'pasif')
  const bul = (f: (h: Hesap) => boolean) => acik.find(f)?.id
  if (dokum === 'genel') return bul((h) => h.tur === (belge === 'kart' ? 'kredi' : 'banka') && kurumHesabi(h, kurum))
  if (dokum === 'halkbank' || dokum === 'dekont') return bul((h) => h.tur === 'banka' && ad(h).includes('halk'))
  if (dokum === 'paraf') return bul((h) => h.tur === 'kredi' && ad(h).includes('paraf'))
  return bul((h) => h.tur === 'kredi' && (ad(h).includes('bankkart') || ad(h).includes('ziraat')))
}

/** Hesap adından banka: "Paraf (Halkbank)" → halkbank. Bulunamazsa undefined. */
function hesapKurumu(h?: Hesap): string | undefined {
  return h ? KURUMLAR.find((k) => kurumHesabi(h, k.anahtar))?.anahtar : undefined
}

/** Transfer önerisinin karşı hesabı. Bulunamazsa undefined: satır gelir/gider kalır. */
function karsiHesap(s: HamSatir, dokum: Dokum, hesaplar: Hesap[], kaynakId: number): number | undefined {
  const { banka } = dokum
  const bankalar = hesaplar.filter((h) => h.tur === 'banka')
  const acikBanka = bankalar.filter((h) => h.durum !== 'pasif')
  if (s.transfer === 'kart-odeme' && banka === 'genel') {
    // Kart ekstresindeki ödeme aynı bankanın hesabından, hesap dökümündeki ödeme aynı bankanın kartına.
    // Dosyada banka tanınmadıysa seçilen kaynak hesabın adından alınır.
    const kurum = dokum.kurum ?? hesapKurumu(hesaplar.find((h) => h.id === kaynakId))
    const tur = dokum.belge === 'kart' ? 'banka' : 'kredi'
    return hesaplar.find((h) => h.durum !== 'pasif' && h.tur === tur && kurumHesabi(h, kurum))?.id
  }
  if (s.transfer === 'kart-odeme') {
    if (banka === 'halkbank' || banka === 'dekont') return hesaplar.find((h) => h.tur === 'kredi' && ad(h).includes('paraf'))?.id
    const isim = banka === 'paraf' ? 'halk' : 'ziraat'
    return acikBanka.find((h) => ad(h).includes(isim))?.id
  }
  if (s.transfer === 'kendi-hesap' && s.karsiBanka) {
    return acikBanka.find((h) => ad(h).includes(s.karsiBanka!.slice(0, 4)))?.id
  }
  if (s.transfer === 'eski-hesap') return bankalar.find((h) => h.durum === 'pasif' && ad(h).includes('halk'))?.id
  if (s.transfer === 'borc-odeme') {
    const borc = hesaplar.filter((h) => h.tur === 'borc' && h.durum !== 'pasif')
    return (borc.find((h) => ad(h).includes('hepsi')) ?? borc[0])?.id
  }
  return undefined
}

export type TekrarDurumu = 'ayni' | 'benzer' | 'once'

export interface Oneri {
  islem: Islem
  aciklama: string
  ek?: string
  taksit?: HamSatir['taksit']
  /** Neden seçili gelmediği: zaten var, elle girilmiş olabilir, başlangıçtan önce. */
  durum?: TekrarDurumu
}

const TRANSFER_PAYI = 3 // gün: aynı ödeme iki dökümde farklı günde görünebilir

/** Döküm satırlarını kayıt önerisine çevirir ve var olan kayıtlarla karşılaştırır. */
export function eslestir(
  dokum: Dokum, kaynakId: number, hesaplar: Hesap[], kategoriler: Kategori[], mevcut: Islem[], simdi = Date.now(),
): Oneri[] {
  const refler = new Set(mevcut.flatMap((i) => (i.ref ? [i.ref] : [])))
  const kullanilan = new Set<Islem>()
  const yakin = (a: string, b: string) => Math.abs(gunFarki(isoCoz(a), isoCoz(b))) <= TRANSFER_PAYI

  // Aynı taksit: plandan kaydedilmiş ya da elle yazılmış kayıtta tutar kuruş, tarih gün farkı taşıyabilir.
  const ayniTaksit = (m: Islem, i: Islem, t: HamSatir['taksit']) => {
    if (!t || m.hesapId !== i.hesapId || Math.abs(m.tutar - i.tutar) > TAKSIT_PAYI || !yakin(m.tarih, i.tarih)) return false
    const mt = taksitBul(m.not ?? '')
    return mt ? mt.no === t.no && mt.toplam === t.toplam : !m.ref
  }

  return dokum.satirlar.map((s) => {
    const karsi = s.transfer ? karsiHesap(s, dokum, hesaplar, kaynakId) : undefined
    let islem: Islem
    if (karsi != null && karsi !== kaynakId) {
      const [cikan, giren] = s.yon === 'cikis' ? [kaynakId, karsi] : [karsi, kaynakId]
      islem = { tarih: s.tarih, tutar: s.tutar, tur: 'transfer', hesapId: cikan, hedefHesapId: giren, ref: s.ref, olusturma: simdi }
    } else {
      const tur = s.yon === 'giris' ? 'gelir' : 'gider'
      islem = {
        tarih: s.tarih, tutar: s.tutar, tur, hesapId: kaynakId,
        kategoriId: kategoriTahmin(`${s.aciklama} ${s.ipucu ?? ''} ${s.ek ?? ''}`, tur, kategoriler),
        ref: s.ref, olusturma: simdi,
      }
    }
    islem.not = [s.aciklama, s.ek].filter(Boolean).join(' · ') || undefined

    let durum: TekrarDurumu | undefined
    if (refler.has(s.ref)) durum = 'ayni'
    else {
      refler.add(s.ref)
      const es = mevcut.find((m) => !kullanilan.has(m) && m.tur === islem.tur && (ayniTaksit(m, islem, s.taksit) || m.tutar === islem.tutar && (
        islem.tur === 'transfer'
          // Kart ödemesi hem banka hem kart dökümünde görünür: ikincisi aynı kayıttır.
          ? m.hesapId === islem.hesapId && m.hedefHesapId === islem.hedefHesapId && yakin(m.tarih, islem.tarih)
          : !m.ref && m.hesapId === islem.hesapId && m.tarih === islem.tarih)))
      if (es) {
        kullanilan.add(es)
        durum = islem.tur === 'transfer' && es.ref ? 'ayni' : 'benzer'
      } else if (s.tarih < KAYIT_BASLANGICI) durum = 'once'
    }
    return { islem, aciklama: s.aciklama, ek: s.ek, taksit: s.taksit, durum }
  })
}

const BASLANGIC_PAYI = 5 // gün: aynı taksitli alışverişin 1. taksit günü ekstreden ekstreye kayabilir

/** "N11 ONLINE ALISVERIS (05/09)" → "N11 ONLINE ALISVERIS". */
const taksitAdi = (s: string) =>
  s.replace(/\([^()]*\d{1,2}\/\d{1,2}[^()]*\)?/g, ' ').replace(/Taksit:?\s*\d{1,2}\/\d{1,2}/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim()

/**
 * Kart ekstresindeki taksitli alışverişlerden kalan taksitler için düzenli ödeme taslakları.
 * Planda zaten olan (durdurulan dahil) ve son taksidi geçmiş alışveriş önerilmez. Bankalar taksit
 * satırında taksit gününü ya da ilk alışveriş gününü yazar: dökümün sonundan bir aydan eski
 * tarih, döküm sonundan önceki son aynı güne taşınır.
 */
export function taksitOnerileri(oneriler: Oneri[], kaynakId: number, duzenliler: Duzenli[], bugun: string): Duzenli[] {
  const dokumSonu = oneriler.reduce((m, o) => (o.islem.tarih > m ? o.islem.tarih : m), '')
  type Grup = { baslangic: string; toplam: number; nolar: Set<number>; o: Oneri; no: number; tarih: string }
  const gruplar: Grup[] = []
  const yakin = (a: string, b: string) => Math.abs(gunFarki(isoCoz(a), isoCoz(b))) <= BASLANGIC_PAYI
  // Yeniden eskiye: grubu alışverişin son taksidi açar, eski taksitleri ona katılır.
  const sirali = [...oneriler].sort((a, b) => b.islem.tarih.localeCompare(a.islem.tarih) || (b.taksit?.no ?? 0) - (a.taksit?.no ?? 0))
  for (const o of sirali) {
    if (!o.taksit || o.islem.tur !== 'gider' || o.islem.hesapId !== kaynakId) continue
    const { no, toplam } = o.taksit
    const gun = isoCoz(o.islem.tarih).getDate()
    const ayOnce = gunEkle(dokumSonu, -31)
    const tarih = o.islem.tarih >= ayOnce ? o.islem.tarih : aylikTarihler(gun, ayOnce, dokumSonu).at(-1) ?? o.islem.tarih
    const baslangic = ayKaydir(o.islem.tarih, 1 - no, gun)
    // Aynı alışverişin önceki taksidi aynı dosyada olabilir; aynı numaralı ikinci satır ayrı alışveriştir.
    const g = gruplar.find((x) => x.toplam === toplam && !x.nolar.has(no) &&
      Math.abs(x.o.islem.tutar - o.islem.tutar) <= TAKSIT_PAYI && (yakin(baslangic, x.baslangic) || x.o.islem.tarih === o.islem.tarih))
    if (g) g.nolar.add(no)
    else gruplar.push({ baslangic: ayKaydir(tarih, 1 - no, gun), toplam, nolar: new Set([no]), o, no, tarih })
  }
  const planda = duzenliler.filter((d) => d.taksitSayisi && d.hesapId === kaynakId)
  const sonuc: Duzenli[] = []
  for (const g of gruplar) {
    const { o, no, tarih } = g
    const i = planda.findIndex((d) => d.taksitSayisi === g.toplam && Math.abs(d.tutar - o.islem.tutar) <= TAKSIT_PAYI && yakin(ilkVade(d), g.baslangic))
    if (i >= 0) { planda.splice(i, 1); continue }
    const d: Duzenli = {
      ad: taksitAdi(o.aciklama) || 'Taksit', etiket: 'taksit', tur: 'gider', tutar: o.islem.tutar,
      hesapId: kaynakId, kategoriId: o.islem.kategoriId, siklik: 'aylik', gun: isoCoz(tarih).getDate(),
      baslangic: g.baslangic, taksitSayisi: g.toplam, durum: 'etkin',
      // Ekstredeki taksit ve öncekiler ödenmiş sayılır; sonraki taksitler beklenir.
      olusturma: isoCoz(gunEkle(tarih, 1)).getTime(),
    }
    if (no < g.toplam && sonVade(d)! >= bugun) sonuc.push(d)
  }
  return sonuc
}
