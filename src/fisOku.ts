import { Capacitor, registerPlugin } from '@capacitor/core'
import { fisCoz, fisSatirlari, type FisParcasi, type FisSonucu } from './lib/fis'
import { isoTarih } from './lib/tarih'

// Yerel eklenti (android/.../FisOkuPlugin.java): yazı telefonda okunur, resim hiçbir yere gitmez.
// Web'de eklenti yok.
const eklenti = registerPlugin<{ oku(o: { resim: string }): Promise<{ parcalar: FisParcasi[] }> }>('FisOku')

export const fisOkumaAcik = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'

/** Okuyucuya giden resmin uzun kenarı; uzun fişte yazı okunur kalır. */
const EN_UZUN_KENAR = 2600

/** Fotoğrafı doğru yöne çevirip küçültür; base64 JPEG verir. */
async function kucult(dosya: File): Promise<string> {
  const resim = await createImageBitmap(dosya, { imageOrientation: 'from-image' })
  const oran = Math.min(1, EN_UZUN_KENAR / Math.max(resim.width, resim.height))
  const tuval = document.createElement('canvas')
  tuval.width = Math.round(resim.width * oran)
  tuval.height = Math.round(resim.height * oran)
  tuval.getContext('2d')!.drawImage(resim, 0, 0, tuval.width, tuval.height)
  resim.close()
  return tuval.toDataURL('image/jpeg', 0.9).split(',')[1]
}

export async function fisOku(dosya: File): Promise<FisSonucu> {
  const { parcalar } = await eklenti.oku({ resim: await kucult(dosya) })
  return fisCoz(fisSatirlari(parcalar), isoTarih(new Date()))
}
