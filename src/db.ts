import Dexie, { type EntityTable } from 'dexie'
import type { Fiyatlar, Varlik } from './lib/altin'
import type { Kalem } from './lib/alisveris'
import type { Butceler } from './lib/butce'
import type { Hesap, Islem, Kategori } from './lib/defter'
import type { Duzenli } from './lib/duzenli'
import type { IceAktarProfili } from './lib/genel'
import type { YemekPlani } from './lib/yemek'

export interface Ayar {
  anahtar: string
  /** `altinFiyat` anahtarı tür → fiyat kaydı, `iceAktarProfilleri` sütun eşleştirmelerini, `butce` kategori sınırlarını taşır. */
  deger: number | string | Fiyatlar | IceAktarProfili[] | Butceler | Kalem[] | YemekPlani
}

export const db = new Dexie('gelir-gider') as Dexie & {
  hesaplar: EntityTable<Hesap, 'id'>
  islemler: EntityTable<Islem, 'id'>
  kategoriler: EntityTable<Kategori, 'id'>
  ayarlar: EntityTable<Ayar, 'anahtar'>
  varliklar: EntityTable<Varlik, 'id'>
  duzenliler: EntityTable<Duzenli, 'id'>
}

db.version(1).stores({
  hesaplar: '++id, tur, durum, sira',
  islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur',
  kategoriler: '++id, tur, sira',
  ayarlar: 'anahtar',
})

// Sürüm 2: içe aktarma için `ref` dizini. Var olan kayıtlar olduğu gibi kalır.
db.version(2).stores({
  islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur, ref',
})

// Sürüm 3: fiziki altın varlıkları. Fiyatlar `ayarlar` içinde (`altinFiyat`).
db.version(3).stores({
  varliklar: '++id, tur',
})

// Sürüm 4: düzenli ödemeler (kira, fatura, abonelik, taksit). Başlangıçta boş.
// İşlemlerde `duzenliId` + `vade` alanları dizinsiz durur; eski kayıtlar değişmez.
db.version(4).stores({
  duzenliler: '++id, durum, hesapId',
})

// İlk açılış: genel adlar. Web sürümü herkese açık; gerçek banka, kart ve gün buraya yazılmaz.
export const BASLANGIC_HESAPLARI: Omit<Hesap, 'id'>[] = [
  { ad: 'Banka hesabı', tur: 'banka', acilis: 0, durum: 'acik', sira: 1 },
  { ad: 'Nakit', tur: 'nakit', acilis: 0, durum: 'acik', sira: 2 },
  { ad: 'Yemek kartı', tur: 'yemek', acilis: 0, durum: 'acik', sira: 3 },
  { ad: 'Kredi kartı', tur: 'kredi', acilis: 0, durum: 'acik', sira: 4 },
]

export const BASLANGIC_KATEGORILERI: Omit<Kategori, 'id'>[] = [
  { ad: 'Market', tur: 'gider', ikon: 'market', sira: 1 },
  { ad: 'Yemek', tur: 'gider', ikon: 'yemek', sira: 2 },
  { ad: 'Akaryakıt', tur: 'gider', ikon: 'yakit', sira: 3 },
  { ad: 'Ulaşım', tur: 'gider', ikon: 'ulasim', sira: 4 },
  { ad: 'Kira', tur: 'gider', ikon: 'kira', sira: 5 },
  { ad: 'Aidat', tur: 'gider', ikon: 'aidat', sira: 6 },
  { ad: 'Elektrik', tur: 'gider', ikon: 'elektrik', sira: 7 },
  { ad: 'Doğalgaz', tur: 'gider', ikon: 'dogalgaz', sira: 8 },
  { ad: 'Su', tur: 'gider', ikon: 'su', sira: 9 },
  { ad: 'İnternet / telefon', tur: 'gider', ikon: 'internet', sira: 10 },
  { ad: 'Sağlık', tur: 'gider', ikon: 'saglik', sira: 11 },
  { ad: 'Abonelik', tur: 'gider', ikon: 'abonelik', sira: 12 },
  { ad: 'Giyim', tur: 'gider', ikon: 'giyim', sira: 13 },
  { ad: 'Eğlence', tur: 'gider', ikon: 'eglence', sira: 14 },
  { ad: 'Hediye', tur: 'gider', ikon: 'hediye', sira: 15 },
  { ad: 'Banka masrafı / faiz', tur: 'gider', ikon: 'banka', sira: 16 },
  { ad: 'Emanet', tur: 'gider', ikon: 'emanet', sira: 17, hesapDisi: true },
  { ad: 'Diğer', tur: 'gider', ikon: 'diger', sira: 18 },
  { ad: 'Maaş', tur: 'gelir', ikon: 'maas', sira: 1 },
  { ad: 'Yemek kartı yüklemesi', tur: 'gelir', ikon: 'yemekkarti', sira: 2 },
  { ad: 'Prim / ikramiye', tur: 'gelir', ikon: 'prim', sira: 3 },
  { ad: 'Ek gelir', tur: 'gelir', ikon: 'ekgelir', sira: 4 },
  { ad: 'Emanet', tur: 'gelir', ikon: 'emanet', sira: 5, hesapDisi: true },
  { ad: 'Diğer gelir', tur: 'gelir', ikon: 'diger', sira: 6 },
]

db.on('populate', async (tx) => {
  await tx.table('hesaplar').bulkAdd(BASLANGIC_HESAPLARI)
  await tx.table('kategoriler').bulkAdd(BASLANGIC_KATEGORILERI)
  await tx.table('ayarlar').put({ anahtar: 'maasGunu', deger: 1 })
})
