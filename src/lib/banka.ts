// Banka dökümü okuyucuları. Saf fonksiyonlar: dosya okuma işi ekranda yapılır.
// Biçimler: planlar/gelir-gider.md bölüm 7a.
import { tlCoz } from './para'

export type Yon = 'giris' | 'cikis'
/** Okuyucunun transfer önerisi; hangi hesaba gideceğini eşleştirme bulur. */
export type TransferIpucu = 'kart-odeme' | 'kendi-hesap' | 'eski-hesap' | 'borc-odeme'
/** "dekont": Halkbank işlem dekontu (PDF, her sayfa bir işlem). Hesap Halkbank'tır.
 *  "genel": genel okuyucu (genel.ts); banka `kurum`, belge türü `belge` alanındadır. */
export type BankaTuru = 'halkbank' | 'dekont' | 'paraf' | 'ziraat' | 'genel'
/** Banka hesap dökümü ya da kredi kartı ekstresi. */
export type BelgeTuru = 'hesap' | 'kart'

export interface HamSatir {
  /** YYYY-AA-GG */
  tarih: string
  /** Kuruş, her zaman artı. */
  tutar: number
  yon: Yon
  /** Kullanıcıya gösterilen kısa açıklama (işyeri, kurum, kişi). */
  aciklama: string
  /** Tekrar önleme anahtarı. Aynı dökümü ikinci kez okuyunca aynı çıkar. */
  ref: string
  /** Kategori tahmini için ek metin (sektör, kurum). */
  ipucu?: string
  transfer?: TransferIpucu
  /** Kendi hesabına giden/gelen paranın bankası: "akbank", "ziraat"... */
  karsiBanka?: string
  /** Taksitli harcamanın kaçıncı taksidi. */
  taksit?: { no: number; toplam: number }
  /** Taksit ve yabancı para gibi ek bilgi. */
  ek?: string
}

export interface Dokum {
  banka: BankaTuru
  satirlar: HamSatir[]
  /** Okunamayan ya da tutarı sıfır olan satır sayısı. */
  atlanan: number
  /** Genel okuyucu: tanınan banka (KURUMLAR anahtarı) ve belge türü. */
  kurum?: string
  belge?: BelgeTuru
}

/** Bankalar. `kod`: IBAN'ın 5–9. hanesi (TCMB FAST katılımcı listesi). `desen` katlanmış metne uyar.
 *  `hesap`: uygulamadaki hesap adında aranan sözcükler (kaynak hesap tahmini). */
export const KURUMLAR: { anahtar: string; ad: string; kod: string; desen: RegExp; hesap: string[] }[] = [
  { anahtar: 'ziraat', ad: 'Ziraat Bankası', kod: '00010', desen: /\bziraat\b(?! katilim)|\bbankkart\b/, hesap: ['ziraat', 'bankkart'] },
  { anahtar: 'halkbank', ad: 'Halkbank', kod: '00012', desen: /halkbank|halk bankasi|\bparaf\b/, hesap: ['halk', 'paraf'] },
  { anahtar: 'vakifbank', ad: 'VakıfBank', kod: '00015', desen: /vakifbank|vakiflar bankasi/, hesap: ['vakif'] },
  { anahtar: 'teb', ad: 'TEB', kod: '00032', desen: /\bteb\b|turk ekonomi bankasi|t\. ekonomi bankasi/, hesap: ['teb'] },
  { anahtar: 'akbank', ad: 'Akbank', kod: '00046', desen: /akbank|\baxess\b/, hesap: ['akbank', 'axess', 'wings'] },
  { anahtar: 'sekerbank', ad: 'Şekerbank', kod: '00059', desen: /sekerbank/, hesap: ['seker'] },
  { anahtar: 'garanti', ad: 'Garanti BBVA', kod: '00062', desen: /garanti ?bbva|garanti bankasi/, hesap: ['garanti', 'bonus'] },
  { anahtar: 'isbank', ad: 'İş Bankası', kod: '00064', desen: /\bis bankasi|isbank/, hesap: ['is bank', 'isbank', 'maximum'] },
  { anahtar: 'yapikredi', ad: 'Yapı Kredi', kod: '00067', desen: /yapi (ve )?kredi|yapikredi|\bworld ?card\b/, hesap: ['yapi kredi', 'yapikredi', 'world'] },
  { anahtar: 'ing', ad: 'ING', kod: '00099', desen: /\bing bank/, hesap: ['ing'] },
  { anahtar: 'fibabanka', ad: 'Fibabanka', kod: '00103', desen: /fibabanka/, hesap: ['fiba'] },
  { anahtar: 'qnb', ad: 'QNB', kod: '00111', desen: /\bqnb\b|finansbank|enpara|cardfinans/, hesap: ['qnb', 'finans', 'enpara'] },
  { anahtar: 'hsbc', ad: 'HSBC', kod: '00123', desen: /\bhsbc\b/, hesap: ['hsbc'] },
  { anahtar: 'alternatifbank', ad: 'Alternatif Bank', kod: '00124', desen: /alternatif ?bank/, hesap: ['alternatif'] },
  { anahtar: 'burgan', ad: 'Burgan Bank', kod: '00125', desen: /burgan bank/, hesap: ['burgan'] },
  { anahtar: 'denizbank', ad: 'DenizBank', kod: '00134', desen: /denizbank/, hesap: ['deniz'] },
  { anahtar: 'anadolubank', ad: 'Anadolubank', kod: '00135', desen: /anadolubank/, hesap: ['anadolu'] },
  { anahtar: 'odeabank', ad: 'Odeabank', kod: '00146', desen: /odea ?bank/, hesap: ['odea'] },
  { anahtar: 'albaraka', ad: 'Albaraka Türk', kod: '00203', desen: /albaraka/, hesap: ['albaraka'] },
  { anahtar: 'kuveytturk', ad: 'Kuveyt Türk', kod: '00205', desen: /kuveyt ?turk/, hesap: ['kuveyt'] },
  { anahtar: 'turkiyefinans', ad: 'Türkiye Finans', kod: '00206', desen: /turkiye finans/, hesap: ['turkiye finans'] },
  { anahtar: 'ziraatkatilim', ad: 'Ziraat Katılım', kod: '00209', desen: /ziraat katilim/, hesap: ['ziraat katilim'] },
  { anahtar: 'vakifkatilim', ad: 'Vakıf Katılım', kod: '00210', desen: /vakif katilim/, hesap: ['vakif katilim'] },
  { anahtar: 'emlakkatilim', ad: 'Emlak Katılım', kod: '00211', desen: /emlak katilim/, hesap: ['emlak'] },
]

const ust = (s: string) => s.toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim()
const sade = (s: string) => s.replace(/\s+/g, ' ').trim()
/** Kart ödemesi satırı: "Hesaptan Ödeme", "şubehesaptan ödeme", Türkçe harfsiz "odeme". */
export const odemeMi = (s: string) => /[oö]deme/.test(s.toLocaleLowerCase('tr'))

/** "gg.aa.yyyy" → "yyyy-aa-gg". Uymazsa null. */
export function trTarih(s: string): string | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s.trim())
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

/** "(05/09)", "İşlemin 4/4 Taksidi" ya da "Taksit: 02/03" kalıbından taksiti okur. */
export function taksitBul(aciklama: string): { no: number; toplam: number } | null {
  const m = /\((\d{1,2})\/(\d{1,2})\)/.exec(aciklama) ?? /(\d{1,2})\/(\d{1,2})\s*Taksid/i.exec(aciklama)
    ?? /Taksit:?\s*(\d{1,2})\/(\d{1,2})/i.exec(aciklama)
  if (!m) return null
  const no = Number(m[1])
  const toplam = Number(m[2])
  return no >= 1 && no <= toplam ? { no, toplam } : null
}

export function bankaAdi(s: string): string {
  const u = ust(s)
  if (u.includes('AKBANK')) return 'akbank'
  if (u.includes('ZİRAAT') || u.includes('ZIRAAT')) return 'ziraat'
  if (u.includes('HALK')) return 'halkbank'
  return u.split(' ')[0]?.toLocaleLowerCase('tr') ?? ''
}

/** Aynı anahtar ikinci kez geçerse sonuna sıra ekler; dökümü yeniden okuyunca anahtarlar aynı kalır. */
export function sirali() {
  const sayac = new Map<string, number>()
  return (anahtar: string) => {
    const n = (sayac.get(anahtar) ?? 0) + 1
    sayac.set(anahtar, n)
    return n === 1 ? anahtar : `${anahtar}#${n}`
  }
}

const IBAN = /^TR[\d* ]{10,}$/i

/* ---------- Halkbank hesap hareketleri (CSV, Windows-1254, ";" ayraç) ---------- */

export function halkbankCsv(metin: string): Dokum {
  const tablo = metin.split(/\r?\n/).map((l) => l.split(';').map((h) => h.trim()))
  const b = tablo.findIndex((s) => ust(s[0] ?? '') === 'İŞLEM TARİHİ')
  if (b < 0) throw new Error('Halkbank hesap dökümü değil: "İŞLEM TARİHİ" başlığı yok.')
  const baslik = tablo[b].map(ust)
  const sut = (ad: string) => baslik.indexOf(ad)
  const [iTarih, iRef, iTutar, iBA, iAc] = ['İŞLEM TARİHİ', 'BİM REF', 'TUTAR', 'B/A', 'AÇIKLAMA'].map(sut)
  // İşlem türü kodu sütunu: belgede "MENŞ" diye geçer, dosyada "MENÜ" yazar.
  const iMens = baslik.findIndex((h) => h.startsWith('MEN'))
  if ([iTarih, iTutar, iBA, iAc].some((i) => i < 0)) throw new Error('Halkbank dökümünde beklenen sütunlar yok.')

  const veri = tablo.slice(b + 1)
  // Hesap sahibinin adı dökümün kendisinden okunur; kendi hesabına giden para transfer sayılır.
  let sahip = ''
  for (const s of veri) {
    const ac = s[iAc] ?? ''
    const m = /GİDEN FAST - (.+?) TARAFINDAN/i.exec(ac) ?? /^HESAPLAR ARASI TRANSFER,([^,]+)/i.exec(ac)
    if (m) { sahip = ust(m[1]); break }
  }
  const benimMi = (ad: string) => sahip !== '' && ust(ad) === sahip

  const anahtar = sirali()
  const satirlar: HamSatir[] = []
  let atlanan = 0
  for (const s of veri) {
    const tarih = trTarih(s[iTarih] ?? '')
    if (!tarih) continue
    const tutar = tlCoz(s[iTutar] ?? '')
    const ba = ust(s[iBA] ?? '')
    if (!tutar || (ba !== 'A' && ba !== 'B')) { atlanan++; continue }
    const yon: Yon = ba === 'A' ? 'giris' : 'cikis'
    const mens = iMens >= 0 ? ust(s[iMens] ?? '') : ''
    const ham = s[iAc] ?? ''
    const alan = ham.split(',').map(sade)
    const satir: HamSatir = {
      tarih, tutar, yon, aciklama: '',
      ref: anahtar(`halkbank:${iRef >= 0 && s[iRef] ? s[iRef] : `${tarih}:${tutar}:${sade(ham)}`}`),
    }

    if (mens === 'BODR') {
      satir.aciklama = sade(sahip ? ham.replace(new RegExp(sahip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '') : ham) || 'Maaş'
      satir.ipucu = 'maaş'
    } else if (mens === 'HBBO') {
      satir.aciklama = 'Kredi kartı ödemesi'
      satir.transfer = 'kart-odeme'
    } else if (mens === 'KOTV') {
      satir.aciklama = `${alan[1] || 'Fatura'} · otomatik ödeme`
      satir.ipucu = alan[1]
    } else if (mens === 'AFTG') {
      const not = /^GİDEN FAST/i.test(alan[0] ?? '') || /^\d+$/.test(alan[0] ?? '') ? '' : alan[0]
      const alici = alan[1] ?? ''
      satir.aciklama = [not, alici].filter(Boolean).join(' · ')
      satir.ipucu = not
      if (benimMi(alici)) {
        satir.aciklama = not || 'Kendi hesabına'
        satir.transfer = 'kendi-hesap'
        satir.karsiBanka = bankaAdi(alan[2] ?? '')
      } else if (/HEPS[İI] F[İI]NANSMAN/i.test(alici)) satir.transfer = 'borc-odeme'
    } else if (mens === 'AFTI') {
      const gonderen = alan[0] ?? ''
      satir.aciklama = gonderen
      if (benimMi(gonderen)) {
        satir.aciklama = 'Kendi hesabından'
        satir.transfer = 'kendi-hesap'
        satir.karsiBanka = bankaAdi(alan.filter((a) => !IBAN.test(a)).at(-1) ?? '')
      }
    } else if (mens === 'HVLE') {
      const not = ust(alan[0] ?? '') === 'HESAPLAR ARASI TRANSFER' ? '' : alan[0]
      const diger = alan.slice(1).filter((a) => a && !IBAN.test(a)).find((a) => !benimMi(a))
      if (diger) satir.aciklama = [not, diger].filter(Boolean).join(' · ')
      else {
        satir.aciklama = not || 'Hesaplar arası transfer'
        satir.transfer = 'eski-hesap'
      }
      satir.ipucu = not
    } else {
      satir.aciklama = alan.filter((a) => a && !IBAN.test(a)).join(' · ')
    }
    satirlar.push(satir)
  }
  return { banka: 'halkbank', satirlar, atlanan }
}

/* ---------- Halkbank Paraf kredi kartı (Excel) ---------- */

export function parafTablo(tablo: string[][]): Dokum {
  const b = tablo.findIndex((s) => ust(s[0] ?? '') === 'İŞLEM TARİHİ')
  if (b < 0) throw new Error('Paraf ekstresi değil: "İşlem Tarihi" başlığı yok.')
  const baslik = tablo[b].map(ust)
  const sut = (ad: string) => baslik.findIndex((h) => h.startsWith(ad))
  const [iRef, iAc, iSektor, iOrj, iTutar, iKalan] =
    ['REFERANS', 'AÇIKLAMA', 'SEKTÖR', 'ORJİNAL TUTAR', 'TUTAR', 'KALAN BORÇ'].map(sut)
  if (iAc < 0 || iTutar < 0) throw new Error('Paraf ekstresinde beklenen sütunlar yok.')

  const anahtar = sirali()
  const satirlar: HamSatir[] = []
  let atlanan = 0
  for (const s of tablo.slice(b + 1)) {
    const tarih = trTarih(s[0] ?? '')
    if (!tarih) continue
    const ham = (s[iTutar] ?? '').trim()
    const arti = ham.startsWith('+')
    const tutar = tlCoz(ham.replace(/^[+-]/, ''))
    // ParafPara puan satırları ve iptalleri 0,00 TL gelir: işlem değil.
    if (!tutar) { atlanan++; continue }
    const aciklama = sade(s[iAc] ?? '')
    const sektor = iSektor >= 0 ? sade(s[iSektor] ?? '') : ''
    const odeme = arti && odemeMi(aciklama)
    const ekler: string[] = []
    const orj = iOrj >= 0 ? sade(s[iOrj] ?? '') : ''
    if (orj) ekler.push(`Yabancı para ${orj}`)
    const kalan = iKalan >= 0 ? sade(s[iKalan] ?? '') : ''
    const t = taksitBul(`${aciklama} ${kalan}`)
    if (t) ekler.push(`Taksit ${t.no}/${t.toplam}`)
    else if (kalan) ekler.push(kalan)
    if (arti && !odeme) ekler.push('İade')
    satirlar.push({
      tarih, tutar,
      yon: arti ? 'giris' : 'cikis',
      aciklama: odeme ? 'Kart borcu ödemesi' : aciklama,
      ref: anahtar(`paraf:${iRef >= 0 ? (s[iRef] ?? '').trim() : ''}:${tarih}:${tutar}:${aciklama}`),
      ipucu: sektor || undefined,
      transfer: odeme ? 'kart-odeme' : undefined,
      taksit: t ?? undefined,
      ek: ekler.join(' · ') || undefined,
    })
  }
  return { banka: 'paraf', satirlar, atlanan }
}

/* ---------- Ziraat Bankkart ekstresi (PDF'ten çıkan satırlar) ---------- */

const TUTAR = /^\d{1,3}(?:\.\d{3})*,\d{2}\+?$/

export function ziraatSatirlar(satirlar: string[]): Dokum {
  const anahtar = sirali()
  const sonuc: HamSatir[] = []
  let atlanan = 0
  let kart = ''
  for (const l of satirlar) {
    const k = /KART NO\s*:\s*\S*(\d{4})\b/i.exec(l)
    if (k) { kart = k[1]; continue }
    const m = /^(\d{2}\.\d{2}\.\d{4})\s+(.+)$/.exec(l.trim())
    if (!m) continue
    const tarih = trTarih(m[1])!
    const parca = m[2].split(/\s{2,}/)
    const sayilar: string[] = []
    while (parca.length > 1 && TUTAR.test(parca[parca.length - 1].trim())) sayilar.unshift(parca.pop()!.trim())
    const aciklama = sade(parca.join(' '))
    // Sütunlar: TL tutar, (USD tutar), Bankkart Lira. İlk sayı TL tutarıdır.
    const ilk = sayilar[0]
    const tutar = ilk ? tlCoz(ilk.replace('+', '')) : null
    if (!tutar) { atlanan++; continue }
    const arti = ilk.endsWith('+')
    const odeme = arti && odemeMi(aciklama)
    const ekler: string[] = []
    const t = taksitBul(aciklama)
    if (t) ekler.push(`Taksit ${t.no}/${t.toplam}`)
    if (arti && !odeme) ekler.push('İade')
    sonuc.push({
      tarih, tutar,
      yon: arti ? 'giris' : 'cikis',
      aciklama: odeme ? 'Kart borcu ödemesi' : aciklama,
      ref: anahtar(`ziraat:${kart}:${tarih}:${tutar}:${aciklama}`),
      transfer: odeme ? 'kart-odeme' : undefined,
      taksit: t ?? undefined,
      ek: ekler.join(' · ') || undefined,
    })
  }
  if (sonuc.length === 0 && atlanan === 0) throw new Error('Ziraat ekstresinde işlem satırı bulunamadı.')
  return { banka: 'ziraat', satirlar: sonuc, atlanan }
}

/* ---------- Halkbank işlem dekontu (PDF'ten çıkan satırlar; her "DEKONT" başlığı bir işlem) ---------- */

/** Dekont tutarı İngilizce biçimdedir: "1,234.56" → kuruş. */
function enTutar(s: string): number | null {
  const m = /^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$/.exec(s.trim())
  return m ? Math.round(Number(s.trim().replace(/,/g, '')) * 100) : null
}

/** "ETİKET : değer  ETİKET 2 : değer" satırlarını etiket → değer haritasına çevirir. */
export function dekontAlanlari(satirlar: string[]): Map<string, string> {
  const alan = new Map<string, string>()
  for (const l of satirlar) {
    // Yalnız arkasından "ETİKET :" gelen çift boşlukta böl; "MÜŞTERİ NO  : 1" bölünmez.
    for (const parca of l.split(/\s{2,}(?=[A-ZÇĞİÖŞÜ][^:]*:)/)) {
      const m = /^([^:]{2,40}?)\s*:\s*(.*)$/.exec(parca.trim())
      if (m && !alan.has(ust(m[1]))) alan.set(ust(m[1]), m[2].trim())
    }
  }
  return alan
}

export function halkbankDekont(satirlar: string[]): Dokum {
  const bloklar: string[][] = []
  for (const l of satirlar) {
    if (l.trim() === 'DEKONT') bloklar.push([])
    else bloklar[bloklar.length - 1]?.push(l)
  }
  if (bloklar.length === 0) throw new Error('Halkbank dekontu değil: "DEKONT" başlığı yok.')

  const anahtar = sirali()
  const sonuc: HamSatir[] = []
  let atlanan = 0
  for (const blok of bloklar) {
    const a = dekontAlanlari(blok)
    const al = (ad: string) => a.get(ad) ?? ''
    const t = /(\d{2})\/(\d{2})\/(\d{4})/.exec(al('İŞLEM TARİHİ'))
    const tutar = enTutar(al('İŞLEM TUTARI (TL)'))
    if (!t || !tutar) { atlanan++; continue }
    const tarih = `${t[3]}-${t[2]}-${t[1]}`
    const tur = ust(al('İŞLEM TÜRÜ'))
    const sahip = ust(al('AD SOYAD'))
    const benimMi = (ad: string) => sahip !== '' && ust(ad) === sahip

    let yon: Yon = tur.includes('GELEN') ? 'giris' : 'cikis'
    // Havale dekontunda yön alanı yok: alıcı hesap sahibi, gönderen başkasıysa para gelmiştir.
    if (tur.includes('HAVALE') && benimMi(al('ALICI')) && !benimMi(al('GÖNDEREN'))) yon = 'giris'

    // BİM REF, hesap dökümündeki (CSV) ile aynıdır: dekont ve döküm birbirini tekrar sayar.
    const bim = al('BİMREF-SERİSIRANO').replace(/^M-/, '')
    const ac = sade(al('AÇIKLAMA'))
    const satir: HamSatir = {
      tarih, tutar, yon, aciklama: '',
      // BİM REF tekildir; aynı dekont iki dosyada gelirse eşleştirme "zaten var" der.
      ref: bim && bim !== '-' ? `halkbank:${bim}` : anahtar(`dekont:${tarih}:${tutar}:${ac}`),
    }

    if (tur.includes('KREDİ KARTI')) {
      satir.aciklama = 'Kredi kartı ödemesi'
      satir.transfer = 'kart-odeme'
    } else if (tur.includes('KURUM')) {
      satir.aciklama = `${sade(al('ALICI')) || 'Fatura'} · otomatik ödeme`
      satir.ipucu = al('ALICI')
    } else if (tur.includes('FAST') || tur.includes('HAVALE')) {
      const karsi = sade(yon === 'cikis' ? al('ALICI') : al('GÖNDEREN'))
      const not = /TARAFINDAN GÖNDERİLEN|^HESAPLAR ARASI TRANSFER$|^\d+$/i.test(ac) ? '' : ac.replace(/^GİDEN FAST - /i, '')
      satir.ipucu = not
      if (benimMi(karsi)) {
        satir.aciklama = not || (yon === 'cikis' ? 'Kendi hesabına' : 'Kendi hesabından')
        if (tur.includes('HAVALE')) {
          // İki kendi hesap arasında hangi yöne gittiği dekonttan anlaşılmaz; çıkış varsayılır.
          satir.transfer = 'eski-hesap'
          satir.ek = 'Yönü kontrol et'
        } else {
          satir.transfer = 'kendi-hesap'
          satir.karsiBanka = bankaAdi(yon === 'cikis' ? al('ALICI BANKA') : al('GÖNDEREN BANKA'))
        }
      } else {
        satir.aciklama = [not, karsi].filter(Boolean).join(' · ')
        if (/HEPS[İI] F[İI]NANSMAN/i.test(karsi)) satir.transfer = 'borc-odeme'
      }
    } else {
      satir.aciklama = ac || sade(al('İŞLEM TÜRÜ'))
    }
    sonuc.push(satir)
  }
  return { banka: 'dekont', satirlar: sonuc, atlanan }
}
