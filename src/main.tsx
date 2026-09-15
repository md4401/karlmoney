import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Host from './pages/Host'
import Manual from './pages/Manual'
import Solo from './pages/Solo'
import Team from './pages/Team'
import Tv from './pages/Tv'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/host/:code" element={<Host />} />
        <Route path="/j/:code" element={<Team />} />
        <Route path="/tv/:code" element={<Tv />} />
        <Route path="/manual" element={<Manual />} />
        <Route path="/solo" element={<Solo />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
