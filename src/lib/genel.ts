// Genel içe aktarma: bankası ya da biçimi bilinmeyen hesap dökümü, kart ekstresi ve dekont.
// Saf fonksiyonlar; dosya okuma ekranda yapılır. Özel okuyucular (banka.ts) önce denenir, bu dosya yedektir.
// Tanınan biçimler genel biçim çeşitleridir; hiçbir bankanın birebir biçimi varsayılmaz.
import {
  dekontAlanlari, halkbankCsv, halkbankDekont, KURUMLAR, odemeMi, parafTablo, sirali, taksitBul, ziraatSatirlar,
  type BelgeTuru, type Dokum, type HamSatir, type Yon,
} from './banka'
import { katla } from './iceAktar'
import { xmlMetin } from './xlsx'

const sade = (s: string) => s.replace(/\s+/g, ' ').trim()

/* ---------- Dosya türü ve kodlama ---------- */

export type DosyaTuru = 'pdf' | 'xlsx' | 'xls' | 'metin'

/** Dosya türü uzantıya değil içeriğe bakılarak anlaşılır: telefonda dosya adı eksik gelebilir. */
export function dosyaTuru(b: Uint8Array): DosyaTuru {
  if (String.fromCharCode(...b.subarray(0, 1024)).includes('%PDF-')) return 'pdf'
  if (b[0] === 0x50 && b[1] === 0x4b) return 'xlsx'
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return 'xls'
  return 'metin'
}

export const ESKI_EXCEL = 'Eski Excel (.xls) dosyası okunamıyor. Dosyayı Excel ya da Google E-Tablolar ile açıp .xlsx ya da CSV olarak kaydet; ya da bankadan PDF indir.'
export const TARANMIS = 'Bu PDF\'te metin yok: taranmış ya da resim. Bankadan metinli PDF, Excel ya da CSV indir.'

/** BOM'a bakar; BOM yoksa ve geçerli UTF-8 değilse Windows-1254 (Türkçe) sayar. */
export function metinCoz(b: Uint8Array): string {
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return new TextDecoder('utf-8').decode(b.subarray(3))
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2))
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2))
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    return new TextDecoder('windows-1254').decode(b)
  }
}

/* ---------- Metin → tablo (CSV/TSV, HTML tablosu, Excel 2003 XML) ---------- */

/** Tırnaklı alanları ve alan içindeki satır sonunu tanır. */
export function csvTablo(metin: string, ayrac = ayracBul(metin)): string[][] {
  const tablo: string[][] = []
  let satir: string[] = []
  let h = ''
  let tirnak = false
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i]
    if (tirnak) {
      if (c !== '"') h += c
      else if (metin[i + 1] === '"') { h += '"'; i++ } else tirnak = false
    } else if (c === '"' && !h.trim()) { tirnak = true; h = '' }
    else if (c === ayrac) { satir.push(h.trim()); h = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && metin[i + 1] === '\n') i++
      satir.push(h.trim())
      tablo.push(satir)
      satir = []
      h = ''
    } else h += c
  }
  if (h || satir.length) tablo.push([...satir, h.trim()])
  return tablo
}

/** Ayraç: ilk satırlarda en çok sütunu en tutarlı veren (`;`, tab, `,`, `|`). */
export function ayracBul(metin: string): string {
  const ornek = metin.split(/\r?\n/).filter((l) => l.trim()).slice(0, 40).join('\n')
  let iyi = ';'
  let puan = 0
  for (const a of [';', '\t', ',', '|']) {
    const sik = new Map<number, number>()
    for (const s of csvTablo(ornek, a)) if (s.length > 1) sik.set(s.length, (sik.get(s.length) ?? 0) + 1)
    const [n, adet] = [...sik].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0] ?? [0, 0]
    const p = adet * Math.min(n, 12)
    if (p > puan) { puan = p; iyi = a }
  }
  return iyi
}

/** "Excel" diye inen HTML tablosu. */
function htmlTablo(metin: string): string[][] {
  return [...metin.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/table|$)/gi)].map((tr) =>
    [...tr[1].matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/tr|$)/gi)].flatMap((td) => {
      const deger = sade(xmlMetin(td[2].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')))
      const yay = Math.min(Number(/colspan=["']?(\d+)/i.exec(td[1])?.[1] ?? 1), 20)
      return [deger, ...Array<string>(Math.max(yay - 1, 0)).fill('')]
    }))
}

/** Excel 2003 XML (SpreadsheetML): <Row><Cell ss:Index><Data>. */
function xmlTablo(metin: string): string[][] {
  return [...metin.matchAll(/<(?:\w+:)?Row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?Row>)/g)].map((r) => {
    const satir: string[] = []
    for (const c of (r[1] ?? '').matchAll(/<(?:\w+:)?Cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?Cell>)/g)) {
      const sira = Number(/Index="(\d+)"/.exec(c[1])?.[1] ?? 0)
      while (satir.length < sira - 1) satir.push('')
      const veri = /<(?:\w+:)?Data\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Data>/.exec(c[2] ?? '')?.[1] ?? ''
      satir.push(sade(xmlMetin(veri.replace(/<[^>]+>/g, ''))))
    }
    return satir
  })
}

export function metinTablo(metin: string): string[][] {
  const bas = metin.trimStart()
  if (bas.startsWith('<')) {
    if (/<(?:\w+:)?Workbook\b|urn:schemas-microsoft-com:office:spreadsheet/i.test(bas.slice(0, 4000))) return xmlTablo(metin)
    if (/<table\b/i.test(metin)) return htmlTablo(metin)
  }
  return csvTablo(metin)
}

/* ---------- Banka ve belge türü ---------- */

/** Metindeki banka adlarına ve IBAN banka koduna (5–9. hane) bakar. Ön metin (döküm başı, dosya adı) önce
 *  sayılır: açıklamalarda karşı tarafın bankası da geçer. */
export function kurumBul(metin: string, onMetin = ''): string | undefined {
  const puanla = (m: string) => {
    const k = katla(m).replace(/[_-]+/g, ' ')
    const puan = new Map<string, number>()
    const ekle = (a: string, n: number) => puan.set(a, (puan.get(a) ?? 0) + n)
    for (const x of KURUMLAR) {
      const n = k.match(new RegExp(x.desen.source, 'g'))?.length ?? 0
      if (n) ekle(x.anahtar, n)
    }
    for (const iban of k.matchAll(/\btr ?\d{2} ?(\d{4}) ?(\d)/g)) {
      const x = KURUMLAR.find((y) => y.kod === iban[1] + iban[2])
      if (x) ekle(x.anahtar, 2)
    }
    return [...puan].sort((a, b) => b[1] - a[1])[0]?.[0]
  }
  return (onMetin ? puanla(onMetin) : undefined) ?? puanla(metin)
}

export const kurumAdi = (anahtar?: string) => KURUMLAR.find((k) => k.anahtar === anahtar)?.ad

const KART_SOZ = /son odeme|hesap kesim|asgari (odeme|tutar)|donem borcu|kart limiti|kart no\b|kart numarasi|(?<!hesap ?)ekstre/

/** Kart ekstresi mi hesap dökümü mü. Yalnız işlem satırı olmayan metne (başlık, alt bilgi) bakılmalı. */
export function belgeBul(metin: string): BelgeTuru {
  return KART_SOZ.test(katla(metin)) ? 'kart' : 'hesap'
}

/* ---------- Tutar ve tarih ---------- */

export interface Tutar {
  /** Kuruş, her zaman artı. */
  kurus: number
  /** Metinde yazan işaret: -1 eksi ya da parantez, 1 artı, 0 işaretsiz. */
  isaret: -1 | 0 | 1
}

/** Sayının ondalık ayracı. Yalnız binlik ayracına benzeyen "1.234" ve "1,234" belirsizdir. */
function ondalikTahmin(s: string): ',' | '.' | undefined {
  const v = s.lastIndexOf(',')
  const n = s.lastIndexOf('.')
  if (v >= 0 && n >= 0) return v > n ? ',' : '.'
  if (v >= 0) return /^\d{1,3}(,\d{3})+$/.test(s) ? undefined : ','
  if (n >= 0) return /^\d{1,3}(\.\d{3})+$/.test(s) ? undefined : '.'
  return undefined
}

function sayiGovdesi(ham: string): { govde: string; isaret: -1 | 0 | 1 } | null {
  let s = ham.replace(/[\s  ']+/g, '').replace(/[−–]/g, '-').replace(/₺|try|tl/gi, '')
  let isaret: -1 | 0 | 1 = 0
  let m = /^\((.*)\)$/.exec(s)
  if (m) { isaret = -1; s = m[1] }
  m = /^([+-])(.*)$/.exec(s)
  if (m) { isaret = m[1] === '-' ? -1 : 1; s = m[2] }
  m = /^(.*?)([+-])$/.exec(s)
  if (m) { isaret = m[2] === '-' ? -1 : 1; s = m[1] }
  return /^\d(?:[\d.,]*\d)?$/.test(s) ? { govde: s, isaret } : null
}

/** "1.234,56", "1,234.56", "-1.234,56", "1.234,56 TL", "(1.234,56)", "1.234,56-", "+1.234,56", Excel sayısı "1234.5".
 *  `ondalik` sütundan çıkarılmışsa onu kullanır; yoksa sayının kendisinden anlar ("1.234" binliktir). */
export function tutarCoz(ham: string, ondalik?: ',' | '.'): Tutar | null {
  const g = sayiGovdesi(ham)
  if (!g) return null
  const ayrac = ondalikTahmin(g.govde) ?? ondalik ?? ','
  const parca = g.govde.split(ayrac === ',' ? '.' : ',').join('').split(ayrac)
  if (parca.length > 2) return null
  const n = Number(parca.join('.'))
  return Number.isFinite(n) ? { kurus: Math.round(n * 100), isaret: g.isaret } : null
}

/** Sütundaki sayıların çoğunun ondalık ayracı. */
export function ondalikBul(degerler: string[]): ',' | '.' | undefined {
  let v = 0
  let n = 0
  for (const d of degerler) {
    const g = sayiGovdesi(d)
    const a = g && ondalikTahmin(g.govde)
    if (a === ',') v++
    else if (a === '.') n++
  }
  return v || n ? (v >= n ? ',' : '.') : undefined
}

const AYLAR = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara']
const AYLAR_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const iki = (n: number) => String(n).padStart(2, '0')

function gecerli(y: number, a: number, g: number): string | null {
  if (y < 100) y += 2000
  if (a > 12 && g <= 12) [a, g] = [g, a] // aa/gg/yyyy
  if (y < 2000 || y > 2099 || a < 1 || a > 12 || g < 1 || g > new Date(y, a, 0).getDate()) return null
  return `${y}-${iki(a)}-${iki(g)}`
}

/** "gg.aa.yyyy", "gg/aa/yyyy", "gg-aa-yy", "yyyy-aa-gg", saatli biçimler, "5 Kasım 2026", Excel seri sayısı → YYYY-AA-GG. */
export function tarihCoz(ham: string): string | null {
  const s = katla(ham.trim())
  let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/.exec(s)
  if (m) return gecerli(Number(m[3]), Number(m[2]), Number(m[1]))
  m = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/.exec(s)
  if (m) return gecerli(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /^(\d{1,2})[ ./-]+([a-z]{3,9})\.?[ ./-]+(\d{4})(?!\d)/.exec(s)
  if (m) {
    const ay = Math.max(AYLAR.indexOf(m[2].slice(0, 3)), AYLAR_EN.indexOf(m[2].slice(0, 3)))
    return ay >= 0 ? gecerli(Number(m[3]), ay + 1, Number(m[1])) : null
  }
  m = /^(\d{5})(?:\.\d+)?$/.exec(s)
  if (m && Number(m[1]) >= 36526 && Number(m[1]) < 73051) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(m[1]) * 86_400_000)
    return `${d.getUTCFullYear()}-${iki(d.getUTCMonth() + 1)}-${iki(d.getUTCDate())}`
  }
  return null
}

/* ---------- Ortak: aday satır → döküm ---------- */

interface Aday {
  tarih: string
  tutar: number
  /** Yok: yön anlaşılmadı; çıkış sayılır ve "Yönü kontrol et" yazılır. */
  yon?: Yon
  /** Yön tahmindir (dekont), kontrol edilmeli. */
  supheli?: boolean
  bakiye?: number
  aciklama: string
  ref?: string
  ipucu?: string
}

/** Devir, toplam ve özet satırları işlem değildir. */
const OZET = /^(genel |ara )?toplam|devir|devreden|onceki (donem|ay|bakiye)|donem (borcu|ici toplam)|^asgari|^son odeme|^hesap kesim|ekstre (bakiyesi|borcu)|^bakiye$|(acilis|kapanis) bakiyesi|^kullanilabilir/
const ozet = (s: string) => katla(s).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 40)

function dokumYap(adaylar: Aday[], belge: BelgeTuru, kurum: string | undefined, atlanan: number): Dokum {
  const anahtar = sirali()
  // Referans çok satırda tekrar ediyorsa ("0", "-") tekil değildir: kullanılmaz.
  const sayac = new Map<string, number>()
  for (const a of adaylar) if (a.ref) sayac.set(a.ref, (sayac.get(a.ref) ?? 0) + 1)
  const satirlar = adaylar.map((a): HamSatir => {
    const yon = a.yon ?? 'cikis'
    const k = katla(a.aciklama)
    const odeme = belge === 'kart'
      ? yon === 'giris' && odemeMi(a.aciklama)
      : yon === 'cikis' && /\bkart(i\b|\b)/.test(k) && /odeme/.test(k)
    const ekler: string[] = []
    const t = taksitBul(a.aciklama)
    if (t) ekler.push(`Taksit ${t.no}/${t.toplam}`)
    if (belge === 'kart' && yon === 'giris' && !odeme) ekler.push('İade')
    if (!a.yon || a.supheli) ekler.push('Yönü kontrol et')
    const ref = a.ref && (sayac.get(a.ref) ?? 0) <= 2 && /[a-z0-9]{3}/i.test(a.ref) && !/^0+$/.test(a.ref)
      ? a.ref
      : `${a.tarih}:${yon === 'giris' ? '+' : '-'}${a.tutar}:${ozet(a.aciklama)}`
    return {
      tarih: a.tarih, tutar: a.tutar, yon,
      aciklama: odeme && belge === 'kart' ? 'Kart borcu ödemesi' : a.aciklama,
      ref: anahtar(`${kurum ?? 'genel'}:${ref}`),
      ipucu: a.ipucu || undefined,
      transfer: odeme ? 'kart-odeme' : undefined,
      taksit: t ?? undefined,
      ek: ekler.join(' · ') || undefined,
    }
  })
  return { banka: 'genel', satirlar, atlanan, kurum, belge }
}

/** Tutar işaretsizse yön bakiyedeki değişimden çıkar. Satırlar eskiden yeniye ya da yeniden eskiye olabilir. */
function bakiyedenYon(a: Aday[]) {
  const b = a.map((x) => x.bakiye)
  const uyar = (i: number, j: number, t: number) => b[i] != null && b[j] != null && Math.abs(b[i]! - b[j]!) === t
  let ileri = 0
  let geri = 0
  for (let i = 1; i < a.length; i++) {
    if (uyar(i, i - 1, a[i].tutar)) ileri++
    if (uyar(i - 1, i, a[i - 1].tutar)) geri++
  }
  a.forEach((x, i) => {
    const j = ileri >= geri ? i - 1 : i + 1
    if (j < 0 || j >= a.length || !uyar(i, j, x.tutar)) return
    x.yon = b[i]! > b[j]! ? 'giris' : 'cikis'
  })
}

export type IsaretKurali = 'eksi-cikis' | 'arti-cikis' | 'ba' | 'ayri' | 'bakiye'

export const ISARET_ADI: Record<IsaretKurali, string> = {
  'eksi-cikis': 'Eksi tutar çıkış, artı tutar giriş',
  'arti-cikis': 'İşaretsiz tutar çıkış, "+" ya da eksi giriş',
  ba: 'B/A sütunu: B (borç) çıkış, A (alacak) giriş',
  ayri: 'Borç ve alacak ayrı sütunda',
  bakiye: 'Bakiyedeki değişimden',
}

/** Tek tutar sütununun işaret kuralı. null: anlaşılmadı. */
function isaretSec(belge: BelgeTuru, isaretler: number[], bakiyeVar: boolean): IsaretKurali | null {
  const eksi = isaretler.filter((x) => x < 0).length
  const arti = isaretler.filter((x) => x > 0).length
  const isaretsiz = isaretler.length - eksi - arti
  // "+" işaretsiz tutarın yanında yazılıyorsa ayırt edicidir: işaretsiz olan çıkış (harcama).
  if (arti && isaretsiz) return 'arti-cikis'
  if (arti) return 'eksi-cikis'
  // Kart ekstresinde eksi tutar çoğunluktaysa harcamalar eksi yazılmıştır.
  if (eksi) return belge === 'kart' && eksi <= isaretler.length / 2 ? 'arti-cikis' : 'eksi-cikis'
  if (belge === 'kart') return 'arti-cikis'
  return bakiyeVar ? 'bakiye' : null
}

function yonBul(kural: IsaretKurali, t: Tutar): Yon | undefined {
  if (kural === 'eksi-cikis') return t.isaret < 0 ? 'cikis' : 'giris'
  if (kural === 'arti-cikis') return t.isaret ? 'giris' : 'cikis'
  return undefined
}

/* ---------- Genel tablo okuyucu (CSV, xlsx, HTML) ---------- */

export type Rol = 'tarih' | 'valor' | 'aciklama' | 'tutar' | 'borc' | 'alacak' | 'ba' | 'bakiye' | 'ref' | 'kategori' | 'yok'

export const ROL_ADI: Record<Rol, string> = {
  tarih: 'Tarih',
  valor: 'Valör (yedek tarih)',
  aciklama: 'Açıklama',
  tutar: 'Tutar',
  borc: 'Borç (çıkan para)',
  alacak: 'Alacak (giren para)',
  ba: 'B/A işareti',
  bakiye: 'Bakiye',
  ref: 'Referans / dekont no',
  kategori: 'Kategori / sektör',
  yok: 'Kullanma',
}

/** Başlık sözlüğü (katlanmış). Sıra önemli: ilk uyan kazanır. */
const BASLIK_SOZ: [RegExp, Rol][] = [
  [/orj|orijinal|original|doviz|usd|eur|\bpuan|parafpara|bonus|chip|kur\b/, 'yok'],
  [/^(b ?\/ ?a|ba|d ?\/ ?c|cr ?\/ ?dr|dr ?\/ ?cr)$|borc ?\/ ?alacak|islem yonu|^yon$|debit ?\/ ?credit|^isaret$/, 'ba'],
  [/valor|value date/, 'valor'],
  [/tarih|date|^zaman/, 'tarih'],
  [/bakiye|balance/, 'bakiye'],
  [/^(borc|borclu|debit|cikan|cikis|giden|para cikisi)( tutari?)?$|borc tutari/, 'borc'],
  [/^(alacak|alacakli|credit|giren|giris|gelen|yatan|para girisi)( tutari?)?$|alacak tutari/, 'alacak'],
  [/tutar|amount|miktar|meblag/, 'tutar'],
  [/kategori|sektor|category|harcama grubu|\bmcc\b/, 'kategori'],
  [/referans|\bref\b|dekont|fis no|islem no|reference|belge no/, 'ref'],
  [/aciklama|islem|detay|description|narrative|details|isyeri|merchant|alici|gonderen|karsi taraf|bilgi|^not$/, 'aciklama'],
]

const hucreAnahtar = (h: string) => katla(h).replace(/[^a-z0-9/]+/g, ' ').trim()

export function baslikRolu(h: string): Rol {
  const k = hucreAnahtar(h)
  if (!k || k.length > 40) return 'yok'
  return BASLIK_SOZ.find(([d]) => d.test(k))?.[1] ?? 'yok'
}

/** Bir tabloda en çok bir sütunda olabilen roller. */
export const TEK: Rol[] = ['tarih', 'valor', 'tutar', 'borc', 'alacak', 'ba', 'bakiye', 'kategori']

/** Başlık satırından roller. Tek olması gereken rol ikinci kez geçerse kullanılmaz. */
function baslikRolleri(satir: string[]): Rol[] {
  const gorulen = new Set<Rol>()
  return satir.map((h) => {
    const r = baslikRolu(h)
    if (TEK.includes(r) && gorulen.has(r)) return 'yok'
    gorulen.add(r)
    return r
  })
}

const paraRolu = (r: Rol) => r === 'tutar' || r === 'borc' || r === 'alacak'

/** Başlık satırı: tarih ve para sütunu olan, en çok rolü tanınan satır. Tarih içeren satır başlık değildir. */
export function baslikBul(tablo: string[][]): number {
  let iyi = -1
  let puan = 0
  tablo.slice(0, 60).forEach((s, i) => {
    const r = baslikRolleri(s)
    if (!r.includes('tarih') || !r.some(paraRolu) || s.some((h) => tarihCoz(h))) return
    const p = new Set(r.filter((x) => x !== 'yok')).size
    if (p > puan) { puan = p; iyi = i }
  })
  return iyi
}

/** Başlıkta bulunamayan tarih, para ve açıklama sütunlarını içerikten tahmin eder. */
function icerikTamamla(tablo: string[][], bas: number, roller: Rol[]): Rol[] {
  const r = [...roller]
  // Tarihli satır varsa yalnız onlara bakılır: tanınmayan başlık ve dipnot satırı oranı bozmaz.
  const dolu = tablo.slice(bas + 1).filter((s) => s.filter((h) => h.trim()).length > 1)
  const tarihli = dolu.filter((s) => s.some((h) => tarihCoz(h)))
  const veri = (tarihli.length ? tarihli : dolu).slice(0, 40)
  if (veri.length === 0) return r
  const sut = r.map((_, j) => veri.map((s) => (s[j] ?? '').trim()).filter(Boolean))
  const oran = (j: number, f: (h: string) => boolean) => (sut[j].length ? sut[j].filter(f).length / sut[j].length : 0)
  const bos = (j: number) => r[j] === 'yok' && sut[j].length > 0
  // Kuruşlu sayı: tam sayı sütunu (sıra no, referans) tutar sayılmaz.
  const sayiMi = (h: string) => !tarihCoz(h) && /\d[.,]\d{1,2}(?!\d)/.test(h) && tutarCoz(h) != null

  if (!r.includes('tarih')) {
    const j = r.findIndex((_, j) => bos(j) && oran(j, (h) => tarihCoz(h) != null) >= 0.6)
    if (j >= 0) r[j] = 'tarih'
  }
  if (!r.some(paraRolu)) {
    const para = r.flatMap((_, j) => (bos(j) && oran(j, sayiMi) >= 0.8 ? [j] : []))
    const doluluk = (j: number) => sut[j].length / veri.length
    const seyrek = para.filter((j) => doluluk(j) < 0.95)
    if (seyrek.length >= 2 && doluluk(seyrek[0]) + doluluk(seyrek[1]) >= 0.9) {
      r[seyrek[0]] = 'borc'
      r[seyrek[1]] = 'alacak'
      const kalan = para.filter((j) => !seyrek.slice(0, 2).includes(j))
      if (kalan.length && !r.includes('bakiye')) r[kalan[kalan.length - 1]] = 'bakiye'
    } else if (para.length) {
      r[para[0]] = 'tutar'
      if (para.length > 1 && !r.includes('bakiye')) r[para[para.length - 1]] = 'bakiye'
    }
  }
  if (!r.includes('aciklama')) {
    let enUzun = 0
    let j = -1
    r.forEach((_, k) => {
      if (!bos(k) || oran(k, (h) => !sayiMi(h) && !tarihCoz(h)) < 0.6) return
      const ort = sut[k].reduce((t, h) => t + h.length, 0) / sut[k].length
      if (ort > enUzun) { enUzun = ort; j = k }
    })
    if (j >= 0) r[j] = 'aciklama'
  }
  return r
}

export interface Eslesme {
  /** Başlık satırının sırası; başlıksız tabloda -1. */
  baslik: number
  roller: Rol[]
  isaret: IsaretKurali
  belge: BelgeTuru
}

/** İşlem satırı olmayan satırlar (döküm başı, başlık, alt bilgi): banka ve belge türü bunlardan anlaşılır. */
function disMetin(tablo: string[][], bas: number, iTarih: number): string {
  return tablo.filter((s, i) => i <= bas || iTarih < 0 || !tarihCoz(s[iTarih] ?? '')).map((s) => s.join(' ')).join('\n')
}

const baYon = (h: string): Yon | undefined => {
  const k = katla(h.trim())
  if (/^(b|d|-)/.test(k)) return 'cikis'
  if (/^(a|c|\+)/.test(k)) return 'giris'
  return undefined
}

/** Verilen eşleştirmeyle tabloyu okur. */
export function tabloOku(tablo: string[][], e: Eslesme, kurum?: string): Dokum {
  const tek = (r: Rol) => e.roller.indexOf(r)
  const hepsi = (r: Rol) => e.roller.flatMap((x, i) => (x === r ? [i] : []))
  const [iTarih, iValor, iTutar, iBorc, iAlacak, iBA, iBakiye, iKat] =
    (['tarih', 'valor', 'tutar', 'borc', 'alacak', 'ba', 'bakiye', 'kategori'] as Rol[]).map(tek)
  const iAc = hepsi('aciklama')
  const iRef = hepsi('ref')
  const veri = tablo.slice(e.baslik + 1)
  const h = (s: string[], i: number) => (i >= 0 ? sade(s[i] ?? '') : '')
  const ondalik = (i: number) => (i >= 0 ? ondalikBul(veri.map((s) => h(s, i))) : undefined)
  const [oTutar, oBorc, oAlacak, oBakiye] = [iTutar, iBorc, iAlacak, iBakiye].map(ondalik)

  const adaylar: Aday[] = []
  let atlanan = 0
  for (const s of veri) {
    const tarih = tarihCoz(h(s, iTarih)) ?? tarihCoz(h(s, iValor))
    if (!tarih) continue
    const aciklama = iAc.map((i) => h(s, i)).filter(Boolean).join(' · ')
    if (OZET.test(katla(aciklama))) continue
    let t: Tutar | null = null
    let yon: Yon | undefined
    if (e.isaret === 'ayri') {
      const borc = tutarCoz(h(s, iBorc), oBorc)
      const alacak = tutarCoz(h(s, iAlacak), oAlacak)
      if (borc?.kurus) { t = borc; yon = 'cikis' }
      else if (alacak?.kurus) { t = alacak; yon = 'giris' }
    } else t = tutarCoz(h(s, iTutar), oTutar)
    if (!t?.kurus) { atlanan++; continue }
    if (e.isaret === 'ba') yon = baYon(h(s, iBA)) ?? (t.isaret ? yonBul('eksi-cikis', t) : undefined)
    else if (e.isaret !== 'ayri') yon = yonBul(e.isaret, t)
    const bk = tutarCoz(h(s, iBakiye), oBakiye)
    adaylar.push({
      tarih, tutar: t.kurus, yon, aciklama,
      bakiye: bk ? (bk.isaret < 0 ? -bk.kurus : bk.kurus) : undefined,
      ref: iRef.map((i) => h(s, i)).find((x) => x && x !== '-'),
      ipucu: h(s, iKat),
    })
  }
  if (e.isaret === 'bakiye') bakiyedenYon(adaylar)
  return dokumYap(adaylar, e.belge, kurum, atlanan)
}

/** Başlık ve içerikten eşleştirme tahmini. `neden` varsa emin olunamadı: kullanıcıya sorulur. */
export function eslesmeTahmin(tablo: string[][], basZorla?: number): { eslesme: Eslesme; neden?: string } {
  const bas = basZorla ?? baslikBul(tablo)
  const genislik = Math.max(0, ...tablo.slice(Math.max(bas, 0), bas + 60).map((s) => s.length))
  const basRol = bas >= 0 ? baslikRolleri(tablo[bas]) : []
  const roller = icerikTamamla(tablo, bas, [...basRol, ...Array<Rol>(Math.max(genislik - basRol.length, 0)).fill('yok')])
  const iTarih = roller.indexOf('tarih')
  const belge = belgeBul(disMetin(tablo, bas, iTarih))
  const iTutar = roller.indexOf('tutar')
  const veri = tablo.slice(bas + 1).filter((s) => iTarih >= 0 && tarihCoz(s[iTarih] ?? ''))
  let isaret: IsaretKurali | null = 'eksi-cikis'
  if (roller.includes('borc') || roller.includes('alacak')) isaret = 'ayri'
  else if (roller.includes('ba')) isaret = 'ba'
  else if (iTutar >= 0) {
    const o = ondalikBul(veri.map((s) => s[iTutar] ?? ''))
    const isaretler = veri.flatMap((s) => {
      const t = tutarCoz(s[iTutar] ?? '', o)
      return t?.kurus ? [t.isaret] : []
    })
    isaret = isaretSec(belge, isaretler, roller.includes('bakiye'))
  }
  const eslesme: Eslesme = { baslik: bas, roller, isaret: isaret ?? 'eksi-cikis', belge }

  let neden: string | undefined
  if (bas < 0) neden = 'Başlık satırı bulunamadı.'
  else if (iTarih < 0 || !roller.some(paraRolu)) neden = 'Tarih ya da tutar sütunu bulunamadı.'
  else if (!roller.includes('aciklama')) neden = 'Açıklama sütunu bulunamadı.'
  else if (!isaret) neden = 'Tutarlarda işaret yok: giriş mi çıkış mı anlaşılmadı.'
  else if (veri.length === 0) neden = 'Tarihli satır bulunamadı.'
  else {
    const d = tabloOku(tablo, eslesme)
    const okunan = d.satirlar.length + d.atlanan
    const islemSatiri = veri.filter((s) => !OZET.test(katla(roller.flatMap((r, i) => (r === 'aciklama' && s[i]?.trim() ? [s[i].trim()] : [])).join(' · '))))
    if (d.satirlar.length === 0 || okunan < islemSatiri.length * 0.8) neden = 'Satırların bir kısmı okunamadı.'
    // Bakiyeden yönde ilk (ya da son) satırın öncesi yoktur: bir satır anlaşılamayabilir.
    else if (d.satirlar.filter((x) => x.ek?.includes('Yönü kontrol et')).length > Math.max(1, d.satirlar.length * 0.1)) {
      neden = 'Satırların yönü bakiyeden çıkarılamadı.'
    }
  }
  return { eslesme, neden }
}

/* ---------- Biçim profilleri (ayarlar: iceAktarProfilleri) ---------- */

export const PROFIL_ANAHTARI = 'iceAktarProfilleri'

/** Kullanıcının onayladığı sütun eşleştirmesi. Aynı banka ve başlık tekrar gelince sorulmaz. */
export interface IceAktarProfili {
  imza: string
  kurum?: string
  /** Başlık hücreleri; başlıksız tabloda "Sütun 1"… */
  basliklar: string[]
  roller: Rol[]
  isaret: IsaretKurali
  belge: BelgeTuru
  /** Kayıt zamanı (ms). */
  zaman: number
}

const kirp = (s: string[]) => {
  const k = [...s]
  while (k.length && !k[k.length - 1].trim()) k.pop()
  return k
}

/** Banka + başlık imzası. Başlıksız tabloda sütun sayısı. */
export function imzaYap(kurum: string | undefined, baslik: string[] | null, genislik = 0): string {
  return `${kurum ?? '?'}|${baslik ? kirp(baslik).map(hucreAnahtar).join('|') : `#${genislik}`}`
}

const enCokSutun = (tablo: string[][]) => {
  const sik = new Map<number, number>()
  for (const s of tablo) { const n = kirp(s).length; if (n > 1) sik.set(n, (sik.get(n) ?? 0) + 1) }
  return [...sik].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}

export function profilBul(tablo: string[][], kurum: string | undefined, profiller: IceAktarProfili[]): Eslesme | null {
  if (!profiller.length) return null
  const esle = (p: IceAktarProfili, baslik: number): Eslesme => ({ baslik, roller: p.roller, isaret: p.isaret, belge: p.belge })
  for (let i = 0; i < Math.min(tablo.length, 60); i++) {
    if (kirp(tablo[i]).filter((h) => h.trim()).length < 2) continue
    const imza = imzaYap(kurum, tablo[i])
    const p = profiller.find((x) => x.imza === imza)
    if (p) return esle(p, i)
  }
  const p = profiller.find((x) => x.imza === imzaYap(kurum, null, enCokSutun(tablo)))
  return p ? esle(p, -1) : null
}

export function profilYap(tablo: string[][], kurum: string | undefined, e: Eslesme, zaman = Date.now()): IceAktarProfili {
  const baslik = e.baslik >= 0 ? tablo[e.baslik] : null
  const genislik = enCokSutun(tablo)
  return {
    imza: imzaYap(kurum, baslik, genislik),
    kurum,
    basliklar: baslik ? e.roller.map((_, i) => baslik[i] ?? '') : e.roller.map((_, i) => `Sütun ${i + 1}`),
    roller: e.roller, isaret: e.isaret, belge: e.belge, zaman,
  }
}

/** Aynı imzalı eski profilin yerine yenisini koyar. */
export const profilEkle = (liste: IceAktarProfili[], p: IceAktarProfili) => [...liste.filter((x) => x.imza !== p.imza), p]

/** Saklanan profilleri doğrular (ayarlar tablosundan ya da yedekten gelir). Bozuk kayıt atlanır. */
export function profilleriOku(deger: unknown): IceAktarProfili[] {
  if (!Array.isArray(deger)) return []
  return deger.filter((p): p is IceAktarProfili =>
    typeof p === 'object' && p != null && typeof p.imza === 'string' && Array.isArray(p.roller) &&
    p.roller.every((r: unknown) => typeof r === 'string' && r in ROL_ADI) && Array.isArray(p.basliklar) &&
    typeof p.isaret === 'string' && p.isaret in ISARET_ADI && (p.belge === 'hesap' || p.belge === 'kart'))
}

export const belgeAdi = (b?: BelgeTuru) => (b === 'kart' ? 'kart ekstresi' : 'hesap dökümü')

/** "Akbank · kart ekstresi" */
export const profilAdi = (p: Pick<IceAktarProfili, 'kurum' | 'belge'>) => `${kurumAdi(p.kurum) ?? 'Banka tanınmadı'} · ${belgeAdi(p.belge)}`

/* ---------- Tablo yönlendirici: önce özel okuyucu, sonra profil, sonra tahmin ---------- */

export interface Taslak {
  tablo: string[][]
  kurum?: string
  eslesme: Eslesme
  /** Eşleştirme kayıtlı biçimden geldi. */
  profil: boolean
  /** Emin olunamadı: neden sorulduğu. */
  neden?: string
}

/** `dokum` yoksa sütun eşleştirmesi sorulur. `taslak` varsa eşleştirme sonradan düzeltilebilir. */
export interface Okuma {
  dokum?: Dokum
  taslak?: Taslak
}

/** Özel okuyucu: hata verirse ya da satır bulamazsa null. */
function ozel(f: () => Dokum): Dokum | null {
  try {
    const d = f()
    return d.satirlar.length ? d : null
  } catch {
    return null
  }
}

/** Döküm başı ve alt bilgisi (işlem satırları hariç) ile dosya adı. */
function tabloOnMetni(tablo: string[][], dosyaAdi = ''): string {
  const bas = baslikBul(tablo)
  const iTarih = bas >= 0 ? baslikRolleri(tablo[bas]).indexOf('tarih') : -1
  return `${dosyaAdi}\n${bas >= 0 ? disMetin(tablo, bas, iTarih) : ''}`
}

/** Genel okuyucu: kayıtlı biçim, yoksa tahmin. Özel okuyucuyu denemez. */
export function genelTablo(tablo: string[][], kurum: string | undefined, profiller: IceAktarProfili[] = []): Okuma {
  const p = profilBul(tablo, kurum, profiller)
  if (p) {
    const taslak: Taslak = { tablo, kurum, eslesme: p, profil: true }
    const dokum = tabloOku(tablo, p, kurum)
    return dokum.satirlar.length ? { dokum, taslak } : { taslak: { ...taslak, neden: 'Kayıtlı biçimle satır okunamadı.' } }
  }
  const t = eslesmeTahmin(tablo)
  const taslak: Taslak = { tablo, kurum, eslesme: t.eslesme, profil: false, neden: t.neden }
  return t.neden ? { taslak } : { dokum: tabloOku(tablo, t.eslesme, kurum), taslak }
}

/** Excel ya da metin tablosu. `ham`: metin dosyasının kendisi (Halkbank CSV okuyucusu onu ister). */
export function tabloDokum(tablo: string[][], s: { dosyaAdi?: string; ham?: string; profiller?: IceAktarProfili[] } = {}): Okuma {
  const on = tabloOnMetni(tablo, s.dosyaAdi)
  // Özel okuyucu yalnız döküm başı başka bir bankayı göstermiyorsa denenir.
  const onKurum = kurumBul(on)
  if (!onKurum || onKurum === 'halkbank') {
    const d = s.ham != null
      ? ozel(() => halkbankCsv(s.ham!))
      : /paraf/.test(katla(tablo.slice(0, 60).map((x) => x.join(' ')).join(' '))) ? ozel(() => parafTablo(tablo)) : null
    if (d) return { dokum: d }
  }
  return genelTablo(tablo, kurumBul(tablo.map((x) => x.join(' ')).join('\n'), on), s.profiller)
}

/* ---------- Genel PDF okuyucu ---------- */

const TARIH_BAS = /^(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[ .][a-zçğıöşü]{3,9}\.?[ .]\d{4})(?:[ T,-]+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?(?:\s+|$)/i
const TUTAR_SOZ = /^[(+-]?(?:₺|tl)?(?:\d{1,3}(?:[.,']\d{3})+|\d+)[.,]\d{2}(?:tl|try|₺)?[)+-]?$/i

interface PdfSatir { tarih: string; aciklama: string; sayilar: Tutar[] }

/** "tarih [valör] açıklama tutar [bakiye]" satırı. */
function pdfSatir(l: string): PdfSatir | null {
  const m = TARIH_BAS.exec(l.trim())
  const tarih = m && tarihCoz(m[1])
  if (!m || !tarih) return null
  let kalan = l.trim().slice(m[0].length)
  const valor = TARIH_BAS.exec(kalan)
  if (valor && tarihCoz(valor[1])) kalan = kalan.slice(valor[0].length)
  const p = kalan.split(/\s+/).filter(Boolean)
  const sayilar: string[] = []
  while (p.length) {
    const son = p[p.length - 1]
    if (/^(tl|try|₺)$/i.test(son)) p.pop()
    else if (/^[+-]$/.test(son) && p.length > 1 && TUTAR_SOZ.test(p[p.length - 2])) { p.pop(); p[p.length - 1] += son }
    else if (TUTAR_SOZ.test(son)) sayilar.unshift(p.pop()!)
    else break
  }
  if (!sayilar.length) return null
  if (/^[+-]$/.test(p[p.length - 1] ?? '')) sayilar[0] = p.pop()! + sayilar[0]
  const tutarlar = sayilar.map((x) => tutarCoz(x)).filter((x): x is Tutar => x != null)
  return tutarlar.length ? { tarih, aciklama: sade(p.join(' ')), sayilar: tutarlar } : null
}

/** Dekont: her sayfa bir işlem, "Etiket : değer" alanları. */
function dekontAdaylari(sayfalar: string[][]): Aday[] {
  const sonuc: Aday[] = []
  for (const sayfa of sayfalar) {
    const alan = [...dekontAlanlari(sayfa)].map(([k, v]) => [katla(k), v] as const)
    const bul = (d: RegExp, yasak?: RegExp) => alan.find(([k, v]) => v && d.test(k) && !yasak?.test(k))?.[1] ?? ''
    const tarih = tarihCoz(bul(/islem tarihi/)) ?? tarihCoz(bul(/tarih/, /valor|dogum|kesim|son odeme|ekstre/))
    const t = tutarCoz(bul(/tutar/, /masraf|ucret|bsmv|komisyon|vergi|doviz|kur\b|puan|asgari|limit|borc/))
    if (!tarih || !t?.kurus) continue
    const tur = katla(bul(/islem (turu|tipi|adi)/))
    const metin = tur || katla(sayfa.join(' '))
    const giris = /\bgelen\b|yatan|para yatirma|\balacak\b|\biade\b/.test(metin)
    const aciklama = sade(bul(/aciklama/) || bul(giris ? /gonderen/ : /alici/) || bul(/islem (turu|tipi|adi)/))
    sonuc.push({
      tarih, tutar: t.kurus, yon: giris ? 'giris' : 'cikis', supheli: !tur, aciklama,
      ref: bul(/referans|dekont no|islem no|sorgu no|fis no|bimref/),
    })
  }
  return sonuc
}

/** Genel PDF okuyucu: satır kalıbı "tarih … tutar"; satır yoksa dekont alanları. */
export function genelPdf(sayfalar: string[][], kurum?: string): Dokum {
  const satirlar = sayfalar.flat()
  if (satirlar.join('').replace(/\s/g, '').length < 20) throw new Error(TARANMIS)
  const okunan = satirlar.map(pdfSatir)
  const belge = belgeBul(satirlar.filter((_, i) => !okunan[i]).join('\n'))
  const islem = okunan.filter((x): x is PdfSatir => x != null && !OZET.test(katla(x.aciklama)))

  const dekont = dekontAdaylari(sayfalar)
  if (dekont.length && (islem.length === 0 || (/dekont/.test(katla(satirlar.join(' '))) && dekont.length >= sayfalar.length / 2))) {
    return dokumYap(dekont, 'hesap', kurum, 0)
  }
  if (islem.length === 0) throw new Error('PDF\'te işlem satırı bulunamadı. Bankadan Excel ya da CSV dökümü dene.')

  const kural = isaretSec(belge, islem.map((x) => x.sayilar[0].isaret),
    belge === 'hesap' && islem.filter((x) => x.sayilar.length > 1).length >= islem.length / 2)
  let atlanan = 0
  const adaylar: Aday[] = []
  for (const x of islem) {
    const [t] = x.sayilar
    if (!t.kurus) { atlanan++; continue }
    const son = x.sayilar[x.sayilar.length - 1]
    adaylar.push({
      tarih: x.tarih, tutar: t.kurus, aciklama: x.aciklama,
      yon: kural ? yonBul(kural, t) : undefined,
      bakiye: belge === 'hesap' && x.sayilar.length > 1 ? (son.isaret < 0 ? -son.kurus : son.kurus) : undefined,
    })
  }
  if (kural === 'bakiye') bakiyedenYon(adaylar)
  return dokumYap(adaylar, belge, kurum, atlanan)
}

/** PDF yönlendirici: Halkbank dekontu ve Ziraat ekstresi tanınırsa özel okuyucu, yoksa genel okuyucu. */
export function pdfDokum(sayfalar: string[][], dosyaAdi = ''): Dokum {
  const satirlar = sayfalar.flat()
  const on = [dosyaAdi, ...sayfalar.map((s) => s.slice(0, 12).join('\n'))].join('\n')
  const onKurum = kurumBul(on)
  const kurum = onKurum ?? kurumBul(satirlar.join('\n'))
  if ((!onKurum || onKurum === 'halkbank') && satirlar.some((l) => l.trim() === 'DEKONT')) {
    const d = ozel(() => halkbankDekont(satirlar))
    if (d) return d
  }
  if (kurum === 'ziraat') {
    const d = ozel(() => ziraatSatirlar(satirlar))
    if (d) return d
  }
  return genelPdf(sayfalar, kurum)
}
