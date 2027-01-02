import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../../context/authContexto'
import { MODO_DEMO } from '../../api/catalogo'
import { Icono } from '../../components/ui/Icono'
import { confirmarCambiosPendientes, obtenerCambiosPendientes } from '../../utils/adminDrafts'

const NAVEGACION = [
  { a: '/admin', nombre: 'Resumen', icono: 'panel', fin: true },
  { a: '/admin/productos', nombre: 'Productos', icono: 'etiqueta' },
  { a: '/admin/categorias', nombre: 'Categorías', icono: 'panel' },
  { a: '/admin/pedidos', nombre: 'Pedidos', icono: 'bolsa' },
  { a: '/admin/usuarios', nombre: 'Usuarios', icono: 'usuario' },
  { a: '/admin/imagenes', nombre: 'Imágenes por sección', icono: 'imagen' },
]

function iniciales(nombre = '') {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('')
}

function ItemNav({ item, onNavegar }) {
  return (
    <NavLink
      to={item.a}
      end={item.fin}
      onClick={(evento) => {
        if (!onNavegar?.()) {
          evento.preventDefault()
        }
      }}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
          isActive ? 'bg-wine text-cream' : 'text-cream/65 hover:bg-cream/5 hover:text-cream'
        }`
      }
    >
      <Icono nombre={item.icono} className="h-4 w-4" />
      {item.nombre}
    </NavLink>
  )
}

/** Estructura del panel de administración: navegación lateral + contenido. */
export default function AdminLayout() {
  const { usuario, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const [pendienteRuta, setPendienteRuta] = useState(null)

  useEffect(() => {
    setPendienteRuta(window.sessionStorage.getItem('ll_admin_pending_route'))
  }, [])

  const confirmarSalida = (rutaDestino = null) => {
    if (!confirmarCambiosPendientes(rutaDestino)) return false
    if (rutaDestino) {
      const cambios = obtenerCambiosPendientes()
      if (cambios.length > 0) {
        window.sessionStorage.setItem('ll_admin_pending_route', rutaDestino)
        setPendienteRuta(rutaDestino)
      }
    }
    return true
  }

  const salir = async () => {
    if (!confirmarSalida()) return
    await cerrarSesion()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-shell/50 lg:flex">
      {/* Sidebar fijo en escritorio */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:bg-ink lg:text-cream">
        <div className="border-b border-cream/10 px-6 py-7">
          <Link to="/admin" className="block leading-none" aria-label="Lingerie Luxury — Panel">
            <span className="font-display text-[28px] font-medium tracking-wide text-cream">Lingerie Luxury</span>
            <span className="etiqueta mt-2 block text-gold">Panel de gestión</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-6" aria-label="Navegación del panel">
          {NAVEGACION.map((item) => (
            <ItemNav key={item.a} item={item} onNavegar={() => confirmarSalida(item.a)} />
          ))}
        </nav>

        <div className="border-t border-cream/10 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wine font-display text-base font-medium text-cream">
              {iniciales(usuario?.nombre) || 'LL'}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-normal text-cream">{usuario?.nombre}</p>
              <p className="truncate text-[11px] font-light text-cream/50">{usuario?.email}</p>
            </div>
          </div>

          <div className="mt-5 space-y-1">
            <Link
              to="/"
              onClick={(evento) => {
                if (!confirmarSalida('/')) evento.preventDefault()
              }}
              className="flex items-center gap-3 px-2 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-cream/65 transition-colors hover:text-cream"
            >
              <Icono nombre="ojo" className="h-4 w-4" />
              Ver tienda
            </Link>
            <button
              type="button"
              onClick={salir}
              className="flex w-full items-center gap-3 px-2 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-cream/65 transition-colors hover:text-cream"
            >
              <Icono nombre="salir" className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Cabecera móvil */}
        <header className="border-b border-ink/10 bg-ink text-cream lg:hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <Link to="/admin" className="leading-none" aria-label="Lingerie Luxury — Panel">
              <span className="font-display text-2xl font-medium tracking-wide">Lingerie Luxury</span>
              <span className="etiqueta mt-1 block text-gold">Panel</span>
            </Link>
            <div className="flex items-center gap-1">
              <Link
                to="/"
                onClick={(evento) => {
                  if (!confirmarSalida('/')) evento.preventDefault()
                }}
                aria-label="Ver tienda"
                className="flex h-10 w-10 items-center justify-center rounded-full text-cream/70 transition-colors hover:bg-cream/10 hover:text-cream"
              >
                <Icono nombre="ojo" className="h-5 w-5" />
              </Link>
              <button
                type="button"
                onClick={salir}
                aria-label="Cerrar sesión"
                className="flex h-10 w-10 items-center justify-center rounded-full text-cream/70 transition-colors hover:bg-cream/10 hover:text-cream"
              >
                <Icono nombre="salir" className="h-5 w-5" />
              </button>
            </div>
          </div>
          <nav className="sin-scrollbar flex gap-1 overflow-x-auto px-3 pb-3" aria-label="Navegación del panel">
            {NAVEGACION.map((item) => (
              <ItemNav key={item.a} item={item} onNavegar={() => confirmarSalida(item.a)} />
            ))}
          </nav>
        </header>

        {/* Cabecera escritorio */}
        <div className="hidden items-center justify-between gap-4 border-b border-ink/10 bg-cream/90 px-8 py-4 backdrop-blur lg:flex">
          <div>
            <p className="etiqueta text-wine">Panel de administración</p>
            <p className="mt-1 text-sm font-light text-ink/60">Hola, {usuario?.nombre}. Gestioná el catálogo y los pedidos de la tienda.</p>
          </div>
          <Link
            to="/"
            onClick={(evento) => {
              if (!confirmarSalida('/')) evento.preventDefault()
            }}
            className="inline-flex items-center gap-2 border border-ink/20 px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-wine hover:text-wine"
          >
            <Icono nombre="ojo" className="h-4 w-4" />
            Ver tienda
          </Link>
        </div>

        {pendienteRuta && (
          <button
            type="button"
            onClick={() => {
              navigate(pendienteRuta)
              window.sessionStorage.removeItem('ll_admin_pending_route')
              setPendienteRuta(null)
            }}
            className="border-b border-wine/20 bg-wine/5 px-5 py-3 text-left text-xs font-medium text-wine sm:px-8"
          >
            Volver a los cambios pendientes en esta sección
          </button>
        )}

        {MODO_DEMO && (
          <div className="flex items-start gap-2.5 border-b border-gold/35 bg-blush/60 px-5 py-3 text-xs font-light leading-relaxed text-ink/70 sm:px-8">
            <Icono nombre="info" className="mt-0.5 h-4 w-4 shrink-0 text-wine" />
            <span>
              <strong className="font-normal text-ink">Modo demo:</strong> los cambios del catálogo se guardan solo en la memoria del navegador y se
              pierden al recargar. No uses este modo para cuentas reales, correo ni datos sensibles.
            </span>
          </div>
        )}

        <main className="flex-1 px-5 py-7 sm:px-8 sm:py-9">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
