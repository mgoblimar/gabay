import './zodSetup' // must stay first: schemas read it when they are created
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { applyDisplay, loadDisplay } from './lib/reading/display'
import './styles/global.css'
import './features/reading/display.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html is missing the #root element')

// Before the first page is drawn, so it never flashes in the wrong size or color.
applyDisplay(document.documentElement, loadDisplay())

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
