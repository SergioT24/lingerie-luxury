import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/authContexto'
import { fetchMisPedidosApi } from '../../api/pedidos'
import { MODO_DEMO } from '../../api/catalogo'
import { formatearFecha, formatearPrecio } from '../../utils/format'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'

function iniciales(nombre = '') {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('')
}

export default function Cuenta() {
  const { usuario, esAdmin, cerrarSesion } = useAuth()
  const navigate = useNavigate()

  const [pedidos, setPedidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let activo = true
    fetchMisPedidosApi()
      .then((lista) => {
        if (!activo) return
        setPedidos(Array.isArray(lista) ? lista : [])
        setCargando(false)
      })
      .catch(() => {
        if (!activo) return
        setError('No pudimos cargar tus pedidos.')
        setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [])

  const salir = () => {
    cerrarSesion()
    navigate('/')
  }

  return (
    <div className="contenedor pb-20 pt-6">
      <nav aria-label="Miga de pan" className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
        <Link to="/" className="transition-colors hover:text-wine">
          Inicio
        </Link>
        <span>/</span>
        <span className="text-ink/70">Mi cuenta</span>
      </nav>

      <div className="mt-5 border-b border-ink/10 pb-7">
        <h1 className="titulo-seccion text-[38px] sm:text-5xl">Mi cuenta</h1>
        <p className="mt-3 text-sm font-light text-ink/60">Hola, {usuario?.nombre}. Desde acá podés ver tus pedidos y tus datos.</p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        {/* Sidebar */}
        <aside className="h-fit bg-shell p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-wine font-display text-xl font-medium text-cream">
              {iniciales(usuario?.nombre) || 'LL'}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-medium leading-tight text-ink">{usuario?.nombre}</p>
              <p className="mt-1 truncate text-xs font-light text-ink/55">{usuario?.email}</p>
            </div>
          </div>

          <span className="mt-4 inline-block border border-wine/25 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-wine">
            {esAdmin ? 'Administración' : 'Usuario'}
          </span>

          <nav className="mt-6 space-y-1 border-t border-ink/10 pt-5 text-sm font-light">
            <span className="block bg-ink px-3.5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-cream">Mis pedidos</span>
            <Link to="/favoritos" className="block px-3.5 py-2.5 text-ink/70 transition-colors hover:bg-white/50 hover:text-wine">
              Mis favoritos
            </Link>
            {esAdmin && (
              <Link to="/admin" className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-wine transition-colors hover:bg-white/50">
                Panel de administración
                <Icono nombre="flecha-derecha" className="h-3.5 w-3.5" />
              </Link>
            )}
          </nav>

          <button
            type="button"
            onClick={salir}
            className="mt-6 inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ink/55 transition-colors hover:text-wine"
          >
            <Icono nombre="cerrar" className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </aside>

        {/* Contenido */}
        <div className="space-y-10">
          <section>
            <h2 className="font-display text-[30px] font-medium leading-none text-ink">Mis pedidos</h2>

            {cargando && <Cargando texto="Buscando tus pedidos…" className="py-10" />}

            {!cargando && error && <p className="mt-5 border border-wine/25 bg-wine/5 px-4 py-3 text-sm font-light text-wine">{error}</p>}

            {!cargando && !error && pedidos.length === 0 && (
              <div className="mt-5 border border-dashed border-ink/20 px-6 py-10 text-center">
                <p className="font-display text-2xl font-medium text-ink">Todavía no realizaste pedidos</p>
                <p className="mx-auto mt-2 max-w-sm text-sm font-light leading-relaxed text-ink/60">
                  Cuando hagas tu primera compra vas a poder seguir su estado desde acá.
                  {MODO_DEMO && ' (En modo demo los pedidos no se guardan entre sesiones.)'}
                </p>
                <Boton a="/coleccion" variante="contorno" tamano="sm" className="mt-6">
                  Explorar la colección
                </Boton>
              </div>
            )}

            {!cargando && !error && pedidos.length > 0 && (
              <ul className="mt-5 space-y-4">
                {pedidos.map((pedido) => (
                  <li key={pedido.id} className="border border-ink/10 bg-white/50 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink/45">Pedido</p>
                        <p className="mt-1 font-display text-2xl font-medium leading-none text-ink">{pedido.numero}</p>
                        {pedido.creado_en && <p className="mt-1.5 text-xs font-light text-ink/50">{formatearFecha(pedido.creado_en)}</p>}
                      </div>
                      <div className="text-right">
                        <span className="inline-block border border-wine/25 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-wine">
                          {pedido.estado}
                        </span>
                        <p className="mt-2 text-sm font-normal text-ink">{formatearPrecio(pedido.total)}</p>
                      </div>
                    </div>

                    {Array.isArray(pedido.items) && pedido.items.length > 0 && (
                      <ul className="mt-4 space-y-2.5">
                        {pedido.items.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-4 text-sm font-light text-ink/70">
                            <span>
                              {item.cantidad} × {item.nombre_producto}
                              <span className="text-ink/45"> · Talle {item.talle} · {item.color}</span>
                            </span>
                            <span className="shrink-0 text-ink">{formatearPrecio(item.subtotal)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="font-display text-[30px] font-medium leading-none text-ink">Mis datos</h2>
            <dl className="mt-5 grid gap-4 border border-ink/10 bg-white/50 p-5 sm:grid-cols-2">
              <div>
                <dt className="etiqueta text-[10px] text-ink/45">Nombre</dt>
                <dd className="mt-1.5 text-sm font-light text-ink">{usuario?.nombre}</dd>
              </div>
              <div>
                <dt className="etiqueta text-[10px] text-ink/45">Email</dt>
                <dd className="mt-1.5 text-sm font-light text-ink">{usuario?.email}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs font-light text-ink/50">
              ¿Necesitás modificar tus datos? Escribinos desde la página de{' '}
              <Link to="/institucional/contacto" className="text-wine underline underline-offset-4">
                contacto
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
