// Şifreli yedek: bütün tablolar JSON → PBKDF2-SHA256 ile anahtar → AES-GCM.
// Dosya düz JSON zarftır; içerik yalnız parola ile açılır.

import type { Varlik } from './altin'
import type { Hesap, Islem, Kategori } from './defter'
import type { Duzenli } from './duzenli'

export const BICIM = 'gelir-gider-yedek'
export const YEDEK_SURUM = 1
export const TEKRAR = 310_000
const EN_AZ_TEKRAR = 210_000

export interface Tablolar {
  hesaplar: Hesap[]
  islemler: Islem[]
  kategoriler: Kategori[]
  ayarlar: { anahtar: string; deger: unknown }[]
  varliklar: Varlik[]
  duzenliler: Duzenli[]
}

export interface Zarf {
  bicim: typeof BICIM
  surum: number
  olusturma: string
  kdf: { ad: 'PBKDF2-SHA256'; tekrar: number; tuz: string }
  sifre: { ad: 'AES-GCM'; iv: string }
  veri: string
}

export type HataKodu = 'bicim' | 'surum' | 'parola' | 'icerik'

export class YedekHatasi extends Error {
  kod: HataKodu
  constructor(kod: HataKodu, mesaj: string) {
    super(mesaj)
    this.kod = kod
  }
}

const b64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const b64Coz = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function anahtar(parola: string, tuz: Uint8Array<ArrayBuffer>, tekrar: number) {
  const ham = await crypto.subtle.importKey('raw', new TextEncoder().encode(parola), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: tekrar },
    ham, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

/** Tabloları parolayla şifreler; dosyaya yazılacak metni döner. */
export async function sifrele(tablolar: Tablolar, parola: string, simdi = new Date(), tekrar = TEKRAR): Promise<string> {
  if (!parola) throw new YedekHatasi('parola', 'Parola boş olamaz.')
  const tuz = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const olusturma = simdi.toISOString()
  const duz = new TextEncoder().encode(JSON.stringify({ surum: YEDEK_SURUM, olusturma, tablolar }))
  // Zarf başlığı ek doğrulama verisidir: başlık değişirse çözme başarısız olur.
  const ek = new TextEncoder().encode(`${BICIM}/${YEDEK_SURUM}/${olusturma}`)
  const k = await anahtar(parola, tuz, tekrar)
  const sifreli = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ek }, k, duz))
  const zarf: Zarf = {
    bicim: BICIM,
    surum: YEDEK_SURUM,
    olusturma,
    kdf: { ad: 'PBKDF2-SHA256', tekrar, tuz: b64(tuz) },
    sifre: { ad: 'AES-GCM', iv: b64(iv) },
    veri: b64(sifreli),
  }
  return JSON.stringify(zarf)
}

/** Dosya metnini okur, zarfı doğrular. Parola gerekmez. */
export function zarfOku(metin: string): Zarf {
  let z: unknown
  try {
    z = JSON.parse(metin)
  } catch {
    throw new YedekHatasi('bicim', 'Bu dosya bir Gelir Gider yedeği değil.')
  }
  const o = z as Partial<Zarf> | null
  if (typeof o !== 'object' || o === null || o.bicim !== BICIM) {
    throw new YedekHatasi('bicim', 'Bu dosya bir Gelir Gider yedeği değil.')
  }
  if (typeof o.surum !== 'number' || o.surum < 1) throw new YedekHatasi('bicim', 'Yedek dosyası bozuk.')
  if (o.surum > YEDEK_SURUM) {
    throw new YedekHatasi('surum', 'Bu yedek uygulamanın daha yeni sürümüyle alınmış. Önce uygulamayı güncelle.')
  }
  const tamam = typeof o.olusturma === 'string' && typeof o.veri === 'string' &&
    o.kdf?.ad === 'PBKDF2-SHA256' && typeof o.kdf.tuz === 'string' &&
    Number.isInteger(o.kdf.tekrar) && o.kdf.tekrar >= EN_AZ_TEKRAR && o.kdf.tekrar <= 10_000_000 &&
    o.sifre?.ad === 'AES-GCM' && typeof o.sifre.iv === 'string'
  if (!tamam) throw new YedekHatasi('bicim', 'Yedek dosyası bozuk.')
  return o as Zarf
}

/** Zarfı parolayla çözer ve içeriği doğrular. */
export async function coz(metin: string, parola: string): Promise<{ olusturma: string; tablolar: Tablolar }> {
  const z = zarfOku(metin)
  let tuz: Uint8Array<ArrayBuffer>, iv: Uint8Array<ArrayBuffer>, veri: Uint8Array<ArrayBuffer>
  try {
    tuz = b64Coz(z.kdf.tuz)
    iv = b64Coz(z.sifre.iv)
    veri = b64Coz(z.veri)
  } catch {
    throw new YedekHatasi('bicim', 'Yedek dosyası bozuk.')
  }
  const ek = new TextEncoder().encode(`${BICIM}/${z.surum}/${z.olusturma}`)
  let duz: ArrayBuffer
  try {
    const k = await anahtar(parola, tuz, z.kdf.tekrar)
    duz = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: ek }, k, veri)
  } catch {
    // AES-GCM yanlış parolayı ve değişmiş veriyi ayırt etmez.
    throw new YedekHatasi('parola', 'Parola yanlış ya da dosya bozulmuş.')
  }
  let ic: unknown
  try {
    ic = JSON.parse(new TextDecoder().decode(duz))
  } catch {
    throw new YedekHatasi('icerik', 'Yedeğin içi okunamadı.')
  }
  const tablolar = tablolarDogrula((ic as { tablolar?: unknown } | null)?.tablolar)
  return { olusturma: z.olusturma, tablolar }
}

const sayi = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const tamSayi = (x: unknown) => Number.isInteger(x)
const metin = (x: unknown) => typeof x === 'string'

function liste<T>(ham: unknown, ad: string, uygun: (x: Record<string, unknown>) => boolean): T[] {
  if (!Array.isArray(ham)) throw new YedekHatasi('icerik', `Yedekte "${ad}" tablosu yok.`)
  for (const x of ham) {
    if (typeof x !== 'object' || x === null || !uygun(x as Record<string, unknown>)) {
      throw new YedekHatasi('icerik', `Yedekteki "${ad}" tablosunda bozuk kayıt var.`)
    }
  }
  return ham as T[]
}

/** İçerik şeması: yazmadan önce her kaydın zorunlu alanları denetlenir. */
export function tablolarDogrula(ham: unknown): Tablolar {
  if (typeof ham !== 'object' || ham === null) throw new YedekHatasi('icerik', 'Yedeğin içi boş.')
  const t = ham as Record<string, unknown>
  return {
    hesaplar: liste<Hesap>(t.hesaplar, 'hesaplar', (h) => tamSayi(h.id) && metin(h.ad) && metin(h.tur) && tamSayi(h.acilis) && metin(h.durum)),
    islemler: liste<Islem>(t.islemler, 'islemler', (i) =>
      tamSayi(i.id) && metin(i.tarih) && /^\d{4}-\d\d-\d\d$/.test(i.tarih as string) &&
      tamSayi(i.tutar) && ['gider', 'gelir', 'transfer'].includes(i.tur as string) && tamSayi(i.hesapId)),
    kategoriler: liste<Kategori>(t.kategoriler, 'kategoriler', (k) => tamSayi(k.id) && metin(k.ad) && (k.tur === 'gider' || k.tur === 'gelir')),
    ayarlar: liste(t.ayarlar, 'ayarlar', (a) => metin(a.anahtar)),
    // Altın tablosundan önceki yedekte bu alan olmayabilir.
    varliklar: liste<Varlik>(t.varliklar ?? [], 'varliklar', (v) => tamSayi(v.id) && metin(v.tur) && sayi(v.adet) && (v.adet as number) >= 0),
    // Düzenli ödemelerden önceki yedekte bu alan olmayabilir.
    duzenliler: liste<Duzenli>(t.duzenliler ?? [], 'duzenliler', (d) =>
      tamSayi(d.id) && metin(d.ad) && tamSayi(d.tutar) && ['gider', 'gelir', 'transfer'].includes(d.tur as string) &&
      tamSayi(d.hesapId) && tamSayi(d.gun) && metin(d.baslangic) && metin(d.durum)),
  }
}

/** Önizleme için kayıt sayıları. */
export function sayilar(t: Tablolar) {
  return {
    hesap: t.hesaplar.length,
    islem: t.islemler.length,
    kategori: t.kategoriler.length,
    altin: t.varliklar.filter((v) => v.adet > 0).length,
    duzenli: t.duzenliler.length,
  }
}

/** "gelir-gider-yedek-2026-12-08.ggy" */
export function dosyaAdi(d: Date): string {
  const iki = (n: number) => String(n).padStart(2, '0')
  return `gelir-gider-yedek-${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}.ggy`
}

/** Son yedekten bu yana gün; hiç yedek yoksa null. */
export function yedekYasi(son: number | undefined, simdi = Date.now()): number | null {
  if (!son) return null
  return Math.floor((simdi - son) / 86_400_000)
}

export const tarihYaz = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

export function sonYedekMetni(son: number | undefined): string {
  const gun = yedekYasi(son)
  if (gun == null) return 'Hiç yedek alınmadı'
  const tarih = tarihYaz(new Date(son!))
  return gun === 0 ? `Son yedek bugün, ${tarih}` : `Son yedek ${gun} gün önce, ${tarih}`
}
