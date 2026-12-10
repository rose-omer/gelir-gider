const iki = (n: number) => String(n).padStart(2, '0')

/** Yerel saate göre YYYY-AA-GG. */
export function isoTarih(d: Date): string {
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`
}

export function isoCoz(s: string): Date {
  const [y, a, g] = s.split('-').map(Number)
  return new Date(y, a - 1, g)
}

/** Ayın son gününü aşan günü son güne çeker (31 → Şubat 28). */
export function ayinGunu(yil: number, ay0: number, gun: number): Date {
  const son = new Date(yil, ay0 + 1, 0).getDate()
  return new Date(yil, ay0, Math.min(gun, son))
}

/** YYYY-AA-GG tarihine `n` gün ekler (eksi: geri). */
export function gunEkle(iso: string, n: number): string {
  const d = isoCoz(iso)
  return isoTarih(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}

export function gunFarki(a: Date, b: Date): number {
  const ms = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  return Math.round(ms / 86_400_000)
}

/** Bugünü içeren maaş dönemi: son maaş günü (dahil) ile sonraki maaş günü. */
export function maasDonemi(bugun: Date, maasGunu: number): { bas: Date; son: Date } {
  const buAy = ayinGunu(bugun.getFullYear(), bugun.getMonth(), maasGunu)
  if (gunFarki(buAy, bugun) >= 0) {
    return { bas: buAy, son: ayinGunu(bugun.getFullYear(), bugun.getMonth() + 1, maasGunu) }
  }
  return { bas: ayinGunu(bugun.getFullYear(), bugun.getMonth() - 1, maasGunu), son: buAy }
}

export function gunListesi(bas: Date, son: Date): Date[] {
  const gunler: Date[] = []
  for (let d = new Date(bas); gunFarki(d, son) >= 0; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    gunler.push(d)
  }
  return gunler
}

/** Ayın `gun`ü (ay sonuna çekilmiş) bu tarihe denk geliyor mu? */
export function ayinGunuMu(d: Date, gun: number): boolean {
  return gunFarki(ayinGunu(d.getFullYear(), d.getMonth(), gun), d) === 0
}

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

export const HAFTA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

/** Takvim ızgarasındaki sütun: pazartesi 0 … pazar 6. */
export const haftaSirasi = (d: Date) => (d.getDay() + 6) % 7

export function uzunTarih(d: Date): string {
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUNLER[d.getDay()]}`
}
