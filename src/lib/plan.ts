// Ödeme planı: bugünden ikinci maaşa kadar gün gün nakit akışı. Yatırım önerisi vermez.
// Saf: veri ve bugün dışarıdan gelir. Bugün, Rapor ve Plan ekranı aynı hesabı kullanır.

import { bakiyeler, borcHesabi, type Hesap, type Islem, type Kategori } from './defter'
import { aylikTarihler, duzenliVadeleri, ESLESME_GUN, vadeler, type Duzenli, type Odeme } from './duzenli'
import { ayinGunu, gunEkle, gunFarki, isoCoz, isoTarih, maasDonemi } from './tarih'

export type SatirTuru = 'gelir' | 'gider' | 'transfer' | 'kart' | 'aktarma'

export interface KartBilgisi {
  /** Bu son ödemenin hesap kesim tarihi. Kesim günü yoksa yok. */
  kesim?: string
  /** Kesim geçti: tutar ekstre borcu. Geçmediyse tahmin (kesime kadar harcama eklenir). */
  kesildi: boolean
  /** Tutara eklenen, bu ekstreye düşen ve henüz kaydedilmemiş düzenli kalemler (taksit, abonelik). */
  duzenli: number
  /** Bugün bu kartla yapılan harcamanın ödeneceği gün. */
  harcamaVade?: string
}

export interface PlanSatiri {
  anahtar: string
  /** Uygulandığı gün. Geciken kalemde bugün. */
  tarih: string
  /** Asıl vade. */
  vade: string
  ad: string
  tur: SatirTuru
  /** Kuruş, artı. */
  tutar: number
  /** Gelirde paranın girdiği, diğerlerinde çıktığı izlenen hesap. */
  hesapId: number
  /** Transfer ve aktarmada paranın girdiği izlenen hesap. */
  hedefId?: number
  /** Para `hesapId`'ye mi giriyor? */
  giren: boolean
  /** Satırdan sonra `hesapId` bakiyesi. */
  kalan: number
  hedefKalan?: number
  dilim: 'once' | 'sonra'
  geciken: boolean
  /** Likit hesaplardan dışarı çıkan para; toplamlara girer. */
  cikis: boolean
  /** Likit hesaplara dışarıdan giren para. */
  giris: boolean
  /** Yemek kartı satırı: yalnız yemek kartını etkiler. */
  yemek: boolean
  /** Tutar tahmin: kesimi geçmemiş ya da kaydedilmemiş kalemi olan kart, tanımsız maaş. */
  tahmin: boolean
  yaklasik: boolean
  /** Aktarmadan sonra da kapanmayan açık. */
  eksik?: number
  kart?: KartBilgisi
  /** Düzenli ödeme ya da kart vadesi (Kaydet ve Rapor listesi için). */
  odeme?: Odeme
}

export interface PlanOzeti {
  /** Bugün banka ve nakitteki para. */
  likit: number
  /** İlk maaştan önce ödenecekler (geciken dahil). */
  maastanOnce: number
  /** Ufuktaki maaş ve diğer gelir (likit hesaplara). */
  gelir: number
  /** İlk maaştan ikinci maaşa kadar ödenecekler. */
  maastanSonra: number
  /** İkinci maaştan önce elde kalacak para. */
  kalan: number
  /** Bugünden ikinci maaşa kadar gün (bugün dahil). */
  gun: number
  /** Günlük harcanabilir: kalan / gün. */
  gunluk: number
  /** İlk maaşa kalan gün (maaş günü 0). */
  maasaKalanGun: number
  /** Bugün ekranı: maaş gününe kadar günde harcanabilir. Maaş günü bütün ufka bölünür. */
  maasaKadarGunluk: number
  /** Bu hesaba düşülen çıkış. */
  maasaKadarCikis: number
  /** Ufkun sonunda yemek kartında kalan; yemek kartı yoksa yok. */
  yemekKalan?: number
}

/** Maaşa kadar ödemeler ayrılınca kalan para (Bugün ekranındaki "Senin"). Maaş günü bütün ufuk sayılır. */
export const seninPara = (o: PlanOzeti) => (o.maasaKalanGun === 0 ? o.kalan : o.likit - o.maasaKadarCikis)

export interface Plan {
  bugun: string
  /** İlk maaş günü (bugün ya da sonrası). */
  maas1: string
  /** İkinci maaş günü. Ufuk bir gün öncesinde biter. */
  maas2: string
  son: string
  /** Tarih sırasıyla satırlar; aktarma önerisi ilgili satırın hemen önünde. */
  satirlar: PlanSatiri[]
  /**
   * Kart son ödemeleri (borç yoksa tutar 0, ödendi). Bugün ekranı kart tutarını buradan alır.
   * `kartBasi` / `kartSonu` verilirse bugünden önceki ve ufuktan sonraki vadeler de vardır; onlar satır olmaz.
   */
  kartOdemeleri: Odeme[]
  /** İzlenen hesaplar (banka, nakit, yemek kartı), sıralı. */
  hesaplar: Hesap[]
  baslangic: Map<number, number>
  bitis: Map<number, number>
  /** Maaş düzenli tanımdan mı, son maaş kaydından tahmin mi, hiç yok mu? */
  maas: 'tanimli' | 'tahmin' | 'yok'
  ozet: PlanOzeti
}

export interface PlanGirdi {
  hesaplar: Hesap[]
  islemler: Islem[]
  duzenliler: Duzenli[]
  kategoriler: Kategori[]
  maasGunu: number
}

const likitTur = (h: Hesap | undefined) => !!h && h.durum !== 'pasif' && (h.tur === 'banka' || h.tur === 'nakit')
const bankaMi = (h: Hesap | undefined) => !!h && h.durum !== 'pasif' && h.tur === 'banka'

/** Ana banka hesabı: en çok gelir alan açık banka hesabı; gelir yoksa sıradaki ilk banka hesabı. */
export function anaHesap(hesaplar: Hesap[], islemler: Islem[]): number | undefined {
  const bankalar = hesaplar.filter(bankaMi).sort((a, b) => a.sira - b.sira)
  const gelir = new Map<number, number>()
  for (const i of islemler) if (i.tur === 'gelir') gelir.set(i.hesapId, (gelir.get(i.hesapId) ?? 0) + i.tutar)
  let en: Hesap | undefined
  for (const h of bankalar) if (!en || (gelir.get(h.id!) ?? 0) > (gelir.get(en.id!) ?? 0)) en = h
  return en?.id
}

/**
 * Kartı ya da borcu ödeyen hesap: seçilen hesap; yoksa karta en son para gönderen
 * banka hesabı; o da yoksa ana banka hesabı.
 */
export function odemeHesabi(kart: Hesap, hesaplar: Hesap[], islemler: Islem[]): number | undefined {
  const hh = new Map(hesaplar.map((h) => [h.id!, h]))
  if (kart.odemeHesabiId != null && likitTur(hh.get(kart.odemeHesabiId))) return kart.odemeHesabiId
  let enSon: Islem | undefined
  for (const i of islemler) {
    if (i.tur !== 'transfer' || i.hedefHesapId !== kart.id || !bankaMi(hh.get(i.hesapId))) continue
    if (!enSon || i.tarih > enSon.tarih || (i.tarih === enSon.tarih && (i.id ?? 0) > (enSon.id ?? 0))) enSon = i
  }
  return enSon?.hesapId ?? anaHesap(hesaplar, islemler)
}

/** Son ödeme tarihinin ekstresini kesen gün: son ödemeden önceki son kesim günü. */
export function kesimTarihi(sonOdeme: string, kesimGunu: number): string {
  const v = isoCoz(sonOdeme)
  const k = isoTarih(ayinGunu(v.getFullYear(), v.getMonth(), kesimGunu))
  return k < sonOdeme ? k : isoTarih(ayinGunu(v.getFullYear(), v.getMonth() - 1, kesimGunu))
}

/** `kesim`de kesilen ekstreye düşen notlu düzenli kalemler: "Ad: not". Kaydedilmiş kalem de sayılır. */
function kartNotlari(h: Hesap, kesim: string, duzenliler: Duzenli[]): string[] | undefined {
  const bas = gunEkle(kesimTarihi(kesim, h.kesimGunu!), 1)
  const liste = duzenliler.filter((d) => d.not && d.hesapId === h.id && vadeler(d, bas, kesim).length > 0)
  return liste.length ? liste.map((d) => `${d.ad}: ${d.not}`) : undefined
}

/** Kesimden sonra karta yazılan net harcama (gider ve karttan çıkış − iade). Ödemeler sayılmaz. */
function kesimdenSonra(kartId: number, kesim: string, islemler: Islem[]): number {
  let t = 0
  for (const i of islemler) {
    if (i.tarih <= kesim || i.hesapId !== kartId) continue
    t += i.tur === 'gelir' ? -i.tutar : i.tutar
  }
  return t
}

/**
 * Geçmiş son ödeme: kesim günü sonundaki ekstre borcu. Kesimden sonra karta o kadar para
 * girdiyse (geç ödeme dahil) ödendi sayılır. Kesim ilk kayıttan (`veriBasi`) önceyse ekstre
 * bilinmez: açılış bakiyesi kesimden sonraki harcamayı da içerebilir. O zaman kesimden sonra
 * karta para girdiyse ödendi sayılır; girmediyse açılış borcu ≈ yazılır.
 * Ödenmemiş ekstrede tutar kalan borçtur; kartın güncel borcunu (`borc`) aşmaz.
 */
function gecmisEkstre(h: Hesap, tarih: string, islemler: Islem[], veriBasi: string, borc: number, duzenliler: Duzenli[]): Odeme {
  const kesim = kesimTarihi(tarih, h.kesimGunu!)
  let bakiye = h.acilis
  let odenen = 0
  for (const i of islemler) {
    if (i.tur === 'transfer' && i.hedefHesapId === h.id) {
      if (i.tarih <= kesim) bakiye += i.tutar
      else odenen += i.tutar
    } else if (i.hesapId === h.id && i.tarih <= kesim) {
      bakiye += i.tur === 'gelir' ? i.tutar : -i.tutar
    }
  }
  const o = { anahtar: `k${h.id}/${tarih}`, tarih, ad: `${h.ad} son ödeme`, cikis: true, kart: h, kartNotlari: kartNotlari(h, kesim, duzenliler) }
  if (!veriBasi || kesim < veriBasi) {
    const tutar = odenen > 0 ? odenen : Math.max(0, -bakiye)
    return { ...o, tutar, yaklasik: true, odendi: odenen > 0 || tutar === 0 }
  }
  const tutar = Math.max(0, -bakiye)
  const kalan = Math.min(tutar - odenen, borc)
  return kalan > 0 ? { ...o, tutar: kalan, yaklasik: false, odendi: false } : { ...o, tutar, yaklasik: false, odendi: true }
}

/** Kart son ödemeleri bugünden önce (`kartBasi`) ve ufuktan sonra (`kartSonu`) da hesaplanabilir. */
export interface KartUfku {
  kartBasi?: string
  kartSonu?: string
}

type Taslak = Omit<PlanSatiri, 'kalan' | 'dilim' | 'cikis' | 'giris' | 'yemek'>

/**
 * Bugünden ikinci maaşın bir gün öncesine kadar ödeme planı. `ufuk` verilirse kart son ödemeleri
 * `kartBasi`tan (Bugün şeridi) `kartSonu`na (bildirim) kadar hesaplanır; satırlar ve özet değişmez.
 */
export function odemePlani(v: PlanGirdi, bugunTarih: Date, ufuk: KartUfku = {}): Plan {
  const { kartBasi, kartSonu } = ufuk
  const { hesaplar, islemler, duzenliler, kategoriler, maasGunu } = v
  const bugun = isoTarih(bugunTarih)
  const md = maasDonemi(bugunTarih, maasGunu)
  const m1 = isoTarih(md.bas) === bugun ? md.bas : md.son
  const maas1 = isoTarih(m1)
  const maas2 = isoTarih(ayinGunu(m1.getFullYear(), m1.getMonth() + 1, maasGunu))
  const son = gunEkle(maas2, -1)
  const kartBitis = kartSonu && kartSonu > son ? kartSonu : son

  const hh = new Map(hesaplar.map((h) => [h.id!, h]))
  const izlenen = hesaplar
    .filter((h) => h.id != null && (likitTur(h) || (h.durum !== 'pasif' && h.tur === 'yemek')))
    .sort((a, b) => a.sira - b.sira)
  const izId = new Set(izlenen.map((h) => h.id!))
  const likit = (id: number | undefined) => id != null && likitTur(hh.get(id))
  const bakiye = bakiyeler(hesaplar, islemler)
  const baslangic = new Map(izlenen.map((h) => [h.id!, bakiye.get(h.id!) ?? 0]))

  // Geciken: bu maaş dönemi içinde, en çok 31 gün geriye (Bugün ekranıyla aynı kural).
  const gecikmeAlt = [gunEkle(bugun, -31), isoTarih(md.bas)].sort()[1]
  // Karta düşen kalem maaş dönemine bağlı değil: ekstresinin son ödemesi geçene kadar (en çok iki ay) sayılır.
  const vadeListesi = duzenliVadeleri(duzenliler, islemler, gunEkle(bugun, -62), kartBitis).filter((o) => !o.odendi)

  const taslak: Taslak[] = []
  const ekle = (o: Odeme, t: Partial<Taslak> & Pick<Taslak, 'tur' | 'hesapId' | 'giren'>) => {
    const geciken = o.tarih < bugun
    taslak.push({
      anahtar: o.anahtar, tarih: geciken ? bugun : o.tarih, vade: o.tarih, ad: o.ad, tutar: o.tutar,
      geciken, tahmin: false, yaklasik: o.yaklasik, odeme: o, ...t,
    })
  }
  // Karta düşen düzenli kalemler (taksit, abonelik) kart son ödemesine katılır; ayrı satır olmaz.
  const kartKalemleri = new Map<number, Odeme[]>()
  for (const o of vadeListesi) {
    const d = o.duzenli!
    const kaynak = hh.get(d.hesapId)
    if (o.tarih < gecikmeAlt && (d.tur === 'gelir' || !kaynak || !borcHesabi(kaynak.tur))) continue
    // Ufuktan sonra yalnız karta düşen kalem gerekir (ileriki ekstre tutarı için).
    if (o.tarih > son && (d.tur === 'gelir' || !kaynak || !borcHesabi(kaynak.tur))) continue
    if (d.tur === 'gelir') {
      // Gelmemiş geçmiş gelir bugün gelecekmiş gibi sayılmaz.
      if (izId.has(d.hesapId) && o.tarih >= bugun) ekle(o, { tur: 'gelir', hesapId: d.hesapId, giren: true })
    } else if (izId.has(d.hesapId)) {
      const hedef = d.tur === 'transfer' && d.hedefHesapId != null && izId.has(d.hedefHesapId) ? d.hedefHesapId : undefined
      ekle(o, { tur: d.tur, hesapId: d.hesapId, hedefId: hedef, giren: false })
    } else if (kaynak && borcHesabi(kaynak.tur)) {
      kartKalemleri.set(d.hesapId, [...(kartKalemleri.get(d.hesapId) ?? []), o])
    } else if (d.tur === 'transfer' && d.hedefHesapId != null && izId.has(d.hedefHesapId)) {
      ekle(o, { tur: 'transfer', hesapId: d.hedefHesapId, giren: true })
    }
  }

  // Maaş tanımı yoksa son maaş kaydından tahmin.
  let maas: Plan['maas'] = 'tanimli'
  if (!duzenliler.some((d) => d.durum === 'etkin' && d.tur === 'gelir' && likit(d.hesapId))) {
    const maasKat = new Set(kategoriler.filter((k) => k.tur === 'gelir' && k.ikon === 'maas').map((k) => k.id!))
    const sonMaas = islemler
      .filter((i) => i.tur === 'gelir' && likit(i.hesapId) && i.kategoriId != null && maasKat.has(i.kategoriId))
      .sort((a, b) => b.tarih.localeCompare(a.tarih))[0]
    maas = sonMaas ? 'tahmin' : 'yok'
    if (sonMaas && sonMaas.tarih < gunEkle(maas1, -ESLESME_GUN)) {
      taslak.push({
        anahtar: `maas/${maas1}`, tarih: maas1, vade: maas1, ad: 'Maaş', tur: 'gelir', tutar: sonMaas.tutar,
        hesapId: sonMaas.hesapId, giren: true, geciken: false, tahmin: true, yaklasik: true,
      })
    }
  }

  // Kart son ödemeleri: o vadeye düşen ekstre borcu.
  const kapsanan = new Set(
    duzenliler.filter((d) => d.durum === 'etkin' && d.tur === 'transfer' && d.hedefHesapId != null).map((d) => d.hedefHesapId!),
  )
  const kartOdemeleri: Odeme[] = []
  const veriBasi = islemler.reduce((m, i) => (!m || i.tarih < m ? i.tarih : m), '')
  for (const h of hesaplar) {
    if (h.id == null || !borcHesabi(h.tur) || h.durum === 'pasif' || !h.sonOdemeGunu || kapsanan.has(h.id)) continue
    const odeyen = odemeHesabi(h, hesaplar, islemler)
    const borc = -(bakiye.get(h.id) ?? 0)
    const kalemler = kartKalemleri.get(h.id) ?? []
    const harcamaVade = h.kesimGunu
      ? aylikTarihler(h.sonOdemeGunu, bugun, gunEkle(bugun, 75)).find((t) => kesimTarihi(t, h.kesimGunu!) >= bugun)
      : undefined
    if (h.kesimGunu && kartBasi && kartBasi < bugun) {
      for (const tarih of aylikTarihler(h.sonOdemeGunu, kartBasi, gunEkle(bugun, -1))) kartOdemeleri.push(gecmisEkstre(h, tarih, islemler, veriBasi, borc, duzenliler))
    }
    let devreden = borc
    let oncekiKesim = ''
    // Son geçen vade ödenmediyse geciken satırdır; sonraki ekstreden düşülür. Ekstresi bilinmiyorsa (≈) sayılmaz.
    const gecenVade = h.kesimGunu ? aylikTarihler(h.sonOdemeGunu, gunEkle(bugun, -31), gunEkle(bugun, -1)).at(-1) : undefined
    if (h.kesimGunu && gecenVade) {
      oncekiKesim = kesimTarihi(gecenVade, h.kesimGunu)
      const o = gecmisEkstre(h, gecenVade, islemler, veriBasi, borc, duzenliler)
      if (!o.odendi && !o.yaklasik && odeyen != null && izId.has(odeyen)) {
        devreden -= o.tutar
        ekle(o, { tur: 'kart', hesapId: odeyen, giren: false, kart: { kesim: oncekiKesim, kesildi: true, duzenli: 0, harcamaVade } })
      }
    }
    for (const tarih of aylikTarihler(h.sonOdemeGunu, bugun, kartBitis)) {
      let tutar: number
      let kart: KartBilgisi
      if (!h.kesimGunu) {
        tutar = Math.max(0, devreden)
        devreden = 0
        kart = { kesildi: true, duzenli: 0 }
      } else {
        const kesim = kesimTarihi(tarih, h.kesimGunu)
        const ek = kalemler.filter((o) => o.tarih > oncekiKesim && o.tarih <= kesim).reduce((t, o) => t + o.tutar, 0)
        if (kesim < bugun) {
          const toplam = devreden + ek
          tutar = Math.max(0, toplam - kesimdenSonra(h.id, kesim, islemler))
          devreden = toplam - tutar
          kart = { kesim, kesildi: true, duzenli: ek, harcamaVade }
        } else {
          tutar = Math.max(0, devreden) + ek
          devreden = 0
          kart = { kesim, kesildi: false, duzenli: ek, harcamaVade }
        }
        oncekiKesim = kesim
      }
      const tahmin = !kart.kesildi || (tutar > 0 && kart.duzenli > 0)
      const o: Odeme = {
        anahtar: `k${h.id}/${tarih}`, tarih, ad: `${h.ad} son ödeme`, tutar, yaklasik: tahmin,
        cikis: true, kart: h, odendi: tutar === 0, kartNotlari: kart.kesim ? kartNotlari(h, kart.kesim, duzenliler) : undefined,
      }
      kartOdemeleri.push(o)
      if (tutar > 0 && odeyen != null && izId.has(odeyen) && tarih <= son) {
        ekle(o, { tur: 'kart', hesapId: odeyen, giren: false, tahmin, kart })
      }
    }
  }

  // Gün içinde önce giren para, sonra geciken, sonra diğerleri.
  taslak.sort((a, b) => a.tarih.localeCompare(b.tarih) || Number(b.giren) - Number(a.giren) ||
    Number(b.geciken) - Number(a.geciken) || a.vade.localeCompare(b.vade) || a.ad.localeCompare(b.ad, 'tr'))

  // Gün gün yürüyen bakiye. Banka hesabında para yetmezse o gün en çok parası olan bankadan aktarma önerilir.
  const durum = new Map(baslangic)
  const satirlar: PlanSatiri[] = []
  const tamamla = (t: Taslak): PlanSatiri => {
    const kaynakLikit = likit(t.hesapId)
    return {
      ...t,
      kalan: 0,
      dilim: t.tarih < maas1 ? 'once' : 'sonra',
      cikis: t.tur !== 'aktarma' && !t.giren && kaynakLikit && !likit(t.hedefId),
      giris: t.giren && kaynakLikit,
      yemek: hh.get(t.hesapId)?.tur === 'yemek',
    }
  }
  for (const t of taslak) {
    const s = tamamla(t)
    if (s.giren) {
      durum.set(s.hesapId, durum.get(s.hesapId)! + s.tutar)
    } else {
      let acik = s.tutar - durum.get(s.hesapId)!
      if (acik > 0 && bankaMi(hh.get(s.hesapId))) {
        let kaynak: number | undefined
        for (const h of izlenen) {
          if (h.id === s.hesapId || !bankaMi(h) || durum.get(h.id!)! <= 0) continue
          if (kaynak == null || durum.get(h.id!)! > durum.get(kaynak)!) kaynak = h.id
        }
        if (kaynak != null) {
          const aktar = Math.min(acik, durum.get(kaynak)!)
          durum.set(kaynak, durum.get(kaynak)! - aktar)
          durum.set(s.hesapId, durum.get(s.hesapId)! + aktar)
          satirlar.push({
            ...tamamla({
              anahtar: `aktar/${s.anahtar}`, tarih: s.tarih, vade: s.vade, ad: 'Aktarma', tur: 'aktarma', tutar: aktar,
              hesapId: kaynak, hedefId: s.hesapId, giren: false, geciken: s.geciken, tahmin: false, yaklasik: false,
            }),
            kalan: durum.get(kaynak)!,
            hedefKalan: durum.get(s.hesapId)!,
          })
          acik -= aktar
        }
      }
      if (acik > 0) s.eksik = Math.min(acik, s.tutar)
      durum.set(s.hesapId, durum.get(s.hesapId)! - s.tutar)
      if (s.hedefId != null) {
        durum.set(s.hedefId, durum.get(s.hedefId)! + s.tutar)
        s.hedefKalan = durum.get(s.hedefId)
      }
    }
    s.kalan = durum.get(s.hesapId)!
    satirlar.push(s)
  }

  const likitToplam = (m: Map<number, number>) => izlenen.reduce((t, h) => (likitTur(h) ? t + m.get(h.id!)! : t), 0)
  const topla = (f: (s: PlanSatiri) => boolean) => satirlar.reduce((t, s) => (f(s) ? t + s.tutar : t), 0)
  const yemekler = izlenen.filter((h) => h.tur === 'yemek')
  const baslangicLikit = likitToplam(baslangic)
  const maastanOnce = topla((s) => s.cikis && s.dilim === 'once')
  const kalan = likitToplam(durum)
  const gun = gunFarki(bugunTarih, isoCoz(maas2))
  const gunluk = gun > 0 ? Math.floor(kalan / gun) : kalan
  const maasaKalanGun = gunFarki(bugunTarih, m1)
  const maasGunu0 = maasaKalanGun === 0
  return {
    bugun, maas1, maas2, son, satirlar, kartOdemeleri, hesaplar: izlenen, baslangic, bitis: durum, maas,
    ozet: {
      likit: baslangicLikit,
      maastanOnce,
      gelir: topla((s) => s.giris),
      maastanSonra: topla((s) => s.cikis && s.dilim === 'sonra'),
      kalan,
      gun,
      gunluk,
      maasaKalanGun,
      maasaKadarGunluk: maasGunu0 ? gunluk : Math.floor((baslangicLikit - maastanOnce) / maasaKalanGun),
      maasaKadarCikis: maasGunu0 ? topla((s) => s.cikis) : maastanOnce,
      yemekKalan: yemekler.length ? yemekler.reduce((t, h) => t + durum.get(h.id!)!, 0) : undefined,
    },
  }
}

/** Günün sonunda banka ve nakitte kalan para: bugünkü para + gelenler − ödenenler. */
export function gunSonu(plan: Pick<Plan, 'satirlar' | 'ozet'>, gun: string): number {
  return plan.satirlar.reduce((t, s) => (s.tarih > gun ? t : t + (s.giris ? s.tutar : s.cikis ? -s.tutar : 0)), plan.ozet.likit)
}

/**
 * "Ödedim" düğmesinin yazacağı kayıt. Tutarı kesin olmayan (≈) ya da ödeyen hesabı bilinmeyen
 * ödemede null döner: kullanıcı tutarı formda girer. Kart ödemesi transferdir, gider değildir.
 */
export function odemeKaydi(o: Odeme, bugun: string, odeyen: number | undefined, simdi: number): Islem | null {
  if (o.odendi || o.yaklasik || o.tutar <= 0 || !o.cikis) return null
  const d = o.duzenli
  if (d) {
    return {
      tarih: o.tarih <= bugun ? o.tarih : bugun, tutar: o.tutar, tur: d.tur, hesapId: d.hesapId,
      hedefHesapId: d.tur === 'transfer' ? d.hedefHesapId : undefined,
      kategoriId: d.tur === 'transfer' ? undefined : d.kategoriId,
      not: d.ad, duzenliId: d.id, vade: o.tarih, olusturma: simdi,
    }
  }
  if (!o.kart || odeyen == null) return null
  return { tarih: bugun, tutar: o.tutar, tur: 'transfer', hesapId: odeyen, hedefHesapId: o.kart.id, not: o.ad, olusturma: simdi }
}
