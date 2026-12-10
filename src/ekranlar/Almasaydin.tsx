import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { almasaydin, vazgecilebilir, yerAdi } from '../lib/akis'
import { haritalar } from '../lib/defter'
import { tl0, tlYaz } from '../lib/para'
import { odemePlani } from '../lib/plan'
import { donemBul } from '../lib/rapor'
import { AYLAR, isoCoz } from '../lib/tarih'
import { Gok, Halkalar, Sayac } from '../sahne'
import type { Veri } from '../veri'

const kisa = (iso: string) => { const d = isoCoz(iso); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}` }

export function Almasaydin({ veri }: { veri: Veri }) {
  const { hesaplar, kategoriler, islemler, maasGunu, fiyatlar } = veri
  const [bugun] = useState(() => new Date())
  const donemi = (kayma: number) => donemBul('maas', bugun, maasGunu, kayma)
  // Dönem yeni başladıysa önceki dönemle açılır.
  const [kayma, setKayma] = useState(() => (vazgecilebilir(veri, donemi(0)).length ? 0 : -1))
  const [secili, setSecili] = useState<ReadonlySet<number>>(() => new Set())

  const donem = donemi(kayma)
  const liste = vazgecilebilir(veri, donem)
  const { hesapHaritasi, kategoriHaritasi } = haritalar(hesaplar, kategoriler)
  const e = almasaydin(islemler.filter((i) => secili.has(i.id!)), hesaplar, odemePlani(veri, bugun))
  const gram = fiyatlar.gram

  const sec = (id: number) => setSecili((s) => {
    const y = new Set(s)
    if (!y.delete(id)) y.add(id)
    return y
  })

  return (
    <div className="almasaydin">
      <Gok baslik="Almasaydın" geriVar>
        <div className="takvim yemek-takvim">
          <div className="takvim-bas">
            <button type="button" className="ikon-dugme" onClick={() => setKayma(kayma - 1)} disabled={!islemler.some((i) => i.tarih < donem.bas)} aria-label="Önceki dönem"><ChevronLeft size={22} aria-hidden="true" /></button>
            <h2 aria-live="polite">{donem.etiket}</h2>
            <button type="button" className="ikon-dugme" onClick={() => setKayma(kayma + 1)} disabled={kayma >= 0} aria-label="Sonraki dönem"><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <Halkalar />
          <div className="takvim-govde fark-yuz">
            <p className="gok-etiket">{secili.size ? `${secili.size} harcama olmasaydı elinde` : 'Aşağıdan harcama seç'}</p>
            <p className="gok-tutar renk-vurgu"><Sayac deger={e.toplam} /> TL</p>
            <p className="soluk">Günde harcanabilir <b className="rakam">{tl0(e.gunluk[0])}</b>{e.gunluk[1] !== e.gunluk[0] && <> yerine <b className="rakam renk-yesil">{tl0(e.gunluk[1])}</b></>} TL</p>
          </div>
        </div>
      </Gok>

      <div className="yuzey">
        {secili.size > 0 && (
          <section className="bolum" aria-labelledby="etki-baslik">
            <h2 id="etki-baslik">Para nerede kalırdı</h2>
            <dl className="donem kucuk">
              {e.simdi > 0 && <div><dt>Maaşa kadar cebinde</dt><dd className="rakam yesil">{tlYaz(e.simdi, true)}</dd></div>}
              {e.sonra > 0 && <div><dt>Sonraki kart ödemesinde</dt><dd className="rakam yesil">{tlYaz(e.sonra, true)}</dd></div>}
              {e.yemek > 0 && <div><dt>Yemek kartında</dt><dd className="rakam yesil">{tlYaz(e.yemek, true)}</dd></div>}
              <div className="toplam"><dt>Senin <span className="soluk">maaşa kadar</span></dt><dd className={`rakam${e.senin[1] < 0 ? ' kirmizi' : ''}`}>{tlYaz(e.senin[1])}</dd></div>
            </dl>
            {gram && e.simdi + e.sonra > 0 && (
              <p className="not">Yemek kartı dışındaki tutar bugünkü fiyatla ≈ {((e.simdi + e.sonra) / gram.kurus).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} gram altın eder.</p>
            )}
            <button type="button" className="metin-dugme fark-temizle" onClick={() => setSecili(new Set())}>Seçimi temizle</button>
          </section>
        )}

        <section className="bolum" aria-labelledby="harcama-baslik">
          <h2 id="harcama-baslik">Vazgeçebileceğin harcamalar</h2>
          {liste.length === 0 ? <p className="soluk">Bu dönemde böyle bir harcama yok.</p> : (
            <ul className="alis-liste">
              {liste.map((i) => {
                const kat = kategoriHaritasi.get(i.kategoriId ?? -1)?.ad ?? 'Kategorisiz'
                const ad = yerAdi(i.not) || kat
                return (
                  <li key={i.id}>
                    <label className="alis-sec">
                      <input type="checkbox" checked={secili.has(i.id!)} onChange={() => sec(i.id!)} aria-label={`${ad}, ${kisa(i.tarih)}, ${tlYaz(i.tutar)} TL`} />
                      <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
                      <span className="alis-metin">
                        <span className="alis-ad">{ad}</span>
                        <span className="alis-meta">{[kisa(i.tarih), ad === kat ? '' : kat, hesapHaritasi.get(i.hesapId)?.ad].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="alis-tutar"><span className="rakam">{tlYaz(i.tutar)}</span></span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="not">Kira, fatura, taksit, abonelik ve sağlık burada yok. Seçim kayıtlarını değiştirmez.</p>
        </section>
      </div>
    </div>
  )
}
