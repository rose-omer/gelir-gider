import { Capacitor } from '@capacitor/core'
import { db } from './db'
import { dosyaAdi, type Tablolar } from './lib/yedek'

export const SON_YEDEK = 'sonYedek'

/** Bütün tabloları tek okuma işleminde alır. */
export async function tablolariOku(): Promise<Tablolar> {
  return db.transaction('r', [db.hesaplar, db.islemler, db.kategoriler, db.ayarlar, db.varliklar, db.duzenliler], async () => ({
    hesaplar: await db.hesaplar.toArray(),
    islemler: await db.islemler.toArray(),
    kategoriler: await db.kategoriler.toArray(),
    ayarlar: await db.ayarlar.toArray(),
    varliklar: await db.varliklar.toArray(),
    duzenliler: await db.duzenliler.toArray(),
  }))
}

/** Mevcut verinin yerine yazar. Hepsi ya da hiçbiri: hata olursa eski veri kalır. */
export async function tablolariYaz(t: Tablolar, olusturma: string) {
  await db.transaction('rw', [db.hesaplar, db.islemler, db.kategoriler, db.ayarlar, db.varliklar, db.duzenliler], async () => {
    await Promise.all([db.hesaplar.clear(), db.islemler.clear(), db.kategoriler.clear(), db.ayarlar.clear(), db.varliklar.clear(), db.duzenliler.clear()])
    await db.hesaplar.bulkAdd(t.hesaplar)
    await db.islemler.bulkAdd(t.islemler)
    await db.kategoriler.bulkAdd(t.kategoriler)
    await db.ayarlar.bulkAdd(t.ayarlar as never[])
    await db.varliklar.bulkAdd(t.varliklar)
    await db.duzenliler.bulkAdd(t.duzenliler)
    // Geri yüklenen yedeğin tarihi son yedek sayılır.
    const zaman = Date.parse(olusturma)
    if (Number.isFinite(zaman)) await db.ayarlar.put({ anahtar: SON_YEDEK, deger: zaman })
  })
}

/**
 * Yedek metnini dışarı verir. APK: önbellek klasörüne yazar, paylaş menüsünü açar
 * (Drive, WhatsApp, Dosyalar). Web: indirir. Dönen değer: dosya adı; paylaş menüsü
 * kapatıldıysa null (son yedek tarihi değişmez).
 */
export async function yedekVer(metin: string, simdi = new Date()): Promise<string | null> {
  const ad = dosyaAdi(simdi)
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ])
    const { uri } = await Filesystem.writeFile({ path: ad, data: metin, directory: Directory.Cache, encoding: Encoding.UTF8 })
    try {
      await Share.share({ title: 'Gelir Gider yedeği', files: [uri], dialogTitle: 'Yedeği gönder' })
    } catch (e) {
      if (/cancel/i.test(String((e as Error)?.message ?? e))) return null
      throw e
    }
  } else {
    const url = URL.createObjectURL(new Blob([metin], { type: 'application/octet-stream' }))
    const a = document.createElement('a')
    a.href = url
    a.download = ad
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  await db.ayarlar.put({ anahtar: SON_YEDEK, deger: simdi.getTime() })
  return ad
}
