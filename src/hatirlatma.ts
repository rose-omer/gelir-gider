import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { haftaHatirlatmalari } from './lib/analizVeri'
import { bakiyeler } from './lib/defter'
import { hatirlatmaPlani, icsUret, odemeler, type Odeme } from './lib/duzenli'
import { odemePlani, type PlanGirdi } from './lib/plan'
import { isoTarih } from './lib/tarih'
import { yemekHatirlatmalari } from './lib/yemek'
import type { Veri } from './veri'

// APK: yerel bildirim (ödemeden 1 gün önce, kartta 3 gün önce, 09:00; yemek hazırlığı ve alışveriş).
// Web: bildirim yok; .ics takvim dosyası indirilir.
// LocalNotifications bir Proxy: Promise ya da async sonucu olarak döndürülmez;
// `then` yerel çağrıya gider ve "not implemented" hatası verir. Hep doğrudan kullanılır.

/** Bildirim planı kaç gün ileriye kurulur. Uygulama her açılışta yeniden kurar. */
const PLAN_GUN = 60

export const yerelMi = () => Capacitor.isNativePlatform()

/** İzin daha önce sorulmadıysa sorar. Yalnız APK. */
export async function izinIste(): Promise<boolean> {
  if (!yerelMi()) return false
  const ln = LocalNotifications
  const { display } = await ln.checkPermissions()
  if (display === 'granted') return true
  if (display === 'denied') return false
  return (await ln.requestPermissions()).display === 'granted'
}

const SORULDU = 'bildirimIzniSoruldu'
let soruluyor = false

/**
 * Düzenli ödeme varsa izni açılışta bir kez sorar. Veri içe aktarmayla ya da yedekten
 * geldiyse "ilk kayıt" anı hiç yaşanmaz; bu yüzden soru ekleme anına bağlı değil.
 */
export async function ilkIzin(duzenliSayisi: number): Promise<void> {
  if (!yerelMi() || duzenliSayisi === 0 || soruluyor || localStorage.getItem(SORULDU)) return
  soruluyor = true
  try {
    await izinIste()
    // Bayrak yanıttan sonra: pencere açıkken uygulama kapanırsa sonraki açılışta yeniden sorulur.
    localStorage.setItem(SORULDU, '1')
  } finally {
    soruluyor = false
  }
}

export async function izinDurumu(): Promise<'granted' | 'denied' | 'prompt' | 'yok'> {
  if (!yerelMi()) return 'yok'
  const { display } = await LocalNotifications.checkPermissions()
  return display === 'granted' || display === 'denied' ? display : 'prompt'
}

/**
 * Bildirim ve takvim için ödemeler. Kart tutarı o vadeye düşen ekstre borcudur (güncel borç değil);
 * kesilmemiş ekstrede bugüne kadarki harcama ve kesime kadarki taksit, abonelik (≈ tahmin).
 * Kesilmemiş ekstre şimdilik boşsa da tutarsız hatırlatılır: kesime kadar harcama gelebilir.
 */
export function yakinOdemeler(veri: PlanGirdi, simdi: Date, gun: number): Odeme[] {
  const bakiye = bakiyeler(veri.hesaplar, veri.islemler)
  const son = isoTarih(new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + gun))
  const liste = odemeler(veri.duzenliler, veri.hesaplar, veri.islemler, bakiye, isoTarih(simdi), son)
  const kart = new Map(odemePlani(veri, simdi, { kartSonu: son }).kartOdemeleri.map((o) => [o.anahtar, o]))
  return liste.map((o) => {
    if (!o.kart) return o
    const p = kart.get(o.anahtar) ?? { ...o, tutar: 0, yaklasik: true }
    return p.tutar === 0 && p.yaklasik ? { ...p, odendi: false } : p
  })
}

/** Bekleyen bildirimleri siler, plana göre yeniden kurar. İzin yoksa hiçbir şey yapmaz. */
export async function hatirlatmalariKur(veri: Veri, simdi = new Date()): Promise<number> {
  if (!yerelMi()) return 0
  const ln = LocalNotifications
  if ((await ln.checkPermissions()).display !== 'granted') return 0
  const plan = [...hatirlatmaPlani(yakinOdemeler(veri, simdi, PLAN_GUN), simdi), ...yemekHatirlatmalari(veri.yemekPlani, simdi),
    ...(veri.islemler.length ? haftaHatirlatmalari(simdi) : [])]
  const { notifications } = await ln.getPending()
  if (notifications.length) await ln.cancel({ notifications: notifications.map((n) => ({ id: n.id })) })
  if (plan.length) {
    await ln.schedule({
      notifications: plan.map((h) => ({ id: h.id, title: h.baslik, body: h.govde, schedule: { at: h.zaman, allowWhileIdle: true }, ...(h.yol ? { extra: { yol: h.yol } } : {}) })),
    })
  }
  return plan.length
}

/** Bildirime dokununca ilgili ekranı açar. Uygulama kapalıyken dokunulduysa olay dinleyiciyi bekler. */
export function bildirimdenAc(ac: (yol: string) => void) {
  if (!yerelMi()) return
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const yol: unknown = (notification.extra as { yol?: unknown } | null | undefined)?.yol
    if (typeof yol === 'string' && /^[a-z/-]+$/.test(yol)) ac(yol)
  })
}

/** Önümüzdeki 12 ayın ödemelerini .ics olarak indirir. */
export function icsIndir(veri: Veri, simdi = new Date()) {
  const metin = icsUret(yakinOdemeler(veri, simdi, 366), simdi)
  const url = URL.createObjectURL(new Blob([metin], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'gelir-gider-odemeler.ics'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
