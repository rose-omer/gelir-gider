import '@fontsource-variable/nunito'
import { App as Yerel } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './gokyuzu.css'
import { bildirimdenAc } from './hatirlatma'
import { donanimGeri, git } from './veri'

bildirimdenAc(git)

// Tarayıcı yer darlığında IndexedDB'yi silmesin.
void navigator.storage?.persist?.()

// APK: geri tuşu önce uygulama içinde geri gider; ana ekranda uygulamayı kapatır.
if (Capacitor.isNativePlatform()) {
  void Yerel.addListener('backButton', ({ canGoBack }) => {
    if (!donanimGeri(canGoBack)) void Yerel.exitApp()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
