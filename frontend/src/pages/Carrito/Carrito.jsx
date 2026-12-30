import { Link } from 'react-router-dom'
import { useCarrito } from '../../context/carritoContexto'
import { INFO_ENVIO } from '../../data/navegacion'
import { formatearPrecio } from '../../utils/format'
import { resolverImagen } from '../../utils/imagenes'
import { Boton } from '../../components/ui/Boton'
import { CantidadSelector } from '../../components/ui/CantidadSelector'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'

export default function Carrito() {
  const {
    items,
    cantidadTotal,
    subtotal,
    envioEstimado,
    total,
    actualizarCantidad,
    quitarItem,
    vaciarCarrito,
  } = useCarrito()

  if (items.length === 0) {
    return (
      <div className="contenedor">
        <EstadoVacio
          titulo="Tu bolsa está vacía"
          texto="Descubrí nuestra colección y encontrá tu próxima pieza favorita."
          accionTexto="Explorar la colección"
          accionA="/coleccion"
          icono={<Icono nombre="bolsa" className="h-7 w-7" />}
        />
      </div>
    )
  }

  const faltaEnvioGratis = Math.max(0, INFO_ENVIO.montoEnvioGratis - subtotal)

  const confirmarVaciado = () => {
    if (window.confirm('¿Querés vaciar tu bolsa de compras?')) vaciarCarrito()
  }

  return (
    <div className="contenedor pb-20 pt-6">
      <nav aria-label="Miga de pan" className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
        <Link to="/" className="transition-colors hover:text-wine">
          Inicio
        </Link>
        <span>/</span>
        <span className="text-ink/70">Bolsa de compras</span>
      </nav>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-7">
        <div>
          <h1 className="titulo-seccion text-[38px] sm:text-5xl">Tu bolsa</h1>
          <p className="mt-3 text-sm font-light text-ink/60">
            {cantidadTotal} {cantidadTotal === 1 ? 'producto' : 'productos'} seleccionados
          </p>
        </div>
        <button
          type="button"
          onClick={confirmarVaciado}
          className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-ink/50 transition-colors hover:text-wine"
        >
          <Icono nombre="basura" className="h-4 w-4" />
          Vaciar bolsa
        </button>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-14">
        {/* Lista de ítems */}
        <ul className="border-t border-ink/10">
          {items.map((item) => (
            <li key={item.id} className="flex gap-4 border-b border-ink/10 py-6 sm:gap-6">
              <Link to={`/producto/${item.slug}`} className="block aspect-[4/5] w-24 shrink-0 overflow-hidden bg-shell sm:w-28">
                <img src={resolverImagen(item.imagen)} alt={item.nombre} className="h-full w-full object-cover" />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <Link to={`/producto/${item.slug}`} className="font-display text-2xl font-medium leading-tight text-ink transition-colors hover:text-wine">
                      {item.nombre}
                    </Link>
                    <p className="mt-1.5 text-xs font-light text-ink/55">
                      Talle {item.talle} · Color {item.color}
                    </p>
                    <p className="mt-1 text-xs font-light text-ink/45">{formatearPrecio(item.precio)} c/u</p>
                  </div>
                  <p className="text-base font-normal text-ink">{formatearPrecio(item.precio * item.cantidad)}</p>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                  <CantidadSelector
                    cantidad={item.cantidad}
                    maximo={item.stock}
                    onCambiar={(cantidad) => actualizarCantidad(item.id, cantidad)}
                  />
                  <button
                    type="button"
                    onClick={() => quitarItem(item.id)}
                    className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-ink/45 transition-colors hover:text-wine"
                  >
                    <Icono nombre="basura" className="h-4 w-4" />
                    Quitar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Resumen */}
        <aside className="h-fit bg-shell p-6 sm:p-8 lg:sticky lg:top-36">
          <h2 className="font-display text-[28px] font-medium leading-none text-ink">Resumen de compra</h2>

          <dl className="mt-6 space-y-3 text-sm font-light">
            <div className="flex justify-between gap-4">
              <dt className="text-ink/65">Subtotal</dt>
              <dd className="font-normal text-ink">{formatearPrecio(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink/65">Envío estimado</dt>
              <dd className="font-normal text-ink">{envioEstimado === 0 ? 'Gratis' : formatearPrecio(envioEstimado)}</dd>
            </div>
          </dl>

          {faltaEnvioGratis > 0 && (
            <p className="mt-4 border-l-2 border-wine/40 bg-white/50 px-3 py-2.5 text-xs font-light leading-relaxed text-ink/65">
              Sumá <strong className="font-medium text-ink">{formatearPrecio(faltaEnvioGratis)}</strong> más y obtené envío gratis.
            </p>
          )}

          <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-ink/15 pt-5">
            <span className="text-sm font-normal text-ink">Total estimado</span>
            <span className="font-display text-[30px] font-medium leading-none text-ink">{formatearPrecio(total)}</span>
          </div>
          <p className="mt-2 text-[11px] font-light text-ink/50">
            El costo de envío y las cuotas se confirman en el checkout según tu provincia y medio de pago.
          </p>

          <div className="mt-6 grid gap-2.5">
            <Boton a="/checkout" className="w-full">
              Iniciar compra
            </Boton>
            <Boton a="/coleccion" variante="contorno" className="w-full">
              Seguir comprando
            </Boton>
          </div>
        </aside>
      </div>
    </div>
  )
}
