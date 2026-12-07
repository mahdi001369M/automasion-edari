import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initInstall } from './lib/pwa'

// نصب یک‌کلیکی (PWA): پیش از هر چیز رویداد نصب مرورگر را نگه می‌داریم
initInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// نسخه نصب‌شدنی روی گوشی و رایانه (PWA) با پوسته آفلاین
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* ثبت نشد */ })
  })
}
