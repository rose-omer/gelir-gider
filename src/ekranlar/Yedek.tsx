import { Capacitor } from '@capacitor/core'
import { FileLock2 } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { coz, sayilar, sifrele, sonYedekMetni, tarihYaz, YedekHatasi, zarfOku, type Tablolar } from '../lib/yedek'
import { geri, type Veri } from '../veri'
import { tablolariOku, tablolariYaz, yedekVer } from '../yedekIO'
import type { Bildir } from './Ekle'

const EN_KISA = 8
const hataMetni = (e: unknown) => (e instanceof YedekHatasi ? e.message : 'Beklenmeyen bir hata oldu. Tekrar dene.')

interface Acilan {
  olusturma: string
  tablolar: Tablolar
}

export function Yedek({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const apk = Capacitor.isNativePlatform()

  // Yedek al
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [alHata, setAlHata] = useState('')
  const [aliniyor, setAliniyor] = useState(false)

  // Geri yükle
  const [dosya, setDosya] = useState<{ ad: string; metin: string } | null>(null)
  const [yukParola, setYukParola] = useState('')
  const [yukHata, setYukHata] = useState('')
  const [aciliyor, setAciliyor] = useState(false)
  const [acilan, setAcilan] = useState<Acilan | null>(null)
  const [onay, setOnay] = useState(false)

  async function yedekAl(e: FormEvent) {
    e.preventDefault()
    setAlHata('')
    if (parola.length < EN_KISA) return setAlHata(`Parola en az ${EN_KISA} karakter olsun.`)
    if (parola !== tekrar) return setAlHata('İki parola aynı değil.')
    setAliniyor(true)
    try {
      const metin = await sifrele(await tablolariOku(), parola)
      const ad = await yedekVer(metin)
      if (ad) {
        setParola('')
        setTekrar('')
        bildir(apk ? 'Yedek hazır' : `${ad} indirildi`)
      }
    } catch (err) {
      setAlHata(hataMetni(err))
    } finally {
      setAliniyor(false)
    }
  }

  async function dosyaSec(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    setYukHata('')
    setAcilan(null)
    setOnay(false)
    if (!f) return
    if (f.size > 50 * 1024 * 1024) return setYukHata('Dosya çok büyük; bu bir yedek değil.')
    const metin = await f.text()
    try {
      zarfOku(metin)
      setDosya({ ad: f.name, metin })
    } catch (err) {
      setDosya(null)
      setYukHata(hataMetni(err))
    }
  }

  async function ac(e: FormEvent) {
    e.preventDefault()
    if (!dosya) return
    setYukHata('')
    setAciliyor(true)
    try {
      setAcilan(await coz(dosya.metin, yukParola))
    } catch (err) {
      setYukHata(hataMetni(err))
    } finally {
      setAciliyor(false)
    }
  }

  async function yerineYaz() {
    if (!acilan) return
    if (!onay) return setOnay(true)
    try {
      await tablolariYaz(acilan.tablolar, acilan.olusturma)
      geri()
      bildir('Yedek geri yüklendi')
    } catch {
      setYukHata('Yazılamadı; mevcut veri değişmedi.')
      setOnay(false)
    }
  }

  const s = acilan ? sayilar(acilan.tablolar) : null
  const simdi = { hesap: veri.hesaplar.length, islem: veri.islemler.length }

  return (
    <div className="form-sayfa yedek">
      <SayfaBasi baslik="Yedek" geriVar />

      <form className="bolum" onSubmit={yedekAl} noValidate aria-labelledby="yedek-al">
        <h2 id="yedek-al">Yedek al</h2>
        <p className="yedek-son">{sonYedekMetni(veri.sonYedek)}</p>
        <div className="alanlar">
          <div className="alan">
            <label htmlFor="parola">Parola</label>
            <input id="parola" type="password" autoComplete="new-password" value={parola} onChange={(e) => setParola(e.target.value)} />
          </div>
          <div className="alan">
            <label htmlFor="parola-tekrar">Parola (tekrar)</label>
            <input id="parola-tekrar" type="password" autoComplete="new-password" value={tekrar} onChange={(e) => setTekrar(e.target.value)} />
          </div>
        </div>
        <p className="not">Bütün veri bu parolayla şifrelenir (AES-GCM). Parolayı unutursan yedek açılmaz; kimse açamaz.</p>
        {alHata && <p className="hata ust-bosluk" role="alert">{alHata}</p>}
        <button type="submit" className="dugme tam" disabled={aliniyor} aria-busy={aliniyor}>
          {aliniyor ? 'Şifreleniyor…' : apk ? 'Yedeği oluştur ve gönder' : 'Yedeği indir'}
        </button>
        <p className="not">{apk ? 'Paylaş menüsünden Drive’a ya da kendine WhatsApp ile gönder.' : 'İndirilen .ggy dosyasını Drive’a koy.'}</p>
      </form>

      <section className="bolum" aria-labelledby="geri-yukle">
        <h2 id="geri-yukle">Geri yükle</h2>
        <label className="kaynak">
          <span className="islem-ikon"><FileLock2 size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="islem-metin">
            <span className="islem-baslik">{dosya ? dosya.ad || 'Seçilen dosya' : 'Yedek dosyasını seç'}</span>
            <span className="islem-meta">{dosya ? 'Başka dosya için dokun' : '.ggy dosyası'}</span>
          </span>
          <input type="file" onChange={dosyaSec} />
        </label>

        {dosya && !acilan && (
          <form onSubmit={ac} noValidate className="alanlar ust-bosluk">
            <div className="alan">
              <label htmlFor="yuk-parola">Yedeğin parolası</label>
              <input id="yuk-parola" type="password" autoComplete="current-password" value={yukParola} onChange={(e) => setYukParola(e.target.value)} />
            </div>
            <button type="submit" className="dugme ikincil tam" disabled={aciliyor || !yukParola} aria-busy={aciliyor}>
              {aciliyor ? 'Açılıyor…' : 'Yedeği aç'}
            </button>
          </form>
        )}

        {yukHata && <p className="hata ust-bosluk" role="alert">{yukHata}</p>}

        {acilan && s && (
          <div className="yedek-onizleme">
            <p className="yedek-son">Yedek tarihi: <b>{tarihYaz(new Date(acilan.olusturma))}</b></p>
            <dl className="cizelge onizleme-ozet">
              <div><dt>Hesap</dt><dd className="rakam">{s.hesap}</dd></div>
              <div><dt>İşlem</dt><dd className="rakam">{s.islem}</dd></div>
              <div><dt>Altın türü</dt><dd className="rakam">{s.altin}</dd></div>
            </dl>
            <p className="uyari" role={onay ? 'alert' : undefined}>
              Bu telefondaki veri ({simdi.hesap} hesap, {simdi.islem} işlem) silinir, yerine yedek yazılır.
              {onay ? ' Emin misin? Geri alınamaz.' : ' Gerekirse önce yukarıdan şimdiki verinin yedeğini al.'}
            </p>
            <div className="form-dugmeler">
              <button type="button" className="dugme ikincil" onClick={() => { setAcilan(null); setOnay(false) }}>Vazgeç</button>
              <button type="button" className="dugme" onClick={yerineYaz}>{onay ? 'Eminim, yaz' : 'Yerine yaz'}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
