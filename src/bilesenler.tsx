import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Ikon } from './ikonlar'
import type { Hesap, Islem, Kategori } from './lib/defter'
import { odemeNotlari, taksitNo, type Odeme } from './lib/duzenli'
import { tlSade, tlYaz } from './lib/para'
import { AYLAR, gunFarki, isoCoz } from './lib/tarih'
import { geri, git } from './veri'

export function SayfaBasi({ baslik, geriVar = false, sag }: { baslik: string; geriVar?: boolean; sag?: ReactNode }) {
  return (
    <header className="sayfa-basi">
      {geriVar && (
        <button type="button" className="ikon-dugme" onClick={geri} aria-label="Geri">
          <ChevronLeft size={24} aria-hidden="true" />
        </button>
      )}
      <h1>{baslik}</h1>
      {sag && <div className="sayfa-basi-sag">{sag}</div>}
    </header>
  )
}

export function IslemSatiri({
  islem, hesaplar, kategoriler,
}: { islem: Islem; hesaplar: Map<number, Hesap>; kategoriler: Map<number, Kategori> }) {
  const kat = islem.kategoriId != null ? kategoriler.get(islem.kategoriId) : undefined
  const hesap = hesaplar.get(islem.hesapId)
  const transfer = islem.tur === 'transfer'
  const baslik = transfer ? 'Transfer' : (kat?.ad ?? 'Kategorisiz')
  const meta = transfer
    ? `${hesap?.ad ?? '?'} → ${hesaplar.get(islem.hedefHesapId ?? -1)?.ad ?? '?'}`
    : hesap?.ad ?? '?'
  return (
    <li>
      <button type="button" className={`islem islem-${islem.tur}`} onClick={() => git(`ekle/${islem.id}`)}>
        <span className="islem-ikon"><Ikon ad={transfer ? 'transfer' : (kat?.ikon ?? 'diger')} /></span>
        <span className="islem-metin">
          <span className="islem-baslik">{baslik}{kat?.hesapDisi && <small className="etiket">hesap dışı</small>}</span>
          <span className="islem-meta">{meta}{islem.not ? ` · ${islem.not}` : ''}</span>
        </span>
        <span className="islem-tutar rakam">
          {islem.tur === 'gelir' ? tlYaz(islem.tutar, true) : islem.tur === 'gider' ? tlYaz(-islem.tutar) : tlYaz(islem.tutar)}
        </span>
      </button>
    </li>
  )
}


const gunMetni = (fark: number) =>
  fark === 0 ? 'Bugün' : fark === 1 ? 'Yarın' : fark > 1 ? `${fark} gün sonra` : `${-fark} gün geçti`

/**
 * Düzenli ödeme ya da kart son ödemesi. `ode` verilirse tek dokunuşla "Ödedim"; verilmezse (tutarı
 * yaklaşık olanda) "Kaydet" formu açar. Ödenen kalem mühürlenir; `yeni` mühür vurulurken görünür.
 */
export function OdemeSatiri({ odeme, bugun, hesaplar, gunGoster = true, ode, yeni = false }: {
  odeme: Odeme; bugun: string; hesaplar: Map<number, Hesap>; gunGoster?: boolean; ode?: () => void; yeni?: boolean
}) {
  const v = isoCoz(odeme.tarih)
  const fark = gunFarki(isoCoz(bugun), v)
  const d = odeme.duzenli
  const hesap = d ? hesaplar.get(d.hesapId)?.ad : undefined
  const durum = odeme.odendi
    ? (odeme.kart ? (odeme.tutar > 0 ? '' : 'Borç yok') : odeme.otomatik ? `${odeme.islem?.ref ? 'Dökümden' : 'Kayıtla'} eşleşti` : '')
    : gunMetni(fark)
  const meta = [durum, hesap, d?.taksitSayisi ? `${taksitNo(d, odeme.tarih)}/${d.taksitSayisi} taksit` : ''].filter(Boolean).join(' · ')
  const gecikti = !odeme.odendi && fark < 0
  const sinif = ['odeme-kalem', odeme.odendi ? 'odendi' : '', gecikti ? 'gecikti' : '', !odeme.cikis ? 'gelir' : ''].filter(Boolean).join(' ')
  return (
    <li className={sinif}>
      {gunGoster && (
        <span className="odeme-gun" aria-hidden="true">
          <b className="rakam">{v.getDate()}</b>
          <small>{AYLAR[v.getMonth()].slice(0, 3)}</small>
        </span>
      )}
      <span className="islem-metin">
        <span className="islem-baslik">{odeme.ad}</span>
        <span className="islem-meta">{meta}</span>
        {!odeme.odendi && odemeNotlari(odeme).map((n) => <span key={n} className="plan-not">{n}</span>)}
      </span>
      <span className="odeme-sag yan">
        {(odeme.tutar > 0 || !odeme.odendi) && <span className="islem-tutar rakam">{odeme.yaklasik ? '≈ ' : ''}{tlSade(odeme.tutar, !odeme.cikis)}</span>}
        {!odeme.odendi && ode && <button type="button" className="odedim" onClick={ode} aria-label={`${odeme.ad} ödendi olarak kaydet`}>Ödedim</button>}
        {!odeme.odendi && !ode && d && (
          <button type="button" className="odedim" onClick={() => git(`ode/${d.id}/${odeme.tarih}`)} aria-label={`${odeme.ad} ödemesini kaydet`}>Kaydet</button>
        )}
        {odeme.odendi && odeme.cikis && (odeme.islem
          ? <button type="button" className={`muhur${yeni ? ' yeni' : ''}`} onClick={() => git(`ekle/${odeme.islem!.id}`)} aria-label={`${odeme.ad} ödendi, kaydını aç`}>Ödendi</button>
          : <span className={`muhur${yeni ? ' yeni' : ''}`}>Ödendi</span>)}
      </span>
    </li>
  )
}
