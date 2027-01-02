import { useCallback, useEffect, useRef, useState } from 'react'
import {
  actualizarProductoAdmin,
  crearProductoAdmin,
  fetchAdminProducto,
  subirImagenAdmin,
} from '../../api/admin'
import { mensajeDeError } from '../../api/client'
import { Aviso, Campo, Casilla } from '../../components/admin/Campos'
import { Modal } from '../../components/admin/Modal'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'
import { AdminImagenes } from './AdminImagenes'
import {
  claveBorrador,
  cargarBorrador,
  guardarBorrador,
  limpiarBorrador,
  marcarCambioPendiente,
  borrarCambioPendiente,
  confirmarCambiosPendientes,
  guardarArchivoBorrador,
  cargarArchivoBorrador,
  borrarArchivoBorrador,
  guardarArchivosBorrador,
  cargarArchivosBorrador,
} from '../../utils/adminDrafts'

const FORMULARIO_VACIO = {
  nombre: '',
  slug: '',
  sku: '',
  categoria_id: '',
  subcategoria_id: '',
  precio: '',
  precio_anterior: '',
  descripcion_corta: '',
  descripcion: '',
  destacado: false,
  nuevo: true,
  activo: true,
}

const VARIANTE_VACIA = { talle: '', color: '', color_hex: '#1c1917', stock: 0 }

const CLASE_SECUNDARIO =
  'inline-flex items-center justify-center gap-2 border border-ink/20 px-5 py-3 text-xs font-medium uppercase tracking-[0.18em] text-ink transition-colors hover:border-wine hover:text-wine disabled:cursor-not-allowed disabled:opacity-45'

/**
 * Modal para crear o editar un producto y gestionar sus imágenes.
 * Si `productoId` es null, arranca en modo "nuevo producto".
 */
export default function AdminProductoModal({ productoId = null, pestanaInicial = 'datos', categorias = [], onCerrar, onGuardado }) {
  const [productoIdActual, setProductoIdActual] = useState(productoId)
  const [pestana, setPestana] = useState(pestanaInicial === 'imagenes' && productoId ? 'imagenes' : 'datos')
  const [cargando, setCargando] = useState(Boolean(productoId))
  const [errorCarga, setErrorCarga] = useState(null)
  const [intento, setIntento] = useState(0)

  const [formulario, setFormulario] = useState(FORMULARIO_VACIO)
  const [variantes, setVariantes] = useState(() => [{ clave: 1, ...VARIANTE_VACIA }])
  const [imagenes, setImagenes] = useState([])
  const [imagenesPendientes, setImagenesPendientes] = useState([])
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const [errorGuardar, setErrorGuardar] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [baseSnapshot, setBaseSnapshot] = useState(null)

  const claveRef = useRef(2)
  const claveDraft = claveBorrador('producto', productoId || 'nuevo')

  useEffect(() => {
    if (productoId) return
    const borrador = cargarBorrador('producto', 'nuevo')
    if (borrador) {
      setFormulario(borrador.formulario)
      setVariantes(borrador.variantes.map((variante, indice) => ({ clave: claveRef.current + indice, ...variante })))
      claveRef.current += (borrador.variantes?.length || 0)
      setPestana(borrador.pestana === 'imagenes' ? 'imagenes' : 'datos')
    }
    setImagenesPendientes(cargarArchivosBorrador('producto', 'nuevo'))
  }, [productoId])

  const aplicarProducto = useCallback((producto) => {
    const siguienteFormulario = {
      nombre: producto.nombre || '',
      slug: producto.slug || '',
      sku: producto.sku || '',
      categoria_id: producto.categoria?.id ?? producto.categoria_id ?? '',
      subcategoria_id: producto.subcategoria?.id ?? producto.subcategoria_id ?? '',
      precio: producto.precio ?? '',
      precio_anterior: producto.precio_anterior ?? '',
      descripcion_corta: producto.descripcion_corta || '',
      descripcion: producto.descripcion || '',
      destacado: Boolean(producto.destacado),
      nuevo: Boolean(producto.nuevo),
      activo: producto.activo !== false,
    }
    setFormulario(siguienteFormulario)
    const filas = (producto.variantes || []).map((v) => ({
      clave: claveRef.current++,
      talle: v.talle,
      color: v.color,
      color_hex: v.color_hex || '#1c1917',
      stock: v.stock,
    }))
    setVariantes(filas.length > 0 ? filas : [{ clave: claveRef.current++, ...VARIANTE_VACIA }])
    setImagenes(producto.imagenes || [])
    setBaseSnapshot({
      formulario: siguienteFormulario,
      variantes: (filas.length > 0 ? filas : [{ clave: claveRef.current++, ...VARIANTE_VACIA }]).map(
        ({ clave: _clave, ...variante }) => variante,
      ),
    })
  }, [])

  // Al editar un precio de lista, conserva la oferta actual si la hay.
  const cambiarPrecio = (evento) => {
    const nuevoPrecio = evento.target.value
    setFormulario((actual) => {
      const precioAnterior = Number(actual.precio_anterior)
      const precioActual = Number(actual.precio)
      const tieneDescuento = precioAnterior > precioActual && precioActual > 0
      if (!tieneDescuento || !nuevoPrecio || Number(nuevoPrecio) <= 0) {
        return { ...actual, precio: nuevoPrecio }
      }
      const porcentaje = 1 - precioActual / precioAnterior
      const nuevoAnterior = Math.round(Number(nuevoPrecio) / (1 - porcentaje))
      return { ...actual, precio: nuevoPrecio, precio_anterior: String(nuevoAnterior) }
    })
    setErrores((actual) => ({ ...actual, precio: undefined, precio_anterior: undefined }))
    setErrorGuardar(null)
  }

  // Toma el precio cargado como precio de lista y calcula el valor final de la promoción.
  const aplicarDescuento = (evento) => {
    const descuento = Number(evento.target.value)
    if (!Number.isFinite(descuento) || descuento < 1 || descuento > 90) return
    const precioLista = Number(formulario.precio_anterior || formulario.precio)
    if (!precioLista || !Number.isFinite(precioLista)) {
      setErrores((actual) => ({ ...actual, precio: 'Ingresá primero el precio de lista para calcular la oferta.' }))
      return
    }
    const precioFinal = Math.max(1, Math.round(precioLista * (1 - descuento / 100)))
    setFormulario((actual) => ({ ...actual, precio: String(precioFinal), precio_anterior: String(precioLista) }))
    setErrores((actual) => ({ ...actual, precio: undefined, precio_anterior: undefined }))
    setErrorGuardar(null)
    evento.target.value = ''
  }

  useEffect(() => {
    if (!productoId) return undefined
    let activo = true
    setCargando(true)
    setErrorCarga(null)
    fetchAdminProducto(productoId)
      .then((producto) => {
        if (!activo) return
        aplicarProducto(producto)
        const borrador = cargarBorrador('producto', productoId)
        if (borrador) {
          setFormulario(borrador.formulario)
          setVariantes(borrador.variantes.map((variante, indice) => ({ clave: claveRef.current + indice, ...variante })))
          claveRef.current += (borrador.variantes?.length || 0)
          setPestana(borrador.pestana === 'imagenes' ? 'imagenes' : 'datos')
        }
        setCargando(false)
      })
      .catch((err) => {
        if (!activo) return
        setErrorCarga(mensajeDeError(err, 'No pudimos cargar el producto.'))
        setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [productoId, intento, aplicarProducto])

  const cambiar = (evento) => {
    const { name, value, type, checked } = evento.target
    setFormulario((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'categoria_id' ? { subcategoria_id: '' } : {}),
    }))
    if (errores[name]) setErrores((actual) => ({ ...actual, [name]: undefined }))
    setErrorGuardar(null)
  }

  const cambiarVariante = (clave, campo, valor) => {
    setVariantes((lista) => lista.map((v) => (v.clave === clave ? { ...v, [campo]: valor } : v)))
    if (errores.variantes) setErrores((actual) => ({ ...actual, variantes: undefined }))
  }

  const agregarVariante = () => setVariantes((lista) => [...lista, { clave: claveRef.current++, ...VARIANTE_VACIA }])

  const quitarVariante = (clave) => setVariantes((lista) => lista.filter((v) => v.clave !== clave))

  const validar = () => {
    const nuevos = {}
    if (!formulario.nombre.trim()) nuevos.nombre = 'Ingresá el nombre del producto.'
    if (!formulario.categoria_id) nuevos.categoria_id = 'Elegí una categoría.'

    const precio = Number(formulario.precio)
    if (formulario.precio === '' || !Number.isFinite(precio) || precio <= 0) {
      nuevos.precio = 'Ingresá un precio mayor a cero.'
    }

    const precioAnterior = formulario.precio_anterior === '' ? null : Number(formulario.precio_anterior)
    if (precioAnterior !== null && (!Number.isFinite(precioAnterior) || precioAnterior <= 0)) {
      nuevos.precio_anterior = 'Ingresá un número válido o dejalo vacío.'
    } else if (precioAnterior !== null && Number.isFinite(precio) && precioAnterior <= precio) {
      nuevos.precio_anterior = 'El precio anterior debe ser mayor al precio de venta (o dejalo vacío).'
    }

    const slug = formulario.slug.trim().toLowerCase()
    if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      nuevos.slug = 'Usá solo minúsculas, números y guiones. Ej.: conjunto-encaje-noir.'
    }

    const limpias = variantes.map((v) => ({
      ...v,
      talle: String(v.talle).trim(),
      color: String(v.color).trim(),
      stock: Math.max(0, Number.parseInt(v.stock, 10) || 0),
    }))
    const conDatos = limpias.filter((v) => v.talle || v.color)
    if (conDatos.length === 0) {
      nuevos.variantes = 'Agregá al menos una variante con talle, color y stock.'
    } else if (conDatos.some((v) => !v.talle || !v.color)) {
      nuevos.variantes = 'Completá talle y color en todas las variantes (o quitá las filas vacías).'
    } else {
      const vistas = new Set()
      for (const v of conDatos) {
        const clave = `${v.talle.toLowerCase()}|${v.color.toLowerCase()}`
        if (vistas.has(clave)) {
          nuevos.variantes = `La combinación ${v.talle} / ${v.color} está repetida.`
          break
        }
        vistas.add(clave)
      }
    }

    return { nuevos, variantesLimpias: conDatos, precio, precioAnterior, slug }
  }

  const guardar = async (evento) => {
    evento.preventDefault()
    if (guardando) return
    setAviso(null)
    const { nuevos, variantesLimpias, precio, precioAnterior, slug } = validar()
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) {
      setErrorGuardar('Revisá los campos marcados para poder guardar.')
      requestAnimationFrame(() => {
        const primerCampo = Object.keys(nuevos)[0]
        document.getElementById(`admin-${primerCampo}`)?.focus()
        if (!document.getElementById(`admin-${primerCampo}`) && nuevos.variantes) {
          document.querySelector('[aria-label="Talle"]')?.focus()
        }
      })
      return
    }

    setGuardando(true)
    setErrorGuardar(null)
    const payload = {
      ...formulario,
      nombre: formulario.nombre.trim(),
      slug,
      sku: formulario.sku.trim(),
      categoria_id: Number(formulario.categoria_id),
      subcategoria_id: formulario.subcategoria_id ? Number(formulario.subcategoria_id) : null,
      precio,
      precio_anterior: precioAnterior,
      descripcion_corta: formulario.descripcion_corta.trim(),
      descripcion: formulario.descripcion.trim(),
      variantes: variantesLimpias.map(({ clave: _clave, ...variante }) => variante),
    }

    try {
      const esNuevo = !productoIdActual
      const producto = esNuevo ? await crearProductoAdmin(payload) : await actualizarProductoAdmin(productoIdActual, payload)
      aplicarProducto(producto)
      onGuardado(producto, { esNuevo })
      limpiarBorrador('producto', productoIdActual || 'nuevo')
      if (esNuevo) {
        for (const [indice, archivo] of imagenesPendientes.entries()) {
          await subirImagenAdmin(producto.id, {
            archivo,
            alt: archivo.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(),
            esPrincipal: indice === 0,
          })
        }
        setImagenesPendientes([])
        setProductoIdActual(producto.id)
        setPestana('imagenes')
        setAviso('Producto creado. Ahora subí sus fotos en esta pestaña.')
      } else {
        setAviso('Cambios guardados.')
        onCerrar()
      }
    } catch (err) {
      setErrorGuardar(mensajeDeError(err, 'No pudimos guardar el producto.'))
    } finally {
      setGuardando(false)
    }
  }

  const recargarImagenes = useCallback(async () => {
    if (!productoIdActual) return
    const producto = await fetchAdminProducto(productoIdActual)
    setImagenes(producto.imagenes || [])
    onGuardado(producto, { esNuevo: false, silencioso: true })
  }, [productoIdActual, onGuardado])

  const nombreVisible = formulario.nombre || 'Editar producto'
  const snapshotActual = JSON.stringify({
    formulario,
    variantes: variantes.map(({ clave: _clave, ...variante }) => variante),
  })
  const hayCambios = baseSnapshot
    ? JSON.stringify({
        formulario: baseSnapshot.formulario,
        variantes: baseSnapshot.variantes,
      }) !== snapshotActual
    : Boolean(
        formulario.nombre ||
        formulario.slug ||
        formulario.sku ||
        formulario.categoria_id ||
        formulario.subcategoria_id ||
        formulario.precio ||
        formulario.precio_anterior ||
        formulario.descripcion_corta ||
        formulario.descripcion ||
        variantes.some((variante) => variante.talle || variante.color || Number(variante.stock) > 0),
      )

  useEffect(() => {
    if (!baseSnapshot && productoId) return
    const pendientes =
      hayCambios || imagenesPendientes.length > 0
    if (!pendientes) {
      borrarCambioPendiente(claveDraft)
      return
    }
    guardarBorrador('producto', productoId || 'nuevo', {
      formulario,
      variantes: variantes.map(({ clave: _clave, ...variante }) => variante),
      pestana,
    })
    marcarCambioPendiente(
      claveDraft,
      `Producto: ${formulario.nombre || 'nuevo producto'} — cambios sin guardar`,
      `/admin/productos`,
    )
  }, [formulario, variantes, pestana, hayCambios, imagenesPendientes.length, baseSnapshot, productoId, claveDraft])

  useEffect(() => {
    guardarArchivosBorrador('producto', productoId || 'nuevo', imagenesPendientes)
  }, [imagenesPendientes, productoId])

  const descartarCambios = () => {
    if (!window.confirm('¿Descartar los cambios sin guardar de este producto?')) return
    if (baseSnapshot) {
      setFormulario(baseSnapshot.formulario)
      setVariantes(baseSnapshot.variantes.map((variante, indice) => ({
        clave: claveRef.current++,
        ...variante,
      })))
    } else {
      setFormulario(FORMULARIO_VACIO)
      setVariantes([{ clave: claveRef.current++, ...VARIANTE_VACIA }])
    }
    setImagenesPendientes([])
    setPestana('datos')
    setErrores({})
    setErrorGuardar(null)
    limpiarBorrador('producto', productoId || 'nuevo')
  }

  const cerrarModal = () => {
    if ((hayCambios || imagenesPendientes.length > 0) && !confirmarCambiosPendientes()) return
    onCerrar()
  }

  const pie =
    pestana === 'datos' ? (
      <>
        <button type="button" onClick={cerrarModal} className={CLASE_SECUNDARIO}>
          Cancelar
        </button>
        {(hayCambios || imagenesPendientes.length > 0) && (
          <button type="button" onClick={descartarCambios} className={CLASE_SECUNDARIO}>
            Descartar cambios
          </button>
        )}
        <Boton type="submit" form="formulario-producto" variante="oscuro" disabled={guardando || cargando || Boolean(errorCarga) || (productoIdActual ? !hayCambios : false)}>
          {guardando
            ? 'Guardando…'
            : productoIdActual
              ? hayCambios ? 'Guardar cambios' : 'Listo'
              : 'Crear producto'}
        </Boton>
      </>
    ) : (
      <>
        <button type="button" onClick={() => setPestana('datos')} className={CLASE_SECUNDARIO}>
          <Icono nombre="flecha-izquierda" className="h-3.5 w-3.5" />
          Volver a los datos
        </button>
        <Boton type="button" variante="oscuro" onClick={cerrarModal}>
          Cerrar
        </Boton>
      </>
    )

  return (
    <Modal
      titulo={productoIdActual ? nombreVisible : 'Nuevo producto'}
      etiqueta={productoIdActual ? `Producto #${productoIdActual}` : 'Catálogo'}
      subtitulo="Los campos con * son obligatorios. Las fotos se cargan en la pestaña Imágenes."
      ancho="xl"
      onCerrar={cerrarModal}
      pie={pie}
    >
      {cargando ? (
        <Cargando texto="Cargando producto…" className="py-16" />
      ) : errorCarga ? (
        <div className="space-y-4">
          <Aviso tipo="error">{errorCarga}</Aviso>
          <Boton variante="contorno" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-1 border-b border-ink/10" role="tablist" aria-label="Secciones del producto">
            <button
              type="button"
              role="tab"
              aria-selected={pestana === 'datos'}
              onClick={() => setPestana('datos')}
              className={`-mb-px border-b-2 px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                pestana === 'datos' ? 'border-wine text-wine' : 'border-transparent text-ink/50 hover:text-ink'
              }`}
            >
              Datos del producto
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestana === 'imagenes'}
              onClick={() => setPestana('imagenes')}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                pestana === 'imagenes' ? 'border-wine text-wine' : 'border-transparent text-ink/50 hover:text-ink'
              }`}
            >
              <Icono nombre="imagen" className="h-3.5 w-3.5" />
              {productoIdActual ? `Imágenes (${imagenes.length})` : 'Imágenes · guardá primero'}
            </button>
          </div>

          {aviso && (
            <div className="mb-5">
              <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>
            </div>
          )}

          {pestana === 'datos' ? (
            <form id="formulario-producto" onSubmit={guardar} noValidate className="space-y-8">
              <section>
                <h3 className="font-display text-[26px] font-medium leading-none text-ink">Información básica</h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Campo
                    className="sm:col-span-2"
                    etiqueta="Nombre del producto *"
                    nombre="nombre"
                    value={formulario.nombre}
                    onChange={cambiarPrecio}
                    error={errores.nombre}
                    placeholder="Ej.: Conjunto Encaje Rosé"
                    maxLength={140}
                  />
                  <Campo etiqueta="Categoría *" nombre="categoria_id" error={errores.categoria_id}>
                    <select
                      id="admin-categoria_id"
                      name="categoria_id"
                      value={formulario.categoria_id}
                      onChange={cambiar}
                      aria-invalid={Boolean(errores.categoria_id)}
                      className={`campo mt-2 ${errores.categoria_id ? 'border-wine' : ''}`}
                    >
                      <option value="">Elegí una categoría</option>
                      {categorias.map((categoria) => (
                        <option key={categoria.id} value={categoria.id}>
                          {categoria.nombre}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo etiqueta="Subcategoría" nombre="subcategoria_id">
                    <select
                      id="admin-subcategoria_id"
                      name="subcategoria_id"
                      value={formulario.subcategoria_id}
                      onChange={cambiar}
                      className="campo mt-2"
                    >
                      <option value="">Sin subcategoría</option>
                      {(categorias.find((categoria) => String(categoria.id) === String(formulario.categoria_id))?.subcategorias || [])
                        .filter((subcategoria) => subcategoria.activo !== false)
                        .map((subcategoria) => (
                          <option key={subcategoria.id} value={subcategoria.id}>
                            {subcategoria.nombre}
                          </option>
                        ))}
                    </select>
                  </Campo>
                  <Campo
                    etiqueta="SKU / código interno"
                    nombre="sku"
                    value={formulario.sku}
                    onChange={cambiar}
                    placeholder="Se genera solo si lo dejás vacío"
                    maxLength={40}
                  />
                  <Campo
                    etiqueta="Precio de venta *"
                    nombre="precio"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="decimal"
                    value={formulario.precio}
                    onChange={cambiarPrecio}
                    error={errores.precio}
                    placeholder="54900"
                  />
                  <Campo
                    etiqueta="Precio anterior (tachado)"
                    nombre="precio_anterior"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="decimal"
                    value={formulario.precio_anterior}
                    onChange={cambiar}
                    error={errores.precio_anterior}
                    ayuda="Solo si está en oferta: se muestra tachado y el producto entra a Promos."
                    placeholder="64900"
                  />
                  <Campo
                    etiqueta="Aplicar descuento rápido"
                    nombre="descuento-rapido"
                    ayuda="Ingresá el precio de lista y elegí un porcentaje; calculamos el precio final automáticamente."
                  >
                    <select
                      id="admin-descuento-rapido"
                      defaultValue=""
                      onChange={aplicarDescuento}
                      className="campo mt-2"
                      aria-label="Aplicar descuento rápido"
                    >
                      <option value="">Elegí un descuento</option>
                      {[10, 15, 20, 25, 30, 40, 50, 60, 70].map((porcentaje) => (
                        <option key={porcentaje} value={porcentaje}>{porcentaje}% OFF</option>
                      ))}
                    </select>
                  </Campo>
                  <Campo
                    className="sm:col-span-2"
                    etiqueta="Slug (dirección web)"
                    nombre="slug"
                    value={formulario.slug}
                    onChange={cambiar}
                    error={errores.slug}
                    ayuda="Se usa en /producto/tu-slug. Si lo dejás vacío se arma con el nombre."
                    placeholder="conjunto-encaje-rose"
                    maxLength={160}
                  />
                  <Campo
                    className="sm:col-span-2"
                    etiqueta="Descripción corta"
                    nombre="descripcion_corta"
                    value={formulario.descripcion_corta}
                    onChange={cambiar}
                    ayuda={`${formulario.descripcion_corta.length}/220 caracteres · se ve en la ficha y en el buscador.`}
                    placeholder="Una línea que resume el producto."
                    maxLength={220}
                  />
                  <Campo className="sm:col-span-2" etiqueta="Descripción completa" nombre="descripcion">
                    <textarea
                      id="admin-descripcion"
                      name="descripcion"
                      rows={4}
                      value={formulario.descripcion}
                      onChange={cambiar}
                      maxLength={2000}
                      placeholder="Materiales, tipo de ajuste, detalles de encaje, cuidados…"
                      className="campo mt-2 resize-y"
                    />
                  </Campo>
                </div>
              </section>

              <section>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="font-display text-[26px] font-medium leading-none text-ink">Variantes, talle y stock</h3>
                    <p className="mt-1.5 text-xs font-light leading-relaxed text-ink/55">
                      Cada fila es una combinación de talle y color con su stock. El stock total del producto se calcula solo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={agregarVariante}
                    className="inline-flex items-center gap-1.5 border border-ink/20 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-ink transition-colors hover:border-wine hover:text-wine"
                  >
                    <Icono nombre="mas" className="h-3.5 w-3.5" />
                    Agregar variante
                  </button>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="hidden gap-2 px-0.5 text-[10px] uppercase tracking-[0.16em] text-ink/45 sm:grid sm:grid-cols-[1fr_1fr_64px_84px_40px]">
                    <span>Talle</span>
                    <span>Color</span>
                    <span>Muestra</span>
                    <span>Stock</span>
                    <span />
                  </div>

                  {variantes.map((variante) => (
                    <div
                      key={variante.clave}
                      className="grid grid-cols-2 gap-2 border border-ink/10 bg-white/50 p-3 sm:grid-cols-[1fr_1fr_64px_84px_40px] sm:items-center sm:border-0 sm:bg-transparent sm:p-0"
                    >
                      <input
                        aria-label="Talle"
                        id={`admin-variante-talle-${variante.clave}`}
                        aria-invalid={Boolean(errores.variantes)}
                        value={variante.talle}
                        onChange={(evento) => cambiarVariante(variante.clave, 'talle', evento.target.value)}
                        placeholder="S, M, 85A…"
                        maxLength={20}
                        className={`campo py-2.5 ${errores.variantes ? 'border-wine bg-wine/[0.025]' : ''}`}
                      />
                      <input
                        aria-label="Color"
                        aria-invalid={Boolean(errores.variantes)}
                        value={variante.color}
                        onChange={(evento) => cambiarVariante(variante.clave, 'color', evento.target.value)}
                        placeholder="Negro, Vino…"
                        maxLength={40}
                        className={`campo py-2.5 ${errores.variantes ? 'border-wine bg-wine/[0.025]' : ''}`}
                      />
                      <input
                        aria-label="Color en hexadecimal"
                        type="color"
                        value={variante.color_hex}
                        onChange={(evento) => cambiarVariante(variante.clave, 'color_hex', evento.target.value)}
                        className="h-[42px] w-full cursor-pointer border border-ink/15 bg-white/70 p-1"
                      />
                      <input
                        aria-label="Stock"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        value={variante.stock}
                        onChange={(evento) => cambiarVariante(variante.clave, 'stock', evento.target.value)}
                        className="campo py-2.5"
                      />
                      <button
                        type="button"
                        onClick={() => quitarVariante(variante.clave)}
                        aria-label="Quitar variante"
                        title="Quitar variante"
                        className="col-span-2 flex h-10 w-10 items-center justify-center justify-self-end border border-ink/15 text-ink/55 transition-colors hover:border-wine hover:text-wine sm:col-span-1"
                      >
                        <Icono nombre="basura" className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  {errores.variantes && <p className="pt-1 text-xs text-wine">{errores.variantes}</p>}
                  {variantes.length === 0 && !errores.variantes && (
                    <p className="border border-dashed border-ink/15 px-4 py-4 text-center text-xs font-light text-ink/50">
                      Sin variantes. Usá “Agregar variante” para cargar talle, color y stock.
                    </p>
                  )}
                </div>
              </section>

              <section>
                <h3 className="font-display text-[26px] font-medium leading-none text-ink">Visibilidad en la tienda</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <Casilla
                    nombre="activo"
                    etiqueta="Activo en la tienda"
                    descripcion="Si lo desactivás, deja de mostrarse en el catálogo."
                    checked={formulario.activo}
                    onChange={cambiarPrecio}
                  />
                  <Casilla
                    nombre="nuevo"
                    etiqueta="Nuevo ingreso"
                    descripcion="Aparece en Nuevos ingresos y en la home."
                    checked={formulario.nuevo}
                    onChange={cambiar}
                  />
                  <Casilla
                    nombre="destacado"
                    etiqueta="Destacado"
                    descripcion="Se muestra en Los más elegidos."
                    checked={formulario.destacado}
                    onChange={cambiar}
                  />
                </div>
              </section>

              {errorGuardar && <Aviso tipo="error">{errorGuardar}</Aviso>}
            </form>
          ) : (
            <AdminImagenes
              productoId={productoIdActual}
              imagenes={imagenes}
              nombreProducto={nombreVisible}
              onRefrescar={recargarImagenes}
              archivosPendientes={imagenesPendientes}
              onArchivosPendientes={setImagenesPendientes}
            />
          )}
        </>
      )}
    </Modal>
  )
}
