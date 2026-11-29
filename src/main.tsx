import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Режим доступности, включённый в профиле, применяем до первого рендера
try { if (localStorage.getItem('reteach:a11y') === '1') document.documentElement.classList.add('a11y') } catch { /* нет хранилища */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
