import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Columns3, FileSpreadsheet, FileStack, FileText, Sheet } from 'lucide-react'
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { SayfaBasi } from '../bilesenler'
import { db } from '../db'
import { Ikon } from '../ikonlar'
import type { BankaTuru, Dokum } from '../lib/banka'
import { haritalar, type Hesap, type Islem } from '../lib/defter'
import {
  belgeAdi, dosyaTuru, ESKI_EXCEL, kurumAdi, metinCoz, metinTablo, pdfDokum, PROFIL_ANAHTARI, profilAdi, profilEkle,
  profilleriOku, profilYap, ROL_ADI, tabloDokum, tabloOku, type Eslesme, type IceAktarProfili, type Okuma, type Taslak,
} from '../lib/genel'
import { taksitNo, sonVade, type Duzenli } from '../lib/duzenli'
import { eslestir, kaynakTahmin, taksitOnerileri, type Oneri, type TekrarDurumu } from '../lib/iceAktar'
import { tlYaz } from '../lib/para'
import { AYLAR, isoCoz, isoTarih, uzunTarih } from '../lib/tarih'
import { xlsxSatirlar } from '../lib/xlsx'
import { geri, type Veri } from '../veri'
import type { Bildir } from './Ekle'
import { SutunEsle } from './SutunEsle'

const BANKA_ADI: Record<Exclude<BankaTuru, 'genel'>, string> = {
  halkbank: 'Halkbank hesap dökümü',
  dekont: 'Halkbank dekontu',
  paraf: 'Paraf kart ekstresi',
  ziraat: 'Ziraat Bankkart ekstresi',
}

/** "Halkbank dekontu", "Akbank kart ekstresi", "Banka dökümü (banka tanınmadı)". */
function dokumAdi(d: Dokum): string {
  if (d.banka !== 'genel') return BANKA_ADI[d.banka]
  const ad = kurumAdi(d.kurum)
  return ad ? `${ad} ${belgeAdi(d.belge)}` : `${belgeAdi(d.belge).replace(/^./, (c) => c.toLocaleUpperCase('tr'))} · banka tanınmadı`
}

/** Kaynak hesap seçenekleri. Genel dökümde bütün açık hesaplar; belge türüne uyanlar önce. */
function uygunKaynaklar(d: Dokum, hesaplar: Hesap[]): Hesap[] {
  const acik = hesaplar.filter((h) => h.durum !== 'pasif')
  if (d.banka === 'genel') {
    const tur = d.belge === 'kart' ? 'kredi' : 'banka'
    return [...acik.filter((h) => h.tur === tur), ...acik.filter((h) => h.tur !== tur)]
  }
  return acik.filter((h) => (d.banka === 'halkbank' || d.banka === 'dekont' ? h.tur === 'banka' : h.tur === 'kredi'))
}

const KAYNAKLAR: { ad: string; bicim: string; yol: string; ikon: ReactNode; kabul: string }[] = [
  {
    ad: 'Halkbank hesap dökümü', bicim: 'CSV', yol: 'İnternet şube → Hesap Hareketleri → CSV',
    ikon: <Sheet size={22} aria-hidden="true" />,
    kabul: '.csv,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel',
  },
  {
    ad: 'Halkbank dekontu', bicim: 'PDF', yol: 'Tek işlem dekontu; çok sayfalı PDF de olur',
    ikon: <FileText size={22} aria-hidden="true" />,
    kabul: '.pdf,application/pdf',
  },
  {
    ad: 'Paraf kart ekstresi', bicim: 'Excel', yol: 'Kredi Kartı Bilgileri ya da Dönem İçi Bilgiler',
    ikon: <FileSpreadsheet size={22} aria-hidden="true" />,
    kabul: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  {
    ad: 'Ziraat Bankkart ekstresi', bicim: 'PDF', yol: 'Kart ekstresi (zbe-dekont…pdf)',
    ikon: <FileText size={22} aria-hidden="true" />,
    kabul: '.pdf,application/pdf',
  },
  {
    ad: 'Başka banka', bicim: 'Hepsi', yol: 'Hesap dökümü, kart ekstresi ya da dekont',
    ikon: <FileStack size={22} aria-hidden="true" />,
    kabul: '.csv,.tsv,.txt,.xls,.xlsx,.xml,.htm,.html,.pdf,text/*,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
]

/** Dosya türü uzantıya değil içeriğe bakılarak anlaşılır: telefonda dosya adı eksik gelebilir.
 *  Banka tanınırsa özel okuyucu, yoksa genel okuyucu çalışır (lib/genel.ts). */
async function dosyaOku(dosya: File, profiller: IceAktarProfili[]): Promise<Okuma> {
  const tampon = await dosya.arrayBuffer()
  const bayt = new Uint8Array(tampon)
  const tur = dosyaTuru(bayt)
  if (tur === 'xls') throw new Error(ESKI_EXCEL)
  if (tur === 'pdf') {
    const { pdfSayfalari } = await import('../lib/pdfOku')
    return { dokum: pdfDokum(await pdfSayfalari(tampon), dosya.name) }
  }
  if (tur === 'xlsx') return tabloDokum(await xlsxSatirlar(tampon), { dosyaAdi: dosya.name, profiller })
  const ham = metinCoz(bayt)
  return tabloDokum(metinTablo(ham), { dosyaAdi: dosya.name, ham, profiller })
}

/** Kayıtlı biçimin eşlenen sütunları: başlık adı, yoksa rol adı. */
const profilSutunlari = (p: IceAktarProfili) =>
  p.roller.flatMap((r, i) => (r === 'yok' ? [] : [p.basliklar[i]?.trim() || ROL_ADI[r]])).join(' · ')

const DURUM_ADI: Record<TekrarDurumu, string> = {
  ayni: 'zaten var',
  benzer: 'elle girilmiş olabilir',
  once: 'başlangıçtan önce',
}

interface Onizleme {
  dosyaAdi: string
  dokum: Dokum
  kaynakId: number
  oneriler: Oneri[]
  secili: boolean[]
  /** Ekstredeki taksitlerden kalanlar: plana eklenecek düzenli ödemeler. */
  taksitler: { d: Duzenli; secili: boolean }[]
  /** Genel tablo okuyucudan geldiyse: "Sütunları düzenle" bunu açar. */
  taslak?: Taslak
  /** Tanınan banka için hesap bulunamadı: kullanıcı seçmeli. */
  uyari?: string
}

const PROFIL_YOK: IceAktarProfili[] = []

export function IceAktar({ veri, bildir }: { veri: Veri; bildir: Bildir }) {
  const { hesaplar, kategoriler, islemler, duzenliler } = veri
  const [okunuyor, setOkunuyor] = useState(false)
  const [hata, setHata] = useState('')
  const [on, setOn] = useState<Onizleme | null>(null)
  const [yaziliyor, setYaziliyor] = useState(false)
  /** Sütun eşleştirme ekranı: emin olunamayan dosya ya da önizlemeden "Sütunları düzenle". */
  const [esle, setEsle] = useState<{ dosyaAdi: string; taslak: Taslak } | null>(null)
  /** Kayıtlı biçim düzenleniyor. */
  const [duzenlenen, setDuzenlenen] = useState<IceAktarProfili | null>(null)
  const profiller = useLiveQuery(
    async () => profilleriOku((await db.ayarlar.get(PROFIL_ANAHTARI))?.deger), [], PROFIL_YOK,
  )

  function hazirla(dosyaAdi: string, dokum: Dokum, kaynakId: number, onceki?: Onizleme, ek?: Pick<Onizleme, 'taslak' | 'uyari'>) {
    const oneriler = eslestir(dokum, kaynakId, hesaplar, kategoriler, islemler)
    const kart = hesaplar.find((h) => h.id === kaynakId)?.tur === 'kredi'
    setOn({
      dosyaAdi, dokum, kaynakId, oneriler,
      taksitler: kart ? taksitOnerileri(oneriler, kaynakId, duzenliler, isoTarih(new Date())).map((d) => ({ d, secili: true })) : [],
      // Kaynak hesap değişince kullanıcının seçimi korunur; uyarı kalkar.
      secili: onceki ? onceki.secili : oneriler.map((o) => !o.durum),
      taslak: onceki ? onceki.taslak : ek?.taslak,
      uyari: onceki ? undefined : ek?.uyari,
    })
  }

  /** Okunan dökümü önizlemeye açar; kaynak hesabı tahmin eder. */
  function ac(dosyaAdi: string, dokum: Dokum, taslak?: Taslak) {
    if (dokum.satirlar.length === 0) throw new Error('Dosyada işlem satırı yok.')
    const tahmin = kaynakTahmin(dokum.banka, hesaplar, dokum.kurum, dokum.belge)
    const kaynak = tahmin ?? (dokum.banka === 'genel' ? uygunKaynaklar(dokum, hesaplar)[0]?.id : undefined)
    if (kaynak == null) throw new Error(`${dokumAdi(dokum)} için uygun hesap yok. Önce Hesaplar ekranından ekle.`)
    const uyari = tahmin == null
      ? `${kurumAdi(dokum.kurum) ?? 'Bu banka'} için hesap bulunamadı. Dökümün hangi hesaba ait olduğunu seç.`
      : undefined
    hazirla(dosyaAdi, dokum, kaynak, undefined, { taslak, uyari })
  }

  async function dosyaSec(e: ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0]
    e.target.value = ''
    if (!dosya) return
    setHata('')
    setOkunuyor(true)
    try {
      const okuma = await dosyaOku(dosya, profiller)
      if (okuma.dokum) ac(dosya.name, okuma.dokum, okuma.taslak)
      else if (okuma.taslak) setEsle({ dosyaAdi: dosya.name, taslak: okuma.taslak })
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Dosya okunamadı.')
    } finally {
      setOkunuyor(false)
    }
  }

  const profilleriYaz = (liste: IceAktarProfili[]) => db.ayarlar.put({ anahtar: PROFIL_ANAHTARI, deger: liste })

  async function profilSil(p: IceAktarProfili) {
    const eski = profiller
    await profilleriYaz(profiller.filter((x) => x.imza !== p.imza))
    bildir('Biçim silindi', () => void profilleriYaz(eski))
  }

  if (duzenlenen) {
    return (
      <SutunEsle
        baslik="Biçimi düzenle" kurum={duzenlenen.kurum} basliklar={duzenlenen.basliklar} dugme="Kaydet"
        ilk={{ baslik: 0, roller: duzenlenen.roller, isaret: duzenlenen.isaret, belge: duzenlenen.belge }}
        onVazgec={() => setDuzenlenen(null)}
        onKaydet={async (e) => {
          await profilleriYaz(profilEkle(profiller, { ...duzenlenen, roller: e.roller, isaret: e.isaret, belge: e.belge, zaman: Date.now() }))
          setDuzenlenen(null)
          bildir('Biçim kaydedildi')
          return undefined
        }}
      />
    )
  }

  if (esle) {
    const { taslak, dosyaAdi } = esle
    return (
      <SutunEsle
        baslik="Sütunlar" dosyaAdi={dosyaAdi} kurum={taslak.kurum} neden={taslak.neden} tablo={taslak.tablo}
        ilk={taslak.eslesme} dugme="Kaydet ve devam" onVazgec={() => setEsle(null)}
        onKaydet={async (e: Eslesme) => {
          const dokum = tabloOku(taslak.tablo, e, taslak.kurum)
          if (dokum.satirlar.length === 0) return 'Bu eşleştirmeyle işlem satırı okunmadı.'
          try {
            ac(dosyaAdi, dokum, { ...taslak, eslesme: e, profil: true, neden: undefined })
          } catch (err) {
            return err instanceof Error ? err.message : 'Döküm açılamadı.'
          }
          await profilleriYaz(profilEkle(profiller, profilYap(taslak.tablo, taslak.kurum, e)))
          setEsle(null)
          return undefined
        }}
      />
    )
  }

  if (!on) {
    return (
      <div className="form-sayfa">
        <SayfaBasi baslik="İçe aktar" geriVar />
        <section className="bolum">
          <h2>Döküm seç</h2>
          <ul className="kaynak-listesi">
            {KAYNAKLAR.map((k) => (
              <li key={k.ad}>
                <label className="kaynak" aria-disabled={okunuyor || undefined}>
                  <input type="file" accept={k.kabul} onChange={dosyaSec} disabled={okunuyor} />
                  <span className="islem-ikon">{k.ikon}</span>
                  <span className="islem-metin">
                    <span className="islem-baslik">{k.ad}</span>
                    <span className="islem-meta">{k.yol}</span>
                  </span>
                  <span className="kaynak-bicim">{k.bicim}</span>
                </label>
              </li>
            ))}
          </ul>
          {okunuyor && <p className="not" role="status">Dosya okunuyor…</p>}
          {hata && <p className="hata ust-bosluk" role="alert">{hata}</p>}
          <p className="not">Banka ve biçim dosyanın içinden tanınır; hangi satırdan seçtiğin fark etmez. Dosya bu telefonda okunur, hiçbir yere gönderilmez. Kayıt eklemeden önce satırları görürsün.</p>
        </section>
        {profiller.length > 0 && (
          <section className="bolum">
            <h2>Kayıtlı biçimler</h2>
            <ul className="bicim-listesi">
              {profiller.map((p) => (
                <li key={p.imza}>
                  <span className="islem-metin">
                    <span className="islem-baslik">{profilAdi(p)}</span>
                    <span className="islem-meta">{profilSutunlari(p)}</span>
                  </span>
                  <button type="button" className="metin-dugme" onClick={() => setDuzenlenen(p)}
                    aria-label={`${profilAdi(p)} biçimini düzenle`}>Düzenle</button>
                  <button type="button" className="metin-dugme kirmizi" onClick={() => void profilSil(p)}
                    aria-label={`${profilAdi(p)} biçimini sil`}>Sil</button>
                </li>
              ))}
            </ul>
            <p className="not">Sütunlarını elle eşleştirdiğin dökümler. Aynı banka ve başlık tekrar gelince sorulmaz.</p>
          </section>
        )}
      </div>
    )
  }

  const { hesapHaritasi, kategoriHaritasi } = haritalar(hesaplar, kategoriler)
  const secilenler = on.oneriler.filter((_, i) => on.secili[i])
  let gider = 0
  let gelir = 0
  for (const o of secilenler) {
    if (o.islem.tur === 'gider') gider += o.islem.tutar
    else if (o.islem.tur === 'gelir') gelir += o.islem.tutar
  }
  const uygunKaynak = uygunKaynaklar(on.dokum, hesaplar)
  const plana = on.taksitler.filter((t) => t.secili).map((t) => t.d)
  const eklenecek = [secilenler.length ? `${secilenler.length} kayıt` : '', plana.length ? `${plana.length} taksit planı` : ''].filter(Boolean).join(', ')

  function degistir(i: number, f: (o: Oneri) => Oneri) {
    setOn((s) => s && { ...s, oneriler: s.oneriler.map((o, j) => (j === i ? f(o) : o)) })
  }
  function sec(i: number, deger: boolean) {
    setOn((s) => s && { ...s, secili: s.secili.map((x, j) => (j === i ? deger : x)) })
  }

  async function ekle() {
    if (!on || (secilenler.length === 0 && plana.length === 0)) return
    setYaziliyor(true)
    const kayitlar: Islem[] = secilenler.map((o) => ({ ...o.islem, olusturma: Date.now() }))
    const [idler, planIdler] = await db.transaction('rw', [db.islemler, db.duzenliler], async () => [
      await db.islemler.bulkAdd(kayitlar, { allKeys: true }),
      await db.duzenliler.bulkAdd(plana, { allKeys: true }),
    ])
    geri()
    bildir(`${eklenecek} eklendi`, () => void db.transaction('rw', [db.islemler, db.duzenliler], async () => {
      await db.islemler.bulkDelete(idler)
      await db.duzenliler.bulkDelete(planIdler)
    }))
  }

  const satir = (o: Oneri, i: number) => {
    const isl = o.islem
    const kat = isl.kategoriId != null ? kategoriHaritasi.get(isl.kategoriId) : undefined
    const transfer = isl.tur === 'transfer'
    const secili = on.secili[i]
    return (
      <li key={isl.ref} className={`onizleme islem-${isl.tur}${secili ? '' : ' secilmedi'}`}>
        <label className="onizleme-sec">
          <input type="checkbox" checked={secili} onChange={(e) => sec(i, e.target.checked)} />
          <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
          <span className="gizli">{o.aciklama} {tlYaz(isl.tutar)} TL ekle</span>
        </label>
        <span className="islem-ikon"><Ikon ad={transfer ? 'transfer' : (kat?.ikon ?? 'diger')} /></span>
        <span className="islem-metin">
          <span className="islem-baslik">{o.aciklama || 'Açıklamasız'}</span>
          <span className="onizleme-meta">
            {transfer ? (
              <span>{hesapHaritasi.get(isl.hesapId)?.ad} → {hesapHaritasi.get(isl.hedefHesapId ?? -1)?.ad}</span>
            ) : (
              <select
                aria-label="Kategori" value={isl.kategoriId ?? ''}
                onChange={(e) => degistir(i, (x) => ({ ...x, islem: { ...x.islem, kategoriId: Number(e.target.value) } }))}
              >
                {kategoriler.filter((k) => k.tur === isl.tur).map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
              </select>
            )}
            {o.ek && <span>{o.ek}</span>}
            {o.durum && <small className="etiket">{DURUM_ADI[o.durum]}</small>}
          </span>
        </span>
        <span className="islem-tutar rakam">
          {isl.tur === 'gelir' ? tlYaz(isl.tutar, true) : isl.tur === 'gider' ? tlYaz(-isl.tutar) : tlYaz(isl.tutar)}
        </span>
      </li>
    )
  }

  const taksitSatiri = ({ d, secili }: Onizleme['taksitler'][number], i: number) => {
    const son = isoCoz(sonVade(d)!)
    const odenen = taksitNo(d, isoTarih(new Date(d.olusturma - 1)))
    return (
      <li key={i} className={`onizleme${secili ? '' : ' secilmedi'}`}>
        <label className="onizleme-sec">
          <input type="checkbox" checked={secili} onChange={(e) => {
            const deger = e.target.checked
            setOn((s) => s && { ...s, taksitler: s.taksitler.map((x, j) => (j === i ? { ...x, secili: deger } : x)) })
          }} />
          <span className="kutu" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
          <span className="gizli">{d.ad} taksitlerini plana ekle</span>
        </label>
        <span className="islem-metin">
          <span className="islem-baslik">{d.ad}</span>
          <span className="onizleme-meta">
            <span>{odenen}/{d.taksitSayisi} çekildi · {d.taksitSayisi! - odenen} taksit kaldı · son {son.getDate()} {AYLAR[son.getMonth()].slice(0, 3)} {son.getFullYear()}</span>
          </span>
        </span>
        <span className="islem-tutar rakam">{tlYaz(d.tutar)}</span>
      </li>
    )
  }

  // Yeni ve "benzer" satırlar açıkta; zaten var ve başlangıçtan önce olanlar kapalı bölümde.
  const sirali = on.oneriler.map((o, i) => ({ o, i }))
  const ana = sirali.filter(({ o }) => !o.durum || o.durum === 'benzer')
  const gunler = new Map<string, typeof ana>()
  for (const x of ana) gunler.set(x.o.islem.tarih, [...(gunler.get(x.o.islem.tarih) ?? []), x])
  const kapali: { baslik: string; liste: typeof ana }[] = [
    { baslik: 'Zaten var', liste: sirali.filter(({ o }) => o.durum === 'ayni') },
    { baslik: 'Başlangıçtan önce', liste: sirali.filter(({ o }) => o.durum === 'once') },
  ]

  return (
    <div className="form-sayfa">
      <SayfaBasi baslik="Önizleme" geriVar />
      <section className="bolum alanlar">
        <div className="dosya-satiri">
          <p className="dosya-adi">
            <b>{dokumAdi(on.dokum)}</b>
            <span>{on.dosyaAdi} · {on.oneriler.length} satır{on.dokum.atlanan ? ` · ${on.dokum.atlanan} satır atlandı (0,00 TL)` : ''}</span>
          </p>
          {on.taslak && (
            <button type="button" className="metin-dugme" onClick={() => setEsle({ dosyaAdi: on.dosyaAdi, taslak: on.taslak! })}>
              <Columns3 size={20} aria-hidden="true" />Sütunlar
            </button>
          )}
        </div>
        <div className="alan">
          <label htmlFor="kaynak">Hangi hesabın dökümü</label>
          <select id="kaynak" value={on.kaynakId} aria-invalid={on.uyari ? true : undefined}
            aria-describedby={on.uyari ? 'kaynak-uyari' : undefined}
            onChange={(e) => hazirla(on.dosyaAdi, on.dokum, Number(e.target.value), on)}>
            {uygunKaynak.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
          </select>
          {on.uyari && <p id="kaynak-uyari" className="not kaynak-uyari">{on.uyari}</p>}
        </div>
      </section>

      <dl className="cizelge onizleme-ozet">
        <div><dt>Eklenecek</dt><dd className="rakam">{secilenler.length}</dd></div>
        <div><dt>Gider</dt><dd className="rakam">{tlYaz(gider)}</dd></div>
        <div><dt>Gelir</dt><dd className="rakam yesil">{tlYaz(gelir)}</dd></div>
      </dl>

      {on.taksitler.length > 0 && (
        <section className="gun-grubu" aria-labelledby="taksit-baslik">
          <h2 id="taksit-baslik">Plana eklenecek taksitler</h2>
          <ul className="islem-listesi">{on.taksitler.map((t, i) => taksitSatiri(t, i))}</ul>
          <p className="not">Kalan taksitler ödeme planına yazılır. Adını ve notunu sonra Düzenli ödemeler ekranında değiştirebilirsin.</p>
        </section>
      )}

      {ana.length === 0 && <p className="bolum soluk">Bu dökümde yeni kayıt yok.</p>}
      {[...gunler].sort(([a], [b]) => (a < b ? 1 : -1)).map(([tarih, liste]) => (
        <section key={tarih} className="gun-grubu">
          <h2>{uzunTarih(isoCoz(tarih))}</h2>
          <ul className="islem-listesi">{liste.map(({ o, i }) => satir(o, i))}</ul>
        </section>
      ))}

      {kapali.map(({ baslik, liste }) => liste.length > 0 && (
        <details key={baslik} className="gun-grubu kapali-grup">
          <summary><span>{baslik}</span><span className="rakam">{liste.length}</span></summary>
          <ul className="islem-listesi">{liste.map(({ o, i }) => satir(o, i))}</ul>
        </details>
      ))}

      <div className="form-alt">
        <div className="form-dugmeler">
          <button type="button" className="dugme ikincil" onClick={() => setOn(null)}>Başka dosya</button>
          <button type="button" className="dugme" onClick={ekle} disabled={yaziliyor || !eklenecek}>
            {!eklenecek ? 'Seçili kayıt yok' : plana.length ? 'Seçilenleri ekle' : `${secilenler.length} kaydı ekle`}
          </button>
        </div>
      </div>
    </div>
  )
}
