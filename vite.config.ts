/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages adresi: https://rose-omer.github.io/gelir-gider/
// APK (Capacitor): `vite build --mode apk`; kök yol, service worker yok.
export default defineConfig(({ command, mode }) => ({
  base: command === 'build' && mode !== 'apk' ? '/gelir-gider/' : '/',
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'apk',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'ikon-192.png'],
      manifest: {
        name: 'Gelir Gider',
        short_name: 'Gelir Gider',
        description: 'Kişisel gelir-gider ve birikim takibi',
        lang: 'tr',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#cfe5f5',
        theme_color: '#cfe5f5',
        icons: [
          { src: 'ikon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'ikon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}'],
        // pdf.js işçisi büyük; çevrimdışı PDF okuma için önbelleğe girsin.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'node',
  },
}))
