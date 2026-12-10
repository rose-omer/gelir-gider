import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { Ikon } from '../ikonlar'
import { butceHesapla, kategoriGiderleri, sinirOnerisi, type Butceler, type ButceSatiri } from '../lib/butce'
import type { Kategori } from '../lib/defter'
import { tlCoz, tlYaz } from '../lib/para'
import { donemBul } from '../lib/rapor'
import { gunFarki, isoCoz, isoTarih } from '../lib/tarih'
import type { Veri } from '../veri'
import type { Bildir } from './Ekle'

const yaz = (deger: Butceler) => db.ayarlar.put({ anahtar: 'butce', deger })

export function Butce({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { kategoriler, islemler, maasGunu, butceler } = veri
  const [bugun] = useState(() => new Date())
  const [acik, setAcik] = useState<number | null>(null)
  const [girdi, setGirdi] = useState('')
  const [hata, setHata] = useState('')

  const bugunIso = isoTarih(bugun)
  const donem = donemBul('maas', bugun, maasGunu, 0)
  const onceki = donemBul('maas', bugun, maasGunu, -1)
  const satirlar = butceHesapla(kategoriler, islemler, butceler, donem, bugunIso)
  const buGider = kategoriGiderleri(islemler, kategoriler, donem)
  const eskiGider = kategoriGiderleri(islemler, kategoriler, onceki)
  const kalanGun = gunFarki(bugun, isoCoz(donem.son)) + 1
  const harcama = (id: number) => (buGider.get(id) ?? 0) + (eskiGider.get(id) ?? 0)
  const butcesiz = kategoriler
    .filter((k) => k.tur === 'gider' && !k.hesapDisi && k.id != null && !butceler[String(k.id)])
    .sort((a, b) => harcama(b.id!) - harcama(a.id!) || a.sira - b.sira)
  const toplam = satirlar.reduce((t, s) => ({ sinir: t.sinir + s.sinir, harcanan: t.harcanan + s.harcanan }), { sinir: 0, harcanan: 0 })

  function ac(k: Kategori) {
    if (acik === k.id) return setAcik(null)
    const deger = butceler[String(k.id)] ?? sinirOnerisi(buGider.get(k.id!) ?? 0, eskiGider.get(k.id!) ?? 0)
    setGirdi(deger ? tlYaz(deger) : '')
    setHata('')
    setAcik(k.id!)
  }

  async function kaydet(e: FormEvent, k: Kategori) {
    e.preventDefault()
    const kurus = tlCoz(girdi)
    if (!kurus || kurus < 100) return setHata('Sınırı TL olarak gir. Örnek: 3.000')
    const once = butceler
    await yaz({ ...butceler, [String(k.id)]: kurus })
    setAcik(null)
    bildir(`${k.ad} bütçesi ${tlYaz(kurus)} TL`, () => void yaz(once))
  }

  async function kaldir(k: Kategori) {
    const once = butceler
    const kalan = { ...butceler }
    delete kalan[String(k.id)]
    await yaz(kalan)
    setAcik(null)
    bildir(`${k.ad} bütçesi kaldırıldı`, () => void yaz(once))
  }

  const form = (k: Kategori, mevcut: boolean) => (
    <form className="butce-form" onSubmit={(e) => void kaydet(e, k)} noValidate>
      <div className="alan">
        <label htmlFor={`sinir-${k.id}`}>Dönem sınırı (TL)</label>
        <input id={`sinir-${k.id}`} className="rakam" inputMode="decimal" placeholder="örnek 3.000"
          value={girdi} onChange={(e) => setGirdi(e.target.value)} aria-invalid={hata ? true : undefined}
          aria-describedby={`sinir-not-${k.id}`} />
        <p id={`sinir-not-${k.id}`} className="not">
          Bu dönem <span className="rakam">{tlYaz(buGider.get(k.id!) ?? 0)}</span> TL,
          önceki dönem <span className="rakam">{tlYaz(eskiGider.get(k.id!) ?? 0)}</span> TL harcandı.
        </p>
      </div>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <div className="form-dugmeler">
        {mevcut && <button type="button" className="dugme ikincil" onClick={() => void kaldir(k)}>Kaldır</button>}
        <button type="submit" className="dugme">Kaydet</button>
      </div>
    </form>
  )

  const satir = (s: ButceSatiri) => {
    const k = s.kategori
    const asti = s.durum === 'asti'
    const tahminAsar = !asti && s.tahmin != null && s.tahmin > s.sinir
    return (
      <li key={k.id} className={`butce-satir durum-${s.durum}`}>
        <button type="button" className="butce-dugme" aria-expanded={acik === k.id} onClick={() => ac(k)}>
          <span className="dagilim-ust">
            <Ikon ad={k.ikon} boyut={18} />
            <span className="dagilim-ad">{k.ad}</span>
            <span className={`dagilim-pay rakam${asti || s.durum === 'dolmak' ? ' kirmizi' : ''}`}>%{Math.round(s.oran * 100)}</span>
            <span className="dagilim-tutar rakam">{tlYaz(s.harcanan)}</span>
          </span>
          <span className="cubuk" aria-hidden="true">
            <span className={`cubuk-dolu${asti ? ' asti' : ''}`} style={{ width: `${Math.min(1, s.oran) * 100}%` }} />
            <span className="cubuk-zaman" style={{ left: `${s.zamanOrani * 100}%` }} />
          </span>
          <span className="dagilim-alt">
            {asti
              ? <b className="kirmizi"><span className="rakam">{tlYaz(-s.kalan)}</span> TL aşıldı</b>
              : <span>Kalan <span className="rakam">{tlYaz(s.kalan)}</span>{s.gunluk != null && <> · günde <span className="rakam">{tlYaz(s.gunluk)}</span></>}</span>}
            {tahminAsar
              ? <span className="kirmizi">bu hızla ≈ <span className="rakam">{tlYaz(s.tahmin!)}</span></span>
              : <span className="soluk">sınır <span className="rakam">{tlYaz(s.sinir)}</span></span>}
          </span>
        </button>
        {acik === k.id && form(k, true)}
      </li>
    )
  }

  return (
    <div className="butce">
      <SayfaBasi baslik="Bütçe" geriVar />
      <p className="bolum not donem-notu">
        {donem.etiket} · bitmesine <b className="rakam">{kalanGun}</b> gün var.
      </p>

      {satirlar.length > 0 ? (
        <section className="bolum" aria-labelledby="butceli-baslik">
          <h2 id="butceli-baslik">Bu dönem</h2>
          <ul className="dagilim">{satirlar.map(satir)}</ul>
          <dl className="donem kucuk">
            <div><dt>Toplam sınır</dt><dd className="rakam">{tlYaz(toplam.sinir)}</dd></div>
            <div className="toplam"><dt>Harcanan</dt><dd className={`rakam${toplam.harcanan > toplam.sinir ? ' kirmizi' : ''}`}>{tlYaz(toplam.harcanan)}</dd></div>
          </dl>
          <p className="not">Dikey çizgi dönemin bugüne kadar geçen kısmı. Dolu çubuk çizgiyi geçtiyse harcama zamandan hızlı gidiyor.</p>
        </section>
      ) : (
        <section className="bolum ilk-adim">
          <h2>Kategoriye sınır koy</h2>
          <p>Market, yemek, akaryakıt gibi her ay değişen giderlere maaş dönemi için bir sınır koy. Bugün ekranı sınıra yaklaşınca ve aşınca uyarır; harcama girerken de söyler.</p>
        </section>
      )}

      <section className="bolum" aria-labelledby="ekle-baslik">
        <h2 id="ekle-baslik">Bütçe ekle <span className="soluk">rakam bu dönem harcanan</span></h2>
        <ul className="dagilim butce-ekle">
          {butcesiz.map((k) => {
            const bu = buGider.get(k.id!) ?? 0
            const eski = eskiGider.get(k.id!) ?? 0
            return (
              <li key={k.id} className={bu === 0 && eski === 0 ? 'bos' : undefined}>
                <button type="button" className="butce-dugme" aria-expanded={acik === k.id} onClick={() => ac(k)}>
                  <span className="dagilim-ust">
                    <Ikon ad={k.ikon} boyut={18} />
                    <span className="dagilim-ad">{k.ad}</span>
                    <span className="dagilim-tutar rakam">{tlYaz(bu)}</span>
                    <Plus size={18} aria-hidden="true" className="ok" />
                  </span>
                  {eski > 0 && (
                    <span className="dagilim-alt soluk">
                      <span>önceki dönem <span className="rakam">{tlYaz(eski)}</span></span>
                    </span>
                  )}
                </button>
                {acik === k.id && form(k, false)}
              </li>
            )
          })}
        </ul>
        <p className="not">Sınır maaş dönemi içindir. Kart harcaması alışveriş gününde sayılır; transfer ve emanet sayılmaz.</p>
      </section>
    </div>
  )
}
