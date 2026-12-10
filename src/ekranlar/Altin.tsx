import { Minus, Plus, RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { fiyatCek, fiyatKaydet } from '../altinFiyat'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { adetCoz, ALTIN_TURLERI, altinToplam, fiyatDurumu, type AltinTuru, type Fiyatlar, type Varlik } from '../lib/altin'
import { tlCoz, tlYaz } from '../lib/para'
import { isoTarih } from '../lib/tarih'
import { geri, type Veri } from '../veri'
import type { Bildir } from './Ekle'

const adetYaz = (n: number) => String(n).replace('.', ',')

export function Altin({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { varliklar, fiyatlar } = veri
  const [adetler, setAdetler] = useState<Record<AltinTuru, string>>(() => {
    const t = altinToplam(varliklar, {})
    return Object.fromEntries(t.satirlar.map((s) => [s.tur, s.adet ? adetYaz(s.adet) : ''])) as Record<AltinTuru, string>
  })
  // Yalnız elle değiştirilen fiyatlar burada; diğerleri önbellekten okunur.
  const [fiyatGirdi, setFiyatGirdi] = useState<Partial<Record<AltinTuru, string>>>({})
  const [yenileniyor, setYenileniyor] = useState(false)
  const [hata, setHata] = useState('')

  const fiyatMetni = (tur: AltinTuru) => fiyatGirdi[tur] ?? (fiyatlar[tur] ? tlYaz(fiyatlar[tur].kurus) : '')
  const adetSayi = (tur: AltinTuru, ondalik: boolean) => adetCoz(adetler[tur], ondalik)

  // Ekrandaki değerlerle canlı toplam.
  const canliFiyat: Fiyatlar = {}
  const canliVarlik: Varlik[] = []
  for (const t of ALTIN_TURLERI) {
    const k = tlCoz(fiyatMetni(t.tur))
    if (k != null && k > 0) canliFiyat[t.tur] = { kurus: k, tarih: '', kaynak: 'elle' }
    canliVarlik.push({ tur: t.tur, adet: adetSayi(t.tur, t.ondalik) ?? 0 })
  }
  const canli = altinToplam(canliVarlik, canliFiyat)

  function adim(tur: AltinTuru, ondalik: boolean, yon: 1 | -1) {
    const n = adetSayi(tur, ondalik) ?? 0
    const yeni = Math.max(0, Math.round((n + yon) * 1000) / 1000)
    setAdetler({ ...adetler, [tur]: yeni ? adetYaz(yeni) : '' })
  }

  async function yenile() {
    setYenileniyor(true)
    const sayi = await fiyatCek(true)
    setYenileniyor(false)
    if (sayi > 0) {
      setFiyatGirdi({})
      bildir('Fiyatlar güncellendi')
    } else {
      bildir(navigator.onLine ? 'Fiyat alınamadı; son fiyat duruyor' : 'İnternet yok; son fiyat duruyor')
    }
  }

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    const yeniAdet = new Map<AltinTuru, number>()
    for (const t of ALTIN_TURLERI) {
      const n = adetSayi(t.tur, t.ondalik)
      if (n == null) return setHata(`${t.ad} adedini ${t.ondalik ? 'sayı olarak (2,5 gibi)' : 'tam sayı olarak'} gir.`)
      yeniAdet.set(t.tur, n)
    }
    const elle: Fiyatlar = {}
    const tarih = `${isoTarih(new Date())} ${new Date().toTimeString().slice(0, 5)}`
    for (const t of ALTIN_TURLERI) {
      const girdi = fiyatGirdi[t.tur]
      if (girdi == null || girdi.trim() === '') continue
      const k = tlCoz(girdi)
      if (k == null || k < 100) return setHata(`${t.ad} birim fiyatını TL olarak gir. Örnek: 10.250,00`)
      if (k !== fiyatlar[t.tur]?.kurus) elle[t.tur] = { kurus: k, tarih, kaynak: 'elle' }
    }
    await db.transaction('rw', db.varliklar, db.ayarlar, async () => {
      const mevcut = await db.varliklar.toArray()
      for (const t of ALTIN_TURLERI) {
        const adet = yeniAdet.get(t.tur)!
        const kayitlar = mevcut.filter((v) => v.tur === t.tur)
        const [ilk, ...fazla] = kayitlar
        if (fazla.length) await db.varliklar.bulkDelete(fazla.map((v) => v.id!))
        if (adet > 0) await db.varliklar.put({ ...ilk, tur: t.tur, adet })
        else if (ilk) await db.varliklar.delete(ilk.id!)
      }
      if (Object.keys(elle).length) await fiyatKaydet(elle)
    })
    geri()
    bildir('Altın kaydedildi')
  }

  return (
    <form className="form-sayfa" onSubmit={kaydet} noValidate>
      <SayfaBasi baslik="Altın" geriVar sag={
        <button type="button" className="metin-dugme" onClick={yenile} disabled={yenileniyor} aria-busy={yenileniyor}>
          <RefreshCw size={18} aria-hidden="true" className={yenileniyor ? 'donuyor' : undefined} />Yenile
        </button>
      } />
      <p className="bolum altin-durum">{fiyatDurumu(fiyatlar)}</p>
      <div className="bolum altin-listesi">
        {ALTIN_TURLERI.map((t) => {
          const satir = canli.satirlar.find((s) => s.tur === t.tur)!
          const gecersiz = adetSayi(t.tur, t.ondalik) == null
          return (
            <section key={t.tur} className="altin-tur" aria-labelledby={`altin-${t.tur}`}>
              <div className="altin-ust">
                <h2 id={`altin-${t.tur}`}>{t.ad}</h2>
                <span className={`rakam altin-deger${satir.adet ? '' : ' soluk'}`}>
                  {satir.adet && satir.deger != null ? `${tlYaz(satir.deger)} TL` : satir.adet ? 'fiyat yok' : '—'}
                </span>
              </div>
              <div className="altin-alanlar">
                <div className="alan">
                  <label htmlFor={`adet-${t.tur}`}>{t.ondalik ? 'Gram' : 'Adet'}</label>
                  <div className="adimli">
                    <button type="button" className="adim-dugme" onClick={() => adim(t.tur, t.ondalik, -1)}
                      disabled={!satir.adet} aria-label={`${t.ad} bir azalt`}><Minus size={20} aria-hidden="true" /></button>
                    <input id={`adet-${t.tur}`} className="rakam" inputMode={t.ondalik ? 'decimal' : 'numeric'} placeholder="0"
                      value={adetler[t.tur]} aria-invalid={gecersiz || undefined}
                      onChange={(e) => setAdetler({ ...adetler, [t.tur]: e.target.value })} />
                    <button type="button" className="adim-dugme" onClick={() => adim(t.tur, t.ondalik, 1)}
                      aria-label={`${t.ad} bir artır`}><Plus size={20} aria-hidden="true" /></button>
                  </div>
                </div>
                <div className="alan">
                  <label htmlFor={`fiyat-${t.tur}`}>Birim fiyat (TL)</label>
                  <input id={`fiyat-${t.tur}`} className="rakam" inputMode="decimal" placeholder="elle gir"
                    value={fiyatMetni(t.tur)} onChange={(e) => setFiyatGirdi({ ...fiyatGirdi, [t.tur]: e.target.value })} />
                </div>
              </div>
            </section>
          )
        })}
        <p className="not">Değer satış fiyatıyla hesaplanır; yatırım önerisi değildir. Fiyat internetten gelmezse son fiyat kalır.</p>
      </div>
      <div className="form-alt">
        {hata && <p className="hata" role="alert">{hata}</p>}
        <dl className="donem kucuk altin-toplam">
          <div className="toplam">
            <dt>Toplam{canli.eksik > 0 && <span className="soluk"> · {canli.eksik} türün fiyatı yok</span>}</dt>
            <dd className="rakam">{tlYaz(canli.toplam)} TL</dd>
          </div>
        </dl>
        <div className="form-dugmeler">
          <button type="submit" className="dugme">Kaydet</button>
        </div>
      </div>
    </form>
  )
}
