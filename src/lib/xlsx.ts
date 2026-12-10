// En küçük .xlsx okuyucu: zip içinden ilk sayfayı ve ortak metinleri okur, hücreleri metin
// olarak döndürür. Kütüphane yok; açma işi tarayıcının DecompressionStream'i ile yapılır.

const okuyucu = new TextDecoder('utf-8')

async function ac(veri: Uint8Array, yontem: number): Promise<Uint8Array> {
  if (yontem === 0) return veri
  if (yontem !== 8) throw new Error(`Desteklenmeyen sıkıştırma: ${yontem}`)
  const akis = new Blob([veri as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(akis).arrayBuffer())
}

/** Zip arşivindeki dosyaları ad → içerik (metin) olarak verir. */
export async function zipAc(tampon: ArrayBuffer): Promise<Map<string, string>> {
  const b = new Uint8Array(tampon)
  const v = new DataView(tampon)
  let son = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { son = i; break }
  }
  if (son < 0) throw new Error('Dosya bir Excel (.xlsx) dosyası değil.')
  const adet = v.getUint16(son + 10, true)
  let p = v.getUint32(son + 16, true)
  const dosyalar = new Map<string, string>()
  for (let n = 0; n < adet; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Zip dizini bozuk.')
    const yontem = v.getUint16(p + 10, true)
    const boy = v.getUint32(p + 20, true)
    const adBoy = v.getUint16(p + 28, true)
    const ekBoy = v.getUint16(p + 30, true)
    const notBoy = v.getUint16(p + 32, true)
    const yer = v.getUint32(p + 42, true)
    const ad = okuyucu.decode(b.subarray(p + 46, p + 46 + adBoy))
    p += 46 + adBoy + ekBoy + notBoy
    const bas = yer + 30 + v.getUint16(yer + 26, true) + v.getUint16(yer + 28, true)
    dosyalar.set(ad, okuyucu.decode(await ac(b.subarray(bas, bas + boy), yontem)))
  }
  return dosyalar
}

// nbsp: HTML tablosu olarak inen "Excel" dökümleri de bu çözücüyü kullanır (genel.ts).
const VARLIK: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
export function xmlMetin(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (t, k: string) =>
    k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : (VARLIK[k] ?? t))
}

/** "C12" → 2 (sıfırdan sütun). */
function sutunNo(ref: string): number {
  let n = 0
  for (const c of ref.replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64
  return n - 1
}

// Ad alanı öneki olabilir: <x:row>, <x:c>, <x:v>, <x:t>.
const ONEK = '(?:\\w+:)?'
const etiket = (ad: string, g = 'g') => new RegExp(`<${ONEK}${ad}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${ONEK}${ad}>)`, g)

/** İlk sayfanın satırlarını metin dizisi olarak döndürür. Boş hücre "" olur. */
export async function xlsxSatirlar(tampon: ArrayBuffer): Promise<string[][]> {
  const d = await zipAc(tampon)
  const ortak: string[] = []
  const sst = [...d.entries()].find(([ad]) => /sharedStrings\.xml$/i.test(ad))?.[1] ?? ''
  for (const si of sst.matchAll(etiket('si'))) {
    ortak.push([...(si[2] ?? '').matchAll(etiket('t'))].map((t) => xmlMetin(t[2] ?? '')).join(''))
  }
  const sayfa = [...d.keys()].filter((ad) => /^xl\/worksheets\/[^/]+\.xml$/i.test(ad)).sort()[0]
  if (!sayfa) throw new Error('Excel dosyasında sayfa yok.')
  const satirlar: string[][] = []
  for (const r of d.get(sayfa)!.matchAll(etiket('row'))) {
    const satir: string[] = []
    let sira = 0
    for (const c of (r[2] ?? '').matchAll(etiket('c'))) {
      const ozn = c[1]
      const ref = /\br="([A-Z]+\d+)"/.exec(ozn)?.[1]
      const tip = /\bt="(\w+)"/.exec(ozn)?.[1]
      const ic = c[2] ?? ''
      let deger = ''
      if (tip === 'inlineStr') deger = [...ic.matchAll(etiket('t'))].map((t) => xmlMetin(t[2] ?? '')).join('')
      else {
        const ham = xmlMetin(etiket('v', '').exec(ic)?.[2] ?? '')
        deger = tip === 's' ? (ortak[Number(ham)] ?? '') : ham
      }
      const no = ref ? sutunNo(ref) : sira
      while (satir.length < no) satir.push('')
      satir[no] = deger
      sira = no + 1
    }
    satirlar.push(satir)
  }
  return satirlar
}
