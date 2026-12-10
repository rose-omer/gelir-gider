import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { BASLANGIC_HESAPLARI, BASLANGIC_KATEGORILERI, db } from './db'

describe('veritabanı', () => {
  it('ilk açılışta hesapları, kategorileri ve maaş gününü yazar', async () => {
    await db.open()
    expect(await db.hesaplar.count()).toBe(BASLANGIC_HESAPLARI.length)
    expect(await db.kategoriler.count()).toBe(BASLANGIC_KATEGORILERI.length)
    expect((await db.ayarlar.get('maasGunu'))?.deger).toBe(1)
    const acik = await db.hesaplar.where('durum').equals('acik').count()
    expect(acik).toBe(BASLANGIC_HESAPLARI.length)
  })

  it('başlangıç bakiyeleri sıfırdır (gerçek veri koda girmez)', () => {
    expect(BASLANGIC_HESAPLARI.every((h) => h.acilis === 0)).toBe(true)
  })
})

describe('sürüm 2', () => {
  it('ref dizini var; ref ile kayıt bulunur', async () => {
    await db.open()
    expect(db.verno).toBe(4)
    const id = await db.islemler.add({ tarih: '2026-12-01', tutar: 100, tur: 'gider', hesapId: 1, ref: 'ornek:1', olusturma: 0 })
    expect((await db.islemler.where('ref').equals('ornek:1').first())?.id).toBe(id)
  })

  it('sürüm 1 verisi yükseltmede korunur', async () => {
    const eski = new Dexie('gelir-gider-yukseltme')
    eski.version(1).stores({ islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur' })
    await eski.table('islemler').add({ tarih: '2026-11-10', tutar: 500, tur: 'gelir', hesapId: 1, olusturma: 0 })
    eski.close()
    const yeni = new Dexie('gelir-gider-yukseltme')
    yeni.version(1).stores({ islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur' })
    yeni.version(2).stores({ islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur, ref' })
    await yeni.open()
    expect(await yeni.table('islemler').count()).toBe(1)
    yeni.close()
  })
})

describe('sürüm 3', () => {
  it('varliklar tablosu açılır', async () => {
    await db.open()
    const id = await db.varliklar.add({ tur: 'ceyrek', adet: 1 })
    expect((await db.varliklar.where('tur').equals('ceyrek').first())?.id).toBe(id)
  })

  it('sürüm 2 verisi yükseltmede korunur', async () => {
    const sema2 = {
      hesaplar: '++id, tur, durum, sira',
      islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur, ref',
      kategoriler: '++id, tur, sira',
      ayarlar: 'anahtar',
    }
    const eski = new Dexie('gelir-gider-v3')
    eski.version(2).stores(sema2)
    await eski.table('islemler').add({ tarih: '2026-11-10', tutar: 500, tur: 'gelir', hesapId: 1, ref: 'ornek:2', olusturma: 0 })
    await eski.table('ayarlar').put({ anahtar: 'maasGunu', deger: 7 })
    eski.close()
    const yeni = new Dexie('gelir-gider-v3')
    yeni.version(2).stores(sema2)
    yeni.version(3).stores({ varliklar: '++id, tur' })
    await yeni.open()
    expect(await yeni.table('islemler').count()).toBe(1)
    expect((await yeni.table('ayarlar').get('maasGunu'))?.deger).toBe(7)
    expect(await yeni.table('varliklar').count()).toBe(0)
    yeni.close()
  })
})

describe('sürüm 4', () => {
  it('duzenliler tablosu boş açılır (gerçek ödeme koda girmez)', async () => {
    await db.open()
    expect(await db.duzenliler.count()).toBe(0)
  })

  it('sürüm 3 verisi yükseltmede korunur', async () => {
    const sema3 = {
      hesaplar: '++id, tur, durum, sira',
      islemler: '++id, tarih, hesapId, hedefHesapId, kategoriId, tur, ref',
      kategoriler: '++id, tur, sira',
      ayarlar: 'anahtar',
      varliklar: '++id, tur',
    }
    const eski = new Dexie('gelir-gider-v4')
    eski.version(3).stores(sema3)
    await eski.table('hesaplar').add({ ad: 'Örnek', tur: 'banka', acilis: 700, durum: 'acik', sira: 1 })
    await eski.table('islemler').add({ tarih: '2026-11-10', tutar: 500, tur: 'gelir', hesapId: 1, olusturma: 0 })
    await eski.table('varliklar').add({ tur: 'gram', adet: 3 })
    eski.close()
    const yeni = new Dexie('gelir-gider-v4')
    yeni.version(3).stores(sema3)
    yeni.version(4).stores({ duzenliler: '++id, durum, hesapId' })
    await yeni.open()
    expect(await yeni.table('hesaplar').count()).toBe(1)
    expect(await yeni.table('islemler').count()).toBe(1)
    expect((await yeni.table('varliklar').toArray())[0].adet).toBe(3)
    expect(await yeni.table('duzenliler').count()).toBe(0)
    yeni.close()
  })
})
