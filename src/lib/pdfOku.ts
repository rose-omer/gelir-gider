// Tarayıcıda PDF metnini sayfa sayfa, satır satır çıkarır. pdf.js yalnız PDF seçilince yüklenir.
import { satirlaraDiz, type MetinParcasi } from './pdfSatir'

/** Her sayfanın satırları. Dekontta her sayfa bir işlemdir; sayfa sınırı korunur. */
export async function pdfSayfalari(tampon: ArrayBuffer): Promise<string[][]> {
  // Eski WebView'lar için "legacy" yapı: APK'da da çalışsın.
  const [pdfjs, isci] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = isci.default
  const gorev = pdfjs.getDocument({ data: new Uint8Array(tampon) })
  const belge = await gorev.promise
  const sayfalar: string[][] = []
  for (let n = 1; n <= belge.numPages; n++) {
    const metin = await (await belge.getPage(n)).getTextContent()
    sayfalar.push(satirlaraDiz(metin.items.filter((p): p is MetinParcasi & typeof p => 'str' in p)))
  }
  await gorev.destroy()
  return sayfalar
}
