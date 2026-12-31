import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { RutaProtegida } from './components/ui/RutaProtegida'
import { Cargando } from './components/ui/Cargando'
import Home from './pages/Home/Home'
import Coleccion from './pages/Coleccion/Coleccion'
import Producto from './pages/Producto/Producto'
import Favoritos from './pages/Favoritos/Favoritos'
import Carrito from './pages/Carrito/Carrito'
import Checkout from './pages/Checkout/Checkout'
import Login from './pages/Login/Login'
import Register from './pages/Register/Register'
import Cuenta from './pages/Cuenta/Cuenta'
import Institucional from './pages/Institucional/Institucional'
import NotFound from './pages/NotFound'
import VerificarEmail from './pages/Auth/VerificarEmail'
import RestablecerContrasena from './pages/Auth/RestablecerContrasena'
import AvisoCookies from './components/ui/AvisoCookies'

// El panel de administración se carga aparte (code splitting):
// las personas usuarias no descargan ese código al entrar a la tienda.
const AdminLayout = lazy(() => import('./pages/Admin/AdminLayout'))
const AdminResumen = lazy(() => import('./pages/Admin/AdminResumen'))
const AdminProductos = lazy(() => import('./pages/Admin/AdminProductos'))
const AdminCategorias = lazy(() => import('./pages/Admin/AdminCategorias'))
const AdminPedidos = lazy(() => import('./pages/Admin/AdminPedidos'))
const AdminUsuarios = lazy(() => import('./pages/Admin/AdminUsuarios'))
const AdminImagenesSitio = lazy(() => import('./pages/Admin/AdminImagenesSitio'))

/** Vuelve arriba al cambiar de página (salvo que el navegador conserve la posición del historial). */
function VolverArriba() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <VolverArriba />
      <AvisoCookies />
      <Routes>
        {/* Tienda: header + contenido + footer + bolsa lateral */}
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="coleccion" element={<Coleccion />} />
          <Route path="coleccion/:categoria" element={<Coleccion />} />
          <Route path="buscar" element={<Coleccion />} />
          <Route path="producto/:slug" element={<Producto />} />
          <Route path="favoritos" element={<Favoritos />} />
          <Route path="carrito" element={<Carrito />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="login" element={<Login />} />
          <Route path="registro" element={<Register />} />
          <Route path="verificar-email" element={<VerificarEmail />} />
          <Route path="restablecer-contrasena" element={<RestablecerContrasena />} />
          <Route
            path="cuenta"
            element={
              <RutaProtegida>
                <Cuenta />
              </RutaProtegida>
            }
          />
          <Route path="institucional" element={<Navigate to="/institucional/quienes-somos" replace />} />
          <Route path="institucional/:slug" element={<Institucional />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Panel de administración: solo usuarios con rol ADMIN */}
        <Route
          path="/admin"
          element={
            <RutaProtegida soloAdmin>
              <Suspense
                fallback={
                  <div className="flex min-h-screen items-center justify-center bg-shell/50">
                    <Cargando texto="Abriendo el panel…" />
                  </div>
                }
              >
                <AdminLayout />
              </Suspense>
            </RutaProtegida>
          }
        >
          <Route index element={<AdminResumen />} />
          <Route path="productos" element={<AdminProductos />} />
          <Route path="categorias" element={<AdminCategorias />} />
          <Route path="pedidos" element={<AdminPedidos />} />
          <Route path="usuarios" element={<AdminUsuarios />} />
          <Route path="imagenes" element={<AdminImagenesSitio />} />
        </Route>
      </Routes>
    </>
  )
}
