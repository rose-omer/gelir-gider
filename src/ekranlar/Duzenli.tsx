import { CalendarPlus, ChevronRight, Plus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { hatirlatmalariKur, icsIndir, izinDurumu, izinIste, yerelMi } from '../hatirlatma'
import { borcHesabi, type IslemTuru } from '../lib/defter'
import {
  ETIKET_ADI, ilkVade, sonVade, taksitDurumu, type Duzenli, type DuzenliEtiket,
} from '../lib/duzenli'
import { tlCoz, tlYaz } from '../lib/para'
import { AYLAR, ayinGunu, isoCoz, isoTarih } from '../lib/tarih'
import { geri, git, type Veri } from '../veri'
import type { Bildir } from './Ekle'

const uzun = (iso: string) => {
  const d = isoCoz(iso)
  return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`
}

const TUR_ADI: Record<IslemTuru, string> = { gider: 'Gider', gelir: 'Gelir', transfer: 'Transfer' }

/** Etikete göre varsayılan işlem türü ve kategori adı. */
const ETIKET_VARSAYILAN: Record<DuzenliEtiket, { tur: IslemTuru; kategori?: string }> = {
  kira: { tur: 'gider', kategori: 'Kira' },
  fatura: { tur: 'gider', kategori: 'Elektrik' },
  abonelik: { tur: 'gider', kategori: 'Abonelik' },
  taksit: { tur: 'transfer' },
  kart: { tur: 'transfer' },
  maas: { tur: 'gelir', kategori: 'Maaş' },
  diger: { tur: 'gider' },
}

export function DuzenliListe({ veri }: { veri: Veri }) {
  const { duzenliler, hesaplar } = veri
  const [bugun] = useState(() => isoTarih(new Date()))
  const hesapAdi = new Map(hesaplar.map((h) => [h.id!, h.ad]))
  const [izin, setIzin] = useState<string>('yok')
  useEffect(() => { void izinDurumu().then(setIzin) }, [])

  const sirali = [...duzenliler].sort((a, b) => a.gun - b.gun || a.ad.localeCompare(b.ad, 'tr'))
  const biten = (d: Duzenli) => { const s = sonVade(d); return s != null && s < bugun }
  const etkin = sirali.filter((d) => d.durum === 'etkin' && !biten(d))
  const diger = sirali.filter((d) => d.durum !== 'etkin' || biten(d))
  const aylik = etkin.reduce((t, d) => (d.tur === 'gelir' ? t : t + d.tutar), 0)

  const satir = (d: Duzenli) => {
    const t = d.taksitSayisi ? taksitDurumu(d, bugun) : null
    const meta = [
      d.gun === 31 ? 'Ayın son günü' : `Ayın ${d.gun}. günü`,
      hesapAdi.get(d.hesapId),
      t ? (t.bitti ? 'Taksit bitti' : `${t.kalan} taksit kaldı · son ${uzun(t.bitis)}`) : ETIKET_ADI[d.etiket],
      d.durum === 'durdu' ? 'Durduruldu' : '',
    ].filter(Boolean).join(' · ')
    return (
      <li key={d.id}>
        <button type="button" className="hesap-satiri" onClick={() => git(`duzenli/${d.id}`)}>
          <span className="islem-metin">
            <span className="islem-baslik">{d.ad}</span>
            <span className="islem-meta">{meta}</span>
            {d.not && <span className="plan-not">{d.not}</span>}
          </span>
          <span className={`islem-tutar rakam${d.tur === 'gelir' ? ' yesil' : ''}`}>{d.yaklasik ? '≈ ' : ''}{tlYaz(d.tutar)}</span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </li>
    )
  }

  return (
    <div className="duzenli">
      <SayfaBasi baslik="Düzenli ödemeler" geriVar sag={
        <button type="button" className="ikon-dugme" onClick={() => git('duzenli/yeni')} aria-label="Düzenli ödeme ekle"><Plus size={22} aria-hidden="true" /></button>
      } />
      {duzenliler.length === 0 ? (
        <section className="bolum ilk-adim">
          <h2>Henüz tanım yok</h2>
          <p>Kira, aidat, fatura, abonelik, taksit ve maaşı bir kez tanımla. Bugün ekranı ödeme gününü gösterir, vadesi gelince kaydetmeyi önerir.</p>
          <button type="button" className="dugme" onClick={() => git('duzenli/yeni')}>İlk ödemeyi ekle</button>
        </section>
      ) : (
        <>
          <section className="hesap-grubu">
            <h2>Etkin</h2>
            {etkin.length ? <ul>{etkin.map(satir)}</ul> : <p className="soluk bos-not">Etkin tanım yok.</p>}
            {etkin.length > 0 && (
              <dl className="donem altin-ozet">
                <div className="toplam"><dt>Aylık çıkış</dt><dd className="rakam">{tlYaz(aylik)}</dd></div>
              </dl>
            )}
          </section>
          {diger.length > 0 && (
            <section className="hesap-grubu">
              <h2>Durdurulan ve biten</h2>
              <ul>{diger.map(satir)}</ul>
            </section>
          )}
        </>
      )}
      <section className="bolum">
        <h2>Hatırlatma</h2>
        {yerelMi() ? (
          <>
            <p className="hatirlatma-durum">
              {izin === 'granted' ? 'Bildirim açık: ödemeden 1 gün önce, kart son ödemesinden 3 gün önce, saat 09:00.'
                : izin === 'denied' ? 'Bildirim izni kapalı. Telefon ayarlarından Gelir Gider için bildirimleri aç.'
                  : duzenliler.length > 0 ? 'Bildirim izni verilmedi. Ödemeleri hatırlatmak için izin ver.'
                    : 'İlk düzenli ödemeyi ekleyince bildirim izni sorulur.'}
            </p>
            {izin === 'prompt' && duzenliler.length > 0 && (
              <button type="button" className="dugme ikincil tam" onClick={() => void izinIste().then((acik) => {
                if (acik) void hatirlatmalariKur(veri).catch(() => undefined)
                return izinDurumu().then(setIzin)
              })}>Bildirime izin ver</button>
            )}
          </>
        ) : (
          <>
            <p className="hatirlatma-durum">Tarayıcıda bildirim yok. Önümüzdeki 12 ayın ödemelerini telefon takvimine ekle; takvim bir gün önce 09:00'da hatırlatır.</p>
            <button type="button" className="dugme ikincil tam ikonlu" onClick={() => icsIndir(veri)} disabled={etkin.length === 0 && !hesaplar.some((h) => borcHesabi(h.tur) && h.sonOdemeGunu)}>
              <CalendarPlus size={20} aria-hidden="true" />Takvime ekle (.ics)
            </button>
          </>
        )}
      </section>
    </div>
  )
}

/** Taksitte formdaki "ödenen taksit" ve "sıradaki tarih"ten başlangıç (1. taksit) hesaplanır. */
function taksitBaslangici(siradaki: string, gun: number, odenen: number): string {
  const s = isoCoz(siradaki)
  return isoTarih(ayinGunu(s.getFullYear(), s.getMonth() - odenen, gun))
}

export function DuzenliDuzenle({ veri, id, bildir }: { veri: Veri; id: string; bildir: Bildir }) {
  const { duzenliler, hesaplar, kategoriler } = veri
  const yeni = id === 'yeni'
  const mevcut = yeni ? undefined : duzenliler.find((d) => d.id === Number(id))
  const [bugun] = useState(() => isoTarih(new Date()))
  const acik = hesaplar.filter((h) => h.durum !== 'pasif' || h.id === mevcut?.hesapId || h.id === mevcut?.hedefHesapId)

  const td = mevcut?.taksitSayisi ? taksitDurumu(mevcut, bugun) : null
  const [ad, setAd] = useState(mevcut?.ad ?? '')
  const [etiket, setEtiket] = useState<DuzenliEtiket>(mevcut?.etiket ?? 'kira')
  const [tur, setTur] = useState<IslemTuru>(mevcut?.tur ?? 'gider')
  const [tutar, setTutar] = useState(mevcut ? tlYaz(mevcut.tutar) : '')
  const [yaklasik, setYaklasik] = useState(mevcut?.yaklasik ?? false)
  const [hesapId, setHesapId] = useState<number | undefined>(mevcut?.hesapId ?? acik.find((h) => h.tur === 'banka')?.id)
  const [hedefId, setHedefId] = useState<number | undefined>(mevcut?.hedefHesapId)
  const [kategoriId, setKategoriId] = useState<number | undefined>(mevcut?.kategoriId ?? kategoriler.find((k) => k.ad === 'Kira')?.id)
  const [gun, setGun] = useState(() => String(mevcut?.gun ?? new Date().getDate()))
  const [baslangic, setBaslangic] = useState(mevcut?.baslangic ?? bugun)
  const [bitis, setBitis] = useState(mevcut?.bitis ?? '')
  const [taksitSayisi, setTaksitSayisi] = useState(mevcut?.taksitSayisi?.toString() ?? '')
  const [odenen, setOdenen] = useState(td ? String(td.sira - 1) : '0')
  const [not, setNot] = useState(mevcut?.not ?? '')
  const [hata, setHata] = useState('')

  if (!yeni && !mevcut) return <div><SayfaBasi baslik="Tanım bulunamadı" geriVar /></div>

  const taksitli = etiket === 'taksit'
  const gunNo = Number(gun)
  const gunGecerli = Number.isInteger(gunNo) && gunNo >= 1 && gunNo <= 31
  // Taksitte sıradaki vade: bugünden (ya da düzenlenen tanımın sıradaki vadesinden) sonraki ilk gün.
  const siradaki = gunGecerli ? ilkVade({ baslangic: bugun, gun: gunNo }) : bugun
  const toplamTaksit = Number(taksitSayisi)
  const odenenNo = Number(odenen) || 0
  const taslakBaslangic = taksitli && gunGecerli ? taksitBaslangici(siradaki, gunNo, odenenNo) : baslangic
  const sonTaksit = taksitli && gunGecerli && toplamTaksit > 0
    ? sonVade({ baslangic: taslakBaslangic, gun: gunNo, taksitSayisi: toplamTaksit }) : undefined

  function etiketDegistir(e: DuzenliEtiket) {
    setEtiket(e)
    const v = ETIKET_VARSAYILAN[e]
    setTur(v.tur)
    setKategoriId(v.kategori ? kategoriler.find((k) => k.ad === v.kategori && k.tur === (v.tur === 'gelir' ? 'gelir' : 'gider'))?.id : undefined)
    if (e === 'fatura') setYaklasik(true)
  }

  function turDegistir(t: IslemTuru) {
    setTur(t)
    if (t === 'transfer') setKategoriId(undefined)
    else if (kategoriler.find((k) => k.id === kategoriId)?.tur !== t) setKategoriId(undefined)
  }

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    if (!ad.trim()) return setHata('Ödemeye bir ad ver. Örnek: Kira')
    const kurus = tlCoz(tutar)
    if (!kurus || kurus <= 0) return setHata('Tutarı gir. Değişken faturada son tutarı yaz.')
    if (hesapId == null) return setHata('Ödemenin çıktığı hesabı seç.')
    if (tur === 'transfer' && (hedefId == null || hedefId === hesapId)) return setHata('Paranın gittiği hesabı seç. İki hesap farklı olmalı.')
    if (!gunGecerli) return setHata('Ayın gününü 1 ile 31 arasında yaz.')
    if (taksitli && !(toplamTaksit >= 1 && toplamTaksit <= 120)) return setHata('Toplam taksit sayısını yaz.')
    if (taksitli && !(odenenNo >= 0 && odenenNo <= toplamTaksit)) return setHata('Ödenen taksit toplamdan fazla olamaz.')
    if (!taksitli && !/^\d{4}-\d\d-\d\d$/.test(baslangic)) return setHata('Başlangıç tarihini seç.')
    if (!taksitli && bitis && bitis < baslangic) return setHata('Bitiş, başlangıçtan önce olamaz.')
    const kayit: Duzenli = {
      ad: ad.trim(), etiket, tur, tutar: kurus,
      yaklasik: yaklasik || undefined,
      hesapId,
      hedefHesapId: tur === 'transfer' ? hedefId : undefined,
      kategoriId: tur === 'transfer' ? undefined : kategoriId,
      siklik: 'aylik',
      gun: gunNo,
      baslangic: taslakBaslangic,
      bitis: !taksitli && bitis ? bitis : undefined,
      taksitSayisi: taksitli ? toplamTaksit : undefined,
      durum: mevcut?.durum ?? 'etkin',
      not: not.trim() || undefined,
      olusturma: mevcut?.olusturma ?? Date.now(),
    }
    if (mevcut) await db.duzenliler.put({ ...kayit, id: mevcut.id })
    else await db.duzenliler.add(kayit)
    geri()
    bildir(`${kayit.ad} kaydedildi`)
  }

  async function durumDegistir() {
    if (!mevcut) return
    const durum = mevcut.durum === 'etkin' ? 'durdu' : 'etkin'
    await db.duzenliler.update(mevcut.id!, { durum })
    geri()
    bildir(durum === 'durdu' ? `${mevcut.ad} durduruldu` : `${mevcut.ad} yeniden etkin`, () => void db.duzenliler.update(mevcut.id!, { durum: mevcut.durum }))
  }

  async function sil() {
    if (!mevcut) return
    await db.duzenliler.delete(mevcut.id!)
    geri()
    bildir(`${mevcut.ad} silindi`, () => void db.duzenliler.add(mevcut))
  }

  const katListesi = kategoriler.filter((k) => k.tur === (tur === 'gelir' ? 'gelir' : 'gider'))
  const kaynak = acik.filter((h) => (tur === 'gelir' ? h.tur !== 'kredi' && h.tur !== 'borc' : h.tur !== 'borc'))
  const hedef = acik.filter((h) => h.id !== hesapId)

  return (
    <form className="form-sayfa" onSubmit={kaydet} noValidate>
      <SayfaBasi baslik={yeni ? 'Yeni düzenli ödeme' : mevcut!.ad} geriVar />
      <div className="bolum alanlar">
        <div className="alan">
          <label htmlFor="d-etiket">Ne ödemesi</label>
          <select id="d-etiket" value={etiket} onChange={(e) => etiketDegistir(e.target.value as DuzenliEtiket)}>
            {Object.entries(ETIKET_ADI).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
          </select>
        </div>
        <div className="alan">
          <label htmlFor="d-ad">Ad</label>
          <input id="d-ad" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Örnek: Kira, Elektrik, Telefon taksidi" autoComplete="off" />
        </div>
      </div>

      <fieldset className="bolum">
        <legend className="gizli">İşlem türü</legend>
        <div className="sekmeli" role="radiogroup">
          {(Object.keys(TUR_ADI) as IslemTuru[]).map((t) => (
            <label key={t} className={tur === t ? 'secili' : ''}>
              <input type="radio" name="d-tur" checked={tur === t} onChange={() => turDegistir(t)} />
              {TUR_ADI[t]}
            </label>
          ))}
        </div>
        {tur === 'transfer' && <p className="not">Kart borcu ve taksitli borç ödemesi transferdir; gider sayılmaz.</p>}
      </fieldset>

      <div className="bolum alanlar">
        <div className="alan">
          <label htmlFor="d-tutar">{taksitli ? 'Aylık taksit (TL)' : 'Tutar (TL)'}</label>
          <input id="d-tutar" className="rakam buyuk-girdi" inputMode="decimal" autoComplete="off" placeholder="0,00" value={tutar} onChange={(e) => setTutar(e.target.value)} />
          <label className="kutu">
            <input type="checkbox" checked={yaklasik} onChange={(e) => setYaklasik(e.target.checked)} />
            Tutar her ay değişir (fatura): yaklaşık
          </label>
        </div>
        <div className="iki-sutun">
          <div className="alan">
            <label htmlFor="d-hesap">{tur === 'gelir' ? 'Giren hesap' : 'Çıkan hesap'}</label>
            <select id="d-hesap" value={hesapId ?? ''} onChange={(e) => setHesapId(Number(e.target.value))}>
              {kaynak.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
            </select>
          </div>
          {tur === 'transfer' ? (
            <div className="alan">
              <label htmlFor="d-hedef">Giden hesap</label>
              <select id="d-hedef" value={hedefId ?? ''} onChange={(e) => setHedefId(Number(e.target.value))}>
                <option value="" disabled>Seç</option>
                {hedef.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
              </select>
            </div>
          ) : (
            <div className="alan">
              <label htmlFor="d-kategori">Kategori</label>
              <select id="d-kategori" value={kategoriId ?? ''} onChange={(e) => setKategoriId(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="">Seçilmedi</option>
                {katListesi.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="iki-sutun">
          <div className="alan">
            <label htmlFor="d-gun">Ayın günü</label>
            <input id="d-gun" type="number" inputMode="numeric" min={1} max={31} value={gun} onChange={(e) => setGun(e.target.value)} />
          </div>
          {taksitli ? (
            <div className="alan">
              <label htmlFor="d-toplam">Toplam taksit</label>
              <input id="d-toplam" type="number" inputMode="numeric" min={1} max={120} value={taksitSayisi} onChange={(e) => setTaksitSayisi(e.target.value)} />
            </div>
          ) : (
            <div className="alan">
              <label htmlFor="d-bas">Başlangıç</label>
              <input id="d-bas" type="date" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} />
            </div>
          )}
        </div>
        {gunNo >= 29 && gunNo <= 31 && <p className="not ust-sifir">Kısa aylarda ayın son günü sayılır.</p>}
        {taksitli ? (
          <div className="alan">
            <label htmlFor="d-odenen">Şimdiye kadar ödenen taksit</label>
            <input id="d-odenen" type="number" inputMode="numeric" min={0} value={odenen} onChange={(e) => setOdenen(e.target.value)} />
            <p className="not">
              {sonTaksit
                ? <>Sıradaki: <b className="rakam">{odenenNo + 1}. taksit, {uzun(siradaki)}</b>. Son taksit: <b className="rakam">{uzun(sonTaksit)}</b>.</>
                : 'Toplam taksit ve ödenen taksiti yaz; son taksit tarihi hesaplanır.'}
            </p>
          </div>
        ) : (
          <div className="alan">
            <label htmlFor="d-bitis">Bitiş (isteğe bağlı)</label>
            <input id="d-bitis" type="date" value={bitis} min={baslangic} onChange={(e) => setBitis(e.target.value)} />
            <p className="not">Boş bırakılırsa süresiz devam eder. Abonelik iptalinde Durdur'u kullan.</p>
          </div>
        )}
        <div className="alan">
          <label htmlFor="d-not">Not (isteğe bağlı)</label>
          <input id="d-not" value={not} onChange={(e) => setNot(e.target.value)} placeholder="Örnek: Parasını nakit iste" autoComplete="off" maxLength={80} aria-describedby="d-not-bilgi" />
          <p id="d-not-bilgi" className="not">Ödeme satırında ve bildirimde görünür. Karttan çekiliyorsa kartın son ödemesinde de yazar.</p>
        </div>
      </div>

      <div className="form-alt">
        {hata && <p className="hata" role="alert">{hata}</p>}
        <div className="form-dugmeler">
          {mevcut && <button type="button" className="dugme ikincil" onClick={sil}>Sil</button>}
          {mevcut && <button type="button" className="dugme ikincil" onClick={durumDegistir}>{mevcut.durum === 'etkin' ? 'Durdur' : 'Sürdür'}</button>}
          <button type="submit" className="dugme">Kaydet</button>
        </div>
      </div>
    </form>
  )
}
