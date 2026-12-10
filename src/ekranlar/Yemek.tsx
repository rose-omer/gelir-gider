import { Check, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { yerelMi } from '../hatirlatma'
import { kalemTutari, siradaMi, yemekYuklemesi } from '../lib/alisveris'
import { tlSade, tlYaz } from '../lib/para'
import { AYLAR, gunEkle, GUNLER, HAFTA, haftaSirasi, isoCoz, isoTarih, uzunTarih } from '../lib/tarih'
import {
  aksamNotlari, alinacakMetni, aylikTutar, gunMenusu, haftaAdi, haftaBasi, haftaListesi, kalanYenirMi, kalemId, listeyeYaz,
  MENU_BASI, miktarMetni, ogleTarifi, ogunAdi, ogunDegistir, porsiyon, porsiyonTutari, tarif, tarifMi, type YemekPlani,
} from '../lib/yemek'
import { FIYAT_GUNU, MALZEMELER, OGLELER, TARIF_TURLERI, TARIFLER, type Aksam, type GunMenusu, type MalzemeId, type Ogle, type Tarif, type TarifId } from '../lib/yemekVeri'
import { Gok, Halkalar } from '../sahne'
import { git, listeDegistir, yemekDegistir, type Veri } from '../veri'
import type { Bildir } from './Ekle'

/** Kaç hafta ileriye bakılır. */
const ILERI = 3
/** Kuruş: dışarıda bir öğün, tahmin. */
const DISARI_OGUN = 320_00

const TARIF_IDLERI = Object.keys(TARIFLER) as TarifId[]
const MALZEME_IDLERI = Object.keys(MALZEMELER) as MalzemeId[]
const OGLE_SECENEKLERI: Ogle[] = ['kalan', ...(Object.keys(OGLELER) as (keyof typeof OGLELER)[]), 'disari', 'yok']
const TARIF_GRUPLARI = TARIF_TURLERI.map((g) => ({ ...g, idler: TARIF_IDLERI.filter((id) => tarif(id).tur === g.tur) }))

const aralik = (bas: string) => {
  const [a, b] = [isoCoz(bas), isoCoz(gunEkle(bas, 6))]
  return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ` ${AYLAR[a.getMonth()]}`} – ${b.getDate()} ${AYLAR[b.getMonth()]}`
}

export function Yemek({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { yemekPlani: plan, alisveris, hesaplar, duzenliler } = veri
  const [bugun] = useState(() => isoTarih(new Date()))
  const ilkGun = bugun < MENU_BASI ? MENU_BASI : bugun
  const [gun, setGun] = useState(ilkGun)

  const ilkHafta = haftaBasi(ilkGun)
  const bas = haftaBasi(gun)
  const gunler = Array.from({ length: 7 }, (_, n) => gunEkle(bas, n))
  const tarih = isoCoz(gun)
  const { ogle, aksam } = gunMenusu(gun, plan)
  const kat = porsiyon(gun, plan)
  const notlar = aksamNotlari(gun, plan)
  const yemek = tarifMi(aksam) ? tarif(aksam) : undefined
  const ogleYemegi = ogleTarifi(ogle)

  // Bu haftada kalınırsa bugün, başka haftada cumartesi seçilir.
  const haftaGit = (yon: 1 | -1) => {
    const hedef = gunEkle(bas, 7 * yon)
    setGun(hedef === ilkHafta ? ilkGun : hedef)
  }

  // Değer olay anında okunur: kayıt sürerken React kutuyu eski değere döndürür.
  const ogunSec = (yeni: Partial<GunMenusu>) => void yemekDegistir((p) => ogunDegistir(p, gun, yeni))

  function tarifKoy(id: TarifId) {
    const onceki = aksam
    ogunSec({ aksam: id })
    bildir(`${uzunTarih(tarih)}: ${tarif(id).ad}`, () => ogunSec({ aksam: onceki }))
  }

  return (
    <div className="yemek">
      <Gok baslik="Yemek" geriVar sinif="yemek-gok">
        <div className="takvim yemek-takvim">
          <div className="takvim-bas">
            <button type="button" className="ikon-dugme" onClick={() => haftaGit(-1)} disabled={bas <= ilkHafta} aria-label="Önceki hafta"><ChevronLeft size={22} aria-hidden="true" /></button>
            <h2 aria-live="polite">{aralik(bas)}</h2>
            <button type="button" className="ikon-dugme" onClick={() => haftaGit(1)} disabled={bas >= gunEkle(ilkHafta, 7 * ILERI)} aria-label="Sonraki hafta"><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <Halkalar />
          <div className="takvim-govde">
            <div key={gun} className="ay-sayfa yemek-yuz">
              <p className="yemek-gun">
                <b>{tarih.getDate()}</b>
                <span>{gun === bugun ? 'Bugün' : GUNLER[tarih.getDay()]}</span>
              </p>
              <p className="yemek-ad">
                <span>Akşam</span>
                <b>{ogunAdi(aksam)}</b>
                {yemek && <span>{yemek.sure} dakika{kat === 2 ? ', iki porsiyon' : ''}</span>}
              </p>
            </div>
          </div>
        </div>
      </Gok>

      <div className="yuzey">
        <div className="gun-cipler" role="group" aria-label={`Haftanın günleri, ${haftaAdi(gun)} menüsü`}>
          <div>
            <i className="cip-isaret" aria-hidden="true" style={{ width: `${100 / 7}%`, transform: `translateX(${gunler.indexOf(gun) * 100}%)` }} />
            {gunler.map((g) => {
              const d = isoCoz(g)
              return (
                <button key={g} type="button" className="gun-cip uc" aria-pressed={g === gun} onClick={() => setGun(g)}
                  aria-label={`${uzunTarih(d)}: ${ogunAdi(gunMenusu(g, plan).aksam)}`}>
                  <b>{d.getDate()}</b><small>{HAFTA[haftaSirasi(d)]}</small>
                </button>
              )
            })}
          </div>
        </div>

        {notlar.length > 0 && (
          <section className="yemek-notlar" aria-label="Akşam hazırlığı">
            <ul>{notlar.map((n) => <li key={n}>{n}</li>)}</ul>
          </section>
        )}

        <section key={`o${gun}`} className="bolum" aria-labelledby="ogle-baslik">
          <h2 id="ogle-baslik">Öğle</h2>
          <div className="alan">
            <label htmlFor="ogle-sec">Ne yiyeceksin</label>
            <select id="ogle-sec" value={ogle} onChange={(e) => ogunSec({ ogle: e.target.value as Ogle })}>
              {OGLE_SECENEKLERI.map((o) => (
                <option key={o} value={o} disabled={o === 'kalan' && !kalanYenirMi(gun, plan)}>{ogunAdi(o)}</option>
              ))}
            </select>
          </div>
          {ogle === 'kalan' && <p className="not">Dün akşamın {ogunAdi(gunMenusu(gunEkle(gun, -1), plan).aksam).toLocaleLowerCase('tr')} yemeği. Soğuk yenir; işte buzdolabına koy.</p>}
          {ogleYemegi && <TarifIcerigi tarif={ogleYemegi} kat={1} />}
        </section>

        <section key={`a${gun}`} className="bolum" aria-labelledby="aksam-baslik">
          <h2 id="aksam-baslik">Akşam</h2>
          <div className="alan">
            <label htmlFor="aksam-sec">Ne pişecek</label>
            <select id="aksam-sec" value={aksam} onChange={(e) => ogunSec({ aksam: e.target.value as Aksam })}>
              {TARIF_GRUPLARI.map((g) => (
                <optgroup key={g.tur} label={g.ad}>
                  {g.idler.map((id) => <option key={id} value={id}>{tarif(id).ad} ({tarif(id).sure} dk)</option>)}
                </optgroup>
              ))}
              <option value="disari">{ogunAdi('disari')}</option>
              <option value="yok">{ogunAdi('yok')}</option>
            </select>
          </div>
          {yemek && <TarifIcerigi tarif={yemek} kat={kat} />}
        </section>

        <section className="bolum" aria-labelledby="tarifler-baslik">
          <h2 id="tarifler-baslik">Bütün tarifler <span className="soluk">{TARIF_IDLERI.length}</span></h2>
          {TARIF_GRUPLARI.map((g) => (
            <details key={g.tur} className="kapali-grup">
              <summary>{g.ad} ({g.idler.length})</summary>
              <ul className="tarif-liste">
                {g.idler.map((id) => {
                  const t = tarif(id)
                  return (
                    <li key={id}>
                      <details>
                        <summary>
                          <b>{t.ad}</b>
                          <span className="soluk">{t.sure} dk, ≈ {tlSade(Math.round(porsiyonTutari(t) / 100) * 100)} TL{t.soguk ? ', ertesi öğle de yenir' : ''}</span>
                        </summary>
                        <TarifIcerigi tarif={t} kat={1} />
                        <button type="button" className="dugme ikincil tam" disabled={aksam === id} onClick={() => tarifKoy(id)}>
                          {aksam === id ? 'Seçili' : `${tarih.getDate()} ${AYLAR[tarih.getMonth()]} akşamına koy`}
                        </button>
                      </details>
                    </li>
                  )
                })}
              </ul>
            </details>
          ))}
          <p className="not">Tutar bir porsiyonun malzemesi; {isoCoz(FIYAT_GUNU).getDate()} {AYLAR[isoCoz(FIYAT_GUNU).getMonth()]} Yunus fiyatı.</p>
        </section>

        <HaftaAlisverisi bas={bas} alimGunu={bugun > bas ? bugun : bas} plan={plan} alisveris={alisveris} bildir={bildir} />
        <AylikButce bas={bas} plan={plan} alisveris={alisveris} yukleme={yemekYuklemesi(hesaplar, duzenliler)} />

        {yerelMi() && (
          <section className="bolum">
            <label className="alis-sec">
              <input type="checkbox" checked={plan.bildirim} onChange={(e) => { const bildirim = e.target.checked; void yemekDegistir((p) => ({ ...p, bildirim })) }} />
              <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
              <span className="alis-metin">
                <span className="alis-ad">Yemek bildirimi</span>
                <span className="yemek-aciklama">Cumartesi 10:00 alışveriş; 18:00 buzluk ve iki porsiyon notu</span>
              </span>
            </label>
          </section>
        )}
      </div>
    </div>
  )
}

function TarifIcerigi({ tarif: t, kat }: { tarif: Tarif; kat: number }) {
  return (
    <div className="tarif">
      <h3>Malzeme{kat === 2 && ' (iki porsiyon)'}</h3>
      <ul className="tarif-malzeme">
        {(Object.entries(t.malzeme) as [MalzemeId, number][]).map(([id, m]) => (
          <li key={id}><span>{MALZEMELER[id].ad}</span><b className="rakam">{miktarMetni(id, m * kat)}</b></li>
        ))}
        {t.baharat && <li><span>Baharat</span><b>{t.baharat}</b></li>}
      </ul>
      <h3>Yapılışı</h3>
      <ol className="tarif-adim">{t.adimlar.map((a) => <li key={a}>{a}</li>)}</ol>
      {t.baglanti && (
        <a className="hap-bag" href={t.baglanti} target="_blank" rel="noreferrer">
          <span>Benzer tarif: Nefis Yemek Tarifleri</span><ExternalLink size={18} aria-hidden="true" />
        </a>
      )}
    </div>
  )
}

function HaftaAlisverisi({ bas, alimGunu, plan, alisveris, bildir }: {
  bas: string; alimGunu: string; plan: YemekPlani; alisveris: Veri['alisveris']; bildir: Bildir
}) {
  // Evde olanlar da satır olarak görünür; işareti kalkınca listeye döner.
  const hepsi = new Map(listeyeYaz(alisveris, haftaListesi(bas, { ...plan, evde: [] })).map((k) => [k.id, k]))
  const yeniListe = listeyeYaz(alisveris, haftaListesi(bas, plan))
  const satirlar = MALZEME_IDLERI.flatMap((id) => {
    const k = hepsi.get(kalemId(id))
    return k && (plan.evde.includes(id) || siradaMi(k, alimGunu)) ? [{ id, k, evde: plan.evde.includes(id) }] : []
  })
  const alinacaklar = satirlar.filter((s) => !s.evde)
  const toplam = alinacaklar.reduce((t, s) => t + kalemTutari(s.k), 0)
  const guncel = JSON.stringify(yeniListe) === JSON.stringify(alisveris)

  async function yaz() {
    const onceki = alisveris
    await listeDegistir((l) => listeyeYaz(l, haftaListesi(bas, plan)))
    bildir(`${alinacaklar.length} ürün alışveriş listesinde`, () => void listeDegistir(() => onceki))
    git('alisveris')
  }

  return (
    <section className="bolum" aria-labelledby="hafta-alisveris">
      <h2 id="hafta-alisveris">Haftanın alışverişi</h2>
      {alinacaklar.length === 0
        ? <p className="soluk">Bu haftanın ürünleri tamam.</p>
        : (
          <dl className="donem kucuk">
            <div><dt>{alinacaklar.length} ürün, Yunus Market</dt><dd className="rakam">≈ {tlYaz(toplam)}</dd></div>
          </dl>
        )}
      {satirlar.length > 0 && (
        <details className="kapali-grup">
          <summary>Evde olanları işaretle</summary>
          <ul className="alis-liste">
            {satirlar.map(({ id, k, evde }) => (
              <li key={id} className={`alis-satir${evde ? ' alindi' : ''}`}>
                <label className="alis-sec">
                  <input type="checkbox" checked={evde} aria-label={`${k.ad} evde var`}
                    onChange={() => void yemekDegistir((p) => ({ ...p, evde: evde ? p.evde.filter((x) => x !== id) : [...p.evde, id] }))} />
                  <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
                  <span className="alis-metin">
                    <span className="alis-ad">{k.ad}</span>
                    <span className="alis-meta">{alinacakMetni(id, k.miktar)}</span>
                  </span>
                  <span className="alis-tutar"><span className="rakam">{tlYaz(kalemTutari(k))}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <p className="not">İşaretli ürün, sen işareti kaldırana kadar listeye girmez.</p>
        </details>
      )}
      <div className="form-dugmeler yemek-yaz">
        {guncel
          ? <button type="button" className="dugme ikincil" onClick={() => git('alisveris')}>Alışveriş listesini aç</button>
          : <button type="button" className="dugme" onClick={() => void yaz()}>Alışveriş listesine yaz</button>}
      </div>
    </section>
  )
}

function AylikButce({ bas, plan, alisveris, yukleme }: { bas: string; plan: YemekPlani; alisveris: Veri['alisveris']; yukleme: number }) {
  const fiyatlar = new Map(alisveris.map((k) => [k.id, k.fiyat]))
  const { market, disari } = aylikTutar(bas, plan, (id) => fiyatlar.get(id))
  const disariTutar = Math.round(disari * DISARI_OGUN)
  const kalan = yukleme - market - disariTutar
  return (
    <section className="bolum" aria-labelledby="yemek-ay">
      <h2 id="yemek-ay">Aylık ortalama</h2>
      <dl className="donem kucuk">
        <div><dt>Market</dt><dd className="rakam">≈ {tlYaz(market)}</dd></div>
        <div><dt>Dışarıda</dt><dd className="rakam">≈ {tlYaz(disariTutar)}</dd></div>
        {yukleme > 0 && <div><dt>Yemek kartı yüklemesi</dt><dd className="rakam">{tlYaz(yukleme)}</dd></div>}
        {yukleme > 0 && <div className="toplam"><dt>{kalan < 0 ? 'Aşan' : 'Kalan'}</dt><dd className={`rakam${kalan < 0 ? ' kirmizi' : ''}`}>≈ {tlYaz(Math.abs(kalan))}</dd></div>}
      </dl>
      <p className="not">Dışarıda bir öğün {tlSade(DISARI_OGUN)} TL sayıldı (tahmin).</p>
    </section>
  )
}
