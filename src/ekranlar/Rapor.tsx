import { ChevronLeft, ChevronRight, MessageSquareText } from 'lucide-react'
import { useState } from 'react'
import { IslemSatiri, OdemeSatiri } from '../bilesenler'
import { Ikon } from '../ikonlar'
import { enCokYerler, paraAkisi } from '../lib/akis'
import { borcHesabi, gunlukGider, haritalar } from '../lib/defter'
import { tlSade, tlYaz } from '../lib/para'
import { odemePlani } from '../lib/plan'
import { donemBul, isiDuzeyleri, raporHazirla, type DonemTuru } from '../lib/rapor'
import { AYLAR, gunFarki, gunListesi, haftaSirasi, isoCoz, isoTarih, uzunTarih } from '../lib/tarih'
import { Gok, HaftaBasligi, Halkalar, Sayac } from '../sahne'
import { git, type Veri } from '../veri'

const TURLER: { deger: DonemTuru; ad: string }[] = [
  { deger: 'maas', ad: 'Maaş dönemi' },
  { deger: 'takvim', ad: 'Takvim ayı' },
]

const kisa = (iso: string) => { const d = isoCoz(iso); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}` }
const kisaAralik = (a: string, b: string) => `${kisa(a)} – ${kisa(b)}`

/** Önceki döneme göre fark. `iyi`: artış iyi mi (gelir, kalan) kötü mü (gider). */
function Fark({ simdi, onceki, iyi }: { simdi: number; onceki: number; iyi: boolean }) {
  const fark = simdi - onceki
  if (fark === 0) return <span className="fark soluk">önceki dönemle aynı</span>
  const renk = (fark > 0) === iyi ? 'yesil' : 'kirmizi'
  return <span className={`fark rakam ${renk}`}>{tlYaz(fark, true)}</span>
}

export function Rapor({ veri }: { veri: Veri }) {
  const { hesaplar, kategoriler, islemler, maasGunu, duzenliler } = veri
  const [bugun] = useState(() => new Date())
  const [tur, setTur] = useState<DonemTuru>('maas')
  const [kayma, setKayma] = useState(0)
  // Isı takvimi süzgeçleri: kategori (undefined: hepsi, null: kategorisiz) ve gün.
  const [kategori, setKategori] = useState<number | null | undefined>()
  const [gun, setGun] = useState('')

  const donem = donemBul(tur, bugun, maasGunu, kayma)
  const onceki = donemBul(tur, bugun, maasGunu, kayma - 1)
  const r = raporHazirla(hesaplar, kategoriler, islemler, donem, onceki)
  const { hesapHaritasi, kategoriHaritasi } = haritalar(hesaplar, kategoriler)

  const bugunIso = isoTarih(bugun)
  const suruyor = bugunIso >= donem.bas && bugunIso <= donem.son
  const kalanGun = gunFarki(bugun, isoCoz(donem.son)) + 1
  const dahaEski = islemler.some((i) => i.tarih < donem.bas)
  const olcek = Math.max(1, ...r.kategoriler.map((k) => Math.max(k.tutar, k.onceki)))
  const yuzde = (p: number) => (p > 0 && p < 0.005 ? '<%1' : `%${Math.round(p * 100)}`)
  // Maaştan önce ödenecekler: ödeme planıyla aynı kaynak (geciken dahil, banka ve nakitten çıkanlar).
  const plan = odemePlani(veri, bugun)
  const maastanOnce = plan.satirlar.filter((s) => s.cikis && s.dilim === 'once' && s.odeme).map((s) => s.odeme!)
  const kartlar = r.hesaplar.filter((h) => borcHesabi(h.hesap.tur))
  const gunler = gunListesi(isoCoz(donem.bas), isoCoz(donem.son))
  const gunGider = gunlukGider(islemler.filter((i) => i.tarih >= donem.bas && i.tarih <= donem.son &&
    (kategori === undefined || (i.kategoriId ?? null) === kategori)), kategoriler)
  const isi = isiDuzeyleri(gunGider)
  const seciliKategori = r.kategoriler.find((k) => k.kategoriId === kategori)
  const isiTutar = gun ? (gunGider.get(gun) ?? 0) : seciliKategori ? seciliKategori.tutar : r.gider
  const donemDegis = (n: number) => { setKayma(n); setGun(''); setKategori(undefined) }
  const akis = paraAkisi(veri, donem)
  const akisOlcegi = Math.max(1, akis.gelir, r.gider)
  // Gider geliri aşarsa sıfır çizgisi sağa kayar; aşan kısım solunda kalır.
  const akisSifiri = Math.max(0, r.gider - akis.gelir)
  const yerler = enCokYerler(veri, donem)
  const digerHesaplar = r.hesaplar.filter((h) => !borcHesabi(h.hesap.tur))

  return (
    <div className="rapor">
      <Gok baslik="Rapor" sag={
        <button type="button" className="metin-dugme" onClick={() => git('analiz')}>
          <MessageSquareText size={20} aria-hidden="true" />Yorum
        </button>
      }>
        <section className="takvim" style={{ marginTop: 20 }} aria-label="Günlere göre harcama">
          <div className="takvim-bas" style={{ paddingInline: 14 }}>
            <button type="button" className="ikon-dugme" onClick={() => donemDegis(kayma - 1)} disabled={!dahaEski} aria-label="Önceki dönem"><ChevronLeft size={22} aria-hidden="true" /></button>
            <h2 aria-live="polite">{donem.etiket}</h2>
            <button type="button" className="ikon-dugme" onClick={() => donemDegis(kayma + 1)} disabled={kayma >= 0} aria-label="Sonraki dönem"><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <Halkalar />
          <div className="takvim-govde">
            <HaftaBasligi />
            <div key={donem.bas} className="takvim-izgara">
              {gunler.map((g, n) => {
                const iso = isoTarih(g)
                const yer = haftaSirasi(gunler[0]) + n
                const capraz = (yer % 7) + Math.floor(yer / 7)
                return (
                  <button key={iso} type="button" className={`isi-gun isi-${isi.get(iso) ?? 0}`} aria-pressed={gun === iso} onClick={() => setGun(gun === iso ? '' : iso)}
                    style={{ gridColumn: n === 0 ? yer + 1 : undefined, animationDelay: `${capraz * 30}ms` }}
                    aria-label={`${uzunTarih(g)}, ${tlSade(gunGider.get(iso) ?? 0)} TL`}>
                    <i style={{ transitionDelay: `${gun ? 0 : capraz * 20}ms` }}>{g.getDate()}</i>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      </Gok>

      <div className="yuzey">
      <div className="bolum isi-ozet" aria-live="polite">
        <p className="gok-etiket">{[gun ? uzunTarih(isoCoz(gun)) : '', seciliKategori?.ad ?? ''].filter(Boolean).join(', ') || 'Bu dönem harcadığın'}</p>
        <p className="gok-tutar"><Sayac deger={isiTutar} /> TL</p>
        <p className="not">Renk koyuldukça o gün daha çok harcanmış. Güne ya da aşağıdaki kategoriye dokun.</p>
      </div>
      <div className="bolum suzgec">
        <div className="sekmeli iki" role="radiogroup" aria-label="Dönem türü">
          {TURLER.map((t) => (
            <label key={t.deger} className={tur === t.deger ? 'secili' : ''}>
              <input type="radio" name="donem-turu" checked={tur === t.deger} onChange={() => { setTur(t.deger); donemDegis(0) }} />
              {t.ad}
            </label>
          ))}
        </div>
        {suruyor && <p className="not donem-notu">Dönem sürüyor; bitmesine <b className="rakam">{kalanGun}</b> gün var.</p>}
      </div>

      {akis.adimlar.length > 0 && (
        <section className="bolum" aria-labelledby="akis-baslik">
          <h2 id="akis-baslik">Para nereye gitti</h2>
          <ol className="akis">
            <li>
              <span className="akis-ust"><span>Gelir</span><b className="rakam yesil">{tlYaz(akis.gelir)}</b></span>
              <span className="akis-yol" aria-hidden="true"><i className="gelir" style={{ left: `${(akisSifiri / akisOlcegi) * 100}%`, width: `${(akis.gelir / akisOlcegi) * 100}%` }} /></span>
            </li>
            {akis.adimlar.map((a) => (
              <li key={a.id}>
                <span className="akis-ust"><Ikon ad={a.ikon} boyut={18} /><span>{a.ad}</span><b className="rakam">{tlYaz(-a.tutar)}</b></span>
                <span className="akis-yol" aria-hidden="true"><i style={{ left: `${((akisSifiri + a.kalan) / akisOlcegi) * 100}%`, width: `${(a.tutar / akisOlcegi) * 100}%` }} /></span>
              </li>
            ))}
            <li>
              <span className="akis-ust"><span>{akis.kalan < 0 ? 'Gelirden fazla' : 'Kalan'}</span><b className={`rakam${akis.kalan < 0 ? ' kirmizi' : ''}`}>{tlYaz(akis.kalan)}</b></span>
              {akis.kalan > 0 && <span className="akis-yol" aria-hidden="true"><i className="kalan" style={{ left: 0, width: `${(akis.kalan / akisOlcegi) * 100}%` }} /></span>}
            </li>
          </ol>
          {yerler.length > 0 && (
            <>
              <h3 className="akis-yer-baslik">En çok para bıraktığın yerler</h3>
              <ul className="tarif-malzeme">
                {yerler.map((y) => <li key={y.ad}><span>{y.ad}{y.adet > 1 && <span className="soluk"> · {y.adet} kez</span>}</span><b className="rakam">{tlYaz(y.tutar)}</b></li>)}
              </ul>
            </>
          )}
          <a className="hap-bag" href="#/almasaydin"><span>Almasaydın ne olurdu</span><ChevronRight size={18} aria-hidden="true" /></a>
          <a className="hap-bag" href="#/birikim"><span>Birikim hedefi</span><ChevronRight size={18} aria-hidden="true" /></a>
        </section>
      )}

      <section className="bolum" aria-labelledby="dagilim-baslik">
        <h2 id="dagilim-baslik">Kategoriler</h2>
        {r.kategoriler.length === 0 ? (
          <p className="soluk">Bu dönemde gider yok.</p>
        ) : (
          <>
            <p className="cubuk-anahtar" aria-hidden="true"><span className="anahtar-cubuk" />bu dönem <span className="anahtar-cizgi" />önceki dönem</p>
            <ul className="dagilim secmeli">
              {r.kategoriler.map((k) => (
                <li key={k.kategoriId ?? 'yok'} className={k.tutar === 0 ? 'bos' : undefined}>
                  <button type="button" className="dagilim-dugme" aria-pressed={kategori === k.kategoriId} onClick={() => { setKategori(kategori === k.kategoriId ? undefined : k.kategoriId); setGun('') }}>
                    <span className="dagilim-ust">
                      <Ikon ad={k.ikon} boyut={18} />
                      <span className="dagilim-ad">{k.ad}</span>
                      <span className="dagilim-pay rakam">{yuzde(k.pay)}</span>
                      <span className="dagilim-tutar rakam">{tlYaz(k.tutar)}</span>
                    </span>
                    <span className="cubuk" aria-hidden="true">
                      <span className="cubuk-dolu" style={{ width: `${(k.tutar / olcek) * 100}%` }} />
                      {k.onceki > 0 && <span className="cubuk-onceki" style={{ left: `${(k.onceki / olcek) * 100}%` }} />}
                    </span>
                    <span className="dagilim-alt">
                      <span className="soluk">Önceki <span className="rakam">{tlYaz(k.onceki)}</span></span>
                      <Fark simdi={k.tutar} onceki={k.onceki} iyi={false} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <dl className="cizelge rapor-cizelge">
        <div><dt>Gelir</dt><dd className="rakam yesil">{tlSade(r.gelir)}</dd><Fark simdi={r.gelir} onceki={r.onceki.gelir} iyi /></div>
        <div><dt>Gider</dt><dd className="rakam">{tlSade(r.gider)}</dd><Fark simdi={r.gider} onceki={r.onceki.gider} iyi={false} /></div>
        <div><dt>Kalan</dt><dd className={`rakam${r.kalan < 0 ? ' kirmizi' : ''}`}>{tlSade(r.kalan)}</dd><Fark simdi={r.kalan} onceki={r.onceki.kalan} iyi /></div>
      </dl>
      <p className="bolum cizelge-notu not">Altındaki rakam önceki döneme göre fark. Transfer ve emanet sayılmaz.</p>

      {kayma === 0 && (duzenliler.length > 0 || maastanOnce.length > 0) && (
        <section className="bolum" aria-labelledby="once-baslik">
          <h2 id="once-baslik">Maaştan önce ödenecekler</h2>
          {maastanOnce.length > 0 ? (
            <ul className="odeme-listesi">
              {maastanOnce.map((o) => <OdemeSatiri key={o.anahtar} odeme={o} bugun={bugunIso} hesaplar={hesapHaritasi} />)}
            </ul>
          ) : <p className="soluk">Maaşa kadar bekleyen ödeme yok.</p>}
          <dl className="donem kucuk">
            <div className="toplam"><dt>Maaşa kadar toplam</dt><dd className="rakam">{tlYaz(plan.ozet.maastanOnce)}</dd></div>
            <div><dt>Bu maaştan ödenecek <span className="soluk">{kisaAralik(plan.maas1, plan.son)}</span></dt><dd className="rakam">{tlYaz(plan.ozet.maastanSonra)}</dd></div>
          </dl>
          <p className="not">Kart satırı o vadeye düşen ekstre borcunu gösterir; ≈ tahmin. Karta düşen taksit ve abonelik kart ödemesine dahil. Yemek kartı ve hesaplar arası aktarma sayılmaz.</p>
          <a className="metin-dugme plan-git" href="#/plan">Ödeme planı</a>
        </section>
      )}

      {r.enBuyuk.length > 0 && (
        <section className="bolum" aria-labelledby="buyuk-baslik">
          <h2 id="buyuk-baslik">En büyük {r.enBuyuk.length} gider</h2>
          <ul className="islem-listesi">
            {r.enBuyuk.map((i) => <IslemSatiri key={i.id} islem={i} hesaplar={hesapHaritasi} kategoriler={kategoriHaritasi} />)}
          </ul>
        </section>
      )}

      <section className="bolum" aria-labelledby="hesap-baslik">
        <h2 id="hesap-baslik">Hesaplar <span className="soluk">dönem başı → sonu</span></h2>
        <ul className="degisim-listesi">
          {digerHesaplar.map((h) => (
            <li key={h.hesap.id}>
              <span className="degisim-ad">{h.hesap.ad}</span>
              <span className="degisim-akis rakam soluk">{tlYaz(h.bas)} → {tlYaz(h.son)}</span>
              <span className={`degisim-fark rakam${h.degisim > 0 ? ' yesil' : h.degisim < 0 ? ' kirmizi' : ' soluk'}`}>{tlYaz(h.degisim, true)}</span>
            </li>
          ))}
        </ul>
      </section>

      {kartlar.length > 0 && (
        <section className="bolum" aria-labelledby="borc-baslik">
          <h2 id="borc-baslik">Kart ve taksit borcu</h2>
          <ul className="degisim-listesi">
            {kartlar.map((h) => {
              const bas = Math.max(0, -h.bas)
              const son = Math.max(0, -h.son)
              return (
                <li key={h.hesap.id}>
                  <span className="degisim-ad">{h.hesap.ad}</span>
                  <span className="degisim-akis rakam soluk">{tlYaz(bas)} → {tlYaz(son)}</span>
                  <span className={`degisim-fark rakam${son < bas ? ' yesil' : son > bas ? ' kirmizi' : ' soluk'}`}>{tlYaz(son - bas, true)}</span>
                </li>
              )
            })}
          </ul>
          <dl className="donem kucuk">
            <div><dt>Dönem başı borç</dt><dd className="rakam">{tlYaz(r.borc.bas)}</dd></div>
            <div className="toplam"><dt>Dönem sonu borç</dt><dd className={`rakam${r.borc.son > 0 ? ' kirmizi' : ''}`}>{tlYaz(r.borc.son)}</dd></div>
          </dl>
          <p className="not">{r.borc.son < r.borc.bas ? `Borç ${tlYaz(r.borc.bas - r.borc.son)} TL azaldı.` : r.borc.son > r.borc.bas ? `Borç ${tlYaz(r.borc.son - r.borc.bas)} TL arttı.` : 'Borç değişmedi.'}</p>
        </section>
      )}
      </div>
    </div>
  )
}
