// PWA ikonlarını (PNG) favicon.svg'deki takvim yaprağı çiziminden üretir. Bağımlılık yok.
// Kullanım: node scripts/ikon-uret.mjs
import { existsSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const MAVI = [0x1c, 0x69, 0xa8]
const KAGIT = [0xff, 0xff, 0xff]
const MUREKKEP = [0x17, 0x32, 0x4a]
const GUNES = [0xff, 0xd4, 0x66]
const ODEME = [0xe8, 0x79, 0x4a]

// 64 birimlik ızgarada dikdörtgenler (favicon.svg ile aynı).
const parcalar = [
  [12, 16, 40, 38, KAGIT],
  [12, 16, 40, 9, GUNES],
  [20, 31, 7, 17, MUREKKEP],
  [31, 31, 13, 5, ODEME],
  [31, 39, 13, 3, MUREKKEP],
  [31, 45, 9, 3, MUREKKEP],
]

const crcTablo = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTablo[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function parca(tur, veri) {
  const uzunluk = Buffer.alloc(4)
  uzunluk.writeUInt32BE(veri.length)
  const govde = Buffer.concat([Buffer.from(tur), veri])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(govde))
  return Buffer.concat([uzunluk, govde, c])
}

function png(boyut, ic) {
  // ic: çizimin kapladığı oran (maskable için güvenli alan küçültülür).
  const olcek = (boyut * ic) / 64
  const kaydir = (boyut - 64 * olcek) / 2
  const satirlar = Buffer.alloc((boyut * 3 + 1) * boyut)
  for (let y = 0; y < boyut; y++) {
    satirlar[y * (boyut * 3 + 1)] = 0
    for (let x = 0; x < boyut; x++) {
      const u = (x + 0.5 - kaydir) / olcek
      const v = (y + 0.5 - kaydir) / olcek
      let renk = MAVI
      for (const [px, py, w, h, r] of parcalar) if (u >= px && u < px + w && v >= py && v < py + h) renk = r
      const o = y * (boyut * 3 + 1) + 1 + x * 3
      satirlar[o] = renk[0]; satirlar[o + 1] = renk[1]; satirlar[o + 2] = renk[2]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(boyut, 0)
  ihdr.writeUInt32BE(boyut, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    parca('IHDR', ihdr),
    parca('IDAT', deflateSync(satirlar)),
    parca('IEND', Buffer.alloc(0)),
  ])
}

writeFileSync('public/ikon-192.png', png(192, 1))
writeFileSync('public/ikon-512.png', png(512, 1))
writeFileSync('public/ikon-maskable-512.png', png(512, 0.8))

// APK simgeleri (Capacitor android/ klasörü varsa). Ön plan 108dp, güvenli alan 66dp.
const RES = 'android/app/src/main/res'
if (existsSync(RES)) {
  for (const [ad, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    writeFileSync(`${RES}/mipmap-${ad}/ic_launcher.png`, png(48 * k, 0.9))
    writeFileSync(`${RES}/mipmap-${ad}/ic_launcher_round.png`, png(48 * k, 0.7))
    writeFileSync(`${RES}/mipmap-${ad}/ic_launcher_foreground.png`, png(108 * k, 0.6))
  }
}
console.log('ikonlar yazıldı')
