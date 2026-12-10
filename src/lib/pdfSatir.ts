// pdf.js metin parçalarını satırlara dizer. Saf fonksiyon: pdf.js'e bağlı değil, test edilebilir.

export interface MetinParcasi {
  str: string
  /** pdf.js dönüşüm matrisi: [a, b, c, d, x, y] */
  transform: number[]
  width: number
}

/** Aynı yükseklikteki (±2 birim) parçaları soldan sağa birleştirir; satırları yukarıdan aşağı verir. */
export function satirlaraDiz(parcalar: MetinParcasi[]): string[] {
  const gruplar: { y: number; p: MetinParcasi[] }[] = []
  for (const p of parcalar) {
    if (!p.str.trim()) continue
    const y = p.transform[5]
    const g = gruplar.find((x) => Math.abs(x.y - y) <= 2)
    if (g) g.p.push(p)
    else gruplar.push({ y, p: [p] })
  }
  gruplar.sort((a, b) => b.y - a.y)
  return gruplar.map(({ p }) => {
    p.sort((a, b) => a.transform[4] - b.transform[4])
    let s = ''
    let sag = -Infinity
    for (const x of p) {
      const bosluk = x.transform[4] - sag
      if (s && bosluk > 1) s += bosluk > 12 ? '  ' : ' '
      s += x.str
      sag = x.transform[4] + x.width
    }
    return s.replace(/[ \t]+$/, '')
  })
}
