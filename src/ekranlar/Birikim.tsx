import { ChevronRight } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { db } from '../db'
import { birikimDurumu } from '../lib/akis'
import { altinToplam } from '../lib/altin'
import { tlCoz, tlSade, tlYaz } from '../lib/para'
import { odemePlani, seninPara } from '../lib/plan'
import { donemBul } from '../lib/rapor'
import { Gok, Sayac } from '../sahne'
import { git, type Veri } from '../veri'
import type { Bildir } from './Ekle'

const ANAHTAR = 'birikimHedefi'
const yaz = (deger: number | undefined) => (deger ? db.ayarlar.put({ anahtar: ANAHTAR, deger }) : db.ayarlar.delete(ANAHTAR))

export function Birikim({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { birikimHedefi, varliklar, fiyatlar, maasGunu } = veri
  const [bugun] = useState(() => new Date())
  const plan = odemePlani(veri, bugun)
  const b = birikimDurumu(veri, donemBul('maas', bugun, maasGunu, -1), plan)
  const hedef = birikimHedefi ?? b.oneri
  const altin = altinToplam(varliklar, fiyatlar)
  const [girdi, setGirdi] = useState(() => (hedef ? tlSade(hedef) : ''))
  const [hata, setHata] = useState('')

  const eksik = hedef ? Math.max(0, hedef - b.kenarda) : 0

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    const kurus = tlCoz(girdi)
    if (!kurus) return setHata('Hedefi TL olarak yaz. Örnek: 30.000')
    setHata('')
    const once = birikimHedefi
    await yaz(kurus)
    bildir(`Nakit hedefi ${tlSade(kurus)} TL`, () => void yaz(once))
  }

  return (
    <div className="birikim">
      <Gok baslik="Birikim" geriVar>
        <p className="gok-etiket birikim-etiket">Kenardaki nakit</p>
        <p className="gok-tutar"><Sayac deger={b.kenarda} /> TL</p>
        {hedef != null && (
          <>
            <div className="su birikim-su" role="img" aria-label={`Hedefin yüzde ${Math.min(100, Math.floor((Math.max(0, b.kenarda) / hedef) * 100))} kadarı`}>
              <i style={{ transform: `translateX(${Math.min(1, Math.max(0, b.kenarda) / hedef) * 100 - 100}%)` }} />
            </div>
            <p className="gok-etiket">{eksik ? `${tlSade(hedef)} TL hedefe ${tlSade(eksik)} TL var` : `${tlSade(hedef)} TL hedef tamam`}</p>
          </>
        )}
      </Gok>

      <div className="yuzey">
        {!b.hesapVar && (
          <section className="bolum ilk-adim">
            <h2>Parayı ayrı bir hesapta tut</h2>
            <p>Türü "Birikim" olan bir hesap ekle. Oraya aktardığın para günlük harcanabilir tutara girmez; burada hedefe sayılır.</p>
            <button type="button" className="dugme" onClick={() => git('hesap/yeni')}>Birikim hesabı ekle</button>
          </section>
        )}

        <section className="bolum" aria-labelledby="ayir-baslik">
          <h2 id="ayir-baslik">Bu maaştan ne kalır</h2>
          {b.ayrilabilir == null || b.gunlukHarcama == null ? (
            <p className="soluk">Tahmin için önceki maaş döneminde en az bir haftalık kayıt gerekir.</p>
          ) : (
            <>
              <dl className="donem kucuk">
                <div><dt>Ödemelerden sonra senin</dt><dd className="rakam">{tlYaz(seninPara(plan.ozet))}</dd></div>
                <div><dt>Geçen dönemki hızla harcama</dt><dd className="rakam">≈ {tlYaz(b.ayrilabilir - seninPara(plan.ozet))}</dd></div>
                <div className="toplam"><dt>{b.ayrilabilir < 0 ? 'Eksik kalır' : 'Kenara kalır'}</dt><dd className={`rakam ${b.ayrilabilir < 0 ? 'kirmizi' : 'yesil'}`}>≈ {tlYaz(Math.abs(b.ayrilabilir))}</dd></div>
              </dl>
              <p className="not">
                Geçen dönem düzenli ödemeler dışında günde ≈ {tlSade(Math.round(b.gunlukHarcama / 100) * 100)} TL harcadın; yemek kartı sayılmadı.
                {eksik > 0 && b.ayrilabilir > 0 && (b.ayrilabilir >= eksik ? ' Kalanı kenara ayırırsan hedef dolar.' : ` Kalanı kenara ayırırsan hedefe ≈ ${tlSade(Math.round((eksik - b.ayrilabilir) / 100) * 100)} TL kalır.`)}
                {b.ayrilabilir < 0 && ' Bu hızla birikim olmaz; önce harcamayı azalt.'}
              </p>
            </>
          )}
          <a className="hap-bag" href="#/almasaydin"><span>Almasaydın ne olurdu</span><ChevronRight size={18} aria-hidden="true" /></a>
        </section>

        <section className="bolum" aria-labelledby="hedef-baslik">
          <h2 id="hedef-baslik">Nakit hedefi</h2>
          <form className="butce-form" onSubmit={(e) => void kaydet(e)} noValidate>
            <div className="alan">
              <label htmlFor="hedef">Kenarda durmasını istediğin para (TL)</label>
              <input id="hedef" className="rakam" inputMode="decimal" value={girdi} onChange={(e) => setGirdi(e.target.value)} placeholder="örnek 30.000"
                aria-invalid={hata ? true : undefined} aria-describedby={hata ? 'hedef-not hedef-hata' : 'hedef-not'} />
              <p id="hedef-not" className="not">{b.oneri ? `Öneri: bir aylık giderin, ≈ ${tlSade(b.oneri)} TL.` : 'Bir aylık giderin iyi bir başlangıçtır.'}{birikimHedefi == null && b.oneri ? ' Henüz kaydetmedin.' : ''}</p>
            </div>
            {hata && <p id="hedef-hata" className="hata" role="alert">{hata}</p>}
            <div className="form-dugmeler"><button type="submit" className="dugme">Hedefi kaydet</button></div>
          </form>
        </section>

        <section className="bolum" aria-labelledby="birikim-altin">
          <h2 id="birikim-altin">Nakit ve altın</h2>
          <dl className="donem kucuk">
            <div><dt>Kenardaki nakit</dt><dd className="rakam">{tlYaz(b.kenarda)}</dd></div>
            <div><dt>Altın</dt><dd className="rakam">≈ {tlYaz(altin.toplam)}</dd></div>
            <div className="toplam"><dt>Toplam birikim</dt><dd className="rakam">≈ {tlYaz(b.kenarda + altin.toplam)}</dd></div>
          </dl>
          <p className="not">Altın mı nakit mi kararı senin; uygulama yatırım önerisi vermez.</p>
        </section>
      </div>
    </div>
  )
}
