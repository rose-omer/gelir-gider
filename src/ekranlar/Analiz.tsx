import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { anahtarDurumu, anahtarKaydet, anahtarSil, analizAcik, yerelTasiyici, type AnahtarDurumu } from '../gizliAnahtar'
import {
  analizEkle, AnalizHatasi, analizIste, analizlerOku, analizOzeti, EN_UZUN_SORU, GUNLUK_SINIR, HAFTA_GOREVI, istekGovdesi, kalanHak,
  modelGecerli, modelTemizle, sayacArtir, SORU_GOREVI, VARSAYILAN_MODEL, YORUM_GOREVI, type AnalizKaydi, type IstekGovdesi,
} from '../lib/analiz'
import { alinacakTutar, alirsan, alirsanGiden, gizliOku, haftaOzeti, harcamaDetayi } from '../lib/analizVeri'
import { adNormal } from '../lib/alisveris'
import { tl0, tlYaz } from '../lib/para'
import { odemePlani } from '../lib/plan'
import { isoTarih } from '../lib/tarih'
import type { Veri } from '../veri'
import type { Bildir } from './Ekle'

const zamanYaz = (ms: number) =>
  new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

type Mod = 'yorum' | 'soru' | 'hafta'
const MODLAR: { deger: Mod; ad: string }[] = [
  { deger: 'yorum', ad: 'Yorum' },
  { deger: 'soru', ad: 'Soru sor' },
  { deger: 'hafta', ad: 'Hafta' },
]
const ORNEK_SORULAR = ['Bu dönem benzine ne verdim?', 'En gereksiz harcamam ne?', '2.000 TL’lik ayakkabı alırsam ne olur?']

const UCRETSIZ_UYARI = 'Ücretsiz katmanda Google gönderilen veriyi ürün geliştirmede kullanabilir ve insanlar okuyabilir; ücretli katmanda kullanılmaz.'

export function Analiz({ veri, istenen, bildir }: { veri: Veri; istenen?: string; bildir: Bildir }) {
  if (!analizAcik()) {
    return (
      <div className="form-sayfa analiz">
        <SayfaBasi baslik="Yapay zekâ yorumu" geriVar />
        <section className="bolum" aria-labelledby="kapali-baslik">
          <h2 id="kapali-baslik">Yalnız Android uygulamasında</h2>
          <p className="analiz-metin">
            Harcama yorumu Gemini ile yalnız telefondaki Android uygulamasında çalışır. Bu web sürümünde
            anahtar istenmez ve veri hiçbir yere gönderilmez.
          </p>
        </section>
      </div>
    )
  }
  return <AnalizApk veri={veri} ilkMod={MODLAR.find((m) => m.deger === istenen)?.deger ?? 'yorum'} bildir={bildir} />
}

interface Onizleme {
  govde: IstekGovdesi
  model: string
  veriAz: boolean
  baslik?: string
  /** Verideki işyeri adları; işareti kaldırılan ad gönderilmez. */
  yerler: string[]
}

function AnalizApk({ veri, ilkMod, bildir }: { veri: Veri; ilkMod: Mod; bildir: Bildir }) {
  const ayar = useLiveQuery(async () => {
    const [a, s, m, g] = await Promise.all(['analizler', 'analizSayaci', 'analizModeli', 'analizGizliYerler'].map((k) => db.ayarlar.get(k)))
    return {
      gizli: gizliOku(g?.deger),
      analizler: analizlerOku(a?.deger),
      sayac: s?.deger,
      model: typeof m?.deger === 'string' && modelGecerli(m.deger) ? m.deger : VARSAYILAN_MODEL,
    }
  })
  const [anahtar, setAnahtar] = useState<AnahtarDurumu | null>(null)
  const [anahtarHata, setAnahtarHata] = useState('')
  useEffect(() => {
    anahtarDurumu().then(setAnahtar, () => setAnahtarHata('Güvenli depo okunamadı.'))
  }, [])

  const [onizleme, setOnizleme] = useState<Onizleme | null>(null)
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [hata, setHata] = useState('')
  const [bugunTarih] = useState(() => new Date())
  const bugun = isoTarih(bugunTarih)
  const [mod, setMod] = useState(ilkMod)
  const [soru, setSoru] = useState('')

  if (!ayar) return <div className="yukleniyor" aria-busy="true" />
  const kalan = kalanHak(ayar.sayac, bugun)
  const anahtarVar = anahtar?.var === true

  const alinacak = mod === 'soru' ? alinacakTutar(soru) : null
  const etki = alinacak ? alirsan(alinacak, odemePlani(veri, bugunTarih).ozet) : null
  const hafta = mod === 'hafta' ? haftaOzeti(veri, bugunTarih) : null

  function kur(gizli: string[]): Onizleme {
    const model = ayar!.model
    if (mod === 'hafta') {
      const tam = haftaOzeti(veri, bugunTarih)
      return {
        govde: istekGovdesi(haftaOzeti(veri, bugunTarih, gizli).giden, HAFTA_GOREVI), model, veriAz: false,
        baslik: `Hafta: ${tam.hafta.etiket}`, yerler: tam.giden.yerler.map((y) => y.yer),
      }
    }
    const o = analizOzeti(veri, bugunTarih)
    const tam = harcamaDetayi(veri, bugunTarih)
    const giden = {
      ...o, ...harcamaDetayi(veri, bugunTarih, gizli),
      ...(veri.birikimHedefi ? { nakitHedefi: veri.birikimHedefi / 100 } : {}),
      ...(etki ? { satinAlma: alirsanGiden(etki) } : {}),
    }
    const s = mod === 'soru' ? soru.trim() : ''
    return {
      govde: istekGovdesi(giden, s ? SORU_GOREVI : YORUM_GOREVI, s), model, veriAz: o.veriAz, ...(s ? { baslik: s } : {}),
      yerler: [...new Map([...tam.yerlerBuDonem, ...tam.yerlerOncekiDonem].map((y) => [adNormal(y.yer), y.yer])).values()],
    }
  }

  function hazirla() {
    if (mod === 'soru' && soru.trim().length < 5) return setHata('Önce sorunu yaz.')
    setHata('')
    setOnizleme(kur(ayar!.gizli))
  }

  async function yerGizle(yer: string) {
    const k = adNormal(yer)
    const gizli = ayar!.gizli.includes(k) ? ayar!.gizli.filter((x) => x !== k) : [...ayar!.gizli, k]
    await db.ayarlar.put({ anahtar: 'analizGizliYerler', deger: JSON.stringify(gizli) })
    setOnizleme(kur(gizli))
  }

  function modSec(m: Mod) {
    setMod(m)
    setOnizleme(null)
    setHata('')
  }

  async function gonder() {
    if (!onizleme || !anahtarVar || gonderiliyor || kalan <= 0) return
    setGonderiliyor(true)
    setHata('')
    try {
      const yorum = await analizIste(onizleme.govde, onizleme.model, yerelTasiyici)
      const kayit: AnalizKaydi = { tarih: Date.now(), model: onizleme.model, metin: yorum.metin, ...(yorum.kesildi ? { kesildi: true } : {}), ...(onizleme.baslik ? { baslik: onizleme.baslik } : {}) }
      await db.transaction('rw', db.ayarlar, async () => {
        const [a, s] = await Promise.all([db.ayarlar.get('analizler'), db.ayarlar.get('analizSayaci')])
        await db.ayarlar.bulkPut([
          { anahtar: 'analizler', deger: JSON.stringify(analizEkle(analizlerOku(a?.deger), kayit)) },
          { anahtar: 'analizSayaci', deger: sayacArtir(s?.deger, isoTarih(new Date())) },
        ])
      })
      setOnizleme(null)
      setSoru('')
      bildir(mod === 'soru' ? 'Cevap geldi' : 'Yorum geldi')
    } catch (e) {
      setHata(e instanceof AnalizHatasi ? e.message : 'Yorum kaydedilemedi. Yeniden dene.')
    } finally {
      setGonderiliyor(false)
    }
  }

  async function yorumSil(tarih: number) {
    await db.transaction('rw', db.ayarlar, async () => {
      const a = await db.ayarlar.get('analizler')
      const liste = analizlerOku(a?.deger).filter((x) => x.tarih !== tarih)
      await db.ayarlar.put({ anahtar: 'analizler', deger: JSON.stringify(liste) })
    })
    bildir('Yorum silindi')
  }

  const ayarlar = (
    <AnahtarAyarlari key="ayar" anahtar={anahtar} hataMetni={anahtarHata} model={ayar.model} bildir={bildir}
      degisti={(d) => { setAnahtar(d); setOnizleme(null) }} />
  )

  return (
    <div className="form-sayfa analiz">
      <SayfaBasi baslik="Yapay zekâ yorumu" geriVar />

      {anahtar && !anahtarVar && ayarlar}

      <section className="bolum" aria-labelledby="iste-baslik">
        <div className="sekmeli" role="radiogroup" aria-label="Ne istiyorsun">
          {MODLAR.map((m) => (
            <label key={m.deger} className={mod === m.deger ? 'secili' : ''}>
              <input type="radio" name="analiz-mod" checked={mod === m.deger} onChange={() => modSec(m.deger)} disabled={gonderiliyor} />
              {m.ad}
            </label>
          ))}
        </div>
        <h2 id="iste-baslik" className="analiz-baslik">{mod === 'yorum' ? 'Harcamamı yorumla' : mod === 'soru' ? 'Sorunu yaz' : hafta!.hafta.etiket}</h2>

        {mod === 'soru' && (
          <>
            <div className="alan">
              <label htmlFor="analiz-soru">Soru</label>
              <textarea id="analiz-soru" rows={3} maxLength={EN_UZUN_SORU} value={soru} disabled={!!onizleme}
                onChange={(e) => { setSoru(e.target.value); setHata('') }} aria-describedby="soru-not" />
              <p className="not" id="soru-not">Yazdığın metin olduğu gibi gider; kişi adı yazma.</p>
            </div>
            {!soru && (
              <ul className="ornek-sorular" aria-label="Örnek sorular">
                {ORNEK_SORULAR.map((s) => <li key={s}><button type="button" className="metin-dugme" onClick={() => setSoru(s)}>{s}</button></li>)}
              </ul>
            )}
            {etki && (
              <dl className="donem kucuk" aria-live="polite">
                <div><dt>Bugün peşin alırsan</dt><dd className="rakam">{tlYaz(-etki.tutar)}</dd></div>
                <div><dt>Günde harcanabilir</dt><dd className="rakam">{tl0(etki.gunluk[0])} → {tl0(etki.gunluk[1])}</dd></div>
                <div className="toplam"><dt>Maaşa kadar senin</dt><dd className={`rakam${etki.senin[1] < 0 ? ' kirmizi' : ''}`}>{tlYaz(etki.senin[1])}</dd></div>
              </dl>
            )}
          </>
        )}

        {hafta && (
          <>
            <dl className="donem kucuk">
              <div className="toplam"><dt>Harcanan</dt><dd className="rakam">{tlYaz(hafta.rapor.gider)}</dd></div>
              <div><dt>Vazgeçebileceğin</dt><dd className="rakam">{tlYaz(hafta.vazgecilebilir)}</dd></div>
              {hafta.oncekiTam && <div><dt>Önceki hafta</dt><dd className="rakam">{tlYaz(hafta.rapor.onceki.gider)}</dd></div>}
            </dl>
            {hafta.rapor.gider > 0 && (
              <ul className="tarif-malzeme">
                {hafta.rapor.kategoriler.filter((k) => k.tutar > 0).slice(0, 5).map((k) => <li key={k.kategoriId ?? 'yok'}><span>{k.ad}</span><b className="rakam">{tlYaz(k.tutar)}</b></li>)}
              </ul>
            )}
          </>
        )}

        <p className="not">
          {mod === 'hafta'
            ? 'Gemini’ye bu haftanın harcamaları ve önceki haftanın toplamları gider. '
            : 'Gemini’ye son üç dönemin özeti, kart borcu ve son iki dönemin harcamaları gider. '}
          İşyeri adı yalnız kredi kartı ve yemek kartından alınır. Hesap bakiyesi, IBAN, kart numarası ve emanet gitmez.
        </p>
        <p className="analiz-hak">
          {kalan > 0
            ? <>Bugün <b className="rakam">{kalan}</b> hakkın var <span className="soluk">(günde {GUNLUK_SINIR})</span></>
            : <>Bugünkü {GUNLUK_SINIR} hakkın bitti. Yarın yeniden dene.</>}
        </p>

        {!onizleme && (
          <button type="button" className="dugme tam" onClick={hazirla} disabled={kalan <= 0 || hafta?.rapor.gider === 0}>
            {mod === 'soru' ? 'Soruyu hazırla' : 'Yorumu hazırla'}
          </button>
        )}
        {!onizleme && anahtar && !anahtarVar && <p className="not">Gidecek metni anahtarsız da görebilirsin; göndermek için anahtar gerekir.</p>}
        {!onizleme && hata && <p className="hata" role="alert">{hata}</p>}
        {!onizleme && <p className="not">Gidecek metni görmeden hiçbir şey gönderilmez.</p>}

        {onizleme && (
          <div className="analiz-onizleme">
            {onizleme.veriAz && (
              <p className="analiz-az">Tamamlanmış bir maaş dönemi kadar veri yok; yorum zayıf olabilir.</p>
            )}
            {onizleme.yerler.length > 0 && (
              <details className="giden-yerler">
                <summary>Giden işyeri adları <span className="soluk">{onizleme.yerler.filter((y) => !ayar.gizli.includes(adNormal(y))).length} / {onizleme.yerler.length}</span></summary>
                <p className="not">Kişi adı görürsen işaretini kaldır: tutar gider, ad gitmez. Seçimin saklanır.</p>
                <ul className="alis-liste">
                  {onizleme.yerler.map((y) => (
                    <li key={adNormal(y)}>
                      <label className="alis-sec">
                        <input type="checkbox" checked={!ayar.gizli.includes(adNormal(y))} disabled={gonderiliyor} onChange={() => void yerGizle(y)} />
                        <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
                        <span className="alis-metin"><span className="alis-ad">{y}</span></span>
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <h3 id="onizleme-baslik">Gönderilecek metnin tamamı</h3>
            <p className="not ust-sifir">
              Alıcı: generativelanguage.googleapis.com · model <b>{onizleme.model}</b>
            </p>
            <div className="onizleme-kutu" tabIndex={0} role="region" aria-labelledby="onizleme-baslik">
              <p className="onizleme-etiket">Talimat</p>
              <pre>{onizleme.govde.systemInstruction.parts[0].text}</pre>
              <p className="onizleme-etiket">Veri</p>
              <pre>{onizleme.govde.contents[0].parts[0].text}</pre>
            </div>
            {hata && <p className="hata ust-bosluk" role="alert">{hata}</p>}
            {!anahtarVar && <p className="not">Göndermek için önce yukarıdan Gemini anahtarını kaydet.</p>}
            <div className="form-dugmeler ust-bosluk">
              <button type="button" className="dugme ikincil" onClick={() => { setOnizleme(null); setHata('') }} disabled={gonderiliyor}>
                Vazgeç
              </button>
              <button type="button" className="dugme" onClick={gonder} disabled={!anahtarVar || gonderiliyor || kalan <= 0} aria-busy={gonderiliyor}>
                {gonderiliyor ? 'Gönderiliyor…' : 'Gönder'}
              </button>
            </div>
          </div>
        )}
      </section>

      {ayar.analizler.length > 0 && (
        <section className="bolum" aria-labelledby="yorumlar-baslik">
          <h2 id="yorumlar-baslik">Yorumlar <span className="soluk">son {ayar.analizler.length}</span></h2>
          <ul className="yorum-listesi">
            {ayar.analizler.map((a, n) => (
              <li key={a.tarih}>
                <details open={n === 0}>
                  <summary>
                    <span className="yorum-tarih rakam">{a.baslik ?? zamanYaz(a.tarih)}</span>
                    <span className="yorum-model soluk">{a.baslik ? `${zamanYaz(a.tarih)} · ` : ''}{a.model}</span>
                  </summary>
                  <p className="yorum-metni">{a.metin}</p>
                  {a.kesildi && <p className="not">Cevap uzunluk sınırında kesildi.</p>}
                  <div className="yorum-alt">
                    <p className="not">Yapay zekâ yorumu; rakamları Rapor’la karşılaştır. Yatırım tavsiyesi değildir.</p>
                    <button type="button" className="metin-dugme" onClick={() => void yorumSil(a.tarih)}
                      aria-label={`${zamanYaz(a.tarih)} yorumunu sil`}>Sil</button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(!anahtar || anahtarVar) && ayarlar}
    </div>
  )
}

function AnahtarAyarlari({ anahtar, hataMetni, model, bildir, degisti }: {
  anahtar: AnahtarDurumu | null
  hataMetni: string
  model: string
  bildir: Bildir
  degisti: (d: AnahtarDurumu) => void
}) {
  const [girdi, setGirdi] = useState('')
  const [hata, setHata] = useState('')
  const [isliyor, setIsliyor] = useState(false)
  const [silOnay, setSilOnay] = useState(false)
  const [modelGirdi, setModelGirdi] = useState(model)
  const [modelHata, setModelHata] = useState('')

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    setHata('')
    const a = girdi.trim()
    if (a.length < 20 || /\s/.test(a)) return setHata('Bu bir Gemini anahtarına benzemiyor. Google AI Studio’dan kopyala.')
    setIsliyor(true)
    try {
      const d = await anahtarKaydet(a)
      setGirdi('')
      degisti(d)
      bildir('Anahtar kaydedildi')
    } catch {
      setHata('Anahtar kaydedilemedi.')
    } finally {
      setIsliyor(false)
    }
  }

  async function sil() {
    if (!silOnay) return setSilOnay(true)
    setIsliyor(true)
    try {
      degisti(await anahtarSil())
      bildir('Anahtar silindi')
    } catch {
      setHata('Anahtar silinemedi.')
    } finally {
      setIsliyor(false)
      setSilOnay(false)
    }
  }

  async function modelKaydet(e: FormEvent) {
    e.preventDefault()
    const m = modelTemizle(modelGirdi)
    if (!modelGecerli(m)) return setModelHata('Model adında yalnız küçük harf, rakam, nokta ve tire olur.')
    setModelHata('')
    setModelGirdi(m)
    await db.ayarlar.put({ anahtar: 'analizModeli', deger: m })
    bildir('Model kaydedildi')
  }

  return (
    <section className="bolum analiz-ayar" aria-labelledby="anahtar-baslik">
      <h2 id="anahtar-baslik">Anahtar ve model</h2>
      <p className="uyari">{UCRETSIZ_UYARI}</p>

      {hataMetni && <p className="hata" role="alert">{hataMetni}</p>}
      {anahtar?.var ? (
        <div>
          <dl className="donem kucuk">
            <div className="toplam">
              <dt>Gemini anahtarı</dt>
              <dd className="rakam" aria-label={`son dört karakteri ${anahtar.son4 ?? ''}`}>••••••••{anahtar.son4}</dd>
            </div>
          </dl>
          {silOnay && <p className="uyari" role="alert">Anahtar bu telefondan silinir. Yorum için yeniden girmen gerekir.</p>}
          {hata && <p className="hata ust-bosluk" role="alert">{hata}</p>}
          <div className="form-dugmeler ust-bosluk">
            {silOnay && <button type="button" className="dugme ikincil" onClick={() => setSilOnay(false)} disabled={isliyor}>Vazgeç</button>}
            <button type="button" className={silOnay ? 'dugme' : 'dugme ikincil'} onClick={sil} disabled={isliyor} aria-busy={isliyor}>
              {silOnay ? 'Eminim, sil' : 'Anahtarı sil'}
            </button>
          </div>
        </div>
      ) : anahtar ? (
        <form onSubmit={kaydet} noValidate className="alanlar">
          <div className="alan">
            <label htmlFor="gemini-anahtar">Gemini anahtarı</label>
            <input id="gemini-anahtar" type="password" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              value={girdi} onChange={(e) => setGirdi(e.target.value)} aria-invalid={hata ? true : undefined}
              aria-describedby="anahtar-not" />
            <p className="not" id="anahtar-not">
              Google AI Studio’da (aistudio.google.com) aç. Telefonun güvenli deposunda (Android Keystore) şifreli durur;
              yedeğe girmez, ekranda bir daha gösterilmez.
            </p>
          </div>
          {hata && <p className="hata" role="alert">{hata}</p>}
          <button type="submit" className="dugme" disabled={isliyor || !girdi} aria-busy={isliyor}>Anahtarı kaydet</button>
        </form>
      ) : (
        !hataMetni && <p className="soluk" aria-busy="true">Güvenli depo okunuyor…</p>
      )}

      <form onSubmit={modelKaydet} noValidate className="alanlar ust-bosluk analiz-model">
        <div className="alan">
          <label htmlFor="gemini-model">Model</label>
          <div className="satir-form">
            <input id="gemini-model" type="text" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={modelGirdi}
              onChange={(e) => setModelGirdi(e.target.value)} aria-invalid={modelHata ? true : undefined} aria-describedby="model-not" />
            <button type="submit" className="dugme ikincil" disabled={modelTemizle(modelGirdi) === model}>Kaydet</button>
          </div>
          <p className="not" id="model-not">Varsayılan {VARSAYILAN_MODEL}. Adı Google’ın model listesinden yaz.</p>
          {modelHata && <p className="hata" role="alert">{modelHata}</p>}
        </div>
      </form>
    </section>
  )
}
