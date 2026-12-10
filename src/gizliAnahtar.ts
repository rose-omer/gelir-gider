import { Capacitor, registerPlugin } from '@capacitor/core'
import type { HamCevap, Tasiyici } from './lib/analiz'

// Yerel eklenti (android/.../GizliAnahtarPlugin.java): Gemini anahtarı Android Keystore ile
// şifreli durur ve WebView'a hiç dönmez. İstek de eklentiden gider. Web'de eklenti yok.

export interface AnahtarDurumu {
  var: boolean
  /** Maskeli gösterim için son 4 karakter. */
  son4?: string
}

interface GizliAnahtarEklentisi {
  durum(): Promise<AnahtarDurumu>
  kaydet(o: { anahtar: string }): Promise<AnahtarDurumu>
  sil(): Promise<AnahtarDurumu>
  gonder(o: { model: string; govde: string }): Promise<HamCevap>
}

const eklenti = registerPlugin<GizliAnahtarEklentisi>('GizliAnahtar')

/** Özellik yalnız Android uygulamasında açık; web sürümünde anahtar hiç istenmez. */
export const analizAcik = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'

export const anahtarDurumu = () => eklenti.durum()
export const anahtarKaydet = (anahtar: string) => eklenti.kaydet({ anahtar })
export const anahtarSil = () => eklenti.sil()
export const yerelTasiyici: Tasiyici = (model, govde) => eklenti.gonder({ model, govde })
