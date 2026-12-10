import { ChevronLeft, ChevronRight, FileDown } from 'lucide-react'
import { useState } from 'react'
import { IslemSatiri } from '../bilesenler'
import { haritalar, ozet, type IslemTuru } from '../lib/defter'
import { AYLAR, HAFTA, haftaSirasi, isoCoz, isoTarih, uzunTarih } from '../lib/tarih'
import { Gok, MiniYaprak, Sayac } from '../sahne'
import { git, type Veri } from '../veri'

type Suzgec = 'hepsi' | Exclude<IslemTuru, 'transfer'>
const SUZGECLER: { deger: Suzgec; ad: string; baslik: string }[] = [
  { deger: 'hepsi', ad: 'Hepsi', baslik: 'Gelirden gider çıkınca' },
  { deger: 'gider', ad: 'Gider', baslik: 'Harcadığın' },
  { deger: 'gelir', ad: 'Gelir', baslik: 'Gelen para' },
]

export function Islemler({ veri }: { veri: Veri }) {
  const { hesaplar, kategoriler, islemler } = veri
  const [ay, setAy] = useState(() => {
    const simdi = new Date()
    return { y: simdi.getFullYear(), a: simdi.getMonth() }
  })
  const [hesapId, setHesapId] = useState('')
  const [suzgec, setSuzgec] = useState<Suzgec>('hepsi')

  const bas = isoTarih(new Date(ay.y, ay.a, 1))
  const son = isoTarih(new Date(ay.y, ay.a + 1, 0))
  const kaydir = (n: number) => setAy(({ y, a }) => {
    const d = new Date(y, a + n, 1)
    return { y: d.getFullYear(), a: d.getMonth() }
  })

  const hid = hesapId ? Number(hesapId) : null
  const liste = islemler.filter((i) =>
    i.tarih >= bas && i.tarih <= son && (hid == null || i.hesapId === hid || i.hedefHesapId === hid))
  const toplam = ozet(liste, kategoriler, bas, son)

  const gruplar = new Map<string, typeof liste>()
  for (const i of liste) gruplar.set(i.tarih, [...(gruplar.get(i.tarih) ?? []), i])
  const { hesapHaritasi, kategoriHaritasi } = haritalar(hesaplar, kategoriler)

  const sira = SUZGECLER.findIndex((x) => x.deger === suzgec)
  const tutar = suzgec === 'gelir' ? toplam.gelir : suzgec === 'gider' ? toplam.gider : toplam.kalan
  const uyar = (tur: IslemTuru) => suzgec === 'hepsi' || tur === suzgec
  const bos = !liste.some((i) => uyar(i.tur))

  return (
    <div>
      <Gok baslik="İşlemler" sag={
        <button type="button" className="metin-dugme" onClick={() => git('ice-aktar')}><FileDown size={20} aria-hidden="true" />İçe aktar</button>
      }>
        <p className="gok-etiket">{SUZGECLER[sira].baslik}</p>
        <p className={`gok-tutar${tutar < 0 ? ' kirmizi' : ''}`}><Sayac deger={tutar} /> TL</p>
      </Gok>
      <div className="yuzey">
        <div className="bolum suzgec">
          <div className="kayan-sekme" role="group" aria-label="Tür">
            <i aria-hidden="true" style={{ transform: `translateX(${sira * 100}%)` }} />
            {SUZGECLER.map((x) => <button key={x.deger} type="button" aria-pressed={suzgec === x.deger} onClick={() => setSuzgec(x.deger)}>{x.ad}</button>)}
          </div>
          <div className="ay-secici">
            <button type="button" className="ikon-dugme" onClick={() => kaydir(-1)} aria-label="Önceki ay"><ChevronLeft size={22} aria-hidden="true" /></button>
            <span className="ay-adi" aria-live="polite">{AYLAR[ay.a]} {ay.y}</span>
            <button type="button" className="ikon-dugme" onClick={() => kaydir(1)} aria-label="Sonraki ay"><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <label className="gizli" htmlFor="hesap-suz">Hesap</label>
          <select id="hesap-suz" value={hesapId} onChange={(e) => setHesapId(e.target.value)}>
            <option value="">Tüm hesaplar</option>
            {hesaplar.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
          </select>
        </div>

        {bos && <p className="bolum soluk">{AYLAR[ay.a]} ayında {hid != null ? 'bu hesapta ' : ''}{suzgec === 'hepsi' ? 'kayıt' : suzgec} yok.</p>}
        {[...gruplar].map(([tarih, gun], n) => {
          const t = isoCoz(tarih)
          return (
            <div key={tarih} className={`katlanan${gun.some((i) => uyar(i.tur)) ? '' : ' kapali'}`}>
              <section className="gun-satiri" aria-label={uzunTarih(t)}>
                <MiniYaprak ust={HAFTA[haftaSirasi(t)]} gun={t.getDate()} sira={n} />
                <ul className="islem-listesi">
                  {gun.filter((i) => uyar(i.tur) || !gun.some((x) => uyar(x.tur))).map((i) => <IslemSatiri key={i.id} islem={i} hesaplar={hesapHaritasi} kategoriler={kategoriHaritasi} />)}
                </ul>
              </section>
            </div>
          )
        })}
      </div>
    </div>
  )
}
