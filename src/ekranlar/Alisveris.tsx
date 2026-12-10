import { Check, Pencil, Plus, Search } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import {
  aramaTerimi, eslestir, fiyatIsle, isaretle, kalanGun, kalemTutari, listeOzeti, SIKLIKLAR, yemekKarti, yemekYuklemesi, yeniId,
  type Kalem, type Siklik, type SiteUrunu,
} from '../lib/alisveris'
import { tlCoz, tlYaz } from '../lib/para'
import { isoTarih } from '../lib/tarih'
import { listeDegistir as degistir, type Veri } from '../veri'
import { canliFiyatAcik, siteAra } from '../yunusFiyat'
import type { Bildir } from './Ekle'

const miktarYaz = (m: number) => m.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const saatYaz = (ms: number) => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const SITE_YOK = 'Siteye ulaşılamadı. İnterneti kontrol edip yeniden dene.'

export function Alisveris({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { alisveris: liste, hesaplar, duzenliler } = veri
  const [bugun] = useState(() => isoTarih(new Date()))
  const [acik, setAcik] = useState<string | null>(null)
  const [yenileme, setYenileme] = useState<{ i: number; n: number } | null>(null)
  const durdur = useRef(false)
  const canli = canliFiyatAcik()

  const ozet = listeOzeti(liste, bugun)
  const alinanSayi = ozet.sirada.filter((k) => k.sonAlim === bugun).length
  const yemek = yemekKarti(hesaplar)
  const yukleme = yemekYuklemesi(hesaplar, duzenliler)
  const sonFiyat = Math.max(0, ...liste.map((k) => k.fiyatZamani ?? 0))
  const urunlu = liste.filter((k) => k.urun).length

  const kalemDegistir = (id: string, f: (k: Kalem) => Kalem) => degistir((l) => l.map((k) => (k.id === id ? f(k) : k)))

  async function kaydet(k: Kalem) {
    const yeni = !liste.some((x) => x.id === k.id)
    await degistir((l) => (yeni ? [...l, k] : l.map((x) => (x.id === k.id ? k : x))))
    setAcik(null)
    if (yeni) bildir(`${k.ad} eklendi`)
  }

  async function sil(k: Kalem) {
    const sira = liste.findIndex((x) => x.id === k.id)
    await degistir((l) => l.filter((x) => x.id !== k.id))
    setAcik(null)
    bildir(`${k.ad} silindi`, () => void degistir((l) => [...l.slice(0, sira), k, ...l.slice(sira)]))
  }

  async function fiyatlariGuncelle() {
    const hedef = liste.filter((k) => k.urun)
    if (!hedef.length) return bildir('Önce bir kaleme siteden ürün seç.')
    durdur.current = false
    setYenileme({ i: 0, n: hedef.length })
    const bulunan = new Map<string, SiteUrunu | undefined>()
    let hata = 0
    for (const [i, k] of hedef.entries()) {
      if (durdur.current) break
      try {
        bulunan.set(k.id, eslestir(await siteAra(aramaTerimi(k.urun!) || k.urun!), k))
      } catch {
        hata++
      }
      setYenileme({ i: i + 1, n: hedef.length })
    }
    const zaman = Date.now()
    let degisen = 0, yok = 0, fark = 0
    for (const k of hedef) {
      if (!bulunan.has(k.id)) continue
      const u = bulunan.get(k.id)
      if (!u) yok++
      else if (k.fiyat != null && u.fiyat !== k.fiyat) {
        degisen++
        fark += Math.round(u.fiyat * k.miktar) - kalemTutari(k)
      }
    }
    await degistir((l) => l.map((k) => (bulunan.has(k.id) ? fiyatIsle(k, bulunan.get(k.id), zaman) : k)))
    setYenileme(null)
    const okunan = bulunan.size - yok
    if (!bulunan.size) return bildir(durdur.current ? 'Güncelleme durduruldu' : SITE_YOK)
    bildir([
      `${okunan} fiyat okundu`,
      degisen ? `${degisen} değişti (${tlYaz(fark, true)} TL)` : 'değişen yok',
      yok ? `${yok} sitede yok` : '',
      hata ? `${hata} okunamadı` : '',
    ].filter(Boolean).join(', '))
  }

  const satir = (k: Kalem, sirada: boolean) => {
    const alindi = k.sonAlim === bugun
    const kalan = kalanGun(k, bugun)
    const fark = k.oncekiFiyat != null && k.fiyat != null ? Math.round((k.fiyat - k.oncekiFiyat) * k.miktar) : 0
    return (
      <li key={k.id} className={`alis-satir${alindi ? ' alindi' : ''}`}>
        <div className="alis-ana">
          <label className="alis-sec">
            <input type="checkbox" checked={alindi} aria-label={`${k.ad} alındı`}
              onChange={() => void kalemDegistir(k.id, (x) => isaretle(x, bugun))} />
            <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
            <span className="alis-metin">
              <span className="alis-ad">{k.ad}</span>
              <span className="alis-meta">
                {!sirada && <>{kalan} gün sonra · </>}
                {k.urun ?? 'Ürün seçilmedi'}
                {k.bulunamadi && <span className="kirmizi"> · sitede yok</span>}
              </span>
            </span>
            <span className="alis-tutar">
              {k.fiyat != null
                ? <span className="rakam">{tlYaz(kalemTutari(k))}</span>
                : <span className="soluk">fiyat yok</span>}
              <small className="rakam">
                {fark !== 0 && <b className={fark > 0 ? 'kirmizi' : 'yesil'}>{tlYaz(fark, true)} </b>}
                {miktarYaz(k.miktar)}{k.fiyat != null && <> × {tlYaz(k.fiyat)}</>}
              </small>
            </span>
          </label>
          <button type="button" className="alis-duzenle" aria-label={`${k.ad}: düzenle`} aria-expanded={acik === k.id}
            onClick={() => setAcik(acik === k.id ? null : k.id)}>
            <Pencil size={18} aria-hidden="true" />
          </button>
        </div>
        {acik === k.id && <KalemFormu kalem={k} canli={canli} kaydet={kaydet} sil={() => void sil(k)} kapat={() => setAcik(null)} />}
      </li>
    )
  }

  return (
    <div className="alisveris">
      <SayfaBasi baslik="Alışveriş" geriVar />

      {liste.length === 0 ? (
        <section className="bolum ilk-adim">
          <h2>Listeni kur</h2>
          <p>
            Market, et, süt, meyve gibi düzenli aldıklarını ekle; her biri için ne sıklıkla aldığını seç. Sırası gelen
            kalemler "Bu alışverişte" listesine düşer; markette dokunarak işaretlersin.
            {canli ? ' Fiyat Yunus Online sitesinden okunur.' : ' Canlı fiyat yalnız telefondaki uygulamada; burada fiyatı elle gir.'}
          </p>
        </section>
      ) : (
        <>
          <section className="bolum" aria-labelledby="sirada-baslik">
            <h2 id="sirada-baslik">Bu alışverişte <span className="soluk">{alinanSayi}/{ozet.sirada.length} alındı</span></h2>
            {ozet.sirada.length > 0
              ? <ul className="alis-liste">{ozet.sirada.map((k) => satir(k, true))}</ul>
              : <p className="soluk">Sırası gelen kalem yok.</p>}
            <dl className="donem kucuk">
              <div><dt>Sepet</dt><dd className="rakam">≈ {tlYaz(ozet.alisveris)}</dd></div>
              <div className="toplam"><dt>Alınan</dt><dd className="rakam">{tlYaz(ozet.alinan)}</dd></div>
            </dl>
          </section>

          {ozet.sonra.length > 0 && (
            <section className="bolum" aria-labelledby="sonra-baslik">
              <h2 id="sonra-baslik">Sonra</h2>
              <ul className="alis-liste">{ozet.sonra.map((k) => satir(k, false))}</ul>
            </section>
          )}

          <section className="bolum" aria-labelledby="ay-baslik">
            <h2 id="ay-baslik">Aylık</h2>
            <dl className="donem kucuk">
              <div><dt>Ortalama</dt><dd className="rakam">{tlYaz(ozet.aylik)}</dd></div>
              {yukleme > 0 && <div><dt>{yemek!.ad} yüklemesi</dt><dd className="rakam">{tlYaz(yukleme)}</dd></div>}
              {yukleme > 0 && (
                <div className="toplam"><dt>Kalan</dt>
                  <dd className={`rakam${yukleme < ozet.aylik ? ' kirmizi' : ''}`}>{tlYaz(yukleme - ozet.aylik)}</dd>
                </div>
              )}
            </dl>
            {ozet.fiyatsiz > 0 && <p className="not">{ozet.fiyatsiz} kalemin fiyatı yok; toplama girmedi.</p>}
          </section>
        </>
      )}

      {liste.length > 0 && <section className="bolum" aria-labelledby="fiyat-baslik">
        <h2 id="fiyat-baslik">Fiyatlar</h2>
        <p className="not" aria-live="polite">
          {yenileme
            ? `Yunus Online okunuyor: ${yenileme.i}/${yenileme.n}`
            : sonFiyat ? `Yunus Online, ${saatYaz(sonFiyat)}. Mağaza fiyatı farklı olabilir.` : 'Henüz siteden fiyat okunmadı.'}
        </p>
        {canli ? (
          <div className="form-dugmeler alis-yenile">
            {yenileme
              ? <button type="button" className="dugme ikincil" onClick={() => { durdur.current = true }}>Durdur</button>
              : <button type="button" className="dugme ikincil" disabled={!urunlu} onClick={() => void fiyatlariGuncelle()}>Fiyatları güncelle</button>}
          </div>
        ) : (
          <p className="not">Canlı fiyat yalnız telefondaki uygulamada. Burada fiyatı elle gir.</p>
        )}
      </section>}

      <section className="bolum" aria-labelledby="ekle-baslik">
        <h2 id="ekle-baslik" className="gizli">Kalem ekle</h2>
        {acik === 'yeni'
          ? <KalemFormu canli={canli} kaydet={kaydet} kapat={() => setAcik(null)} />
          : <button type="button" className="dugme tam ikincil ikonlu" onClick={() => setAcik('yeni')}><Plus size={18} aria-hidden="true" /> Kalem ekle</button>}
      </section>
    </div>
  )
}

function KalemFormu({ kalem, canli, kaydet, sil, kapat }: {
  kalem?: Kalem
  canli: boolean
  kaydet: (k: Kalem) => Promise<void>
  sil?: () => void
  kapat: () => void
}) {
  const on = kalem?.id ?? 'yeni'
  const [ad, setAd] = useState(kalem?.ad ?? '')
  const [miktar, setMiktar] = useState(kalem ? miktarYaz(kalem.miktar) : '1')
  const [siklik, setSiklik] = useState<Siklik>(kalem?.siklik ?? 7)
  const [fiyat, setFiyat] = useState(kalem?.fiyat != null ? tlYaz(kalem.fiyat) : '')
  const [urun, setUrun] = useState({ urun: kalem?.urun, yol: kalem?.yol, fiyatZamani: kalem?.fiyatZamani })
  const [terim, setTerim] = useState(kalem?.urun ? aramaTerimi(kalem.urun) : '')
  const [sonuc, setSonuc] = useState<SiteUrunu[] | null>(null)
  const [araniyor, setAraniyor] = useState(false)
  const [hata, setHata] = useState('')

  async function ara() {
    const t = (terim || ad).trim()
    if (!t) return setHata('Aranacak ürünü yaz. Örnek: tavuk bonfile')
    setHata('')
    setAraniyor(true)
    try {
      setSonuc(await siteAra(t))
    } catch {
      setHata(SITE_YOK)
    } finally {
      setAraniyor(false)
    }
  }

  function sec(u: SiteUrunu) {
    setUrun({ urun: u.ad, yol: u.yol, fiyatZamani: Date.now() })
    setFiyat(tlYaz(u.fiyat))
    setSonuc(null)
  }

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const m = Number(miktar.includes(',') ? miktar.replace(/\./g, '').replace(',', '.') : miktar.trim())
    const f = fiyat.trim() ? tlCoz(fiyat) : undefined
    if (!ad.trim()) return setHata('Kalemin adını yaz. Örnek: Tavuk bonfile')
    if (!(m > 0 && m <= 1000)) return setHata('Miktarı yaz. Örnek: 1 ya da 1,5')
    if (f === null || (f != null && f <= 0)) return setHata('Fiyatı TL olarak yaz. Örnek: 59,95')
    const urunDegisti = urun.yol !== kalem?.yol
    await kaydet({
      ...(kalem ?? { id: yeniId() }),
      ad: ad.trim().slice(0, 60), miktar: m, siklik, fiyat: f ?? undefined,
      urun: urun.urun, yol: urun.yol, fiyatZamani: urun.fiyatZamani,
      oncekiFiyat: urunDegisti || f !== kalem?.fiyat ? undefined : kalem?.oncekiFiyat,
      bulunamadi: urunDegisti ? undefined : kalem?.bulunamadi,
    })
  }

  return (
    <form className="alis-form" onSubmit={(e) => void gonder(e)} noValidate>
      <div className="alan">
        <label htmlFor={`ad-${on}`}>Ad</label>
        <input id={`ad-${on}`} value={ad} onChange={(e) => setAd(e.target.value)} placeholder="örnek: Tavuk bonfile" autoComplete="off" />
      </div>
      <div className="iki-sutun">
        <div className="alan">
          <label htmlFor={`miktar-${on}`}>Miktar</label>
          <input id={`miktar-${on}`} className="rakam" inputMode="decimal" value={miktar} onChange={(e) => setMiktar(e.target.value)}
            aria-describedby={`miktar-not-${on}`} />
          <p id={`miktar-not-${on}`} className="not">Paket ya da kg: 3, 1,5</p>
        </div>
        <div className="alan">
          <label htmlFor={`fiyat-${on}`}>Birim fiyat (TL)</label>
          <input id={`fiyat-${on}`} className="rakam" inputMode="decimal" value={fiyat} placeholder="örnek 59,95"
            onChange={(e) => { setFiyat(e.target.value); setUrun((u) => ({ ...u, fiyatZamani: undefined })) }} />
        </div>
      </div>
      <fieldset className="alis-siklik">
        <legend className="alan-baslik">Ne sıklıkla</legend>
        <div className="sekmeli" role="radiogroup">
          {SIKLIKLAR.map((s) => (
            <label key={s.gun} className={siklik === s.gun ? 'secili' : ''}>
              <input type="radio" name={`siklik-${on}`} checked={siklik === s.gun} onChange={() => setSiklik(s.gun)} />
              {s.ad}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="alan">
        <span className="alan-baslik">Sitedeki ürün</span>
        <p className="alis-urun">{urun.urun ?? <span className="soluk">Seçilmedi</span>}</p>
        {canli && (
          <div className="alis-ara">
            <label htmlFor={`ara-${on}`} className="gizli">Yunus Online'da ara</label>
            <input id={`ara-${on}`} type="search" value={terim} onChange={(e) => setTerim(e.target.value)}
              placeholder={ad.trim() || 'örnek: tavuk bonfile'} enterKeyHint="search"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void ara() } }} />
            <button type="button" className="dugme ikincil ikonlu" onClick={() => void ara()} disabled={araniyor}>
              <Search size={18} aria-hidden="true" /> {araniyor ? 'Aranıyor' : 'Ara'}
            </button>
          </div>
        )}
        {sonuc && (
          sonuc.length ? (
            <ul className="alis-sonuc" aria-label="Arama sonuçları">
              {sonuc.map((u) => (
                <li key={u.yol}>
                  <button type="button" onClick={() => sec(u)} aria-pressed={u.yol === urun.yol}>
                    <span>{u.ad}</span><span className="rakam">{tlYaz(u.fiyat)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="not">Sonuç yok. Daha kısa yaz: "pilic fume" gibi, sayı ve gramaj olmadan.</p>
        )}
      </div>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <div className="form-dugmeler">
        {sil
          ? <button type="button" className="dugme ikincil" onClick={sil}>Sil</button>
          : <button type="button" className="dugme ikincil" onClick={kapat}>Vazgeç</button>}
        <button type="submit" className="dugme">Kaydet</button>
      </div>
    </form>
  )
}
