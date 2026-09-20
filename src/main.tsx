import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-700.css'
import './styles.css'

const Home = lazy(() => import('./pages/Home'))
const Host = lazy(() => import('./pages/Host'))
const Manual = lazy(() => import('./pages/Manual'))
const Solo = lazy(() => import('./pages/Solo'))
const Team = lazy(() => import('./pages/Team'))
const Tv = lazy(() => import('./pages/Tv'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<p role="status">Carregando…</p>}>
        <Routes>
          <Route path="/host/:code" element={<Host />} />
          <Route path="/j/:code" element={<Team />} />
          <Route path="/tv/:code" element={<Tv />} />
          <Route path="/manual" element={<Manual />} />
          <Route path="/solo" element={<Solo />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
