import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { fetchCategorias, fetchProductos } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { COLECCIONES_ESPECIALES } from '../../data/navegacion'
import { ProductGrid } from '../../components/catalog/ProductGrid'
import { Filtros, FILTROS_VACIOS, RANGOS_PRECIO, contarFiltrosActivos } from '../../components/catalog/Filtros'
import { Cargando } from '../../components/ui/Cargando'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Boton } from '../../components/ui/Boton'
import { Icono } from '../../components/ui/Icono'

const ORDENES = [
  { valor: 'relevancia', nombre: 'Destacados' },
  { valor: 'novedades', nombre: 'Novedades' },
  { valor: 'menor-precio', nombre: 'Menor precio' },
  { valor: 'mayor-precio', nombre: 'Mayor precio' },
]

/**
 * Página de colección. Sirve para:
 *   /coleccion                  -> todos los productos
 *   /coleccion/:categoria       -> una categoría (conjuntos, corpinios, ...)
 *   /coleccion/nuevos-ingresos  -> colección especial (nuevo = true)
 *   /coleccion/promos           -> colección especial (en oferta)
 *   /buscar?q=texto             -> resultados de búsqueda
 */
export default function Coleccion() {
  const { categoria: categoriaParam = 'todo' } = useParams()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()

  const esBusqueda = pathname.startsWith('/buscar')
  const q = esBusqueda ? (searchParams.get('q') || '').trim() : ''
  const subcategoriaParam = !esBusqueda ? (searchParams.get('subcategoria') || '').trim() : ''

  const [categorias, setCategorias] = useState(null)
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [orden, setOrden] = useState('relevancia')
  const [filtrosMovil, setFiltrosMovil] = useState(false)

  useEffect(() => {
    let activo = true
    fetchCategorias()
      .then((lista) => {
        if (activo) setCategorias(lista)
      })
      .catch(() => {})
    return () => {
      activo = false
    }
  }, [])

  useEffect(() => {
    let activo = true
    setCargando(true)
    setError(null)
    setFiltros(FILTROS_VACIOS)
    setOrden('relevancia')
    setFiltrosMovil(false)

    let filtrosBase = {}
    if (esBusqueda) {
      filtrosBase = { q }
    } else if (COLECCIONES_ESPECIALES[categoriaParam]) {
      filtrosBase = COLECCIONES_ESPECIALES[categoriaParam].filtro
    } else if (categoriaParam !== 'todo') {
      filtrosBase = { categoria: categoriaParam }
      if (subcategoriaParam) filtrosBase.subcategoria = subcategoriaParam
    }

    fetchProductos(filtrosBase)
      .then((lista) => {
        if (!activo) return
        setProductos(lista)
        setCargando(false)
      })
      .catch((err) => {
        if (!activo) return
        setProductos([])
        setError(mensajeDeError(err, 'No pudimos cargar la colección.'))
        setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [esBusqueda, categoriaParam, q, subcategoriaParam])

  useEffect(() => {
    if (categoriaParam !== 'todo') {
      setFiltros((actual) => ({
        ...actual,
        categorias: [],
        subcategorias: subcategoriaParam ? [subcategoriaParam] : [],
      }))
    } else {
      setFiltros((actual) => ({
        ...actual,
        categorias: [],
        subcategorias: [],
      }))
    }
  }, [categoriaParam, subcategoriaParam])

  const esEspecial = !esBusqueda && Boolean(COLECCIONES_ESPECIALES[categoriaParam])
  const categoriaActual = !esBusqueda && !esEspecial && categoriaParam !== 'todo' && categorias
    ? categorias.find((c) => c.slug === categoriaParam)
    : null
  const categoriaDesconocida = !esBusqueda && !esEspecial && categoriaParam !== 'todo' && Array.isArray(categorias) && !categoriaActual

  let titulo = 'Toda la colección'
  let descripcion = 'Explorá todas nuestras piezas: encaje, satén y básicos pensados para sentirte increíble.'

  if (esBusqueda) {
    titulo = q ? `Resultados para “${q}”` : 'Buscador'
    descripcion = q
      ? 'Estos son los productos que encontramos para tu búsqueda.'
      : 'Escribí lo que estás buscando en la lupa del encabezado.'
  } else if (esEspecial) {
    titulo = COLECCIONES_ESPECIALES[categoriaParam].titulo
    descripcion = COLECCIONES_ESPECIALES[categoriaParam].descripcion
  } else if (categoriaActual) {
    titulo = categoriaActual.nombre
    descripcion = categoriaActual.descripcion
  }

  // Opciones de filtro calculadas con TODOS los productos de la vista actual.
  const opciones = useMemo(() => {
    const talles = []
    const colores = []
    const subcategorias = []
    const productosContexto = (filtros.categorias?.length || 0) > 0
      ? productos.filter((producto) => filtros.categorias.includes(producto.categoria?.slug))
      : productos
    for (const producto of productosContexto) {
      for (const talle of producto.talles || []) {
        if (!talles.includes(talle)) talles.push(talle)
      }
      for (const color of producto.colores || []) {
        if (!colores.some((c) => c.nombre === color.nombre)) colores.push(color)
      }
      if (producto.subcategoria && !subcategorias.some((subcategoria) => subcategoria.slug === producto.subcategoria.slug)) {
        subcategorias.push(producto.subcategoria)
      }
    }
    talles.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    return {
      categorias: (filtros.categorias?.length || 0) === 0 && categoriaParam === 'todo' && !esBusqueda
        ? (categorias || [])
        : [],
      subcategorias: categoriaParam === 'todo' || subcategoriaParam
        ? subcategorias
        : subcategorias,
      talles,
      colores,
    }
  }, [productos, categorias, categoriaParam, esBusqueda, subcategoriaParam, filtros.categorias])

  const productosFiltrados = useMemo(() => {
    const rango = RANGOS_PRECIO.find((r) => r.id === filtros.precio) || RANGOS_PRECIO[0]
    const lista = productos.filter((producto) => {
      const coincideTalle = filtros.talles.length === 0 || producto.talles.some((t) => filtros.talles.includes(t))
      const coincideColor = filtros.colores.length === 0 || producto.colores.some((c) => filtros.colores.includes(c.nombre))
      const coincidePrecio = producto.precio >= rango.min && producto.precio <= rango.max
      const coincideCategoria = (filtros.categorias?.length || 0) === 0 || filtros.categorias.includes(producto.categoria?.slug)
      const coincideSubcategoria = (filtros.subcategorias?.length || 0) === 0 || filtros.subcategorias.includes(producto.subcategoria?.slug)
      return coincideTalle && coincideColor && coincidePrecio && coincideCategoria && coincideSubcategoria
    })

    if (orden === 'menor-precio') return [...lista].sort((a, b) => a.precio - b.precio)
    if (orden === 'mayor-precio') return [...lista].sort((a, b) => b.precio - a.precio)
    if (orden === 'novedades') return [...lista].sort((a, b) => Number(b.nuevo) - Number(a.nuevo) || b.id - a.id)
    return lista
  }, [productos, filtros, orden])

  const activos = contarFiltrosActivos(filtros)
  const hayFiltros = activos > 0

  return (
    <div>
      {/* Encabezado */}
      <div className="border-b border-ink/10 bg-shell/50">
        <div className="contenedor pb-9 pt-6 lg:pb-12">
          <nav aria-label="Miga de pan" className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
            <Link to="/" className="transition-colors hover:text-wine">
              Inicio
            </Link>
            <span>/</span>
            {esBusqueda ? (
              <span className="text-ink/70">Buscador</span>
            ) : esEspecial || categoriaActual || categoriaParam === 'todo' ? (
              <>
                <Link to="/coleccion" className="transition-colors hover:text-wine">
                  Colección
                </Link>
                {(esEspecial || categoriaActual) && (
                  <>
                    <span>/</span>
                    <span className="text-ink/70">{titulo}</span>
                  </>
                )}
              </>
            ) : (
              <span className="text-ink/70">Colección</span>
            )}
          </nav>

          <h1 className="titulo-seccion mt-5 max-w-4xl text-[38px] sm:text-5xl lg:text-[56px]">{titulo}</h1>
          <p className="mt-4 max-w-2xl text-sm font-light leading-relaxed text-ink/65">{descripcion}</p>
        </div>
      </div>

      <div className="contenedor pb-20 pt-6">
        {/* Barra de herramientas */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-4">
          <div className="flex items-center gap-4">
            {!cargando && !error && !categoriaDesconocida && (
              <p className="text-xs font-light uppercase tracking-[0.14em] text-ink/55">
                {productosFiltrados.length} {productosFiltrados.length === 1 ? 'producto' : 'productos'}
              </p>
            )}
            <button
              type="button"
              onClick={() => setFiltrosMovil((abierto) => !abierto)}
              className="inline-flex items-center gap-2 border border-ink/20 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-wine hover:text-wine lg:hidden"
              aria-expanded={filtrosMovil}
            >
              <Icono nombre="filtro" className="h-3.5 w-3.5" />
              {filtrosMovil ? 'Cerrar filtros' : 'Filtros'}
              {activos > 0 && <span className="text-wine">({activos})</span>}
            </button>
          </div>

          <label className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.14em] text-ink/50">
            <span className="hidden sm:inline">Ordenar por</span>
            <select
              value={orden}
              onChange={(evento) => setOrden(evento.target.value)}
              aria-label="Ordenar productos"
              className="cursor-pointer border-none bg-transparent py-1 pr-6 text-[11px] font-medium uppercase tracking-[0.14em] text-ink outline-none"
            >
              {ORDENES.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Filtros en mobile */}
        {filtrosMovil && !cargando && !error && !categoriaDesconocida && (
          <div className="animar-aparecer mt-5 border border-ink/10 bg-white/50 p-5 lg:hidden">
            <Filtros opciones={opciones} filtros={filtros} onCambiar={setFiltros} onLimpiar={() => setFiltros(FILTROS_VACIOS)} />
            <Boton variante="oscuro" className="mt-6 w-full" onClick={() => setFiltrosMovil(false)}>
              Ver {productosFiltrados.length} {productosFiltrados.length === 1 ? 'producto' : 'productos'}
            </Boton>
          </div>
        )}

        <div className="mt-8 grid gap-10 lg:grid-cols-[230px_1fr] xl:gap-14">
          {/* Filtros en escritorio */}
          <aside className="hidden lg:block">
            <div className="sticky top-36">
              {!cargando && !error && !categoriaDesconocida && (
                <Filtros opciones={opciones} filtros={filtros} onCambiar={setFiltros} onLimpiar={() => setFiltros(FILTROS_VACIOS)} />
              )}
            </div>
          </aside>

          <section aria-live="polite">
            {cargando && <Cargando texto="Cargando productos…" className="py-16" />}

            {!cargando && error && (
              <EstadoVacio titulo="No pudimos cargar la colección" texto={error} accionTexto="Volver al inicio" accionA="/" tono="error" />
            )}

            {!cargando && !error && categoriaDesconocida && (
              <EstadoVacio
                titulo="No encontramos esa colección"
                texto="Puede que el enlace haya cambiado. Mirá todas las categorías disponibles."
                accionTexto="Ver toda la colección"
                accionA="/coleccion"
              />
            )}

            {!cargando && !error && !categoriaDesconocida && productosFiltrados.length === 0 && (
              <div>
                <EstadoVacio
                  titulo={productos.length === 0 ? 'Todavía no hay productos acá' : 'No hay productos con esos filtros'}
                  texto={
                    productos.length === 0
                      ? esBusqueda
                        ? 'Probá con otra palabra o mirá la colección completa.'
                        : 'Estamos preparando novedades para esta sección. Mientras tanto, explorá el resto de la colección.'
                      : 'Probá quitar algún filtro para ver más opciones.'
                  }
                  accionTexto={productos.length === 0 ? (esBusqueda ? 'Ver toda la colección' : 'Ir a la colección') : undefined}
                  accionA={productos.length === 0 ? '/coleccion' : undefined}
                />
                {productos.length > 0 && hayFiltros && (
                  <div className="-mt-10 text-center">
                    <Boton variante="contorno" onClick={() => setFiltros(FILTROS_VACIOS)}>
                      Limpiar filtros
                    </Boton>
                  </div>
                )}
              </div>
            )}

            {!cargando && !error && !categoriaDesconocida && productosFiltrados.length > 0 && (
              <ProductGrid productos={productosFiltrados} prioridadPrimeras={4} />
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
