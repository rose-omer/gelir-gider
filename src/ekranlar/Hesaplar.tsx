import { CalendarClock, ChevronRight, Coins, FileDown, FileLock2, Gauge, PiggyBank, Plus, ShoppingCart, Utensils } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { ALTIN_TURLERI, altinToplam, fiyatDurumu } from '../lib/altin'
import { listeOzeti } from '../lib/alisveris'
import { butceHesapla } from '../lib/butce'
import { sonYedekMetni } from '../lib/yedek'
import { bakiyeler, borcHesabi, TUR_ADI, type Hesap, type HesapDurumu, type HesapTuru } from '../lib/defter'
import { kartKapanis, sonVade, taksitDurumu } from '../lib/duzenli'
import { anaHesap, odemeHesabi } from '../lib/plan'
import { tlCoz, tlSade, tlYaz } from '../lib/para'
import { donemBul } from '../lib/rapor'
import { AYLAR, isoCoz, isoTarih } from '../lib/tarih'
import { Gok, MiniYaprak, Sayac } from '../sahne'
import { geri, git, type Veri } from '../veri'
import type { Bildir } from './Ekle'

const kisaAy = (iso: string) => { const d = isoCoz(iso); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)} ${d.getFullYear()}` }

const GRUPLAR: { ad: string; uyar: (h: Hesap) => boolean }[] = [
  { ad: 'Hesaplar ve nakit', uyar: (h) => h.durum !== 'pasif' && (h.tur === 'banka' || h.tur === 'nakit' || h.tur === 'birikim') },
  { ad: 'Yemek kartı', uyar: (h) => h.durum !== 'pasif' && h.tur === 'yemek' },
  { ad: 'Kartlar ve borçlar', uyar: (h) => h.durum !== 'pasif' && borcHesabi(h.tur) },
  { ad: 'Pasif', uyar: (h) => h.durum === 'pasif' },
]

export function Hesaplar({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { hesaplar, islemler, maasGunu, varliklar, fiyatlar, sonYedek, duzenliler, kategoriler, butceler, alisveris, birikimHedefi } = veri
  const bakiye = bakiyeler(hesaplar, islemler)
  const [bugun] = useState(() => isoTarih(new Date()))
  const etkinDuzenli = duzenliler.filter((d) => d.durum === 'etkin' && !((sonVade(d) ?? '9999') < bugun))
  const aylikCikis = etkinDuzenli.reduce((t, d) => (d.tur === 'gelir' ? t : t + d.tutar), 0)
  const butce = butceHesapla(kategoriler, islemler, butceler, donemBul('maas', isoCoz(bugun), maasGunu), bugun)
  const asan = butce.filter((s) => s.durum === 'asti').length
  const uyari = butce.filter((s) => s.durum !== 'yolunda').length
  const alisverisOzeti = listeOzeti(alisveris, bugun)
  const kenarda = hesaplar.filter((h) => h.tur === 'birikim' && h.durum !== 'pasif').reduce((t, h) => t + (bakiye.get(h.id!) ?? 0), 0)
  const altin = altinToplam(varliklar, fiyatlar)

  async function maasDegistir(deger: string) {
    const g = Number(deger)
    if (g >= 1 && g <= 31) {
      await db.ayarlar.put({ anahtar: 'maasGunu', deger: g })
      bildir(`Maaş günü ayın ${g}'i`)
    }
  }

  const kapanisMetni = (id: number) => {
    const k = kartKapanis(id, duzenliler)
    return k && k >= bugun ? `Son taksit ${kisaAy(k)}` : 'Kapanacak'
  }

  const grupCiz = (g: (typeof GRUPLAR)[number]) => {
    const liste = hesaplar.filter(g.uyar)
    if (liste.length === 0) return null
    return (
      <section key={g.ad} className="hesap-grubu">
        <h2>{g.ad}</h2>
        <ul>
          {liste.map((h) => {
            const b = bakiye.get(h.id!) ?? 0
            const borc = borcHesabi(h.tur)
            const meta = [
              borc && h.kesimGunu ? `Kesim ${h.kesimGunu}` : '',
              borc && h.sonOdemeGunu ? `Son ödeme ${h.sonOdemeGunu}` : '',
              h.durum === 'kapanacak' ? kapanisMetni(h.id!) : '',
            ].filter(Boolean).join(' · ')
            return (
              <li key={h.id}>
                <button type="button" className="hesap-satiri" onClick={() => git(`hesap/${h.id}`)}>
                  {borc && h.sonOdemeGunu && <MiniYaprak ust="Son" gun={h.sonOdemeGunu} odeme={b < 0} />}
                  <span className="islem-metin">
                    <span className="islem-baslik">{h.ad}</span>
                    <span className="islem-meta">{meta || TUR_ADI[h.tur]}</span>
                  </span>
                  <span className={`islem-tutar rakam${borc && b < 0 ? ' kirmizi' : ''}`}>
                    {borc ? (b < 0 ? `${tlSade(-b)} borç` : tlSade(b)) : tlSade(b)}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="ok" />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <div>
      <HesapTepeleri hesaplar={hesaplar} bakiye={bakiye} />
      <div className="yuzey">
      {GRUPLAR.filter((g) => g.ad !== 'Pasif').map(grupCiz)}
      <section className="hesap-grubu" aria-labelledby="altin-baslik">
        <h2 id="altin-baslik">Altın</h2>
        {altin.varMi ? (
          <>
            <ul>
              {altin.satirlar.filter((s) => s.adet > 0).map((s) => {
                const t = ALTIN_TURLERI.find((x) => x.tur === s.tur)!
                return (
                  <li key={s.tur}>
                    <button type="button" className="hesap-satiri" onClick={() => git('altin')}>
                      <span className="islem-metin">
                        <span className="islem-baslik">{t.ad}</span>
                        <span className="islem-meta">
                          {String(s.adet).replace('.', ',')} {t.birim} × {s.fiyat ? tlYaz(s.fiyat.kurus) : 'fiyat yok'}
                        </span>
                      </span>
                      <span className={`islem-tutar rakam${s.deger == null ? ' soluk' : ''}`}>{s.deger == null ? '—' : tlYaz(s.deger)}</span>
                      <ChevronRight size={18} aria-hidden="true" className="ok" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <dl className="donem altin-ozet">
              <div className="toplam"><dt>Toplam</dt><dd className="rakam">{tlYaz(altin.toplam)}</dd></div>
            </dl>
            <p className="not">{fiyatDurumu(fiyatlar)}{altin.eksik > 0 ? ` · ${altin.eksik} türün fiyatı yok` : ''}</p>
          </>
        ) : (
          <button type="button" className="hesap-satiri" onClick={() => git('altin')}>
            <span className="islem-ikon"><Coins size={20} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className="islem-metin">
              <span className="islem-baslik">Altın ekle</span>
              <span className="islem-meta">Gram, çeyrek, yarım, tam</span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className="ok" />
          </button>
        )}
      </section>
      <section className="hesap-grubu">
        <h2>Birikim</h2>
        <button type="button" className="hesap-satiri" onClick={() => git('birikim')}>
          <span className="islem-ikon"><PiggyBank size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Nakit hedefi</span>
            <span className="islem-meta">{birikimHedefi ? `${tlYaz(kenarda)} / ${tlYaz(birikimHedefi)} TL` : 'Hedef yok; koy, ne kadar kaldığını gör'}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </section>
      <section className="hesap-grubu">
        <h2>Düzenli ödemeler</h2>
        <button type="button" className="hesap-satiri" onClick={() => git('duzenli')}>
          <span className="islem-ikon"><CalendarClock size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Kira, fatura, abonelik, taksit</span>
            <span className="islem-meta">{etkinDuzenli.length ? `${etkinDuzenli.length} etkin · ayda ${tlYaz(aylikCikis)} TL çıkış` : 'Tanım yok; ekle, hatırlatsın'}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </section>
      <section className="hesap-grubu">
        <h2>Bütçe</h2>
        <button type="button" className="hesap-satiri" onClick={() => git('butce')}>
          <span className="islem-ikon"><Gauge size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Kategori sınırları</span>
            <span className={`islem-meta${asan ? ' kirmizi' : ''}`}>{butce.length
              ? `${butce.length} kategori · ${asan ? `${asan} aşıldı` : uyari ? `${uyari} uyarı` : 'yolunda'}`
              : 'Sınır yok; koy, aşınca uyarsın'}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
        <button type="button" className="hesap-satiri" onClick={() => git('yemek')}>
          <span className="islem-ikon"><Utensils size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Yemek menüsü</span>
            <span className="islem-meta">Haftalık menü, tarifler, market listesi</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
        <button type="button" className="hesap-satiri" onClick={() => git('alisveris')}>
          <span className="islem-ikon"><ShoppingCart size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Alışveriş listesi</span>
            <span className="islem-meta">{alisveris.length
              ? `${alisverisOzeti.sirada.length} kalem sırada · ≈ ${tlYaz(alisverisOzeti.alisveris)} TL`
              : 'Liste yok; haftalık alışverişi planla'}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </section>
      {GRUPLAR.filter((g) => g.ad === 'Pasif').map(grupCiz)}
      <section className="hesap-grubu">
        <h2>Banka dökümü</h2>
        <button type="button" className="hesap-satiri" onClick={() => git('ice-aktar')}>
          <span className="islem-ikon"><FileDown size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Dökümden içe aktar</span>
            <span className="islem-meta">Halkbank CSV ve dekont, Paraf Excel, Ziraat PDF</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </section>
      <section className="hesap-grubu">
        <h2>Yedek</h2>
        <button type="button" className="hesap-satiri" onClick={() => git('yedek')}>
          <span className="islem-ikon"><FileLock2 size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">Şifreli yedek ve geri yükleme</span>
            <span className="islem-meta">{sonYedekMetni(sonYedek)}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="ok" />
        </button>
      </section>
      <section className="bolum">
        <div className="alan satir-alan">
          <label htmlFor="maas-gunu">Maaş günü (ayın kaçı)</label>
          <input id="maas-gunu" type="number" inputMode="numeric" min={1} max={31} defaultValue={maasGunu}
            onBlur={(e) => maasDegistir(e.target.value)} />
        </div>
        <p className="not">Veriler yalnız bu telefonda durur. Hiçbir sunucuya gitmez; yalnız altın fiyatı internetten okunur.</p>
      </section>
      </div>
    </div>
  )
}

const TEPELER = [
  { sinif: 'tepe-a', yol: 'M0 180V110C60 14 130 -8 190 28S320 100 390 118V180Z' },
  { sinif: 'tepe-b', yol: 'M0 180V150C110 146 190 84 270 94S360 116 390 128V180Z' },
  { sinif: 'tepe-c', yol: 'M0 180V138C90 130 170 146 250 142S350 134 390 142V180Z' },
]

/** Banka, nakit ve birikimdeki para; en dolu üç hesap birer tepe. Hesaba dokununca tepesi öne çıkar. */
function HesapTepeleri({ hesaplar, bakiye }: { hesaplar: Hesap[]; bakiye: Map<number, number> }) {
  const [secili, setSecili] = useState<number | null>(null)
  const para = (h: Hesap) => bakiye.get(h.id!) ?? 0
  const liste = hesaplar.filter((h) => h.durum !== 'pasif' && (h.tur === 'banka' || h.tur === 'nakit' || h.tur === 'birikim'))
  const enDolu = liste.filter((h) => para(h) > 0).sort((a, b) => para(b) - para(a)).slice(0, 3)
  const hesap = enDolu.find((h) => h.id === secili)
  const tutar = hesap ? para(hesap) : liste.reduce((t, h) => t + para(h), 0)
  return (
    <Gok baslik="Hesaplar" sinif="hesap-gok" sag={
      <button type="button" className="ikon-dugme" onClick={() => git('hesap/yeni')} aria-label="Hesap ekle"><Plus size={24} aria-hidden="true" /></button>
    }>
      <span className="hesap-gunes" aria-hidden="true" />
      {TEPELER.map((t, n) => {
        const one = hesap && enDolu[n]?.id === hesap.id
        return (
          <span key={t.sinif} className="hesap-tepe" style={{ animationDelay: `${n * 110}ms` }} aria-hidden="true">
            <svg viewBox="0 0 390 180" preserveAspectRatio="none" style={{ opacity: !hesap || one ? 1 : 0.4, transform: one ? 'scaleY(1.12)' : undefined }}><path className={t.sinif} d={t.yol} /></svg>
          </span>
        )
      })}
      <p className="gok-etiket" aria-live="polite">{hesap ? hesap.ad : 'Toplam paran'}</p>
      <p className={`gok-tutar${tutar < 0 ? ' kirmizi' : ''}`}><Sayac deger={tutar} /> TL</p>
      {enDolu.length > 1 && (
        <div className="hesap-cipler" role="group" aria-label="Hesabın tepesini göster">
          {enDolu.map((h, n) => (
            <button key={h.id} type="button" className="hesap-cip" aria-pressed={secili === h.id} onClick={() => setSecili(secili === h.id ? null : h.id!)}>
              <svg viewBox="0 0 20 12" aria-hidden="true"><path className={TEPELER[n].sinif} d="M0 12C4 2 7 0 10 0S16 2 20 12Z" /></svg>{h.ad}
            </button>
          ))}
        </div>
      )}
    </Gok>
  )
}

const DURUMLAR: { deger: HesapDurumu; ad: string }[] = [
  { deger: 'acik', ad: 'Açık' },
  { deger: 'kapanacak', ad: 'Kapanacak' },
  { deger: 'pasif', ad: 'Pasif (ana ekranda görünmez)' },
]

export function HesapDuzenle({ veri, id, bildir }: { veri: Veri; id: string; bildir: Bildir }) {
  const { hesaplar, islemler, duzenliler } = veri
  const yeni = id === 'yeni'
  const mevcut = yeni ? undefined : hesaplar.find((h) => h.id === Number(id))
  const bakiye = mevcut ? (bakiyeler([mevcut], islemler).get(mevcut.id!) ?? 0) : 0

  const [ad, setAd] = useState(mevcut?.ad ?? '')
  const [tur, setTur] = useState<HesapTuru>(mevcut?.tur ?? 'banka')
  const [durum, setDurum] = useState<HesapDurumu>(mevcut?.durum ?? 'acik')
  const borc = borcHesabi(tur)
  const [tutar, setTutar] = useState(tlYaz(borc ? -bakiye : bakiye))
  const [kesim, setKesim] = useState(mevcut?.kesimGunu?.toString() ?? '')
  const [odeme, setOdeme] = useState(mevcut?.sonOdemeGunu?.toString() ?? '')
  const [odeyen, setOdeyen] = useState(mevcut?.odemeHesabiId?.toString() ?? '')
  const [hata, setHata] = useState('')
  const likitler = hesaplar.filter((h) => h.durum !== 'pasif' && (h.tur === 'banka' || h.tur === 'nakit'))
  const otomatikId = mevcut ? odemeHesabi({ ...mevcut, odemeHesabiId: undefined }, hesaplar, islemler) : anaHesap(hesaplar, islemler)
  const otomatikAd = hesaplar.find((h) => h.id === otomatikId)?.ad

  if (!yeni && !mevcut) {
    return <div><SayfaBasi baslik="Hesap bulunamadı" geriVar /></div>
  }

  const kullanilmis = mevcut ? islemler.some((i) => i.hesapId === mevcut.id || i.hedefHesapId === mevcut.id) : false

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    if (!ad.trim()) return setHata('Hesaba bir ad ver.')
    const girilen = tutar.trim() === '' ? 0 : tlCoz(tutar.replace(/^[−-]/, ''))
    if (girilen == null) return setHata('Bakiyeyi sayı olarak gir. Örnek: 12.500,00')
    const eksi = /^[−-]/.test(tutar.trim())
    const guncel = borc ? -(eksi ? -girilen : girilen) : (eksi ? -girilen : girilen)
    const gun = (s: string) => { const n = Number(s); return n >= 1 && n <= 31 ? n : undefined }
    // Açılış, güncel bakiyeyi tutturacak şekilde hesaplanır: açılış = güncel − hareketler.
    const hareket = mevcut ? bakiye - mevcut.acilis : 0
    const kayit: Hesap = {
      ad: ad.trim(), tur, durum,
      acilis: guncel - hareket,
      kesimGunu: borc ? gun(kesim) : undefined,
      sonOdemeGunu: borc ? gun(odeme) : undefined,
      odemeHesabiId: borc && odeyen ? Number(odeyen) : undefined,
      sira: mevcut?.sira ?? Math.max(0, ...hesaplar.map((h) => h.sira)) + 1,
    }
    if (mevcut) await db.hesaplar.put({ ...kayit, id: mevcut.id })
    else await db.hesaplar.add(kayit)
    geri()
    bildir(`${kayit.ad} kaydedildi`)
  }

  async function sil() {
    if (!mevcut) return
    await db.hesaplar.delete(mevcut.id!)
    geri()
    bildir(`${mevcut.ad} silindi`, () => void db.hesaplar.add(mevcut))
  }

  return (
    <form className="form-sayfa" onSubmit={kaydet} noValidate>
      <SayfaBasi baslik={yeni ? 'Yeni hesap' : mevcut!.ad} geriVar />
      <div className="bolum alanlar">
        <div className="alan">
          <label htmlFor="ad">Ad</label>
          <input id="ad" value={ad} onChange={(e) => setAd(e.target.value)} />
        </div>
        <div className="alan">
          <label htmlFor="tur">Tür</label>
          <select id="tur" value={tur} onChange={(e) => setTur(e.target.value as HesapTuru)}>
            {Object.entries(TUR_ADI).map(([d, a]) => <option key={d} value={d}>{a}</option>)}
          </select>
        </div>
        <div className="alan">
          <label htmlFor="bakiye">{borc ? 'Bugünkü borç (TL)' : 'Bugünkü bakiye (TL)'}</label>
          <input id="bakiye" className="rakam" inputMode="decimal" value={tutar} onChange={(e) => setTutar(e.target.value)} />
          <p className="not">{borc ? 'Kartın ya da borcun bugünkü toplam borcunu yaz.' : 'Bankadaki bugünkü bakiyeyi yaz. Eksi bakiye için başına - koy.'}</p>
        </div>
        {borc && (
          <div className="iki-sutun">
            <div className="alan">
              <label htmlFor="kesim">Hesap kesim günü</label>
              <input id="kesim" type="number" inputMode="numeric" min={1} max={31} value={kesim} onChange={(e) => setKesim(e.target.value)} />
            </div>
            <div className="alan">
              <label htmlFor="odeme">Son ödeme günü</label>
              <input id="odeme" type="number" inputMode="numeric" min={1} max={31} value={odeme} onChange={(e) => setOdeme(e.target.value)} />
            </div>
          </div>
        )}
        {borc && (
          <div className="alan">
            <label htmlFor="odeyen">Borcu ödeyen hesap</label>
            <select id="odeyen" value={odeyen} onChange={(e) => setOdeyen(e.target.value)}>
              <option value="">{otomatikAd ? `Otomatik: ${otomatikAd}` : 'Otomatik'}</option>
              {likitler.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
            </select>
            <p className="not">Ödeme planı son ödemeyi bu hesaptan düşer. Otomatik: karta en son para gönderen banka hesabı, yoksa maaş hesabı.</p>
          </div>
        )}
        {mevcut && borc && <Taksitler hesapId={mevcut.id!} duzenliler={duzenliler} />}
        <div className="alan">
          <label htmlFor="durum">Durum</label>
          <select id="durum" value={durum} onChange={(e) => setDurum(e.target.value as HesapDurumu)}>
            {DURUMLAR.map((d) => <option key={d.deger} value={d.deger}>{d.ad}</option>)}
          </select>
        </div>
      </div>
      <div className="form-alt">
        {hata && <p className="hata" role="alert">{hata}</p>}
        {kullanilmis && <p className="not">Bu hesapta kayıt var; silinemez. Kullanmıyorsan durumu Pasif yap.</p>}
        <div className="form-dugmeler">
          {mevcut && !kullanilmis && <button type="button" className="dugme ikincil" onClick={sil}>Sil</button>}
          <button type="submit" className="dugme">Kaydet</button>
        </div>
      </div>
    </form>
  )
}

/** Kart ve borç ekranında: bu hesaba bağlı taksitler ve en erken kapanış. */
function Taksitler({ hesapId, duzenliler }: { hesapId: number; duzenliler: Veri['duzenliler'] }) {
  const [bugun] = useState(() => isoTarih(new Date()))
  const liste = duzenliler
    .filter((d) => d.durum === 'etkin' && d.taksitSayisi && (d.hesapId === hesapId || d.hedefHesapId === hesapId))
    .map((d) => ({ d, t: taksitDurumu(d, bugun) }))
    .filter((x) => !x.t.bitti)
    .sort((a, b) => a.t.bitis.localeCompare(b.t.bitis))
  const kapanis = kartKapanis(hesapId, duzenliler)
  return (
    <div className="taksit-kutusu">
      <h2>Taksitler ve kapanış</h2>
      {liste.length > 0 ? (
        <>
          <ul>
            {liste.map(({ d, t }) => (
              <li key={d.id}>
                <span className="islem-metin">
                  <span className="islem-baslik">{d.ad}</span>
                  <span className="islem-meta">{t.kalan} taksit kaldı · son {kisaAy(t.bitis)}</span>
                </span>
                <span className="islem-tutar rakam">{tlYaz(d.tutar)}</span>
              </li>
            ))}
          </ul>
          <p className="kapanis">En erken kapanış: son taksitten sonra, <b className="rakam">{kapanis ? kisaAy(kapanis) : '—'}</b>.</p>
          <p className="not">Her yeni taksitli alışveriş bu tarihi öteler.</p>
        </>
      ) : (
        <p className="not ust-sifir">Bu hesaba bağlı taksit yok; borç kapanınca kapatılabilir. Taksitleri Hesaplar → Düzenli ödemeler'den "Taksit" olarak ekle.</p>
      )}
    </div>
  )
}
