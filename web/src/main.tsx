import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { expose } from './legacy'
import { checkUpdate, startUpdates } from './features/update'

expose({ checkUpdate })
startUpdates()

createRoot(document.getElementById('react-root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
