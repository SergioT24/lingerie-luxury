import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icono } from '../ui/Icono'
import { Boton } from '../ui/Boton'
import { CantidadSelector } from '../ui/CantidadSelector'
import { formatearPrecio } from '../../utils/format'
import { resolverImagen } from '../../utils/imagenes'
import { useCarrito } from '../../context/carritoContexto'
import { INFO_ENVIO } from '../../data/navegacion'

/** Bolsa de compras lateral (se abre al agregar un producto o desde el ícono del header). */
export function CartDrawer() {
  const {
    items,
    cantidadTotal,
    subtotal,
    carritoAbierto,
    cerrarCarrito,
    actualizarCantidad,
    quitarItem,
  } = useCarrito()
  const location = useLocation()

  useEffect(() => {
    cerrarCarrito()
  }, [location.pathname, location.search, cerrarCarrito])

  useEffect(() => {
    if (!carritoAbierto) return undefined
    const alPresionar = (evento) => {
      if (evento.key === 'Escape') cerrarCarrito()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', alPresionar)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', alPresionar)
    }
  }, [carritoAbierto, cerrarCarrito])

  if (!carritoAbierto) return null

  const faltaParaEnvioGratis = Math.max(0, INFO_ENVIO.montoEnvioGratis - subtotal)
  const progreso = Math.min(100, Math.round((subtotal / INFO_ENVIO.montoEnvioGratis) * 100))

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Bolsa de compras">
      <button type="button" aria-label="Cerrar bolsa" onClick={cerrarCarrito} className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" />

      <aside className="animar-derecha absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4 sm:px-6">
          <h2 className="font-display text-[28px] font-medium leading-none text-ink">
            Tu bolsa {cantidadTotal > 0 && <span className="font-sans text-sm font-light text-ink/50">({cantidadTotal})</span>}
          </h2>
          <button
            type="button"
            onClick={cerrarCarrito}
            aria-label="Cerrar bolsa"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine"
          >
            <Icono nombre="cerrar" className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-blush/60 text-wine">
              <Icono nombre="bolsa" className="h-8 w-8" />
            </span>
            <h3 className="mt-5 font-display text-3xl font-medium text-ink">Tu bolsa está vacía</h3>
            <p className="mt-2 text-sm font-light leading-relaxed text-ink/60">
              Descubrí nuestra colección y encontrá tu próxima pieza favorita.
            </p>
            <Boton a="/coleccion" onClick={cerrarCarrito} className="mt-7">
              Explorar la colección
            </Boton>
          </div>
        ) : (
          <>
            {/* Barra de envío gratis */}
            <div className="border-b border-ink/10 bg-shell/60 px-5 py-4 sm:px-6">
              {faltaParaEnvioGratis > 0 ? (
                <p className="text-xs font-light text-ink/75">
                  Te faltan <strong className="font-medium text-ink">{formatearPrecio(faltaParaEnvioGratis)}</strong> para tener{' '}
                  <strong className="font-medium text-wine">envío gratis</strong>.
                </p>
              ) : (
                <p className="text-xs font-medium text-wine">¡Genial! Tu pedido tiene envío gratis.</p>
              )}
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-blush">
                <div className="h-full rounded-full bg-wine transition-all duration-500" style={{ width: `${progreso}%` }} />
              </div>
            </div>

            {/* Items */}
            <ul className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4">
                  <Link to={`/producto/${item.slug}`} onClick={cerrarCarrito} className="block aspect-[4/5] w-[84px] shrink-0 overflow-hidden bg-shell">
                    <img src={resolverImagen(item.imagen)} alt={item.nombre} className="h-full w-full object-cover" loading="lazy" />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/producto/${item.slug}`} onClick={cerrarCarrito} className="block font-display text-xl font-medium leading-tight text-ink hover:text-wine">
                          {item.nombre}
                        </Link>
                        <p className="mt-1 text-xs font-light text-ink/55">
                          Talle {item.talle} · {item.color}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-normal text-ink">{formatearPrecio(item.precio * item.cantidad)}</p>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <CantidadSelector
                        tamano="sm"
                        cantidad={item.cantidad}
                        maximo={item.stock}
                        onCambiar={(cantidad) => actualizarCantidad(item.id, cantidad)}
                      />
                      <button
                        type="button"
                        onClick={() => quitarItem(item.id)}
                        className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-ink/45 transition-colors hover:text-wine"
                      >
                        <Icono nombre="basura" className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Resumen */}
            <div className="space-y-4 border-t border-ink/10 px-5 py-5 sm:px-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-light text-ink/70">Subtotal</span>
                <span className="font-display text-[26px] font-medium leading-none text-ink">{formatearPrecio(subtotal)}</span>
              </div>
              <p className="text-[11px] font-light leading-relaxed text-ink/50">
                Envío calculado en el checkout. Envío gratis en compras desde {formatearPrecio(INFO_ENVIO.montoEnvioGratis)}. Las cuotas sin interés se
                muestran según el medio de pago.
              </p>
              <div className="grid gap-2.5">
                <Boton a="/checkout" onClick={cerrarCarrito} className="w-full">
                  Iniciar compra
                </Boton>
                <Boton a="/carrito" onClick={cerrarCarrito} variante="contorno" className="w-full">
                  Ver bolsa
                </Boton>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
