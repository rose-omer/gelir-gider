// Sütun eşleştirme: genel okuyucu emin olamayınca (ya da kullanıcı isteyince) her sütunun rolü seçilir.
// Seçim banka + başlık imzasıyla profil olarak saklanır; aynı biçim tekrar gelince sorulmaz.
import { useState } from 'react'
import { SayfaBasi } from '../bilesenler'
import type { BelgeTuru } from '../lib/banka'
import {
  eslesmeTahmin, ISARET_ADI, kurumAdi, ROL_ADI, tabloOku, tarihCoz, TEK, type Eslesme, type IsaretKurali, type Rol,
} from '../lib/genel'
import { tlYaz } from '../lib/para'
import { AYLAR, isoCoz } from '../lib/tarih'

const ROLLER = Object.keys(ROL_ADI) as Rol[]

/** Rol değişince işaret kuralını uydurur: borç/alacak sütunu varsa "ayrı", B/A seçildiyse "B/A". */
function kuralUydur(e: Eslesme, yeniRol: Rol): IsaretKurali {
  const var_ = (r: Rol) => e.roller.includes(r)
  if (var_('borc') || var_('alacak')) return 'ayri'
  if (yeniRol === 'ba') return 'ba'
  if (e.isaret === 'ayri') return var_('ba') ? 'ba' : 'eksi-cikis'
  if ((e.isaret === 'ba' && !var_('ba')) || (e.isaret === 'bakiye' && !var_('bakiye'))) return 'eksi-cikis'
  return e.isaret
}

const kisaTarih = (iso: string) => {
  const d = isoCoz(iso)
  return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`
}

export function SutunEsle({ baslik, dosyaAdi, kurum, neden, tablo, basliklar, ilk, dugme, onKaydet, onVazgec }: {
  baslik: string
  dosyaAdi?: string
  kurum?: string
  neden?: string
  /** Dosyanın tablosu. Yoksa kayıtlı biçim düzenleniyor: yalnız başlık adları bilinir. */
  tablo?: string[][]
  basliklar?: string[]
  ilk: Eslesme
  dugme: string
  /** Hata metni dönerse ekranda gösterilir. */
  onKaydet: (e: Eslesme) => Promise<string | undefined>
  /** Önceki ekrana (seçim ya da önizleme) döner. */
  onVazgec: () => void
}) {
  const [e, setE] = useState<Eslesme>(ilk)
  const [hata, setHata] = useState('')
  const [yaziliyor, setYaziliyor] = useState(false)

  const adlar = tablo ? (e.baslik >= 0 ? tablo[e.baslik] : []) : (basliklar ?? [])
  const veri = tablo ? tablo.slice(e.baslik + 1) : []
  const tarihli = veri.filter((s) => s.some((h) => tarihCoz(h)))
  const ornek = (tarihli.length ? tarihli : veri.filter((s) => s.some((h) => h.trim()))).slice(0, 5)
  const genislik = Math.max(e.roller.length, adlar.length, ...ornek.map((s) => s.length))
  const sutunlar = Array.from({ length: genislik }, (_, i) => i)
    .filter((i) => (adlar[i] ?? '').trim() || ornek.some((s) => (s[i] ?? '').trim()) || (e.roller[i] ?? 'yok') !== 'yok')

  const dokum = tablo ? tabloOku(tablo, e, kurum) : null
  const tamam = e.roller.includes('tarih') && e.roller.some((r) => r === 'tutar' || r === 'borc' || r === 'alacak')
  const kurallar: IsaretKurali[] = e.isaret === 'ayri'
    ? ['ayri']
    : ['eksi-cikis', 'arti-cikis', ...(e.roller.includes('ba') ? ['ba' as const] : []), ...(e.roller.includes('bakiye') ? ['bakiye' as const] : [])]

  // Başlık satırı adayları: en az iki dolu hücreli ilk 25 satır.
  const adaylar = tablo
    ? tablo.slice(0, 25).flatMap((s, i) => (s.filter((h) => h.trim()).length >= 2 && !s.some((h) => tarihCoz(h)) ? [i] : []))
    : []
  if (tablo && e.baslik >= 0 && !adaylar.includes(e.baslik)) adaylar.unshift(e.baslik)

  function rolSec(i: number, r: Rol) {
    setE((x) => {
      const roller = [...x.roller]
      while (roller.length <= i) roller.push('yok')
      if (TEK.includes(r)) roller.forEach((y, j) => { if (y === r) roller[j] = 'yok' })
      roller[i] = r
      const yeni = { ...x, roller }
      return { ...yeni, isaret: kuralUydur(yeni, r) }
    })
  }

  async function kaydet() {
    setYaziliyor(true)
    setHata('')
    const sonuc = await onKaydet(e)
    if (sonuc) setHata(sonuc)
    setYaziliyor(false)
  }

  return (
    <div className="form-sayfa">
      <SayfaBasi baslik={baslik} geriVar />
      <section className="bolum alanlar">
        <p className="dosya-adi">
          <b>{kurumAdi(kurum) ?? 'Banka tanınmadı'}</b>
          {dosyaAdi && <span>{dosyaAdi}</span>}
        </p>
        {neden && <p className="esle-neden" role="status">{neden} Sütunları bir kez eşleştir; bu biçim tekrar gelince sorulmaz.</p>}
      </section>

      <fieldset className="bolum">
        <legend className="gizli">Belge türü</legend>
        <div className="sekmeli iki" role="radiogroup">
          {(['hesap', 'kart'] as BelgeTuru[]).map((b) => (
            <label key={b} className={e.belge === b ? 'secili' : undefined}>
              <input type="radio" name="belge" checked={e.belge === b} onChange={() => setE((x) => ({ ...x, belge: b }))} />
              {b === 'hesap' ? 'Hesap dökümü' : 'Kart ekstresi'}
            </label>
          ))}
        </div>
      </fieldset>

      {tablo && (
        <section className="bolum alanlar">
          <div className="alan">
            <label htmlFor="baslik-satiri">Başlık satırı</label>
            <select id="baslik-satiri" value={e.baslik} onChange={(x) => setE(eslesmeTahmin(tablo, Number(x.target.value)).eslesme)}>
              <option value={-1}>Başlık yok</option>
              {adaylar.map((i) => (
                <option key={i} value={i}>{`${i + 1}. satır: ${tablo[i].filter((h) => h.trim()).slice(0, 4).join(' · ')}`}</option>
              ))}
            </select>
          </div>
        </section>
      )}

      <section className="bolum">
        <h2>Sütunlar</h2>
        <ul className="sutun-listesi">
          {sutunlar.map((i) => {
            const ad = (adlar[i] ?? '').trim()
            const degerler = ornek.map((s) => (s[i] ?? '').trim()).filter(Boolean).slice(0, 3)
            return (
              <li key={i} className={(e.roller[i] ?? 'yok') === 'yok' ? 'kullanilmaz' : undefined}>
                <span className="sutun-metin">
                  <label htmlFor={`sutun-${i}`} className="sutun-ad">{ad || `${i + 1}. sütun`}</label>
                  {degerler.length > 0 && <span className="sutun-ornek rakam">{degerler.join(' · ')}</span>}
                </span>
                <select id={`sutun-${i}`} value={e.roller[i] ?? 'yok'} onChange={(x) => rolSec(i, x.target.value as Rol)}>
                  {ROLLER.map((r) => <option key={r} value={r}>{ROL_ADI[r]}</option>)}
                </select>
              </li>
            )
          })}
        </ul>
        {!tamam && <p className="hata ust-bosluk" role="alert">Tarih ve tutar (ya da borç/alacak) sütunu seçilmeli.</p>}
      </section>

      <section className="bolum alanlar">
        <div className="alan">
          <label htmlFor="isaret">Giriş mi çıkış mı</label>
          {e.isaret === 'ayri' ? (
            <p className="not">{ISARET_ADI.ayri}: borç sütunu çıkış, alacak sütunu giriş.</p>
          ) : (
            <select id="isaret" value={e.isaret} onChange={(x) => setE((y) => ({ ...y, isaret: x.target.value as IsaretKurali }))}>
              {kurallar.map((k) => <option key={k} value={k}>{ISARET_ADI[k]}</option>)}
            </select>
          )}
        </div>
      </section>

      {dokum && tamam && (
        <section className="bolum">
          <h2>Böyle okunur<span className="soluk">{dokum.satirlar.length} satır{dokum.atlanan ? ` · ${dokum.atlanan} atlandı` : ''}</span></h2>
          {dokum.satirlar.length === 0 ? (
            <p className="soluk">Bu eşleştirmeyle işlem satırı çıkmadı.</p>
          ) : (
            <ul className="esle-onizleme">
              {dokum.satirlar.slice(0, 5).map((s) => (
                <li key={s.ref}>
                  <span className="esle-tarih rakam">{kisaTarih(s.tarih)}</span>
                  <span className="esle-aciklama">{s.aciklama || 'Açıklamasız'}{s.ek && <small>{s.ek}</small>}</span>
                  <span className={`esle-tutar rakam${s.yon === 'giris' ? ' yesil' : ''}`}>
                    {s.yon === 'giris' ? tlYaz(s.tutar, true) : tlYaz(-s.tutar)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="form-alt">
        {hata && <p className="hata" role="alert">{hata}</p>}
        <div className="form-dugmeler">
          <button type="button" className="dugme ikincil" onClick={onVazgec}>Vazgeç</button>
          <button type="button" className="dugme" onClick={kaydet}
            disabled={!tamam || yaziliyor || (dokum != null && dokum.satirlar.length === 0)}>
            {dugme}
          </button>
        </div>
      </div>
    </div>
  )
}
