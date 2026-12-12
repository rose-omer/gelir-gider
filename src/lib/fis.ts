// Telefonda okunan fiş satırlarından tutar, market ve tarih çıkarır. Saf fonksiyonlar, test edilebilir.
import { katla } from './iceAktar'
import { tlYaz } from './para'

/** OCR'ın verdiği bir satır: metin ve dört köşesi (sol üstten saat yönünde x, y). */
export interface FisParcasi {
  m: string
  k: number[]
}

export interface FisSonucu {
  /** Kuruş. */
  tutar?: number
  market?: string
  /** yyyy-aa-gg */
  tarih?: string
  uyari?: string
}

const ortanca = (d: number[]) => [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)] ?? 0

/** Eğik çekilen fişi düzeltip aynı hizadaki parçaları soldan sağa tek satır yapar. */
export function fisSatirlari(parcalar: FisParcasi[]): string[] {
  const olculer = parcalar.filter((p) => p.m.trim()).map((p) => {
    const [x1, y1, x2, y2, x3, y3, x4, y4] = p.k
    return {
      m: p.m.trim(),
      x: (x1 + x2 + x3 + x4) / 4,
      y: (y1 + y2 + y3 + y4) / 4,
      h: Math.hypot(x4 - x1, y4 - y1),
      en: Math.hypot(x2 - x1, y2 - y1),
      aci: Math.atan2(y2 - y1, x2 - x1),
    }
  })
  // Açı uzun satırlardan alınır: kısa parçanın köşeleri gürültülüdür.
  const uzun = olculer.filter((o) => o.en > o.h * 4)
  const aci = ortanca((uzun.length ? uzun : olculer).map((o) => o.aci))
  const esik = ortanca(olculer.map((o) => o.h)) * 0.6
  const duz = olculer
    .map((o) => ({ m: o.m, x: o.x * Math.cos(aci) + o.y * Math.sin(aci), y: o.y * Math.cos(aci) - o.x * Math.sin(aci) }))
    .sort((a, b) => a.y - b.y)
  const gruplar: { y: number; p: typeof duz }[] = []
  for (const p of duz) {
    const g = gruplar[gruplar.length - 1]
    if (g && p.y - g.y <= esik) g.p.push(p)
    else gruplar.push({ y: p.y, p: [p] })
  }
  return gruplar.map((g) => g.p.sort((a, b) => a.x - b.x).map((p) => p.m).join(' '))
}

/** "1.800,69", "378.00", "378, 00". Tarih parçaları ("12.12.2026") tutar sayılmaz. */
const TUTAR = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+) ?[.,] ?(\d{2})(?![\d.,])/g

function sonTutar(satir: string): number | undefined {
  const son = [...satir.matchAll(TUTAR)].pop()
  return son ? Number(son[1].replace(/\./g, '')) * 100 + Number(son[2]) : undefined
}

const MARKETLER: [RegExp, string][] = [
  [/\bbim\b/, 'BİM'],
  [/\bsok market/, 'ŞOK'],
  [/\ba ?101\b/, 'A101'],
  [/migros/, 'Migros'],
  [/carrefour/, 'CarrefourSA'],
  [/yunus/, 'Yunus Market'],
  [/altunbilek/, 'Altunbilek'],
  [/happy center/, 'Happy Center'],
  [/macro ?center/, 'Macrocenter'],
  [/\bfile market/, 'File'],
]

/** Fişin başlığında market adı aranır; bilinmiyorsa ilk yazılı satır alınır. */
function marketBul(satirlar: string[]): string | undefined {
  const bas = satirlar.slice(0, 8)
  const baslik = katla(bas.join('\n'))
  const bilinen = MARKETLER.find(([desen]) => desen.test(baslik))
  if (bilinen) return bilinen[1]
  return bas.find((s) => /\p{L}{3}/u.test(s))?.slice(0, 40)
}

function tarihBul(satirlar: string[], bugun: string): string | undefined {
  for (const s of satirlar) {
    for (const [, g, a, y] of s.matchAll(/(?<!\d)(\d{2})[./-](\d{2})[./-](20\d{2})(?!\d)/g)) {
      const iso = `${y}-${a}-${g}`
      const t = new Date(`${iso}T00:00:00Z`)
      if (!Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) && iso <= bugun) return iso
    }
  }
  return undefined
}

function tutarBul(satirlar: string[]): Pick<FisSonucu, 'tutar' | 'uyari'> {
  const katli = satirlar.map(katla)
  const bul = (uyar: (s: string) => boolean): number | undefined => {
    for (let i = 0; i < katli.length; i++) {
      if (!uyar(katli[i])) continue
      // Tutar etiketin yanında okunmadıysa yalnız rakamdan oluşan alt satıra bakılır.
      const alt = katli[i + 1]
      const t = sonTutar(satirlar[i]) ?? (alt && !/\p{L}{2}/u.test(alt) ? sonTutar(satirlar[i + 1]) : undefined)
      if (t != null) return t
    }
    return undefined
  }

  const odenecek = bul((s) => /odenecek/.test(s))
  if (odenecek != null) return { tutar: odenecek }

  const toplam = bul((s) => /\btoplam\b/.test(s) && !/ara ?toplam|kdv|indirim/.test(s))
  if (toplam != null) {
    // Tamamı indirim gibi yazılan fiş: ödeme başka yoldan (ör. yemek kartı) alınmış olabilir.
    const indirim = toplam < 100 ? bul((s) => /indirim/.test(s)) : undefined
    if (indirim != null && indirim > toplam) {
      return { tutar: indirim, uyari: `Fişte toplam ${tlYaz(toplam)} TL, indirim ${tlYaz(indirim)} TL yazıyor. Karttan çekilen tutarı denetle.` }
    }
    return { tutar: toplam }
  }

  const odeme = bul((s) => /nakit|kredi kart|banka kart/.test(s))
  if (odeme != null) return { tutar: odeme }

  const ara = bul((s) => /ara ?toplam/.test(s))
  return ara != null ? { tutar: ara, uyari: 'Toplam satırı okunamadı; ara toplam yazıldı.' } : {}
}

export function fisCoz(satirlar: string[], bugun: string): FisSonucu {
  return { ...tutarBul(satirlar), market: marketBul(satirlar), tarih: tarihBul(satirlar, bugun) }
}
