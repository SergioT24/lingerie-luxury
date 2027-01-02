import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  actualizarProductoAdmin,
  eliminarProductoAdmin,
  fetchAdminProducto,
  fetchAdminProductos,
} from '../../api/admin'
import { fetchCategorias } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { Aviso, Insignia } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'
import { formatearPrecio } from '../../utils/format'
import { resolverImagen } from '../../utils/imagenes'
import AdminProductoModal from './AdminProductoModal'
import AdminCargaMasiva from './AdminCargaMasiva'

const CLASE_ACCION =
  'flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/60 transition-colors hover:border-wine hover:text-wine disabled:cursor-not-allowed disabled:opacity-40'

export default function AdminProductos() {
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [intento, setIntento] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState('todas')
  const [filtroSubcategoria, setFiltroSubcategoria] = useState('todas')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [orden, setOrden] = useState({ clave: 'nombre', direccion: 'asc' })
  const [columnasVisibles, setColumnasVisibles] = useState(() => {
    try {
      const guardadas = JSON.parse(localStorage.getItem('ll_admin_productos_columnas')) || {}
      return {
        producto: true,
        categoria: true,
        subcategoria: true,
        precio: true,
        stock: true,
        color_sin_stock: true,
        estado: true,
        acciones: true,
        ...guardadas,
      }
    } catch {
      return { producto: true, categoria: true, subcategoria: true, precio: true, stock: true, color_sin_stock: true, estado: true, acciones: true }
    }
  })

  const [modal, setModal] = useState(null)
  const [cargaMasivaAbierta, setCargaMasivaAbierta] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [errorAccion, setErrorAccion] = useState(null)
  const [ocupadoId, setOcupadoId] = useState(null)

  const modalClave = useRef(0)
  const [searchParams, setSearchParams] = useSearchParams()

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true)
    setError(null)
    try {
      const [lista, cats] = await Promise.all([fetchAdminProductos(), fetchCategorias()])
      setProductos(lista)
      setCategorias(cats)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar los productos.'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, intento])

  useEffect(() => {
    if (searchParams.get('sin_stock') === '1') {
      setFiltroEstado('sin_stock')
    }
  }, [searchParams])

  // /admin/productos?nuevo=1 abre el modal de alta directamente.
  useEffect(() => {
    if (searchParams.get('nuevo') === '1') {
      modalClave.current += 1
      setModal({ clave: modalClave.current, productoId: null, pestana: 'datos' })
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!aviso) return undefined
    const timer = setTimeout(() => setAviso(null), 6000)
    return () => clearTimeout(timer)
  }, [aviso])

  const abrirNuevo = () => {
    modalClave.current += 1
    setAviso(null)
    setErrorAccion(null)
    setModal({ clave: modalClave.current, productoId: null, pestana: 'datos' })
  }

  const abrirEditar = (producto, pestana = 'datos') => {
    modalClave.current += 1
    setAviso(null)
    setErrorAccion(null)
    setModal({ clave: modalClave.current, productoId: producto.id, pestana })
  }

  const alGuardar = useCallback(
    (producto, { esNuevo = false, silencioso = false } = {}) => {
      cargar(true)
      if (!silencioso) {
        setAviso(
          esNuevo
            ? `Producto “${producto.nombre}” creado. Ya podés cargarle imágenes.`
            : `Cambios de “${producto.nombre}” guardados.`,
        )
      }
    },
    [cargar],
  )

  const alternarActivo = async (producto) => {
    if (producto.activo) {
      const confirmado = window.confirm(
        `¿Dar de baja “${producto.nombre}”? Dejará de mostrarse en la tienda, pero se conserva con sus pedidos e imágenes.`,
      )
      if (!confirmado) return
    }
    setOcupadoId(producto.id)
    setErrorAccion(null)
    setAviso(null)
    try {
      if (producto.activo) {
        await eliminarProductoAdmin(producto.id)
        setAviso(`“${producto.nombre}” quedó dado de baja: ya no se muestra en la tienda.`)
      } else {
        const detalle = await fetchAdminProducto(producto.id)
        await actualizarProductoAdmin(producto.id, {
          ...detalle,
          categoria_id: detalle.categoria_id ?? detalle.categoria?.id,
          activo: true,
        })
        setAviso(`“${producto.nombre}” volvió a estar activo en la tienda.`)
      }
      await cargar(true)
    } catch (err) {
      setErrorAccion(mensajeDeError(err, 'No pudimos actualizar el producto.'))
    } finally {
      setOcupadoId(null)
    }
  }

  const activos = useMemo(() => productos.filter((p) => p.activo).length, [productos])
  const inactivos = productos.length - activos

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    const resultado = productos.filter((producto) => {
      if (filtroCategoria !== 'todas' && producto.categoria !== filtroCategoria) return false
      if (filtroSubcategoria !== 'todas' && producto.subcategoria !== filtroSubcategoria) return false
      if (filtroEstado === 'activos' && !producto.activo) return false
      if (filtroEstado === 'inactivos' && producto.activo) return false
      if (filtroEstado === 'sin_stock' && !producto.tiene_stock_agotado) return false
      if (texto) {
        const campos = [producto.nombre, producto.sku, producto.slug, producto.categoria]
        if (!campos.some((campo) => String(campo || '').toLowerCase().includes(texto))) return false
      }
      return true
    })
    return [...resultado].sort((a, b) => {
      let valorA
      let valorB
      if (orden.clave === 'nombre') {
        valorA = a.nombre || ''
        valorB = b.nombre || ''
      } else if (orden.clave === 'categoria') {
        valorA = a.categoria || ''
        valorB = b.categoria || ''
      } else if (orden.clave === 'precio') {
        valorA = Number(a.precio) || 0
        valorB = Number(b.precio) || 0
      } else if (orden.clave === 'stock') {
        valorA = Number(a.stock_total) || 0
        valorB = Number(b.stock_total) || 0
      } else if (orden.clave === 'estado') {
        valorA = a.activo ? '1-activo' : '2-inactivo'
        valorB = b.activo ? '1-activo' : '2-inactivo'
      }
      const comparacion = typeof valorA === 'number'
        ? valorA - valorB
        : String(valorA).localeCompare(String(valorB), 'es', { sensitivity: 'base' })
      return orden.direccion === 'asc' ? comparacion : -comparacion
    })
  }, [productos, busqueda, filtroCategoria, filtroEstado, orden])

  const hayFiltros = busqueda.trim() !== '' || filtroCategoria !== 'todas' || filtroSubcategoria !== 'todas' || filtroEstado !== 'todos'
  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroCategoria('todas')
    setFiltroSubcategoria('todas')
    setFiltroEstado('todos')
  }

  const cambiarColumna = (columna) => {
    setColumnasVisibles((actual) => {
      const siguiente = { ...actual, [columna]: !actual[columna] }
      localStorage.setItem('ll_admin_productos_columnas', JSON.stringify(siguiente))
      return siguiente
    })
  }

  const cambiarOrden = (clave) => {
    setOrden((actual) => ({
      clave,
      direccion: actual.clave === clave && actual.direccion === 'asc' ? 'desc' : 'asc',
    }))
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta text-wine">Catálogo</p>
          <h1 className="titulo-seccion mt-2 text-[36px] sm:text-[42px]">Productos</h1>
          <p className="mt-2 text-sm font-light text-ink/60">Creá, editá y ordená los productos y sus fotos.</p>
        </div>
        <div className="flex gap-2">
          <Boton onClick={() => setCargaMasivaAbierta(true)} variante="contorno">
            <Icono nombre="subir" className="h-4 w-4" />
            Carga rápida
          </Boton>
          <Boton onClick={abrirNuevo} variante="oscuro">
            <Icono nombre="mas" className="h-4 w-4" />
            Nuevo producto
          </Boton>
        </div>
      </header>

      {aviso && <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>}
      {errorAccion && (
        <Aviso tipo="error" onCerrar={() => setErrorAccion(null)}>
          {errorAccion}
        </Aviso>
      )}

      {/* Filtros */}
      <div className="flex flex-col gap-3 border border-ink/10 bg-white/50 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Icono nombre="buscar" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por nombre, SKU o slug…"
            aria-label="Buscar productos"
            className="campo py-2.5 pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filtroCategoria}
            onChange={(evento) => {
              setFiltroCategoria(evento.target.value)
              setFiltroSubcategoria('todas')
            }}
            aria-label="Filtrar por categoría"
            className="campo w-auto min-w-[170px] cursor-pointer py-2.5"
          >
            <option value="todas">Todas las categorías</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.nombre}>
                {categoria.nombre}
              </option>
            ))}
          </select>
          <select
            value={filtroSubcategoria}
            onChange={(evento) => setFiltroSubcategoria(evento.target.value)}
            aria-label="Filtrar por subcategoría"
            className="campo w-auto min-w-[170px] cursor-pointer py-2.5"
          >
            <option value="todas">Todas las subcategorías</option>
            {[...new Set(
              productos
                .map((producto) => producto.subcategoria)
                .filter(Boolean),
            )].sort((a, b) => a.localeCompare(b, 'es')).map((subcategoria) => (
              <option key={subcategoria} value={subcategoria}>{subcategoria}</option>
            ))}
          </select>
          <select
            value={filtroEstado}
            onChange={(evento) => setFiltroEstado(evento.target.value)}
            aria-label="Filtrar por estado"
            className="campo w-auto cursor-pointer py-2.5"
          >
            <option value="todos">Todos ({productos.length})</option>
            <option value="activos">En tienda ({activos})</option>
            <option value="inactivos">Inactivos ({inactivos})</option>
            <option value="sin_stock">Con variantes sin stock ({productos.filter((producto) => producto.tiene_stock_agotado).length})</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={`${orden.clave}:${orden.direccion}`}
            onChange={(evento) => {
              const [clave, direccion] = evento.target.value.split(':')
              setOrden({ clave, direccion })
            }}
            aria-label="Ordenar productos"
            className="campo w-auto cursor-pointer py-2.5"
          >
            <option value="nombre:asc">Nombre · A-Z</option>
            <option value="nombre:desc">Nombre · Z-A</option>
            <option value="categoria:asc">Categoría · A-Z</option>
            <option value="categoria:desc">Categoría · Z-A</option>
            <option value="precio:asc">Precio · menor a mayor</option>
            <option value="precio:desc">Precio · mayor a menor</option>
            <option value="stock:asc">Stock · menor a mayor</option>
            <option value="stock:desc">Stock · mayor a menor</option>
            <option value="estado:asc">Estado · activos primero</option>
            <option value="estado:desc">Estado · inactivos primero</option>
          </select>
        </div>
        <details className="relative">
          <summary className="cursor-pointer border border-ink/15 px-3 py-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/60 hover:border-wine hover:text-wine">
            Columnas
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-48 border border-ink/10 bg-white p-3 shadow-lg">
            {[
              ['producto', 'Producto'],
              ['categoria', 'Categoría'],
              ['subcategoria', 'Subcategoría'],
              ['precio', 'Precio'],
              ['stock', 'Stock'],
              ['color_sin_stock', 'Color sin stock'],
              ['estado', 'Estado'],
              ['acciones', 'Acciones'],
            ].map(([clave, etiqueta]) => (
              <label key={clave} className="flex cursor-pointer items-center gap-2 px-1 py-1.5 text-xs text-ink/70">
                <input type="checkbox" checked={columnasVisibles[clave]} onChange={() => cambiarColumna(clave)} className="accent-[#7d2340]" />
                {etiqueta}
              </label>
            ))}
          </div>
        </details>
      </div>

      {cargando ? (
        <Cargando texto="Cargando productos…" className="py-20" />
      ) : error && productos.length === 0 ? (
        <div className="border border-wine/25 bg-wine/5 px-5 py-8 text-center">
          <p className="font-display text-2xl font-medium text-ink">No pudimos cargar los productos</p>
          <p className="mt-2 text-sm font-light text-ink/60">{error}</p>
          <Boton variante="contorno" tamano="sm" className="mt-5" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-light uppercase tracking-[0.14em] text-ink/50">
              {filtrados.length} {filtrados.length === 1 ? 'producto' : 'productos'} de {productos.length}
            </p>
            {error && (
              <p className="text-xs font-light text-wine">
                No pudimos actualizar la lista: {error}{' '}
                <button type="button" onClick={() => setIntento((n) => n + 1)} className="underline underline-offset-2">
                  Reintentar
                </button>
              </p>
            )}
          </div>

          <div className="overflow-x-auto border border-ink/10 bg-white/60">
            <table className="w-full min-w-[1060px] text-left">
              <thead>
                <tr className="bg-shell/70 text-[10px] font-medium uppercase tracking-[0.16em] text-ink/50">
                  {columnasVisibles.producto && <th scope="col" className="px-4 py-3.5 font-medium"><button type="button" onClick={() => cambiarOrden('nombre')}>Producto {orden.clave === 'nombre' ? (orden.direccion === 'asc' ? '↑' : '↓') : ''}</button></th>}
                  {columnasVisibles.categoria && <th scope="col" className="px-4 py-3.5 font-medium"><button type="button" onClick={() => cambiarOrden('categoria')}>Categoría {orden.clave === 'categoria' ? (orden.direccion === 'asc' ? '↑' : '↓') : ''}</button></th>}
                  {columnasVisibles.subcategoria && <th scope="col" className="px-4 py-3.5 font-medium">Subcategoría</th>}
                  {columnasVisibles.precio && <th scope="col" className="px-4 py-3.5 font-medium"><button type="button" onClick={() => cambiarOrden('precio')}>Precio {orden.clave === 'precio' ? (orden.direccion === 'asc' ? '↑' : '↓') : ''}</button></th>}
                  {columnasVisibles.stock && <th scope="col" className="px-4 py-3.5 font-medium"><button type="button" onClick={() => cambiarOrden('stock')}>Stock {orden.clave === 'stock' ? (orden.direccion === 'asc' ? '↑' : '↓') : ''}</button></th>}
                  {columnasVisibles.color_sin_stock && <th scope="col" className="px-4 py-3.5 font-medium">Color sin stock</th>}
                  {columnasVisibles.estado && <th scope="col" className="px-4 py-3.5 font-medium"><button type="button" onClick={() => cambiarOrden('estado')}>Estado {orden.clave === 'estado' ? (orden.direccion === 'asc' ? '↑' : '↓') : ''}</button></th>}
                  {columnasVisibles.acciones && <th scope="col" className="px-4 py-3.5 text-right font-medium">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((producto) => (
                  <tr key={producto.id} className={`border-t border-ink/8 ${producto.activo ? '' : 'bg-ink/[0.025]'}`}>
                    {columnasVisibles.producto && <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3.5">
                        <div className="aspect-[4/5] w-12 shrink-0 overflow-hidden bg-shell">
                          <img
                            src={resolverImagen(producto.imagen_principal)}
                            alt=""
                            loading="lazy"
                            className={`h-full w-full object-cover ${producto.activo ? '' : 'opacity-50 grayscale'}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => abrirEditar(producto)}
                            className="block max-w-[270px] truncate text-left font-display text-xl font-medium leading-tight text-ink transition-colors hover:text-wine"
                            title={producto.nombre}
                          >
                            {producto.nombre}
                          </button>
                          <p className="mt-0.5 max-w-[270px] truncate text-[11px] font-light text-ink/45">
                            SKU {producto.sku} · /{producto.slug}
                          </p>
                        </div>
                      </div>
                    </td>}
                    {columnasVisibles.categoria && <td className="whitespace-nowrap px-4 py-3.5 text-xs font-light text-ink/70">{producto.categoria}</td>}
                    {columnasVisibles.subcategoria && <td className="whitespace-nowrap px-4 py-3.5 text-xs font-light text-ink/70">{producto.subcategoria || '—'}</td>}
                    {columnasVisibles.precio && <td className="whitespace-nowrap px-4 py-3.5">
                      <p className="text-sm font-normal text-ink">{formatearPrecio(producto.precio)}</p>
                      {producto.precio_anterior && producto.precio_anterior > producto.precio && (
                        <p className="text-[11px] font-light text-ink/45 line-through">{formatearPrecio(producto.precio_anterior)}</p>
                      )}
                    </td>}
                    {columnasVisibles.stock && <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={`text-sm ${producto.stock_total > 0 ? 'font-normal text-ink' : 'font-medium text-wine'}`}>
                        {producto.stock_total > 0 ? `${producto.stock_total} u.` : 'Sin stock'}
                      </span>
                    </td>}
                    {columnasVisibles.color_sin_stock && <td className="px-4 py-3.5">
                      {producto.colores_sin_stock?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {producto.colores_sin_stock.map((color) => (
                            <span
                              key={color.nombre}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-ink/10 bg-white px-2 py-1 text-[11px] text-ink/70"
                            >
                              <span
                                className="h-3 w-3 rounded-full border border-ink/15"
                                style={{ backgroundColor: color.hex }}
                                aria-hidden="true"
                              />
                              {color.nombre}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-ink/35">—</span>
                      )}
                    </td>}
                    {columnasVisibles.estado && <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {producto.activo ? <Insignia tono="verde">En tienda</Insignia> : <Insignia tono="apagado">Inactivo</Insignia>}
                        {producto.nuevo && <Insignia tono="vino">Nuevo</Insignia>}
                        {producto.destacado && <Insignia tono="oro">Destacado</Insignia>}
                      </div>
                    </td>}
                    {columnasVisibles.acciones && <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEditar(producto, 'imagenes')}
                          disabled={ocupadoId === producto.id}
                          title="Gestionar imágenes"
                          aria-label={`Gestionar imágenes de ${producto.nombre}`}
                          className={CLASE_ACCION}
                        >
                          <Icono nombre="imagen" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirEditar(producto, 'datos')}
                          disabled={ocupadoId === producto.id}
                          title="Editar producto"
                          aria-label={`Editar ${producto.nombre}`}
                          className={CLASE_ACCION}
                        >
                          <Icono nombre="editar" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => alternarActivo(producto)}
                          disabled={ocupadoId === producto.id}
                          className={`inline-flex h-9 items-center border px-3 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            producto.activo
                              ? 'border-ink/15 text-ink/60 hover:border-wine hover:text-wine'
                              : 'border-wine/30 text-wine hover:bg-wine hover:text-cream'
                          }`}
                        >
                          {ocupadoId === producto.id ? 'Guardando…' : producto.activo ? 'Dar de baja' : 'Reactivar'}
                        </button>
                      </div>
                    </td>}
                  </tr>
                ))}

                {filtrados.length === 0 && (
                  <tr className="border-t border-ink/8">
                    <td colSpan={Object.values(columnasVisibles).filter(Boolean).length || 1} className="px-4 py-14 text-center">
                      <p className="font-display text-2xl font-medium text-ink">
                        {productos.length === 0 ? 'Todavía no hay productos' : 'Ningún producto coincide con la búsqueda'}
                      </p>
                      <p className="mx-auto mt-2 max-w-md text-sm font-light leading-relaxed text-ink/60">
                        {productos.length === 0
                          ? 'Creá el primero con el botón “Nuevo producto”.'
                          : 'Probá con otra palabra o quitá los filtros.'}
                      </p>
                      {hayFiltros && (
                        <Boton variante="contorno" tamano="sm" className="mt-5" onClick={limpiarFiltros}>
                          Limpiar filtros
                        </Boton>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] font-light leading-relaxed text-ink/45">
            “Dar de baja” es una baja lógica: el producto deja de verse en la tienda, pero se conserva (con sus fotos e historial de pedidos) y
            podés reactivarlo cuando quieras.
          </p>
        </>
      )}

      {modal && (
        <AdminProductoModal
          key={modal.clave}
          productoId={modal.productoId}
          pestanaInicial={modal.pestana}
          categorias={categorias}
          onCerrar={() => setModal(null)}
          onGuardado={alGuardar}
        />
      )}
      {cargaMasivaAbierta && (
        <AdminCargaMasiva
          categorias={categorias}
          onCerrar={() => setCargaMasivaAbierta(false)}
          onGuardado={(cantidad) => {
            setAviso(`${cantidad} producto(s) creado(s) desde la carga rápida.`)
            cargar(true)
          }}
        />
      )}
    </div>
  )
}
