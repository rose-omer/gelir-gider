import { Camera, ChevronDown, Delete, Image, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { fisOku, fisOkumaAcik } from '../fisOku'
import { Ikon } from '../ikonlar'
import type { Hesap, Islem, IslemTuru } from '../lib/defter'
import type { Duzenli } from '../lib/duzenli'
import { bakiyeler, borcHesabi } from '../lib/defter'
import { esikUyarisi, kategoriGiderleri } from '../lib/butce'
import type { FisSonucu } from '../lib/fis'
import { kategoriTahmin } from '../lib/iceAktar'
import { tlCoz, tlSade, tlYaz, tutarGirdisi, tutarGoster } from '../lib/para'
import { odemePlani } from '../lib/plan'
import { donemBul } from '../lib/rapor'
import { AYLAR, GUNLER, isoCoz, isoTarih } from '../lib/tarih'
import { azHareket } from '../hareket'
import { Halkalar, Tepeler } from '../sahne'
import { geri, type Veri } from '../veri'

export type Bildir = (metin: string, geriAl?: () => void) => void

const TUSLAR = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0']
/** Kısa listede görünen kategori sayısı; kalanı düğmeyle açılır. */
const KISA_LISTE = 8
/** Kayıt yaprağının ekranda kaldığı süre; dokununca hemen kapanır. */
const YAPRAK_MS = 1500

const TURLER: { deger: IslemTuru; ad: string }[] = [
  { deger: 'gider', ad: 'Gider' },
  { deger: 'gelir', ad: 'Gelir' },
  { deger: 'transfer', ad: 'Transfer' },
]

/** Bu tür işlemde hangi hesaplar seçilebilir. */
function uygunHesaplar(hesaplar: Hesap[], tur: IslemTuru, hedef = false): Hesap[] {
  const acik = hesaplar.filter((h) => h.durum !== 'pasif')
  if (tur === 'gider') return acik.filter((h) => h.tur !== 'borc')
  if (tur === 'gelir') return acik.filter((h) => h.tur !== 'kredi' && h.tur !== 'borc')
  return hedef ? acik : acik.filter((h) => h.tur !== 'borc')
}

/** Düzenli ödemeden gelen taslak: alanlar tanımdan dolar, kayıt vadeye bağlanır. */
export interface Taslak {
  duzenli: Duzenli
  vade: string
}

export function Ekle({ veri, id, taslak, bildir }: { veri: Veri; id?: number; taslak?: Taslak; bildir: Bildir }) {
  const { hesaplar, kategoriler, islemler, butceler, maasGunu } = veri
  const mevcut = id != null ? islemler.find((i) => i.id === id) : undefined
  const td = taslak?.duzenli
  const [bugunIso] = useState(() => isoTarih(new Date()))

  const sonHesap = (t: IslemTuru) => {
    const son = islemler.find((i) => i.tur === t)?.hesapId
    const liste = uygunHesaplar(hesaplar, t)
    return liste.some((h) => h.id === son) ? son : liste[0]?.id
  }

  const [tur, setTur] = useState<IslemTuru>(mevcut?.tur ?? td?.tur ?? 'gider')
  const [tutar, setTutar] = useState(() => (mevcut || td ? tutarGirdisi(tlSade((mevcut ?? td)!.tutar)) : ''))
  const [kategoriId, setKategoriId] = useState<number | undefined>(mevcut?.kategoriId ?? td?.kategoriId)
  const [hesapId, setHesapId] = useState<number | undefined>(mevcut?.hesapId ?? td?.hesapId ?? sonHesap('gider'))
  const [hedefId, setHedefId] = useState<number | undefined>(mevcut?.hedefHesapId ?? td?.hedefHesapId)
  // Vadesi geçmiş ya da bugün olan ödeme vade gününe, erken ödeme bugüne yazılır.
  const [tarih, setTarih] = useState(() => mevcut?.tarih ?? (taslak && taslak.vade <= bugunIso ? taslak.vade : bugunIso))
  const [not, setNot] = useState(mevcut?.not ?? td?.ad ?? '')
  const [hata, setHata] = useState('')
  const [hepsi, setHepsi] = useState(false)
  const [yazildi, setYazildi] = useState<string | null>(null)
  const suruyor = useRef(false)
  const plan = useMemo(() => odemePlani(veri, isoCoz(bugunIso)).ozet, [veri, bugunIso])

  // Yaprak kendiliğinden kapanır; geri tuşu da kapatır (ekran kalkınca süre iptal olur).
  useEffect(() => {
    if (yazildi == null) return
    const t = setTimeout(geri, YAPRAK_MS)
    return () => clearTimeout(t)
  }, [yazildi])

  if (id != null && !mevcut) {
    return (
      <div className="form-sayfa">
        <SayfaBasi baslik="Kayıt bulunamadı" geriVar />
        <p className="bolum soluk">Bu kayıt silinmiş olabilir.</p>
      </div>
    )
  }

  // Sık kullanılan kategori önce gelir.
  const kullanim = new Map<number, number>()
  for (const i of islemler.slice(0, 300)) if (i.kategoriId != null) kullanim.set(i.kategoriId, (kullanim.get(i.kategoriId) ?? 0) + 1)
  const katListesi = tur === 'transfer' ? [] : kategoriler
    .filter((k) => k.tur === tur)
    .sort((a, b) => (kullanim.get(b.id!) ?? 0) - (kullanim.get(a.id!) ?? 0) || a.sira - b.sira)

  function turDegistir(t: IslemTuru) {
    setTur(t)
    setKategoriId(undefined)
    setHesapId(sonHesap(t))
    setHata('')
  }

  /** Yeni gider bu dönemin bütçe eşiğini geçtiyse kısa not; yoksa null. */
  function butceNotu(kayit: Islem): string | null {
    const sinir = kayit.kategoriId != null ? butceler[String(kayit.kategoriId)] : undefined
    const kategori = kategoriler.find((k) => k.id === kayit.kategoriId)
    const donem = donemBul('maas', new Date(), maasGunu)
    if (kayit.tur !== 'gider' || !sinir || !kategori || kayit.tarih < donem.bas || kayit.tarih > donem.son) return null
    const once = kategoriGiderleri(islemler, kategoriler, donem).get(kategori.id!) ?? 0
    return esikUyarisi(kategori.ad, sinir, once, once + kayit.tutar, tlYaz)
  }

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    if (suruyor.current) return
    const kurus = tlCoz(tutar.replace(/,$/, ''))
    if (!kurus || kurus <= 0) return setHata('Tutarı gir. Örnek: 245,50')
    if (tur !== 'transfer' && kategoriId == null) return setHata('Bir kategori seç.')
    if (hesapId == null) return setHata('Hesabı seç.')
    if (tur === 'transfer' && (hedefId == null || hedefId === hesapId)) return setHata('Paranın gittiği hesabı seç. İki hesap farklı olmalı.')
    const kayit: Islem = {
      tarih, tutar: kurus, tur, hesapId,
      hedefHesapId: tur === 'transfer' ? hedefId : undefined,
      kategoriId: tur === 'transfer' ? undefined : kategoriId,
      not: not.trim() || undefined,
      duzenliId: mevcut?.duzenliId ?? td?.id,
      vade: mevcut?.vade ?? taslak?.vade,
      olusturma: mevcut?.olusturma ?? Date.now(),
    }
    // Çift dokunuş ikinci kayıt açmasın.
    suruyor.current = true
    try {
      await yazKayit(kayit, kurus)
    } catch {
      suruyor.current = false
      setHata('Kaydedilemedi. Yeniden dene.')
    }
  }

  async function yazKayit(kayit: Islem, kurus: number) {
    if (mevcut) {
      const once = mevcut
      await db.islemler.put({ ...kayit, ref: mevcut.ref, id: mevcut.id })
      geri()
      bildir('Kayıt güncellendi', () => void db.islemler.put(once))
    } else {
      const yeni = await db.islemler.add(kayit)
      const ad = kategoriler.find((k) => k.id === kategoriId)?.ad ?? 'Transfer'
      if (azHareket()) geri()
      else setYazildi(`${ad}, ${tlSade(kurus)} TL`)
      bildir([`${tlYaz(kurus)} TL kaydedildi`, butceNotu(kayit)].filter(Boolean).join(' · '), () => void db.islemler.delete(yeni))
    }
  }

  async function sil() {
    if (!mevcut) return
    await db.islemler.delete(mevcut.id!)
    geri()
    bildir('Kayıt silindi', () => void db.islemler.add(mevcut))
  }

  const kaynakListesi = uygunHesaplar(hesaplar, tur)
  const hedefListesi = uygunHesaplar(hesaplar, 'transfer', true).filter((h) => h.id !== hesapId)

  const kurus = tlCoz(tutar.replace(/,$/, '')) ?? 0
  const hesap = hesaplar.find((h) => h.id === hesapId)
  // Güneş yalnız yeni giderde alçalır: yazılan tutarın günlük paya oranı. Planlı ödemenin parası zaten ayrılmıştır.
  const giderMi = tur === 'gider' && !mevcut && !taslak
  const pay = Math.max(0, plan.maasaKadarGunluk)
  const oran = giderMi && kurus > 0 ? (pay > 0 ? kurus / pay : 2) : 0
  const gun = plan.maasaKalanGun === 0 ? plan.gun : plan.maasaKalanGun

  function etki(): string {
    if (!giderMi || !hesap) return ''
    const bakiye = bakiyeler([hesap], islemler).get(hesap.id!) ?? 0
    if (hesap.tur === 'yemek') return `Yemek kartında ${tlSade(bakiye - kurus)} TL kalır`
    if (borcHesabi(hesap.tur)) return kurus > 0 ? `Kart borcu ${tlSade(kurus - bakiye)} TL olur` : ''
    if (kurus === 0) return `Günlük payın ${tlSade(Math.trunc(pay / 100) * 100)} TL`
    if (kurus <= pay) return `Günlük payından ${tlSade(Math.trunc((pay - kurus) / 100) * 100)} TL kalır`
    const yeniPay = plan.maasaKadarGunluk - kurus / gun
    return yeniPay < 0 ? 'Ödemelere ayrılan paraya girer' : `Günlük payın ${tlSade(Math.trunc(yeniPay / 100) * 100)} TL olur`
  }

  const yaz = (metin: string) => { setTutar(tutarGirdisi(metin)); setHata('') }

  /** Fişten okunanlar forma yazılır; kayıt yine Kaydet ile açılır. */
  function fistenDoldur(f: FisSonucu) {
    if (f.tutar != null) yaz(tlSade(f.tutar))
    if (f.tarih) setTarih(f.tarih)
    if (!f.market) return
    setNot(f.market)
    const tahmin = kategoriler.find((k) => k.id === kategoriTahmin(f.market!, 'gider', kategoriler))
    if (tahmin && tahmin.ad !== 'Diğer') setKategoriId(tahmin.id)
  }
  const gorunen = tutarGoster(tutar)
  const kisaListe = hepsi || katListesi.length <= KISA_LISTE + 1 ? katListesi
    : [...katListesi.slice(0, KISA_LISTE), ...katListesi.slice(KISA_LISTE).filter((k) => k.id === kategoriId)]
  const t = isoCoz(tarih || bugunIso)

  return (
    <form className="form-sayfa ekle-form" onSubmit={kaydet} noValidate>
      <header className={`gok ekle-gok${oran > 1 ? ' batti' : oran > 0.7 ? ' aksam' : ''}`}>
        {tur === 'gider' && <span className="ekle-gunes" aria-hidden="true" style={{ transform: `translateY(${Math.round(Math.min(1, oran) * 78 + (oran > 1 ? 70 : 0))}px)` }} />}
        <Tepeler />
        <div className="gok-bas">
          <button type="button" className="ikon-dugme" onClick={geri} aria-label="Kapat"><X size={24} aria-hidden="true" /></button>
          <h1>{mevcut ? 'Kaydı düzenle' : td ? 'Ödemeyi kaydet' : 'Yeni kayıt'}</h1>
        </div>
        <div className="tutar-yaz">
          <label className="gizli" htmlFor="tutar">Tutar (TL)</label>
          {/* Telefon klavyesi açılmaz; tutar alttaki tuşlarla ya da fiziksel klavyeyle yazılır. */}
          <input id="tutar" inputMode="none" autoComplete="off" autoFocus={!mevcut} value={tutar} onChange={(e) => yaz(e.target.value)}
            aria-invalid={hata.startsWith('Tutar') || undefined} aria-describedby={hata ? 'ekle-hata' : undefined} />
          <span className={`tutar-rakam${gorunen.length > 8 ? ' uzun' : ''}${tutar ? '' : ' bos'}${hata.startsWith('Tutar') ? ' hatali' : ''}`} aria-hidden="true">
            {[...gorunen].map((c, n) => <span key={`${n}${c}`}>{c}</span>)}
          </span>
        </div>
        <p className="tutar-notu" aria-live="polite">{etki()}</p>
      </header>

      <div className="yuzey">
      {taslak && !mevcut && <p className="bolum taslak-notu">{td!.ad} · vade {taslak.vade.split('-').reverse().join('.')}{td!.yaklasik ? '. Tutar yaklaşık; faturadaki tutarı yaz.' : ''}</p>}
      {giderMi && fisOkumaAcik() && <FisBolumu doldur={fistenDoldur} />}
      <fieldset className="bolum">
        <legend className="gizli">İşlem türü</legend>
        <div className="sekmeli" role="radiogroup">
          {TURLER.map((x) => (
            <label key={x.deger} className={tur === x.deger ? 'secili' : ''}>
              <input type="radio" name="tur" value={x.deger} checked={tur === x.deger} onChange={() => turDegistir(x.deger)} />
              {x.ad}
            </label>
          ))}
        </div>
      </fieldset>

      {tur !== 'transfer' && (
        <fieldset className="bolum">
          <legend>Kategori</legend>
          <div className="kategori-izgara">
            {kisaListe.map((k) => (
              <label key={k.id} className={`kategori${kategoriId === k.id ? ' secili' : ''}`}>
                <input type="radio" name="kategori" checked={kategoriId === k.id} onChange={() => { setKategoriId(k.id); setHata('') }} />
                <Ikon ad={k.ikon} />
                <span>{k.ad}</span>
              </label>
            ))}
          </div>
          {kisaListe.length < katListesi.length && (
            <button type="button" className="metin-dugme" onClick={() => setHepsi(true)}><ChevronDown size={18} aria-hidden="true" />Bütün kategoriler</button>
          )}
        </fieldset>
      )}

      <fieldset className="bolum">
        <legend>{tur === 'transfer' ? 'Çıkan hesap' : tur === 'gelir' ? 'Giren hesap' : 'Ödenen hesap'}</legend>
        <HesapSecici liste={kaynakListesi} ad="hesap" secili={hesapId} sec={setHesapId} />
      </fieldset>

      {tur === 'transfer' && (
        <fieldset className="bolum">
          <legend>Giden hesap</legend>
          <HesapSecici liste={hedefListesi} ad="hedef" secili={hedefId} sec={setHedefId} />
          <p className="not">Kart borcu ödemesi için giden hesap olarak kartı seç.</p>
        </fieldset>
      )}

      <div className="bolum iki-sutun ekle-ayrinti">
        <div className="alan">
          <label htmlFor="tarih">Tarih</label>
          <input id="tarih" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} required />
        </div>
        <div className="alan">
          <label htmlFor="not">Not</label>
          <input id="not" type="text" value={not} onChange={(e) => setNot(e.target.value)} placeholder="İsteğe bağlı" />
        </div>
      </div>

      </div>

      <div className="ekle-alt">
        <div className="tuslar">
          {TUSLAR.map((x) => <button key={x} type="button" onClick={() => yaz(tutar + x)} aria-label={x === ',' ? 'Virgül' : undefined}>{x}</button>)}
          <button type="button" onClick={() => yaz(tutar.slice(0, -1))} aria-label="Son rakamı sil"><Delete size={24} aria-hidden="true" /></button>
        </div>
        {hata && <p className="hata" id="ekle-hata" role="alert">{hata}</p>}
        <div className="form-dugmeler">
          {mevcut && <button type="button" className="dugme ikincil" onClick={sil}>Sil</button>}
          <button type="submit" className="dugme">{mevcut ? 'Güncelle' : 'Kaydet'}{hesap && <small>{hesap.ad}</small>}</button>
        </div>
      </div>

      {yazildi != null && (
        <button type="button" className="kayit-ortu" onClick={geri} aria-label={`${yazildi} kaydedildi. Kapat`}>
          <Tepeler />
          <span className="takvim">
            <span className="takvim-bas"><span>{AYLAR[t.getMonth()]} {t.getFullYear()}</span><span>{GUNLER[t.getDay()]}</span></span>
            <Halkalar />
            <span className="takvim-govde">
              <span className="gun-no">{t.getDate()}</span>
              <span className="fis">
                <b>{yazildi}</b><span>{hesap?.ad}</span>
                <span className="fis-onay"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              </span>
            </span>
          </span>
        </button>
      )}
    </form>
  )
}

/** Fiş fotoğrafından tutar, market ve tarih. Yalnız Android uygulamasında görünür. */
function FisBolumu({ doldur }: { doldur: (f: FisSonucu) => void }) {
  const [okunuyor, setOkunuyor] = useState(false)
  const [sonuc, setSonuc] = useState<{ metin: string; uyari?: string; hata?: boolean }>()

  async function sec(e: ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0]
    // Aynı fotoğraf yeniden seçilebilsin.
    e.target.value = ''
    if (!dosya) return
    setOkunuyor(true)
    setSonuc(undefined)
    try {
      const f = await fisOku(dosya)
      doldur(f)
      setSonuc(f.tutar != null
        ? { metin: `Fişten: ${[f.market, `${tlSade(f.tutar)} TL`].filter(Boolean).join(', ')}. Kontrol edip kaydet.`, uyari: f.uyari }
        : { metin: 'Tutar okunamadı. Fişi düz ve aydınlık yerde yeniden çek ya da tutarı elle yaz.', hata: true })
    } catch {
      setSonuc({ metin: 'Fotoğraf okunamadı. Yeniden dene ya da elle yaz.', hata: true })
    } finally {
      setOkunuyor(false)
    }
  }

  return (
    <div className="bolum">
      <div className="form-dugmeler">
        <label className="dugme ikincil ikonlu fis-dugme">
          <Camera size={18} aria-hidden="true" />Fiş çek
          <input className="gizli" type="file" accept="image/*" capture="environment" disabled={okunuyor} onChange={(e) => void sec(e)} />
        </label>
        <label className="dugme ikincil ikonlu fis-dugme">
          <Image size={18} aria-hidden="true" />Galeriden
          <input className="gizli" type="file" accept="image/*" disabled={okunuyor} onChange={(e) => void sec(e)} />
        </label>
      </div>
      <div aria-live="polite">
        {okunuyor && <p className="not">Fiş okunuyor…</p>}
        {sonuc && <p className={sonuc.hata ? 'hata' : 'not'}>{sonuc.metin}</p>}
        {sonuc?.uyari && <p className="hata">{sonuc.uyari}</p>}
      </div>
    </div>
  )
}

function HesapSecici({ liste, ad, secili, sec }: { liste: Hesap[]; ad: string; secili?: number; sec: (id: number) => void }) {
  return (
    <div className="hesap-secici">
      {liste.map((h) => (
        <label key={h.id} className={secili === h.id ? 'secili' : ''}>
          <input type="radio" name={ad} checked={secili === h.id} onChange={() => sec(h.id!)} />
          {h.ad}
        </label>
      ))}
    </div>
  )
}
