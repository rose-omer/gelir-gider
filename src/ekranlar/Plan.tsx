import { ArrowRightLeft, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { azHareket } from '../hareket'
import { odemeNotlari, taksitNo } from '../lib/duzenli'
import { tlSade, tlYaz } from '../lib/para'
import { gunSonu, odemePlani, type Plan as PlanVerisi, type PlanSatiri } from '../lib/plan'
import { AYLAR, gunEkle, gunFarki, haftaSirasi, isoCoz, uzunTarih } from '../lib/tarih'
import { Gok, HaftaBasligi, Halkalar, Sayac } from '../sahne'
import { git, type Veri } from '../veri'

const kisa = (iso: string) => { const d = isoCoz(iso); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}` }
const aralik = (a: string, b: string) => (a === b ? kisa(a) : `${kisa(a)} – ${kisa(b)}`)

/** Ödeme planı: bugünden ikinci maaşa kadar gün gün ödemeler, gelirler ve hesaplarda kalan. */
export function Plan({ veri }: { veri: Veri }) {
  const [bugun] = useState(() => new Date())
  const plan = odemePlani(veri, bugun)
  const { ozet, satirlar, maas1, son } = plan
  const [secili, setSecili] = useState(plan.bugun)
  const ad = (id?: number) => veri.hesaplar.find((h) => h.id === id)?.ad ?? '?'

  const maasSatiri = (s: PlanSatiri) => s.giren && s.tur !== 'transfer' && !s.geciken && s.tarih === maas1
  const geciken = satirlar.filter((s) => s.geciken)
  const once = satirlar.filter((s) => !s.geciken && s.dilim === 'once')
  const maasSatirlari = satirlar.filter(maasSatiri)
  const sonra = satirlar.filter((s) => !s.geciken && s.dilim === 'sonra' && !maasSatiri(s))
  const maasGunu = ozet.maasaKalanGun === 0
  const sadeceMaas = satirlar.filter((s) => s.giris).every(maasSatiri)

  const liste = (dizi: PlanSatiri[]) => (
    <ul className="odeme-listesi plan-listesi">
      {dizi.map((s, n) => <Kalem key={s.anahtar} s={s} onceki={dizi[n - 1]} plan={plan} ad={ad} secili={s.tarih === secili} />)}
    </ul>
  )
  const gecikenBolum = geciken.length > 0 && (
    <section className="bolum" aria-labelledby="geciken-baslik">
      <h2 id="geciken-baslik" className="kirmizi">Geciken <span className="soluk">bugün ödenmeli</span></h2>
      {liste(geciken)}
    </section>
  )
  const maasBolum = (
    <section className="plan-maas" aria-labelledby="maas-baslik">
      <h2 id="maas-baslik"><span>Maaş günü</span><span className="rakam">{uzunTarih(isoCoz(maas1))}</span></h2>
      {maasSatirlari.length > 0 && liste(maasSatirlari)}
      {plan.maas === 'yok' ? (
        <p className="plan-maas-not">
          Maaş tanımı yok; plan maaşı saymıyor.{' '}
          <button type="button" className="kaydet-dugme" onClick={() => git('duzenli/yeni')}>Maaşı ekle</button>
        </p>
      ) : plan.maas === 'tahmin' && maasSatirlari.some((s) => s.tahmin) ? (
        <p className="plan-maas-not">Maaş tanımı yok; son maaş tutarı kullanıldı.</p>
      ) : !maasSatirlari.some((s) => !s.yemek) ? (
        <p className="plan-maas-not">Bu tarihte bekleyen maaş yok; gelen maaş bakiyede sayılı.</p>
      ) : null}
    </section>
  )

  return (
    <div className="plan">
      <PlanTakvimi plan={plan} secili={secili} sec={setSecili} />

      <section className="bolum plan-bas" aria-labelledby="bas-baslik">
        <p className="plan-aralik">
          <b className="rakam">{aralik(plan.bugun, son)}</b>
          <span>{maasGunu ? 'Bugün maaş günü' : `Maaşa ${ozet.maasaKalanGun} gün`} · sonraki maaş {kisa(plan.maas2)}</span>
        </p>
        <h2 id="bas-baslik">Bugün hesaplarda</h2>
        <dl className="plan-hesaplar">
          {plan.hesaplar.map((h) => {
            const b = plan.baslangic.get(h.id!) ?? 0
            return <div key={h.id}><dt>{h.ad}</dt><dd className={`rakam${b < 0 ? ' kirmizi' : ''}`}>{tlYaz(b)}</dd></div>
          })}
        </dl>
      </section>

      {maasGunu && maasBolum}
      {gecikenBolum}
      {!maasGunu && (
        <section className="bolum" aria-labelledby="once-baslik">
          <h2 id="once-baslik">Maaştan önce <span className="soluk">{aralik(plan.bugun, gunEkle(maas1, -1))}</span></h2>
          {once.length > 0 ? liste(once) : <p className="soluk bos-not">Maaşa kadar {geciken.length ? 'başka ' : ''}ödeme yok.</p>}
        </section>
      )}
      {!maasGunu && maasBolum}
      <section className="bolum" aria-labelledby="sonra-baslik">
        <h2 id="sonra-baslik">Bu maaştan <span className="soluk">{aralik(maas1, son)}</span></h2>
        {sonra.length > 0 ? liste(sonra) : <p className="soluk bos-not">Bu aralıkta ödeme yok.</p>}
      </section>

      <section className="bolum" aria-labelledby="ozet-baslik">
        <h2 id="ozet-baslik">Özet <span className="soluk">{kisa(son)} akşamına kadar</span></h2>
        <dl className="donem plan-ozet">
          <div><dt>Bugün hesaplarda</dt><dd className="rakam">{tlYaz(ozet.likit)}</dd></div>
          <div><dt>Maaştan önce ödenecek</dt><dd className="rakam">{tlYaz(-ozet.maastanOnce)}</dd></div>
          <div><dt>{sadeceMaas ? 'Maaş' : 'Maaş ve diğer gelir'}</dt><dd className="rakam yesil">{tlYaz(ozet.gelir, true)}</dd></div>
          <div><dt>Bu maaştan ödenecek</dt><dd className="rakam">{tlYaz(-ozet.maastanSonra)}</dd></div>
          <div className="toplam">
            <dt>Elde kalacak <span className="soluk">{kisa(son)} akşamı</span></dt>
            <dd className={`rakam${ozet.kalan < 0 ? ' kirmizi' : ''}`}>{tlYaz(ozet.kalan)}</dd>
          </div>
          <div>
            <dt>Günlük harcanabilir <span className="soluk">{ozet.gun} gün</span></dt>
            <dd className={`rakam${ozet.gunluk < 0 ? ' kirmizi' : ''}`}>{tlYaz(ozet.gunluk)}</dd>
          </div>
          {ozet.yemekKalan != null && (
            <div><dt>Yemek kartında kalacak</dt><dd className={`rakam${ozet.yemekKalan < 0 ? ' kirmizi' : ''}`}>{tlYaz(ozet.yemekKalan)}</dd></div>
          )}
        </dl>
        <p className="not">
          Plan yalnız nakit akışını gösterir. ≈ işaretli kart tutarı tahmin: kesime kadar yapılan harcama eklenir.
          Hesaplar arası aktarma ve yemek kartı toplamlara girmez. Kartı ödeyen hesap kartın sayfasında seçilir.
        </p>
      </section>
    </div>
  )
}

// Kalemle çizilmiş gibi üç ayrı halka; sırayla kullanılır.
const HALKA = [
  'M30 5C16 1 4 10 5 23S20 42 33 38S47 17 37 8S22 4 14 9',
  'M34 7C22 0 6 7 5 22S17 43 31 40S48 22 40 10S27 2 18 5',
  'M27 4C12 4 3 14 6 27S24 43 36 36S46 12 34 6S18 6 12 12',
]

/** Ay takvimi: ödeme günleri halkalı, güneş seçili günde. "Oynat" güneşi bugünden planın sonuna yürütür. */
function PlanTakvimi({ plan, secili, sec }: { plan: PlanVerisi; secili: string; sec: (iso: string) => void }) {
  const [oynuyor, setOynuyor] = useState(false)
  const gun = useRef(secili)
  const cikislar = plan.satirlar.filter((s) => s.cikis)
  const odemeGunleri = [...new Set(cikislar.map((s) => s.tarih))]
  const gelirGunleri = new Set(plan.satirlar.filter((s) => s.giris).map((s) => s.tarih))
  const duraklar = odemeGunleri.join()

  const gunSec = (iso: string) => { setOynuyor(false); gun.current = iso; sec(iso) }

  useEffect(() => {
    if (!oynuyor) return
    const durak = new Set(duraklar.split(','))
    let bekle = 3
    const t = setInterval(() => {
      if (bekle-- > 0) return
      const yeni = gunEkle(gun.current, 1)
      if (yeni > plan.son) return setOynuyor(false)
      gun.current = yeni
      sec(yeni)
      bekle = durak.has(yeni) ? 4 : 0
    }, 110)
    return () => clearInterval(t)
  }, [oynuyor, duraklar, plan.son, sec])

  function oynat() {
    if (oynuyor) return setOynuyor(false)
    if (azHareket()) return gunSec(plan.son)
    gun.current = plan.bugun
    sec(plan.bugun)
    setOynuyor(true)
  }

  const d = isoCoz(secili)
  const ayBasi = new Date(d.getFullYear(), d.getMonth(), 1)
  const gunSayisi = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const ofset = haftaSirasi(ayBasi)
  const ayIso = secili.slice(0, 7)
  const gunIso = (n: number) => `${ayIso}-${String(n).padStart(2, '0')}`
  const oncekiAy = gunEkle(gunIso(1), -1)
  const sonrakiAy = gunEkle(gunIso(gunSayisi), 1)
  const yer = ofset + d.getDate() - 1
  const buAyOdeme = odemeGunleri.filter((g) => g.startsWith(ayIso))

  const para = gunSonu(plan, secili)
  // Çubuk: plan boyunca görülen en yüksek paraya göre.
  const enCok = Math.max(1, plan.ozet.likit, ...plan.satirlar.map((s) => gunSonu(plan, s.tarih)))
  const gunSatirlari = plan.satirlar.filter((s) => s.tarih === secili && s.tur !== 'aktarma')

  return (
    <>
      <Gok baslik="Ödeme planı" geriVar>
        <section className="takvim plan-takvim" style={{ marginTop: 20 }} aria-label={`${AYLAR[d.getMonth()]} ${d.getFullYear()}`}>
          <div className="takvim-bas">
            <button type="button" className="ikon-dugme" disabled={oncekiAy < plan.bugun} onClick={() => gunSec(oncekiAy)} aria-label="Önceki ay"><ChevronLeft size={22} aria-hidden="true" /></button>
            <h2>{AYLAR[d.getMonth()]} {d.getFullYear()}</h2>
            <button type="button" className="ikon-dugme" disabled={sonrakiAy > plan.son} onClick={() => gunSec(sonrakiAy)} aria-label="Sonraki ay"><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <Halkalar />
          <div className="takvim-govde">
            <HaftaBasligi />
            <div key={ayIso} className="takvim-izgara ay-sayfa">
              <span className={`gezgin${oynuyor && yer % 7 ? ' yuru' : ''}${odemeGunleri.includes(secili) ? ' odeme' : ''}`} aria-hidden="true"
                style={{ transform: `translate(${(yer % 7) * 100}%, ${Math.floor(yer / 7) * 100}%)` }}><i /></span>
              {Array.from({ length: gunSayisi }, (_, i) => {
                const iso = gunIso(i + 1)
                const sutun = i === 0 ? { gridColumn: ofset + 1 } : undefined
                if (iso < plan.bugun || iso > plan.son) {
                  return (
                    <span key={iso} className="ay-gun disi" style={sutun}>
                      {i + 1}
                      {iso < plan.bugun && <svg className="cizik" width="48" height="44" viewBox="0 0 48 44" aria-hidden="true"><path pathLength="1" d="M15 30C21 26 27 19 33 15" style={{ animationDelay: `${i * 30}ms` }} /></svg>}
                    </span>
                  )
                }
                const no = buAyOdeme.indexOf(iso)
                const gelir = gelirGunleri.has(iso)
                return (
                  <button key={iso} type="button" style={sutun} aria-pressed={iso === secili} onClick={() => gunSec(iso)}
                    className={`ay-gun${gelir ? ' gelir' : ''}${no >= 0 ? ' odeme' : ''}${iso === plan.bugun ? ' bugun' : ''}`}
                    aria-label={`${uzunTarih(isoCoz(iso))}${iso === plan.bugun ? ', bugün' : ''}${no >= 0 ? ', ödeme var' : ''}${gelir ? ', gelir var' : ''}`}>
                    {no >= 0 && <svg className="halka" width="48" height="44" viewBox="0 0 50 44" aria-hidden="true"><path pathLength="1" d={HALKA[no % 3]} style={{ animationDelay: `${300 + no * 110}ms` }} /></svg>}
                    <span>{i + 1}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      </Gok>
      <div className="yuzey plan-yuzey">
        <div className="plan-para">
          <div>
            <p className="gok-etiket">{uzunTarih(d)}</p>
            <p className={`gok-tutar${para < 0 ? ' kirmizi' : ''}`}><Sayac deger={para} sure={320} /> TL</p>
          </div>
          <button type="button" className="oynat" onClick={oynat}>
            {oynuyor ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
            {oynuyor ? 'Durdur' : 'Oynat'}
          </button>
        </div>
        <div className="su" aria-hidden="true"><i style={{ transform: `translateX(${Math.max(0, para / enCok) * 100 - 100}%)` }} /></div>
        <div className="plan-gun">
          {gunSatirlari.length > 0
            ? <ul>{gunSatirlari.map((s) => <li key={s.anahtar}><span>{s.ad}</span><span className={`rakam${s.giren ? ' yesil' : ''}`}>{s.yaklasik ? '≈ ' : ''}{tlSade(s.giren ? s.tutar : -s.tutar, s.giren)}</span></li>)}</ul>
            : <p className="soluk">Bu gün ödeme yok.</p>}
        </div>
      </div>
    </>
  )
}

function Kalem({ s, onceki, plan, ad, secili }: { s: PlanSatiri; onceki?: PlanSatiri; plan: PlanVerisi; ad: (id?: number) => string; secili: boolean }) {
  const kalan = (
    <span className={`plan-kalan${s.kalan < 0 ? ' kirmizi' : ''}`}>
      <span className="gizli">{ad(s.hesapId)} </span>kalan <b className="rakam">{tlYaz(s.kalan)}</b>
    </span>
  )
  if (s.tur === 'aktarma') {
    return (
      <li className="odeme-kalem plan-aktar">
        <span className="plan-ikon" aria-hidden="true"><ArrowRightLeft size={18} strokeWidth={1.75} /></span>
        <span className="islem-metin">
          <span className="islem-baslik">Aktar: {ad(s.hesapId)} → {ad(s.hedefId)}</span>
          <span className="islem-meta">Öneri · en geç {s.tarih === plan.bugun ? 'bugün' : kisa(s.tarih)}</span>
        </span>
        <span className="odeme-sag">
          <span className="islem-tutar rakam">{tlYaz(s.tutar)}</span>
          {kalan}
        </span>
      </li>
    )
  }

  const v = isoCoz(s.vade)
  const gunGoster = !(onceki && onceki.tur !== 'aktarma' && onceki.vade === s.vade && !s.geciken)
  const d = s.odeme?.duzenli
  const gecti = gunFarki(v, isoCoz(plan.bugun))
  const hesap = s.tur === 'kart' ? `Ödeyen ${ad(s.hesapId)}` : s.hedefId != null ? `${ad(s.hesapId)} → ${ad(s.hedefId)}` : ad(s.hesapId)
  const k = s.kart
  const kartMeta = k ? (k.kesim ? `kesim ${kisa(k.kesim)}` : 'güncel borç') : ''
  const meta = [
    s.geciken ? `${gecti} gün geçti` : '',
    hesap,
    kartMeta,
    d?.taksitSayisi ? `${taksitNo(d, s.vade)}/${d.taksitSayisi} taksit` : '',
    s.tahmin && !k ? 'tahmin' : '',
  ].filter(Boolean).join(' · ')
  // Kartın ilk satırında: bugünkü harcamanın ödeneceği gün.
  const ilkKart = k && plan.satirlar.find((x) => x.kart && x.odeme?.kart?.id === s.odeme?.kart?.id) === s
  const buOdemede = ilkKart && k.harcamaVade === s.vade
  const notlar = [
    ...(s.odeme ? odemeNotlari(s.odeme) : []),
    k && !k.kesildi
      ? `Tahmin: ${buOdemede ? 'bugünkü ve kesime kadarki harcama' : 'kesime kadar yapılan harcama'} eklenir${k.duzenli ? `; ${tlYaz(k.duzenli)} TL taksit ve abonelik dahil` : ''}.`
      : '',
    k?.kesildi && k.kesim ? `Ekstre kesildi${ilkKart && k.harcamaVade ? `; bugünkü harcama ${kisa(k.harcamaVade)} tarihinde ödenir` : ''}.${k.duzenli ? ` ${tlYaz(k.duzenli)} TL kaydedilmemiş taksit ve abonelik dahil.` : ''}` : '',
    k && !k.kesim && s.odeme?.kart?.tur === 'borc' ? 'Taksit tanımı yok; borcun tamamı yazıldı.' : '',
    ilkKart && !k.kesildi && k.harcamaVade && !buOdemede ? `Bugünkü harcama ${kisa(k.harcamaVade)} tarihinde ödenir.` : '',
  ].filter(Boolean)
  const sinif = ['odeme-kalem', s.giren ? 'gelir' : '', s.geciken ? 'gecikti' : '', s.eksik ? 'eksik' : '', secili ? 'secili' : ''].filter(Boolean).join(' ')
  const kaydet = d && s.vade <= plan.bugun

  return (
    <li className={sinif}>
      {gunGoster ? (
        <span className="odeme-gun" aria-hidden="true">
          <b className="rakam">{v.getDate()}</b>
          <small>{AYLAR[v.getMonth()].slice(0, 3)}</small>
        </span>
      ) : <span className="odeme-gun bos" aria-hidden="true" />}
      <span className="islem-metin">
        <span className="islem-baslik"><span className="gizli">{uzunTarih(v)}: </span>{s.ad}</span>
        <span className="islem-meta">{meta}</span>
        {notlar.map((n) => <span key={n} className="plan-not">{n}</span>)}
        {s.eksik != null && <span className="plan-not kirmizi">{tlYaz(s.eksik)} TL eksik: hiçbir hesapta yetecek para yok.</span>}
      </span>
      <span className="odeme-sag">
        <span className="islem-tutar rakam">{s.yaklasik ? '≈ ' : ''}{s.giren ? tlYaz(s.tutar, true) : tlYaz(-s.tutar)}</span>
        {kalan}
        {kaydet && (
          <button type="button" className="kaydet-dugme" onClick={() => git(`ode/${d.id}/${s.vade}`)} aria-label={`${s.ad} ödemesini kaydet`}>Kaydet</button>
        )}
      </span>
    </li>
  )
}
