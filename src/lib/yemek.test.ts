import { describe, expect, it } from 'vitest'
import { listeOku, siradaMi, type Kalem } from './alisveris'
import {
  aksamNotlari, alinacak, alinacakMetni, aylikTutar, BOS_PLAN, gunMenusu, haftaAdi, haftaBasi, haftaListesi, ihtiyac, kalanYenirMi,
  kalemId, listeyeYaz, miktarMetni, ogunAdi, ogunDegistir, planOku, porsiyon, porsiyonTutari, tarif, yemekHatirlatmalari, type YemekPlani,
} from './yemek'
import { MALZEMELER, MENU, OGLELER, TARIF_TURLERI, TARIFLER, type MalzemeId, type Ogle, type Tarif, type TarifId } from './yemekVeri'

const CMT_A = '2026-12-12'
const CMT_B = '2026-12-19'
const degis = (degisen: YemekPlani['degisen']): YemekPlani => ({ ...BOS_PLAN, degisen })
const miktar = (liste: Kalem[], id: MalzemeId) => liste.find((k) => k.id === kalemId(id))?.miktar

describe('menü', () => {
  it('hafta cumartesi başlar; A ve B sırayla döner, geçmişte ve yıl dönümünde de', () => {
    expect(haftaBasi(CMT_A)).toBe(CMT_A)
    expect(haftaBasi('2026-12-18')).toBe(CMT_A)
    expect(haftaBasi('2027-01-01')).toBe('2026-12-26')
    expect([CMT_A, '2026-12-18', CMT_B, '2026-12-26', '2026-12-11', '2026-12-04'].map(haftaAdi)).toEqual(['A', 'A', 'B', 'A', 'B', 'A'])
  })

  it('hafta içi öğle: 2 kalan, 2 sandviç, 1 dışarı', () => {
    for (const bas of [0, 7]) {
      expect(MENU.slice(bas + 2, bas + 7).map((g) => g.ogle).sort()).toEqual(['disari', 'kalan', 'kalan', 'sandvic', 'sandvic'])
    }
  })

  it('menüdeki her "kalan" öğle, soğuk yenebilen bir akşamdan gelir', () => {
    MENU.forEach((g, n) => {
      if (g.ogle === 'kalan') expect(tarif(MENU[(n + 13) % 14].aksam as TarifId).soguk).toBeTruthy()
    })
  })

  it('ertesi öğle kalansa iki porsiyon; akşam soğuk yenmeyen yemeğe dönerse öğle sandviç olur', () => {
    expect(porsiyon('2026-12-13', BOS_PLAN)).toBe(2)
    expect(porsiyon('2026-12-14', BOS_PLAN)).toBe(1)
    const p = degis({ '2026-12-13': { aksam: 'menemen' } })
    expect(porsiyon('2026-12-13', p)).toBe(1)
    expect(gunMenusu('2026-12-14', p).ogle).toBe('sandvic')
    expect(porsiyon('2026-12-13', degis({ '2026-12-13': { aksam: 'disari' } }))).toBe(0)
    expect(porsiyon('2026-12-13', degis({ '2026-12-14': { ogle: 'disari' } }))).toBe(1)
  })

  it('saklanan plan doğrulanır', () => {
    expect(planOku(null)).toEqual(BOS_PLAN)
    expect(planOku({
      degisen: { '2026-12-13': { aksam: 'menemen', ogle: 'x' }, bozuk: { aksam: 'menemen' }, '2026-12-14': { aksam: 'toString' } },
      evde: ['bulgur', 'yok', 3],
      bildirim: false,
    })).toEqual({ degisen: { '2026-12-13': { aksam: 'menemen' } }, evde: ['bulgur'], bildirim: false })
  })

  it('öğün değişir; menüdeki yemek yeniden seçilince değişiklik silinir', () => {
    const p = ogunDegistir(ogunDegistir(BOS_PLAN, '2026-12-13', { aksam: 'menemen' }), '2026-12-13', { ogle: 'disari' })
    expect(p.degisen).toEqual({ '2026-12-13': { aksam: 'menemen', ogle: 'disari' } })
    expect(kalanYenirMi('2026-12-14', p)).toBe(false)
    const q = ogunDegistir(p, '2026-12-13', { aksam: 'tavuklu-makarna' })
    expect(q.degisen).toEqual({ '2026-12-13': { ogle: 'disari' } })
    expect(ogunDegistir(q, '2026-12-13', { ogle: 'evde' })).toEqual(BOS_PLAN)
  })

  it('miktar metni', () => {
    expect(miktarMetni('bonfile', 400)).toBe('400 g')
    expect(miktarMetni('sogan', 50)).toBe('50 g (≈ yarım adet)')
    expect(miktarMetni('domates', 300)).toBe('300 g (≈ 2,5 adet)')
    expect(miktarMetni('ekmek', 2)).toBe('2 dilim')
    expect(miktarMetni('marul', 0.25)).toBe('biraz')
    expect([alinacakMetni('bonfile', 1.3), alinacakMetni('ekmek', 2), alinacakMetni('marul', 1)]).toEqual(['1,3 kg', '2 paket', '1 adet'])
  })
})

describe('tarifler', () => {
  const hepsi = Object.entries(TARIFLER) as [TarifId, Tarif][]

  it('her tarif 25 dakikayı geçmez, grubu ve adımı var; ad ve kimlik çakışmaz', () => {
    for (const [id, t] of hepsi) {
      expect(t.sure, id).toBeLessThanOrEqual(25)
      expect(t.adimlar.length, id).toBeGreaterThan(1)
      expect(TARIF_TURLERI.some((x) => x.tur === t.tur), id).toBe(true)
      expect(id in OGLELER, id).toBe(false)
      if (t.baglanti) expect(t.baglanti).toMatch(/^https:\/\/www\.nefisyemektarifleri\.com\/[a-z0-9/-]+\/$/)
    }
    expect(new Set(hepsi.map(([, t]) => t.ad)).size).toBe(hepsi.length)
  })

  it('çiğ tavuk ve kıyma tarifinde pişme uyarısı ya da süresi var', () => {
    for (const [id, t] of hepsi) {
      if (t.malzeme.bonfile || t.malzeme.but || t.malzeme.kiyma) expect(t.adimlar.join(' '), id).toMatch(/pembe kalmasın|içi pişene|suyunu çekene/)
    }
  })

  it('porsiyon tutarı yalnız kullanılan miktardan', () => {
    expect(porsiyonTutari({ ad: 'x', sure: 1, adimlar: [], malzeme: { bonfile: 200, yumurta: 3 } })).toBe(3598 + 1399)
  })

  it('yeni öğle seçilir, malzemesi listeye girer', () => {
    const p = degis({ '2026-12-15': { ogle: 'ton-sandvic' as Ogle } })
    expect(planOku(p)).toEqual(p)
    expect(ogunAdi(gunMenusu('2026-12-15', p).ogle)).toBe('Ton balıklı sandviç')
    expect(miktar(haftaListesi(CMT_A, p), 'ton')).toBe(1)
  })
})

describe('liste', () => {
  it('haftanın malzemesi porsiyonları ve öğleleri sayar', () => {
    const a = ihtiyac(CMT_A, 7, BOS_PLAN)
    expect(a.bonfile).toBe(2 * 200 + 250 + 2 * 200 + 250)
    expect(a.yumurta).toBe(2 * 3 + 4 + 2 * 2)
    expect(a.elma).toBe(1000)
    expect(a.mandalina).toBeUndefined()
    expect(ihtiyac(CMT_B, 7, BOS_PLAN)).toMatchObject({ bonfile: 900, but: 500, kiyma: 200, ton: 2, mandalina: 1000 })
  })

  it('paket tam sayıya, tartılı ürün adıma yuvarlanır', () => {
    expect(alinacak('yumurta', 28)).toBe(1)
    expect(alinacak('ekmek', 16)).toBe(2)
    expect(alinacak('bonfile', 1250)).toBe(1.3)
    expect(alinacak('domates', 750)).toBe(0.75)
    expect(alinacak('marul', 1 + 1e-12)).toBe(1)
  })

  it('ürün kendi sıklığı kadar günü karşılar; gerekmeyen ve evde olan listede yok', () => {
    const a = haftaListesi('2026-12-15', BOS_PLAN)
    expect(a).toEqual(haftaListesi(CMT_A, BOS_PLAN))
    expect([miktar(a, 'bonfile'), miktar(a, 'yumurta'), miktar(a, 'makarna'), miktar(a, 'bulgur'), miktar(a, 'kiyma')]).toEqual([1.3, 1, 1, 1, undefined])
    expect(miktar(haftaListesi(CMT_B, BOS_PLAN), 'kiyma')).toBe(0.2)
    expect(miktar(haftaListesi(CMT_A, { ...BOS_PLAN, evde: ['bulgur'] }), 'bulgur')).toBeUndefined()
    // Alışveriş ekranının doğrulamasından eksiksiz geçer.
    expect(listeOku(a)).toEqual(a)
  })

  it('yemek değişince liste değişir', () => {
    const b = haftaListesi(CMT_B, degis({ [CMT_B]: { aksam: 'tavuk-but' } }))
    expect([miktar(b, 'kiyma'), miktar(b, 'but')]).toEqual([undefined, 1])
  })

  it('var olan listeye yazar: kendi kalemi kalır, adaş dönüşür, gerekmeyen yemek kalemi çıkar', () => {
    const yeni = haftaListesi(CMT_A, BOS_PLAN)
    const mevcut: Kalem[] = [
      { id: 'a1', ad: 'Çay', miktar: 1, siklik: 30 },
      { id: 'a2', ad: 'yumurta', urun: 'ORNEK YUMURTA', yol: '/ornek-p-1', fiyat: 1, miktar: 2, siklik: 14, sonAlim: '2026-12-10' },
      { id: kalemId('kiyma'), ad: 'Dana kıyma', miktar: 0.2, siklik: 7 },
      { id: kalemId('yogurt'), ad: 'Yoğurt', urun: 'SECILEN YOGURT', yol: '/secilen-p-2', fiyat: 5000, miktar: 3, siklik: 7 },
    ]
    const l = listeyeYaz(mevcut, yeni)
    expect(l.find((k) => k.id === 'a1')).toEqual(mevcut[0])
    const yumurta = l.filter((k) => k.ad.toLocaleLowerCase('tr') === 'yumurta')
    expect(yumurta).toHaveLength(1)
    expect(yumurta[0]).toMatchObject({ id: kalemId('yumurta'), yol: MALZEMELER.yumurta.yol, fiyat: MALZEMELER.yumurta.fiyat, sonAlim: '2026-12-10' })
    expect(siradaMi(yumurta[0], CMT_A)).toBe(false)
    expect(l.some((k) => k.id === kalemId('kiyma'))).toBe(false)
    expect(l.find((k) => k.id === kalemId('yogurt'))).toMatchObject({ urun: 'SECILEN YOGURT', fiyat: 5000, miktar: miktar(yeni, 'yogurt') })
    expect(new Set(l.map((k) => k.id)).size).toBe(l.length)
    expect(listeyeYaz(l, yeni)).toEqual(l)
  })
})

describe('tutar ve notlar', () => {
  it('aylık ortalama: dışarı haftada bir; canlı fiyat toplamı değiştirir', () => {
    const t = aylikTutar(CMT_A, BOS_PLAN)
    expect(t.disari).toBeCloseTo(52 / 12)
    expect(aylikTutar('2026-12-15', BOS_PLAN)).toEqual(t)
    // Kıyma dört haftada iki kez 0,2 kg alınır.
    const kiymasiz = aylikTutar(CMT_A, BOS_PLAN, (id) => (id === kalemId('kiyma') ? 0 : undefined))
    expect(t.market - kiymasiz.market).toBeCloseTo((MALZEMELER.kiyma.fiyat * 0.4 * 52) / 48, -1)
  })

  it('iki porsiyon ve buzluk hatırlatması', () => {
    expect(aksamNotlari(CMT_A, BOS_PLAN)).toEqual(['Dondur, ayrı poşetlerde: 250 g, 400 g, 250 g tavuk bonfile.'])
    const paz = aksamNotlari('2026-12-13', BOS_PLAN)
    expect(paz).toHaveLength(1)
    expect(paz[0]).toContain('İki porsiyon')
    expect(aksamNotlari('2026-12-14', BOS_PLAN)).toEqual(['Yarın için 250 g tavuk bonfile buzluktan buzdolabına indir.'])
    // Çarşamba iki porsiyon pişer.
    expect(aksamNotlari('2026-12-15', BOS_PLAN)).toEqual(['Yarın için 400 g tavuk bonfile buzluktan buzdolabına indir.'])
    // Yeni et cumartesi alınır.
    expect(aksamNotlari('2026-12-18', BOS_PLAN)).toEqual([])
  })

  it('bildirim menüyle başlar; geçmiş saat ve kapalı ayar bildirim kurmaz', () => {
    const l = yemekHatirlatmalari(BOS_PLAN, new Date(2026, 11, 10, 12), 4)
    expect(l.map((h) => [h.zaman.getDate(), h.zaman.getHours(), h.baslik])).toEqual([
      [12, 10, 'Haftalık alışveriş'], [12, 18, 'Akşam: Airfryer tavuk but, patates, cacık'], [13, 18, 'Akşam: Tavuklu makarna'],
    ])
    expect(yemekHatirlatmalari(BOS_PLAN, new Date(2026, 11, 12, 12), 1)).toHaveLength(1)
    expect(yemekHatirlatmalari({ ...BOS_PLAN, bildirim: false }, new Date(2026, 11, 12))).toEqual([])
    expect(new Set(yemekHatirlatmalari(BOS_PLAN, new Date(2026, 11, 12)).map((h) => h.id)).size).toBe(yemekHatirlatmalari(BOS_PLAN, new Date(2026, 11, 12)).length)
  })
})
