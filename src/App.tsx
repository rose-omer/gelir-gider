import { CalendarDays, ChartBarDecreasing, Landmark, List, Plus } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { fiyatCek } from './altinFiyat'
import { Alisveris } from './ekranlar/Alisveris'
import { Almasaydin } from './ekranlar/Almasaydin'
import { Altin } from './ekranlar/Altin'
import { Analiz } from './ekranlar/Analiz'
import { Birikim } from './ekranlar/Birikim'
import { Bugun } from './ekranlar/Bugun'
import { Butce } from './ekranlar/Butce'
import { DuzenliDuzenle, DuzenliListe } from './ekranlar/Duzenli'
import { Ekle, type Bildir } from './ekranlar/Ekle'
import { HesapDuzenle, Hesaplar } from './ekranlar/Hesaplar'
import { IceAktar } from './ekranlar/IceAktar'
import { Islemler } from './ekranlar/Islemler'
import { Plan } from './ekranlar/Plan'
import { Rapor } from './ekranlar/Rapor'
import { Yedek } from './ekranlar/Yedek'
import { Yemek } from './ekranlar/Yemek'
import { hatirlatmalariKur, ilkIzin } from './hatirlatma'
import { git, useRota, useVeri } from './veri'

interface Bildirim {
  metin: string
  geriAl?: () => void
  no: number
}

export default function App() {
  const rota = useRota()
  const veri = useVeri()
  const [bildirim, setBildirim] = useState<Bildirim | null>(null)

  const bildir: Bildir = useCallback((metin, geriAl) => setBildirim({ metin, geriAl, no: Date.now() }), [])

  useEffect(() => {
    if (!bildirim) return
    const t = setTimeout(() => setBildirim(null), 6000)
    return () => clearTimeout(t)
  }, [bildirim])

  // Altın fiyatı: açılışta ve internet gelince; en sık yarım saatte bir. Hata sessiz kalır.
  useEffect(() => {
    void fiyatCek()
    const f = () => void fiyatCek()
    addEventListener('online', f)
    return () => removeEventListener('online', f)
  }, [])

  // APK: düzenli ödeme varsa izin bir kez sorulur; veri değişince bildirimler yeniden planlanır.
  useEffect(() => {
    if (!veri) return
    const t = setTimeout(() => void ilkIzin(veri.duzenliler.length).then(() => hatirlatmalariKur(veri)).catch(() => undefined), 1500)
    return () => clearTimeout(t)
  }, [veri])

  // Gece görünümü yalnız bu cihazın tercihi; finans verisi değil, yedeğe girmez.
  const [gece, setGece] = useState(() => localStorage.getItem('gorunum') === 'gece')
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-gece', gece)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', gece ? '#14283c' : '#cfe5f5')
    localStorage.setItem('gorunum', gece ? 'gece' : 'gunduz')
    // APK: gündüz koyu, gece açık durum çubuğu simgeleri.
    if (Capacitor.isNativePlatform()) void StatusBar.setStyle({ style: gece ? Style.Dark : Style.Light })
  }, [gece])

  const yol = rota.join('/')
  useEffect(() => {
    scrollTo(0, 0)
  }, [yol])

  if (!veri) return <div className="yukleniyor" aria-busy="true" />

  const [sayfa, param, ek] = rota
  const formSayfasi = ['ekle', 'ode', 'hesap', 'ice-aktar', 'altin', 'yedek', 'duzenli', 'analiz'].includes(sayfa)
  const odenecek = sayfa === 'ode' ? veri.duzenliler.find((d) => d.id === Number(param)) : undefined
  let ekran
  if (odenecek && ek) ekran = <Ekle key={`ode/${param}/${ek}`} veri={veri} taslak={{ duzenli: odenecek, vade: ek }} bildir={bildir} />
  else if (sayfa === 'duzenli' && param) ekran = <DuzenliDuzenle key={param} veri={veri} id={param} bildir={bildir} />
  else if (sayfa === 'duzenli') ekran = <DuzenliListe veri={veri} />
  else if (sayfa === 'ekle') ekran = <Ekle key={param ?? 'yeni'} veri={veri} id={param ? Number(param) : undefined} bildir={bildir} />
  else if (sayfa === 'ice-aktar') ekran = <IceAktar veri={veri} bildir={bildir} />
  else if (sayfa === 'altin') ekran = <Altin veri={veri} bildir={bildir} />
  else if (sayfa === 'yedek') ekran = <Yedek veri={veri} bildir={bildir} />
  else if (sayfa === 'islemler') ekran = <Islemler veri={veri} />
  else if (sayfa === 'rapor') ekran = <Rapor veri={veri} />
  else if (sayfa === 'plan') ekran = <Plan veri={veri} />
  else if (sayfa === 'butce') ekran = <Butce veri={veri} bildir={bildir} />
  else if (sayfa === 'alisveris') ekran = <Alisveris veri={veri} bildir={bildir} />
  else if (sayfa === 'yemek') ekran = <Yemek veri={veri} bildir={bildir} />
  else if (sayfa === 'almasaydin') ekran = <Almasaydin veri={veri} />
  else if (sayfa === 'birikim') ekran = <Birikim veri={veri} bildir={bildir} />
  else if (sayfa === 'analiz') ekran = <Analiz key={param ?? ''} veri={veri} istenen={param} bildir={bildir} />
  else if (sayfa === 'hesaplar') ekran = <Hesaplar veri={veri} bildir={bildir} />
  else if (sayfa === 'hesap' && param) ekran = <HesapDuzenle key={param} veri={veri} id={param} bildir={bildir} />
  else ekran = <Bugun veri={veri} bildir={bildir} gece={gece} geceDegistir={() => setGece((g) => !g)} />

  const aktif = sayfa ?? ''
  return (
    <div className={`uygulama${formSayfasi ? ' form-modu' : ''}`}>
      <main>{ekran}</main>

      {bildirim && (
        <div className="bildirim" role="status" key={bildirim.no}>
          <span>{bildirim.metin}</span>
          {bildirim.geriAl && (
            <button type="button" onClick={() => { bildirim.geriAl!(); setBildirim(null) }}>Geri al</button>
          )}
        </div>
      )}

      {!formSayfasi && (
        <nav className="sekmeler" aria-label="Ana menü">
          <a href="#/" aria-current={aktif === '' ? 'page' : undefined}><CalendarDays size={22} aria-hidden="true" />Bugün</a>
          <a href="#/islemler" aria-current={aktif === 'islemler' ? 'page' : undefined}><List size={22} aria-hidden="true" />İşlemler</a>
          <button type="button" className="ekle-dugmesi" onClick={() => git('ekle')} aria-label="Kayıt ekle"><Plus size={28} aria-hidden="true" /></button>
          <a href="#/rapor" aria-current={aktif === 'rapor' ? 'page' : undefined}><ChartBarDecreasing size={22} aria-hidden="true" />Rapor</a>
          <a href="#/hesaplar" aria-current={aktif === 'hesaplar' ? 'page' : undefined}><Landmark size={22} aria-hidden="true" />Hesaplar</a>
        </nav>
      )}
    </div>
  )
}
