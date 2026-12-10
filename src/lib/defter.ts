export type HesapTuru = 'banka' | 'kredi' | 'nakit' | 'yemek' | 'borc' | 'birikim'
export type HesapDurumu = 'acik' | 'kapanacak' | 'pasif'

export interface Hesap {
  id?: number
  ad: string
  tur: HesapTuru
  /** Açılış bakiyesi (kuruş). Kart ve borçta eksi = borç. */
  acilis: number
  durum: HesapDurumu
  kesimGunu?: number
  sonOdemeGunu?: number
  /** Kart ve borçta borcu ödeyen hesap (dizinsiz). Boşsa geçmiş transferden ya da ana hesaptan çıkarılır. */
  odemeHesabiId?: number
  sira: number
}

export type IslemTuru = 'gider' | 'gelir' | 'transfer'

export interface Islem {
  id?: number
  tarih: string
  /** Her zaman artı (kuruş). Yönü `tur` belirler. */
  tutar: number
  tur: IslemTuru
  hesapId: number
  hedefHesapId?: number
  kategoriId?: number
  not?: string
  /** İçe aktarılan kaydın döküm anahtarı; aynı satır ikinci kez eklenmez. */
  ref?: string
  /** Düzenli ödemeden kaydedildiyse tanımın kimliği ve karşıladığı vade (YYYY-AA-GG). */
  duzenliId?: number
  vade?: string
  olusturma: number
}

export interface Kategori {
  id?: number
  ad: string
  tur: 'gider' | 'gelir'
  ikon: string
  sira: number
  /** Emanet gibi kişisel olmayan para: gelir-gider toplamına girmez. */
  hesapDisi?: boolean
}

export const borcHesabi = (tur: HesapTuru) => tur === 'kredi' || tur === 'borc'

export const TUR_ADI: Record<HesapTuru, string> = {
  banka: 'Banka hesabı',
  kredi: 'Kredi kartı',
  nakit: 'Nakit',
  yemek: 'Yemek kartı',
  borc: 'Taksitli borç',
  birikim: 'Birikim',
}

/** Her hesabın güncel bakiyesi: açılış + girişler − çıkışlar. */
export function bakiyeler(hesaplar: Hesap[], islemler: Islem[]): Map<number, number> {
  const b = new Map<number, number>()
  for (const h of hesaplar) if (h.id != null) b.set(h.id, h.acilis)
  const ekle = (id: number | undefined, t: number) => {
    if (id != null && b.has(id)) b.set(id, (b.get(id) ?? 0) + t)
  }
  for (const i of islemler) {
    if (i.tur === 'gelir') ekle(i.hesapId, i.tutar)
    else if (i.tur === 'gider') ekle(i.hesapId, -i.tutar)
    else {
      ekle(i.hesapId, -i.tutar)
      ekle(i.hedefHesapId, i.tutar)
    }
  }
  return b
}

const sayilir = (i: Islem, kat: Map<number, Kategori>) =>
  i.tur !== 'transfer' && !(i.kategoriId != null && kat.get(i.kategoriId)?.hesapDisi)

/** Tarih aralığında (dahil) gerçek gelir ve gider. Transfer ve emanet sayılmaz. */
export function ozet(islemler: Islem[], kategoriler: Kategori[], bas: string, son: string) {
  const kat = new Map(kategoriler.map((k) => [k.id!, k]))
  let gelir = 0
  let gider = 0
  for (const i of islemler) {
    if (i.tarih < bas || i.tarih > son || !sayilir(i, kat)) continue
    if (i.tur === 'gelir') gelir += i.tutar
    else gider += i.tutar
  }
  return { gelir, gider, kalan: gelir - gider }
}

/** Gün başına gider toplamı (şerit için). */
export function gunlukGider(islemler: Islem[], kategoriler: Kategori[]): Map<string, number> {
  const kat = new Map(kategoriler.map((k) => [k.id!, k]))
  const m = new Map<string, number>()
  for (const i of islemler) {
    if (i.tur !== 'gider' || !sayilir(i, kat)) continue
    m.set(i.tarih, (m.get(i.tarih) ?? 0) + i.tutar)
  }
  return m
}

/** Ana ekran çizelgesi: hesaplardaki para, borçlar, net ve yemek kartı. Pasif hesaplar dahil değil. */
export function durum(hesaplar: Hesap[], bakiye: Map<number, number>) {
  let hesaplarda = 0
  let borclar = 0
  let yemek = 0
  for (const h of hesaplar) {
    if (h.durum === 'pasif' || h.id == null) continue
    const b = bakiye.get(h.id) ?? 0
    if (h.tur === 'banka' || h.tur === 'nakit') hesaplarda += b
    else if (borcHesabi(h.tur)) borclar += Math.max(0, -b)
    else if (h.tur === 'yemek') yemek += b
  }
  return { hesaplarda, borclar, net: hesaplarda - borclar, yemek }
}

export function haritalar(hesaplar: Hesap[], kategoriler: Kategori[]) {
  return {
    hesapHaritasi: new Map(hesaplar.map((h) => [h.id!, h])),
    kategoriHaritasi: new Map(kategoriler.map((k) => [k.id!, k])),
  }
}
