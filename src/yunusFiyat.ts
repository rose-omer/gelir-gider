import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { aramaAdresi, urunleriAyikla, type SiteUrunu } from './lib/alisveris'

// Yunus Online CORS izni vermez: tarayıcıdan okunamaz. Telefonda istek yerel katmandan
// (CapacitorHttp) gider. Gönderilen tek bilgi arama terimidir.

export const canliFiyatAcik = () => Capacitor.isNativePlatform()

export async function siteAra(terim: string): Promise<SiteUrunu[]> {
  const yanit = await CapacitorHttp.get({
    url: aramaAdresi(terim),
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (Linux; Android) GelirGider' },
    responseType: 'text',
    connectTimeout: 8000,
    readTimeout: 12000,
  })
  if (yanit.status !== 200 || typeof yanit.data !== 'string') throw new Error(`Site ${yanit.status} döndü`)
  return urunleriAyikla(yanit.data)
}
