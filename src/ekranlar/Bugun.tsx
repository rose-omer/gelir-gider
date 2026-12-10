import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IslemSatiri, OdemeSatiri } from '../bilesenler'
import { db } from '../db'
import { azHareket } from '../hareket'
import { altinToplam } from '../lib/altin'
import { butceHesapla } from '../lib/butce'
import { bakiyeler, borcHesabi, durum, haritalar, ozet } from '../lib/defter'
import { odemeler as odemeListesi, type Odeme } from '../lib/duzenli'
import { tlSade, tlYaz } from '../lib/para'
import { gunSonu, odemeHesabi, odemeKaydi, odemePlani, seninPara } from '../lib/plan'
import { donemBul } from '../lib/rapor'
import { AYLAR, gunEkle, gunFarki, GUNLER, isoCoz, isoTarih, maasDonemi, uzunTarih } from '../lib/tarih'
import { yedekYasi } from '../lib/yedek'
import { gunMenusu, MENU_BASI, ogunAdi } from '../lib/yemek'
import { Bulut, Halkalar, Sayac, Tepeler } from '../sahne'
import { git, type Veri } from '../veri'
import type { Bildir } from './Ekle'

const kisaTarih = (d: Date) => `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`
const gunSonra = (n: number) => (n === 1 ? 'Yarın' : `${n} gün sonra`)

/** Takvimin bir yaprağı: bugün, bir ödeme günü ya da maaş günü. */
interface Yaprak {
  iso: string
  tur: 'bugun' | 'odeme' | 'maas'
  odemeler: Odeme[]
  baslik: string
  tutar: string
  alt: string
  renk: string
}

/** Uçan yaprak: ileri giderken eski gün uçar, geri dönerken yeni gün gelir. */
interface Ucus {
  yon: 'git' | 'gel'
  iso: string
  no: number
}

export function Bugun({ veri, bildir, gece, geceDegistir }: { veri: Veri; bildir: Bildir; gece: boolean; geceDegistir: () => void }) {
  const { hesaplar, kategoriler, islemler, maasGunu, varliklar, fiyatlar, sonYedek, duzenliler, butceler, yemekPlani } = veri
  const [bugun] = useState(() => new Date())
  const bugunIso = isoTarih(bugun)
  const [secili, setSecili] = useState(bugunIso)
  // Geri dönüşte yeni yaprak yerine oturana kadar altta eski gün görünür.
  const [altta, setAltta] = useState<string | null>(null)
  const [ucus, setUcus] = useState<Ucus | null>(null)
  const [sonOdenen, setSonOdenen] = useState('')
  const yazilan = useRef(new Set<string>())
  const cipler = useRef<HTMLDivElement>(null)

  const { bas, son } = maasDonemi(bugun, maasGunu)
  const sonIso = isoTarih(son)
  const kalanGun = gunFarki(bugun, son)
  const bakiye = bakiyeler(hesaplar, islemler)
  const d = durum(hesaplar, bakiye)
  const donemSonu = gunEkle(sonIso, -1)
  const donem = ozet(islemler, kategoriler, isoTarih(bas), donemSonu)
  const { hesapHaritasi, kategoriHaritasi } = haritalar(hesaplar, kategoriler)

  // Ödemeler: geciken için en çok 31 gün geriye (dönem başından önce değil), ileriye maaş gününe kadar.
  const gecikmeSiniri = [gunEkle(bugunIso, -31), isoTarih(bas)].sort()[1]
  const listeBasi = gunEkle(bugunIso, -31)
  // Kart son ödemesi o vadeye düşen ekstre borcudur (güncel borç değil); geçmiş vade de.
  const plan = odemePlani(veri, bugun, { kartBasi: listeBasi })
  const kartPlan = new Map(plan.kartOdemeleri.map((o) => [o.anahtar, o]))
  const tumOdemeler = odemeListesi(duzenliler, hesaplar, islemler, bakiye, listeBasi, sonIso).map((o) => kartPlan.get(o.anahtar) ?? o)
  const gecikenKart = new Set(plan.satirlar.filter((s) => s.geciken && s.tur === 'kart').map((s) => s.anahtar))
  const geciken = tumOdemeler.filter((o) => o.cikis && !o.odendi && o.tarih < bugunIso &&
    (o.duzenli ? o.tarih >= gecikmeSiniri : gecikenKart.has(o.anahtar)))

  // Maaşa kadar: banka ve nakit − ödenecekler (kart son ödemesi dahil). Maaş günü bütün ufuk sayılır.
  const { maasaKadarGunluk: gunluk, maasaKadarCikis: ayrilan } = plan.ozet
  const senin = seninPara(plan.ozet)

  /** Karta yazılan kalem banka hesabından çıkmaz; yaprağın tutarına yalnız başka ödeme yoksa girer. */
  const hesaptanCikar = (o: Odeme) => !!o.kart || !borcHesabi(hesapHaritasi.get(o.duzenli?.hesapId ?? -1)?.tur ?? 'banka')

  function odemeYapragi(iso: string, liste: Odeme[]): Yaprak {
    const nakit = liste.filter(hesaptanCikar)
    const sayilan = nakit.length ? nakit : liste
    const toplam = sayilan.reduce((t, o) => t + o.tutar, 0)
    const odendi = liste.every((o) => o.odendi)
    return {
      iso, tur: 'odeme', odemeler: liste,
      baslik: sayilan.length === 1 ? sayilan[0].ad : sayilan.length === 2 ? `${sayilan[0].ad} ve ${sayilan[1].ad}` : `${sayilan.length} ödeme`,
      tutar: toplam > 0 ? `${sayilan.some((o) => o.yaklasik && !o.odendi) ? '≈ ' : ''}${tlSade(toplam)} TL` : '',
      alt: odendi ? 'Ödendi' : `${gunSonra(gunFarki(bugun, isoCoz(iso)))}${nakit.length ? '' : ', karta yazılır'}`,
      renk: odendi ? 'renk-yesil' : 'renk-odeme',
    }
  }

  const bugunOdemeleri = [...geciken, ...tumOdemeler.filter((o) => o.tarih === bugunIso && (o.tutar > 0 || !o.kart))]
  const bugunBekleyen = bugunOdemeleri.some((o) => o.cikis && !o.odendi)
  const ileri = tumOdemeler.filter((o) => o.cikis && o.tarih > bugunIso && o.tarih < sonIso && (o.tutar > 0 || o.tarih === secili))
  const maasOdemeleri = tumOdemeler.filter((o) => o.tarih === sonIso && (o.tutar > 0 || !o.kart))
  const gelecekMaas = maasOdemeleri.filter((o) => !o.cikis && hesapHaritasi.get(o.duzenli?.hesapId ?? -1)?.tur !== 'yemek').reduce((t, o) => t + o.tutar, 0)
    || (plan.satirlar.find((s) => s.giris && s.tahmin && s.tarih === sonIso)?.tutar ?? 0)

  const yapraklar: Yaprak[] = [
    {
      iso: bugunIso, tur: 'bugun', odemeler: bugunOdemeleri,
      baslik: gunluk < 0 ? 'Günde eksik kalıyor' : 'Günde harcayabilirsin',
      tutar: `${tlSade(Math.trunc(gunluk / 100) * 100)} TL`,
      alt: `Maaşa ${kalanGun} gün`,
      renk: bugunBekleyen ? 'renk-odeme' : 'renk-vurgu',
    },
    ...[...new Set(ileri.map((o) => o.tarih))].map((iso) => odemeYapragi(iso, ileri.filter((o) => o.tarih === iso))),
    {
      iso: sonIso, tur: 'maas', odemeler: maasOdemeleri, baslik: 'Maaş günü',
      tutar: gelecekMaas ? `${tlSade(gelecekMaas)} TL` : '', alt: gunSonra(kalanGun), renk: 'renk-yesil',
    },
  ]
  const sira = Math.max(0, yapraklar.findIndex((y) => y.iso === secili))
  const yaprak = yapraklar[sira]
  const bul = (iso: string | null | undefined) => yapraklar.find((y) => y.iso === iso)
  const sonraki = yapraklar[(sira + 1) % yapraklar.length]
  const sonrakiYazi = sonraki.tur === 'bugun' ? 'Bugüne dön' : sonraki.tur === 'maas' ? 'Maaş gününe geç'
    : `Sonraki ödeme: ${isoCoz(sonraki.iso).getDate()} ${AYLAR[isoCoz(sonraki.iso).getMonth()]}`

  function gunSec(iso: string) {
    if (iso === yaprak.iso) return
    setSecili(iso)
    if (azHareket()) return
    const geriye = iso < yaprak.iso
    setAltta(geriye ? yaprak.iso : null)
    setUcus({ yon: geriye ? 'gel' : 'git', iso: geriye ? iso : yaprak.iso, no: (ucus?.no ?? 0) + 1 })
  }

  // Seçili gün şeritte görünür kalsın (çok ödemeli dönemde şerit yana kayar).
  useEffect(() => {
    const kutu = cipler.current
    const cip = kutu?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (kutu && cip) kutu.scrollTo({ left: cip.offsetLeft - (kutu.clientWidth - cip.offsetWidth) / 2, behavior: azHareket() ? 'auto' : 'smooth' })
  }, [secili])

  async function ode(o: Odeme) {
    const odeyen = o.kart ? odemeHesabi(o.kart, hesaplar, islemler) : undefined
    const kayit = odemeKaydi(o, bugunIso, odeyen, Date.now())
    // Çift dokunuş ikinci kayıt açmasın.
    if (!kayit || yazilan.current.has(o.anahtar)) return
    yazilan.current.add(o.anahtar)
    try {
      const id = await db.islemler.add(kayit)
      setSonOdenen(o.anahtar)
      bildir(`${o.ad}: ${tlYaz(o.tutar)} TL ${hesapHaritasi.get(kayit.hesapId)?.ad ?? ''} hesabından ödendi`, () => {
        yazilan.current.delete(o.anahtar)
        void db.islemler.delete(id)
      })
    } catch {
      yazilan.current.delete(o.anahtar)
      bildir('Ödeme kaydedilemedi. Yeniden dene.')
    }
  }
  const odenebilir = (o: Odeme) =>
    odemeKaydi(o, bugunIso, o.kart ? odemeHesabi(o.kart, hesaplar, islemler) : undefined, 0) != null

  const gunIslemleri = islemler.filter((i) => i.tarih === yaprak.iso && !yaprak.odemeler.some((o) => o.islem?.id === i.id))
  const altin = altinToplam(varliklar, fiyatlar)
  const yedekGun = yedekYasi(sonYedek)
  const yedekUyar = islemler.length > 0 && (yedekGun == null || yedekGun > 30)
  const bos = islemler.length === 0 && hesaplar.every((h) => h.acilis === 0)
  // Bütçe: yalnız uyarı gerektirenler (aşan, %80'i geçen, zamandan hızlı giden).
  const butce = butceHesapla(kategoriler, islemler, butceler, donemBul('maas', bugun, maasGunu), bugunIso)
  const butceUyari = butce.filter((s) => s.durum !== 'yolunda')

  const tarih = isoCoz(yaprak.iso)
  const oran = sira / (yapraklar.length - 1)
  const esinti = ucus ? ' esinti' : ''
  const ucan = ucus && bul(ucus.iso)

  return (
    <div className="bugun">
      <header className={`gok bugun-gok hava-${yaprak.tur}`}>
        <svg className="yildizlar" viewBox="0 0 390 110" aria-hidden="true">
          {[[40, 30, 2], [112, 18, 1.5], [176, 52, 1.6], [236, 24, 2], [318, 44, 1.5], [366, 18, 1.8], [80, 66, 1.3]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
        </svg>
        <div className="gunes-yolu" style={{ transform: `translate(${oran * 100}%, ${Math.round(22 * (2 * oran - 1) ** 2)}px)` }}>
          <button type="button" className="gunes" onClick={geceDegistir} aria-label={gece ? 'Gündüz görünümüne geç' : 'Gece görünümüne geç'}>
            <svg className="gunes-isin" viewBox="0 0 140 140" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => <path key={i} d="M70 12V2" transform={`rotate(${i * 36} 70 70)`} />)}
            </svg>
            <span className="gunes-disk" />
          </button>
        </div>
        <span key={`a${ucus?.no}`} className={`bulut${esinti}`} style={{ right: 90, top: 'calc(30px + env(safe-area-inset-top))' }}><Bulut en={74} /></span>
        <span key={`b${ucus?.no}`} className={`bulut${esinti}`} style={{ left: '33%', top: 'calc(20px + env(safe-area-inset-top))' }}><Bulut en={46} /></span>
        <Tepeler />

        <div className="takvim gun-takvim">
          <i className="gun-yigin alt" aria-hidden="true" /><i className="gun-yigin" aria-hidden="true" />
          <div className="takvim-bas"><h1>{AYLAR[tarih.getMonth()]} {tarih.getFullYear()}</h1><span>{GUNLER[tarih.getDay()]}</span></div>
          <Halkalar />
          <button type="button" className="gun-sayfa" onClick={() => gunSec(sonraki.iso)}
            aria-label={`${uzunTarih(tarih)}. ${yaprak.baslik} ${yaprak.tutar}. ${yaprak.alt}. ${sonrakiYazi}`}>
            <YaprakYuzu y={bul(altta) ?? yaprak} />
            <span className="gun-sonraki"><span>{sonrakiYazi}</span><ChevronRight size={18} aria-hidden="true" /></span>
          </button>
          {ucan && (
            <div className="ucus" aria-hidden="true">
              <div key={ucus.no} className={`ucan ${ucus.yon}`} onAnimationEnd={() => { setUcus((u) => (u ? { ...u, iso: '' } : u)); setAltta(null) }}>
                <YaprakYuzu y={ucan} />
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="yuzey">
        <div className={`gun-cipler${yapraklar.length > 7 ? ' uzun' : ''}`} ref={cipler} role="group" aria-label="Maaşa kadar ödeme günleri">
          <div>
            <i className="cip-isaret" aria-hidden="true" style={{ width: `${100 / yapraklar.length}%`, transform: `translateX(${sira * 100}%)` }} />
            {yapraklar.map((y) => {
              const g = isoCoz(y.iso)
              const tamam = y.tur === 'odeme' && y.odemeler.every((o) => o.odendi)
              return (
                <button key={y.iso} type="button" className={`gun-cip${y.tur !== 'odeme' ? ' uc' : tamam ? ' tamam' : ''}`} aria-pressed={y.iso === yaprak.iso}
                  aria-label={`${uzunTarih(g)}, ${y.tur === 'bugun' ? 'bugün' : y.baslik}${tamam ? ', ödendi' : ''}`} onClick={() => gunSec(y.iso)}>
                  <b>{g.getDate()}</b><small>{y.tur === 'bugun' ? 'Bugün' : AYLAR[g.getMonth()].slice(0, 3)}</small>
                </button>
              )
            })}
          </div>
        </div>

        <section key={yaprak.iso} className="gun-icerik" aria-label={uzunTarih(tarih)}>
          {yaprak.odemeler.length > 0 && (
            <ul className="odeme-listesi">
              {yaprak.odemeler.map((o) => (
                <OdemeSatiri key={o.anahtar} odeme={o} bugun={bugunIso} hesaplar={hesapHaritasi} gunGoster={o.tarih !== yaprak.iso}
                  ode={odenebilir(o) ? () => void ode(o) : undefined} yeni={sonOdenen === o.anahtar} />
              ))}
            </ul>
          )}
          {gunIslemleri.length > 0 && (
            <ul className="islem-listesi">
              {gunIslemleri.map((i) => <IslemSatiri key={i.id} islem={i} hesaplar={hesapHaritasi} kategoriler={kategoriHaritasi} />)}
            </ul>
          )}
          {yaprak.tur === 'bugun'
            ? hesaplar.some((h) => h.tur === 'yemek' && h.durum !== 'pasif') && <p className="gun-kalan"><span>Yemek kartı</span><b className="rakam">{tlSade(d.yemek)}</b></p>
            : <p className="gun-kalan"><span>{yaprak.tur === 'maas' ? 'Maaştan önce kalan' : 'Gün sonunda hesaplarda'}</span><b className="rakam">{tlSade(gunSonu(plan, yaprak.tur === 'maas' ? donemSonu : yaprak.iso))}</b></p>}
          {yaprak.tur === 'bugun' && (
            <a className="hap-bag bugun-yemek" href="#/yemek">
              <span>{bugunIso < MENU_BASI ? 'Yemek menüsü' : `Akşam: ${ogunAdi(gunMenusu(bugunIso, yemekPlani).aksam)}`}</span><ChevronRight size={18} aria-hidden="true" />
            </a>
          )}
        </section>

        <section className="bolum" aria-label="Maaşa kadar">
          <div className="pay-cubugu" aria-hidden="true"><i style={{ transform: `scaleX(${senin <= 0 ? 0 : senin / (senin + ayrilan)})` }} /></div>
          <dl className="pay-etiket">
            <div><dt>Senin</dt><dd className={`rakam${senin < 0 ? ' kirmizi' : ''}`}><Sayac deger={senin} /></dd></div>
            <div><dt>Ödemelere ayrılan</dt><dd className="rakam"><Sayac deger={ayrilan} /></dd></div>
          </dl>
          <a className="hap-bag" href="#/plan"><span>Ödeme planını aç</span><ChevronRight size={18} aria-hidden="true" /></a>
        </section>

        {yedekUyar && (
          <p className="yedek-hatirlat">
            <span>{yedekGun == null ? 'Hiç yedek alınmadı.' : `Son yedek ${yedekGun} gün önce.`}</span>
            <a href="#/yedek">Yedek al</a>
          </p>
        )}

        {bos && (
          <section className="bolum ilk-adim">
            <h2>İlk adım: bakiyeleri gir</h2>
            <p>Hesapların hazır; bakiyeleri sıfır. Her hesabın bugünkü bakiyesini ve kart borçlarını gir, ana ekran doğru hesaplasın.</p>
            <button type="button" className="dugme" onClick={() => git('hesaplar')}>Hesaplara git</button>
          </section>
        )}

        {butce.length > 0 && (
          <section className="bolum" aria-labelledby="butce-baslik">
            <h2 id="butce-baslik">Bütçe <span className="soluk">{butceUyari.length ? `${butceUyari.length} uyarı` : 'yolunda'}</span></h2>
            {butceUyari.length > 0 ? (
              <ul className="degisim-listesi">
                {butceUyari.slice(0, 3).map((s) => (
                  <li key={s.kategori.id}>
                    <span className="degisim-ad">{s.kategori.ad}</span>
                    <span className="degisim-akis soluk">
                      <span className="rakam">{tlYaz(s.harcanan)} / {tlYaz(s.sinir)}</span>
                      {s.durum === 'asti' ? ` · ${tlYaz(-s.kalan)} TL aşıldı` : s.durum === 'hizli' ? ' · zamandan hızlı' : ' · sınıra yakın'}
                    </span>
                    <span className={`degisim-fark rakam${s.durum === 'hizli' ? '' : ' kirmizi'}`}>%{Math.round(s.oran * 100)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="soluk">{butce.length} kategori sınır içinde.</p>}
            <a className="plan-git" href="#/butce">Bütçe</a>
          </section>
        )}

        <section className="bolum" aria-labelledby="durum-baslik">
          <h2 id="durum-baslik">Durum</h2>
          <dl className="donem">
            <div><dt>Hesaplarda</dt><dd className="rakam">{tlYaz(d.hesaplarda)}</dd></div>
            <div><dt>Borçlar</dt><dd className="rakam kirmizi">{tlYaz(d.borclar)}</dd></div>
            <div className="toplam"><dt>Net</dt><dd className={`rakam${d.net < 0 ? ' kirmizi' : ''}`}>{tlYaz(d.net)}</dd></div>
            {altin.varMi && <div><dt>Altın</dt><dd className="rakam">≈ {tlYaz(altin.toplam)}</dd></div>}
            {altin.varMi && <div className="toplam"><dt>Net ve altın</dt><dd className={`rakam${d.net + altin.toplam < 0 ? ' kirmizi' : ''}`}>{tlYaz(d.net + altin.toplam)}</dd></div>}
          </dl>
        </section>

        <section className="bolum" aria-labelledby="donem-baslik">
          <h2 id="donem-baslik">Bu dönem <span className="soluk">{kisaTarih(bas)} – {kisaTarih(isoCoz(donemSonu))}</span></h2>
          <dl className="donem">
            <div><dt>Gelir</dt><dd className="rakam yesil">{tlYaz(donem.gelir)}</dd></div>
            <div><dt>Gider</dt><dd className="rakam">{tlYaz(donem.gider)}</dd></div>
            <div className="toplam"><dt>Kalan</dt><dd className={`rakam${donem.kalan < 0 ? ' kirmizi' : ''}`}>{tlYaz(donem.kalan)}</dd></div>
          </dl>
          <p className="not">Kart ödemesi ve hesaplar arası para transferdir; gider sayılmaz.</p>
        </section>
      </div>
    </div>
  )
}

function YaprakYuzu({ y }: { y: Yaprak }) {
  const boy = y.tutar.length < 8 ? 2.75 : y.tutar.length < 10 ? 2 : y.tutar.length < 12 ? 1.75 : 1.5
  return (
    <span className="gun-yuz">
      <span className={`gun-no ${y.renk}`}>{isoCoz(y.iso).getDate()}</span>
      <span className="gun-bilgi">
        <span className="gun-baslik">{y.baslik}</span>
        {y.tutar && <span className="gun-tutar" style={{ fontSize: `calc(${boy} * min(1rem, 4.1vw))` }}>{y.tutar}</span>}
        <span className="gun-alt">{y.alt}</span>
      </span>
    </span>
  )
}
