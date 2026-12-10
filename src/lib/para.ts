// Tutarlar kuruş cinsinden tam sayı tutulur: 1.234,56 TL = 123456.

const bicim = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** "1.234,56", "1234,5", "1234.5", "1.234" gibi girdileri kuruşa çevirir. Geçersizse null. */
export function tlCoz(girdi: string): number | null {
  const s = girdi.replace(/\s|₺|tl/gi, '')
  if (!s) return null
  let sade: string
  if (s.includes(',')) sade = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) sade = s.replace(/\./g, '')
  else sade = s
  if (!/^\d+(\.\d{1,2})?$/.test(sade)) return null
  return Math.round(Number(sade) * 100)
}

/** Kuruşu "1.234,56" biçiminde yazar. Eksi için gerçek eksi işareti kullanır. */
export function tlYaz(kurus: number, isaret = false): string {
  const deger = bicim.format(Math.abs(kurus) / 100)
  if (kurus < 0) return `−${deger}`
  if (isaret && kurus > 0) return `+${deger}`
  return deger
}

/** Büyük rakamlarda ",00" yazılmaz: 1.250 · 1.250,50. */
export function tlSade(kurus: number, isaret = false): string {
  return tlYaz(kurus, isaret).replace(/,00$/, '')
}

/** Tuş takımı ve klavye girişi: yalnız rakam ve tek virgül; en çok 7 hane ve 2 kuruş hanesi. */
export function tutarGirdisi(metin: string): string {
  const [tam, ...kurus] = metin.replace(/[^\d,]/g, '').split(',')
  const sade = tam.replace(/^0+(?=\d)/, '').slice(0, 7)
  return kurus.length ? `${sade || '0'},${kurus.join('').slice(0, 2)}` : sade
}

/** Yazılan tutarı binlik noktasıyla gösterir; yazılmakta olan virgül ve kuruş aynen kalır. */
export function tutarGoster(girdi: string): string {
  const [tam, kurus] = girdi.split(',')
  const binlik = (tam || '0').replace(/\B(?=(\d{3})+$)/g, '.')
  return kurus === undefined ? binlik : `${binlik},${kurus}`
}

/** Tam liraya iner (günlük harcanabilir tutar). */
export const tl0 = (kurus: number) => tlSade(Math.trunc(kurus / 100) * 100)
