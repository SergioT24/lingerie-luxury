import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchProducto, fetchProductos } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { GaleriaProducto } from '../../components/catalog/GaleriaProducto'
import { ProductGrid } from '../../components/catalog/ProductGrid'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { CantidadSelector } from '../../components/ui/CantidadSelector'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'
import { calcularDescuento, formatearPrecio, textoCuotas } from '../../utils/format'
import { useCarrito } from '../../context/carritoContexto'
import { useFavoritos } from '../../context/favoritosContexto'

const AYUDA_TALLES = [
  { talle: 'S', busto: '82 - 86 cm', cintura: '62 - 66 cm', cadera: '88 - 92 cm' },
  { talle: 'M', busto: '87 - 91 cm', cintura: '67 - 71 cm', cadera: '93 - 97 cm' },
  { talle: 'L', busto: '92 - 96 cm', cintura: '72 - 76 cm', cadera: '98 - 102 cm' },
]

function BeneficioFicha({ icono, children }) {
  return (
    <li className="flex items-center gap-3 text-sm font-light text-ink/75">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-wine/25 text-wine">
        <Icono nombre={icono} className="h-4 w-4" />
      </span>
      {children}
    </li>
  )
}

export default function Producto() {
  const { slug } = useParams()
  const { agregarItem, abrirCarrito } = useCarrito()
  const { esFavorito, alternarFavorito } = useFavoritos()

  const [producto, setProducto] = useState(null)
  const [relacionados, setRelacionados] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const [color, setColor] = useState(null)
  const [talle, setTalle] = useState(null)
  const [cantidad, setCantidad] = useState(1)
  const [mensaje, setMensaje] = useState('')
  const [guiaVisible, setGuiaVisible] = useState(false)

  useEffect(() => {
    let activo = true

    async function cargar() {
      setCargando(true)
      setError(null)
      setProducto(null)
      setRelacionados([])
      setColor(null)
      setTalle(null)
      setCantidad(1)
      setMensaje('')
      setGuiaVisible(false)

      try {
        const datos = await fetchProducto(slug)
        if (!activo) return

        setProducto(datos)

        // Elegimos como color inicial el primero que tenga stock.
        const colorInicial =
          datos.colores.find((c) => datos.variantes.some((v) => v.color === c.nombre && v.stock > 0)) ||
          datos.colores[0] ||
          null
        setColor(colorInicial)

        // Si para ese color hay un solo talle con stock (ej. "Único"), lo seleccionamos.
        if (colorInicial) {
          const conStock = datos.variantes.filter((v) => v.color === colorInicial.nombre && v.stock > 0)
          if (conStock.length === 1) setTalle(conStock[0].talle)
        }
        setCargando(false)
      } catch (err) {
        if (!activo) return
        setError(mensajeDeError(err, 'No encontramos ese producto.'))
        setCargando(false)
        return
      }

      // Relacionados: si falla esta llamada, la ficha del producto se muestra igual.
      try {
        if (datos.categoria?.slug) {
          const mismaCategoria = await fetchProductos({ categoria: datos.categoria.slug })
          if (activo) setRelacionados(mismaCategoria.filter((p) => p.id !== datos.id).slice(0, 4))
        }
      } catch {
        if (activo) setRelacionados([])
      }
    }

    cargar()
    return () => {
      activo = false
    }
  }, [slug])

  const tallesDeColor = useMemo(() => {
    if (!producto || !color) return []
    return producto.talles.filter((t) => producto.variantes.some((v) => v.color === color.nombre && v.talle === t))
  }, [producto, color])

  const varianteSeleccionada = useMemo(() => {
    if (!producto || !color || !talle) return null
    return producto.variantes.find((v) => v.color === color.nombre && v.talle === talle) || null
  }, [producto, color, talle])

  const stockSeleccionado = varianteSeleccionada?.stock ?? 0

  const elegirColor = (nuevoColor) => {
    if (!producto || nuevoColor.nombre === color?.nombre) return
    setColor(nuevoColor)
    setMensaje('')
    setCantidad(1)
    const conStock = producto.variantes.filter((v) => v.color === nuevoColor.nombre && v.stock > 0)
    setTalle(conStock.length === 1 ? conStock[0].talle : null)
  }

  const elegirTalle = (nuevoTalle) => {
    if (!producto || !color) return
    const variante = producto.variantes.find((v) => v.color === color.nombre && v.talle === nuevoTalle)
    if (!variante || variante.stock <= 0) return
    setTalle(nuevoTalle)
    setMensaje('')
    setCantidad((actual) => Math.min(Math.max(1, actual), variante.stock))
  }

  const agregarAlCarrito = () => {
    if (!color) {
      setMensaje('Elegí un color para continuar.')
      return
    }
    if (!talle || !varianteSeleccionada) {
      setMensaje('Elegí un talle para continuar.')
      return
    }
    if (varianteSeleccionada.stock <= 0) {
      setMensaje('Ese talle está agotado. Probá con otro.')
      return
    }
    agregarItem(producto, varianteSeleccionada, Math.min(cantidad, varianteSeleccionada.stock))
    setMensaje('')
    abrirCarrito()
  }

  if (cargando) return <Cargando texto="Cargando producto…" className="min-h-[60vh]" />

  if (error || !producto) {
    return (
      <EstadoVacio
        titulo="No encontramos ese producto"
        texto={error || 'Puede que ya no esté disponible. Mirá el resto de la colección.'}
        accionTexto="Volver a la colección"
        accionA="/coleccion"
      />
    )
  }

  const descuento = calcularDescuento(producto.precio, producto.precio_anterior)
  const favorito = esFavorito(producto.id)

  return (
    <div>
      {/* Miga de pan */}
      <nav aria-label="Miga de pan" className="contenedor flex flex-wrap items-center gap-2 pb-5 pt-6 text-[10px] uppercase tracking-[0.18em] text-ink/45">
        <Link to="/" className="transition-colors hover:text-wine">
          Inicio
        </Link>
        <span>/</span>
        {producto.categoria && (
          <>
            <Link to={`/coleccion/${producto.categoria.slug}`} className="transition-colors hover:text-wine">
              {producto.categoria.nombre}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-ink/70">{producto.nombre}</span>
      </nav>

      <div className="contenedor pb-16">
        <div className="grid gap-9 lg:grid-cols-2 lg:gap-14">
          <GaleriaProducto key={producto.id} imagenes={producto.imagenes} nombre={producto.nombre} />

          {/* Información y compra */}
          <div className="lg:pt-1">
            {producto.categoria && (
              <Link to={`/coleccion/${producto.categoria.slug}`} className="etiqueta text-wine transition-colors hover:text-wine-dark">
                {producto.categoria.nombre}
              </Link>
            )}
            <h1 className="mt-3 font-display text-[38px] font-medium leading-[1.02] text-ink sm:text-5xl">{producto.nombre}</h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[26px] font-normal text-ink">{formatearPrecio(producto.precio)}</span>
              {descuento > 0 && (
                <>
                  <span className="text-base font-light text-ink/40 line-through">{formatearPrecio(producto.precio_anterior)}</span>
                  <span className="bg-wine px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-cream">-{descuento}%</span>
                </>
              )}
            </div>
            <p className="mt-1.5 text-xs font-light text-ink/55">{textoCuotas(producto.precio, 3)} · 6 cuotas con bancos seleccionados</p>

            {producto.descripcion_corta && (
              <p className="mt-5 max-w-xl text-[15px] font-light leading-relaxed text-ink/70">{producto.descripcion_corta}</p>
            )}

            <div className="mt-7 space-y-6 border-t border-ink/10 pt-7">
              {/* Color */}
              {producto.colores.length > 0 && (
                <div>
                  <p className="etiqueta text-ink/55">
                    Color: <span className="font-normal normal-case tracking-normal text-ink">{color?.nombre}</span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {producto.colores.map((opcion) => {
                      const activo = opcion.nombre === color?.nombre
                      return (
                        <button
                          key={opcion.nombre}
                          type="button"
                          onClick={() => elegirColor(opcion)}
                          aria-label={`Color ${opcion.nombre}`}
                          aria-pressed={activo}
                          title={opcion.nombre}
                          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all ${
                            activo ? 'border-wine ring-1 ring-wine ring-offset-2 ring-offset-cream' : 'border-ink/15 hover:border-ink/40'
                          }`}
                        >
                          <span className="h-7 w-7 rounded-full border border-ink/10" style={{ backgroundColor: opcion.hex || '#d8c3b0' }} />
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Talle */}
              <div>
                <div className="flex items-center justify-between gap-4">
                  <p className="etiqueta text-ink/55">
                    Talle: <span className="font-normal normal-case tracking-normal text-ink">{talle || 'Elegí uno'}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setGuiaVisible((visible) => !visible)}
                    className="text-[11px] uppercase tracking-[0.14em] text-ink/55 underline underline-offset-4 transition-colors hover:text-wine"
                    aria-expanded={guiaVisible}
                  >
                    Guía de talles
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {tallesDeColor.map((opcion) => {
                    const variante = producto.variantes.find((v) => v.color === color?.nombre && v.talle === opcion)
                    const agotado = !variante || variante.stock <= 0
                    const activo = opcion === talle
                    return (
                      <button
                        key={opcion}
                        type="button"
                        disabled={agotado}
                        onClick={() => elegirTalle(opcion)}
                        aria-pressed={activo}
                        title={agotado ? 'Sin stock' : `Talle ${opcion}`}
                        className={`min-w-[58px] border px-4 py-2.5 text-xs font-medium tracking-wider transition-colors ${
                          activo
                            ? 'border-ink bg-ink text-cream'
                            : agotado
                              ? 'cursor-not-allowed border-ink/10 text-ink/25 line-through'
                              : 'border-ink/20 text-ink hover:border-wine hover:text-wine'
                        }`}
                      >
                        {opcion}
                      </button>
                    )
                  })}
                </div>

                {guiaVisible && (
                  <div className="animar-aparecer mt-4 border border-ink/10 bg-white/50 p-4 text-xs font-light text-ink/70">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-ink/10 text-[10px] uppercase tracking-[0.14em] text-ink/50">
                          <th className="pb-2 font-medium">Talle</th>
                          <th className="pb-2 font-medium">Busto</th>
                          <th className="pb-2 font-medium">Cintura</th>
                          <th className="pb-2 font-medium">Cadera</th>
                        </tr>
                      </thead>
                      <tbody>
                        {AYUDA_TALLES.map((fila) => (
                          <tr key={fila.talle} className="border-b border-ink/5 last:border-0">
                            <td className="py-2 font-medium text-ink">{fila.talle}</td>
                            <td className="py-2">{fila.busto}</td>
                            <td className="py-2">{fila.cintura}</td>
                            <td className="py-2">{fila.cadera}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-3 text-[11px] leading-relaxed text-ink/55">
                      Medidas orientativas. Para corpiños, el talle (85A, 90A…) combina contorno bajo busto y copa. Si estás entre dos
                      talles, elegí el mayor.
                    </p>
                  </div>
                )}
              </div>

              {/* Cantidad + agregar */}
              <div>
                <div className="flex flex-wrap items-stretch gap-3">
                  <CantidadSelector
                    cantidad={cantidad}
                    maximo={Math.max(1, stockSeleccionado || 1)}
                    onCambiar={setCantidad}
                  />
                  <Boton
                    variante="oscuro"
                    tamano="lg"
                    onClick={agregarAlCarrito}
                    disabled={Boolean(talle) && stockSeleccionado <= 0}
                    className="min-w-[200px] flex-1"
                  >
                    {talle && stockSeleccionado <= 0 ? 'Sin stock' : 'Agregar a la bolsa'}
                  </Boton>
                  <button
                    type="button"
                    onClick={() => alternarFavorito(producto)}
                    aria-label={favorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                    aria-pressed={favorito}
                    className={`flex w-[52px] items-center justify-center border transition-colors ${
                      favorito ? 'border-wine bg-wine text-cream' : 'border-ink/20 text-ink hover:border-wine hover:text-wine'
                    }`}
                  >
                    <Icono nombre="corazon" className="h-5 w-5" relleno={favorito} />
                  </button>
                </div>

                {mensaje && (
                  <p role="alert" className="mt-3 text-xs font-normal text-wine">
                    {mensaje}
                  </p>
                )}
                {!mensaje && talle && stockSeleccionado > 0 && stockSeleccionado <= 3 && (
                  <p className="mt-3 text-xs font-normal text-wine">¡Últimas {stockSeleccionado} unidades en talle {talle}!</p>
                )}
              </div>

              <ul className="grid gap-3 border-t border-ink/10 pt-6">
                <BeneficioFicha icono="camion">Envío discreto a todo el país</BeneficioFicha>
                <BeneficioFicha icono="tarjeta">3 y 6 cuotas sin interés con bancos seleccionados</BeneficioFicha>
              </ul>
            </div>

            {/* Acordeones de información */}
            <div className="mt-7 border-t border-ink/10">
              <details className="group border-b border-ink/10 py-4">
                <summary className="flex items-center justify-between gap-4 text-[12px] font-medium uppercase tracking-[0.18em] text-ink">
                  Descripción
                  <Icono nombre="mas" className="h-4 w-4 shrink-0 text-ink/50 transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="mt-3 pr-6 text-sm font-light leading-relaxed text-ink/70">{producto.descripcion}</p>
              </details>

              <details className="group border-b border-ink/10 py-4">
                <summary className="flex items-center justify-between gap-4 text-[12px] font-medium uppercase tracking-[0.18em] text-ink">
                  Composición y cuidados
                  <Icono nombre="mas" className="h-4 w-4 shrink-0 text-ink/50 transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <div className="mt-3 space-y-2 pr-6 text-sm font-light leading-relaxed text-ink/70">
                  <p>Tejidos seleccionados por su suavidad y durabilidad: encaje elastizado, satén o microfibra según la pieza.</p>
                  <p>Lavá a mano con agua fría y jabón neutro. No uses lavandina ni secadora. Secá a la sombra y planchá a baja temperatura.</p>
                </div>
              </details>

              <details className="group border-b border-ink/10 py-4">
                <summary className="flex items-center justify-between gap-4 text-[12px] font-medium uppercase tracking-[0.18em] text-ink">
                  Envíos
                  <Icono nombre="mas" className="h-4 w-4 shrink-0 text-ink/50 transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <div className="mt-3 space-y-2 pr-6 text-sm font-light leading-relaxed text-ink/70">
                  <p>Envío gratis en compras desde $ 80.000. Despachamos de lunes a viernes; CABA y GBA demora 24 a 48 h hábiles.</p>
                </div>
              </details>

              {producto.sku && (
                <p className="pt-4 text-[11px] font-light uppercase tracking-[0.14em] text-ink/40">Código: {producto.sku}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {relacionados.length > 0 && (
        <section className="border-t border-ink/10 bg-shell/40">
          <div className="contenedor py-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="etiqueta text-wine">Completá tu look</p>
                <h2 className="titulo-seccion mt-2 text-[34px] sm:text-4xl">También te puede gustar</h2>
              </div>
              {producto.categoria && (
                <Link
                  to={`/coleccion/${producto.categoria.slug}`}
                  className="border-b border-ink/30 pb-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-ink transition-colors hover:border-wine hover:text-wine"
                >
                  Ver todo en {producto.categoria.nombre}
                </Link>
              )}
            </div>
            <ProductGrid productos={relacionados} />
          </div>
        </section>
      )}
    </div>
  )
}
