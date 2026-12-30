import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { AuthProvider } from './context/AuthProvider'
import { CarritoProvider } from './context/CarritoProvider'
import { FavoritosProvider } from './context/FavoritosProvider'

// GitHub Pages redirige las rutas profundas a 404.html, que guarda la ruta original
// en sessionStorage y vuelve al index. Acá la restauramos antes de montar el router.
const rutaRedirigida = sessionStorage.getItem('ll:redir')
if (rutaRedirigida) {
  sessionStorage.removeItem('ll:redir')
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  window.history.replaceState({}, '', `${base}${rutaRedirigida}`)
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter basename={import.meta.env.BASE_URL || '/'}>
    <AuthProvider>
      <CarritoProvider>
        <FavoritosProvider>
          <App />
        </FavoritosProvider>
      </CarritoProvider>
    </AuthProvider>
  </BrowserRouter>,
)
