import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { azHareket } from './hareket'
import { tlSade } from './lib/para'
import { HAFTA } from './lib/tarih'
import { geri } from './veri'

// Gökyüzü takvimi sahnesinin ortak parçaları. Stiller gokyuzu.css içinde.

/** Tutar değişince eskisinden yenisine sayar. Sayarken kuruş gösterilmez. */
export function Sayac({ deger, yaz = tlSade, sure = 500 }: { deger: number; yaz?: (kurus: number) => string; sure?: number }) {
  const [gorunen, setGorunen] = useState(deger)
  const simdi = useRef(deger)
  useEffect(() => {
    const bas = simdi.current
    if (bas === deger) return
    const bitis = azHareket() ? 0 : sure
    let ilk: number | undefined
    let kare = requestAnimationFrame(function adim(t) {
      ilk ??= t
      const p = bitis === 0 ? 1 : Math.min(1, (t - ilk) / bitis)
      simdi.current = p === 1 ? deger : Math.round((bas + (deger - bas) * (1 - (1 - p) ** 4)) / 100) * 100
      setGorunen(simdi.current)
      if (p < 1) kare = requestAnimationFrame(adim)
    })
    return () => cancelAnimationFrame(kare)
  }, [deger, sure])
  return <>{yaz(gorunen)}</>
}

export function Tepeler() {
  return (
    <svg className="gok-tepeler" viewBox="0 0 390 150" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 62C70 20 130 34 196 56S320 70 390 22V150H0Z" />
      <path d="M0 84C80 62 150 88 230 76S340 52 390 66V150H0Z" />
    </svg>
  )
}

export function Bulut({ en }: { en: number }) {
  return (
    <svg width={en} height={en * 0.54} viewBox="0 -10 100 54" aria-hidden="true">
      <path d="M18 44a16 16 0 0 1-1-32 22 22 0 0 1 41-4 17 17 0 0 1 24 10 13 13 0 0 1 1 26z" fill="currentColor" />
    </svg>
  )
}

/** Takvim yaprağının tel halkaları. */
export function Halkalar() {
  return <span className="halkalar" aria-hidden="true"><span><i /><i /></span><span><i /><i /></span></span>
}

export function HaftaBasligi() {
  return <div className="takvim-haftalar" aria-hidden="true">{HAFTA.map((h) => <span key={h}>{h}</span>)}</div>
}

/** Listede günü gösteren küçük takvim yaprağı. */
export function MiniYaprak({ ust, gun, sira = 0, odeme = false }: { ust: string; gun: number; sira?: number; odeme?: boolean }) {
  return (
    <span className={`mini-yaprak${odeme ? ' odeme' : ''}`} style={{ animationDelay: `${Math.min(sira, 6) * 70}ms` }} aria-hidden="true">
      <small>{ust}</small><b>{gun}</b>
    </span>
  )
}

/** Ana sayfaların gök bandı: başlık, sağdaki eylem ve sahne. */
export function Gok({ baslik, sag, geriVar = false, sinif = '', children }: {
  baslik: string; sag?: ReactNode; geriVar?: boolean; sinif?: string; children?: ReactNode
}) {
  return (
    <header className={`gok ${sinif}`}>
      {sinif !== 'hesap-gok' && <Tepeler />}
      <div className="gok-bas">
        {geriVar && <button type="button" className="ikon-dugme" onClick={geri} aria-label="Geri"><ChevronLeft size={24} aria-hidden="true" /></button>}
        <h1>{baslik}</h1>
        {sag}
      </div>
      {children}
    </header>
  )
}
