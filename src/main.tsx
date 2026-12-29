import { initBotId } from 'botid/client/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme.css'
import App from './App'

if (import.meta.env.PROD && import.meta.env.VERCEL_BUILD) {
  initBotId({
    protect: [{ path: '/api/weather', method: 'GET', advancedOptions: { checkLevel: 'basic' } }],
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
