import { useEffect, useMemo, useRef, useState } from 'react'
import {
  crearProductosCargaMasiva,
  crearSubcategoriaAdmin,
  TAMANO_MAXIMO_IMAGEN_MB,
  TIPOS_IMAGEN_ACEPTADOS,
} from '../../api/admin'
import { mensajeDeError } from '../../api/client'
import { Modal } from '../../components/admin/Modal'
import { Aviso } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Icono } from '../../components/ui/Icono'

function nombreDesdeArchivo(nombre = '') {
  return String(nombre)
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (letra) => letra.toUpperCase())
}

export default function AdminCargaMasiva({ categorias = [], onCerrar, onGuardado }) {
  const inputRef = useRef(null)
  const vistasRef = useRef([])
  const [categoriasLocales, setCategoriasLocales] = useState(categorias)
  const [categoriaId, setCategoriaId] = useState('')
  const [subcategoriaId, setSubcategoriaId] = useState('')
  const [nuevaSubcategoria, setNuevaSubcategoria] = useState('')
  const [creandoSubcategoria, setCreandoSubcategoria] = useState(false)
  const [filas, setFilas] = useState([])
  const [archivos, setArchivos] = useState([])
  const [vistas, setVistas] = useState([])
  const [guardando, setGuardando] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [error, setError] = useState(null)
  const [faltantes, setFaltantes] = useState({})

  useEffect(() => setCategoriasLocales(categorias), [categorias])

  useEffect(() => () => {
    vistasRef.current.forEach((vista) => URL.revokeObjectURL(vista.url))
  }, [])

  const subcategorias = useMemo(
    () => categoriasLocales.find((categoria) => String(categoria.id) === String(categoriaId))?.subcategorias || [],
    [categoriasLocales, categoriaId],
  )

  const elegirArchivos = (evento) => {
    const elegidos = Array.from(evento.target.files || [])
    setError(null)
    if (!elegidos.length) return

    const extensionValida = (archivo) => /\.(jpe?g|png|webp|avif)$/i.test(archivo.name)
    const invalido = elegidos.find((archivo) => {
      const porTipo = TIPOS_IMAGEN_ACEPTADOS.includes(archivo.type)
      const porExtension = extensionValida(archivo)
      return (!porTipo && !porExtension) || archivo.size > TAMANO_MAXIMO_IMAGEN_MB * 1024 * 1024
    })
    if (invalido) {
      setError(`“${invalido.name}” no es válida o supera ${TAMANO_MAXIMO_IMAGEN_MB} MB.`)
      evento.target.value = ''
      return
    }

    const nuevasVistas = elegidos.map((archivo) => ({
      nombre: archivo.name,
      url: URL.createObjectURL(archivo),
    }))
    const archivosSumados = [...archivos, ...elegidos]
    const vistasSumadas = [...vistas, ...nuevasVistas]
    vistasRef.current = vistasSumadas
    setArchivos(archivosSumados)
    setFilas((actual) => [...actual, ...elegidos.map((archivo) => ({
      nombre: nombreDesdeArchivo(archivo.name),
      descripcion: '',
      precio: '',
      stock: 0,
      talle: 'Único',
      color: 'Sin especificar',
    }))])
    setVistas(vistasSumadas)
    setFaltantes({})
    evento.target.value = ''
  }

  const cambiarFila = (indice, campo, valor) => {
    setFilas((actual) => actual.map((fila, posicion) =>
      posicion === indice ? { ...fila, [campo]: valor } : fila,
    ))
    setFaltantes((actual) => {
      if (!actual[indice]) return actual
      const siguiente = { ...actual, [indice]: { ...actual[indice], [campo]: false } }
      return siguiente
    })
  }

  const quitarFila = (indice) => {
    URL.revokeObjectURL(vistas[indice]?.url)
    const archivosRestantes = archivos.filter((_, posicion) => posicion !== indice)
    const filasRestantes = filas.filter((_, posicion) => posicion !== indice)
    const vistasRestantes = vistas.filter((_, posicion) => posicion !== indice)
    setArchivos(archivosRestantes)
    setFilas(filasRestantes)
    setVistas(vistasRestantes)
    vistasRef.current = vistasRestantes
  }

  const agregarSubcategoria = async () => {
    if (!categoriaId) {
      setError('Elegí primero la categoría.')
      document.getElementById('carga-categoria')?.focus()
      return
    }
    if (!nuevaSubcategoria.trim()) {
      setError('Escribí el nombre de la subcategoría.')
      document.getElementById('carga-nueva-subcategoria')?.focus()
      return
    }
    setCreandoSubcategoria(true)
    setError(null)
    try {
      const subcategoria = await crearSubcategoriaAdmin(Number(categoriaId), {
        nombre: nuevaSubcategoria.trim(),
        slug: '',
        descripcion: '',
        orden: subcategorias.length,
        activo: true,
      })
      setCategoriasLocales((actual) => actual.map((categoria) =>
        String(categoria.id) === String(categoriaId)
          ? { ...categoria, subcategorias: [...(categoria.subcategorias || []), subcategoria] }
          : categoria,
      ))
      setSubcategoriaId(String(subcategoria.id))
      setNuevaSubcategoria('')
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos crear la subcategoría.'))
    } finally {
      setCreandoSubcategoria(false)
    }
  }

  const guardar = async () => {
    const erroresFila = {}
    if (!categoriaId) {
      setError('Elegí la categoría para crear los productos.')
      document.getElementById('carga-categoria')?.focus()
      return
    }
    if (!filas.length) {
      setError('Seleccioná al menos una imagen.')
      inputRef.current?.focus()
      return
    }

    filas.forEach((fila, indice) => {
      if (!fila.nombre.trim() || !Number(fila.precio) || Number(fila.precio) <= 0) {
        erroresFila[indice] = {
          nombre: !fila.nombre.trim(),
          precio: !Number(fila.precio) || Number(fila.precio) <= 0,
        }
      }
    })
    setFaltantes(erroresFila)
    const primerIndice = Object.keys(erroresFila).map(Number)[0]
    if (primerIndice !== undefined) {
      setError(`Revisá los campos marcados en el producto ${primerIndice + 1}.`)
      requestAnimationFrame(() => {
        document.getElementById(`carga-nombre-${primerIndice}`)?.focus()
      })
      return
    }

    setGuardando(true)
    setError(null)
    setProgreso(0)
    try {
      await crearProductosCargaMasiva({
        categoriaId,
        subcategoriaId,
        productos: filas,
        archivos,
        onProgreso: setProgreso,
      })
      onGuardado?.(filas.length)
      onCerrar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos crear los productos.'))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      titulo="Carga rápida"
      subtitulo="Elegí categoría y subcategoría, seleccioná varias fotos y completá cada producto."
      etiqueta="Catálogo"
      ancho="xl"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="contorno" onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
          <Boton variante="oscuro" onClick={guardar} disabled={guardando}>
            {guardando ? `Subiendo ${progreso}%` : `Crear ${filas.length || ''} producto(s)`}
          </Boton>
        </>
      }
    >
      {error && <Aviso tipo="error" onCerrar={() => setError(null)}>{error}</Aviso>}

      <div className="grid gap-3 rounded-lg border border-ink/10 bg-shell/40 p-4 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-[10px] font-medium uppercase tracking-[0.14em] text-ink/55" htmlFor="carga-categoria">
          Categoría *
          <select
            id="carga-categoria"
            value={categoriaId}
            onChange={(evento) => { setCategoriaId(evento.target.value); setSubcategoriaId('') }}
            className="campo mt-2 normal-case tracking-normal"
            aria-required="true"
          >
            <option value="">Elegí una categoría</option>
            {categoriasLocales.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-medium uppercase tracking-[0.14em] text-ink/55" htmlFor="carga-subcategoria">
          Subcategoría
          <select
            id="carga-subcategoria"
            value={subcategoriaId}
            onChange={(evento) => setSubcategoriaId(evento.target.value)}
            className="campo mt-2 normal-case tracking-normal"
          >
            <option value="">Sin subcategoría</option>
            {subcategorias.filter((subcategoria) => subcategoria.activo !== false).map((subcategoria) => (
              <option key={subcategoria.id} value={subcategoria.id}>{subcategoria.nombre}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => document.getElementById('alta-subcategoria')?.focus()}
            className="h-[42px] whitespace-nowrap border border-ink/15 px-3 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/65 hover:border-wine hover:text-wine"
          >
            + Subcategoría
          </button>
        </div>
      </div>

      {categoriaId && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="alta-subcategoria"
            value={nuevaSubcategoria}
            onChange={(evento) => setNuevaSubcategoria(evento.target.value)}
            placeholder="Nueva subcategoría"
            className="campo flex-1 py-2.5"
          />
          <button
            type="button"
            onClick={agregarSubcategoria}
            disabled={creandoSubcategoria}
            className="h-[42px] border border-wine/25 px-4 text-[10px] font-medium uppercase tracking-[0.12em] text-wine hover:bg-wine hover:text-cream disabled:opacity-40"
          >
            {creandoSubcategoria ? 'Creando…' : 'Agregar ahora'}
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-5 flex w-full cursor-pointer items-center justify-center border border-dashed border-ink/25 bg-white px-5 py-8 text-center transition-colors hover:border-wine hover:bg-wine/[0.025]"
      >
        <span>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blush/60 text-wine">
            <Icono nombre="subir" className="h-5 w-5" />
          </span>
          <span className="mt-3 block text-sm font-medium text-ink">Agregar fotos</span>
          <span className="mt-1 block text-[11px] font-light text-ink/45">
            Seleccioná varias imágenes · JPG, PNG, WebP o AVIF · máximo {TAMANO_MAXIMO_IMAGEN_MB} MB
          </span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif"
        onChange={elegirArchivos}
        className="sr-only"
        aria-label="Seleccionar varias fotos"
      />

      {guardando && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-blush/50">
          <div className="h-full bg-wine transition-all" style={{ width: `${progreso}%` }} />
        </div>
      )}

      {filas.length > 0 && (
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filas.map((fila, indice) => (
            <li
              key={`${vistas[indice]?.nombre}-${indice}`}
              className={`overflow-hidden rounded-lg border bg-white shadow-[0_2px_8px_rgba(28,25,23,0.05)] ${
                faltantes[indice] ? 'border-wine/60 ring-2 ring-wine/10' : 'border-ink/10'
              }`}
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-shell">
                <img src={vistas[indice]?.url} alt="" className="h-full w-full object-contain" />
                <span className="absolute left-2 top-2 rounded-full bg-ink/85 px-2 py-1 text-[9px] font-medium text-cream">
                  Foto {indice + 1}
                </span>
                <button
                  type="button"
                  onClick={() => quitarFila(indice)}
                  aria-label={`Quitar foto ${indice + 1}`}
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink/60 shadow hover:text-wine"
                >
                  <Icono nombre="cerrar" className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-3">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                  Nombre *
                  <input
                    id={`carga-nombre-${indice}`}
                    value={fila.nombre}
                    onChange={(evento) => cambiarFila(indice, 'nombre', evento.target.value)}
                    className={`campo mt-1.5 py-2 ${faltantes[indice]?.nombre ? 'border-wine bg-wine/[0.025]' : ''}`}
                    aria-invalid={Boolean(faltantes[indice]?.nombre)}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                    Precio *
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={fila.precio}
                      onChange={(evento) => cambiarFila(indice, 'precio', evento.target.value)}
                      className={`campo mt-1.5 py-2 ${faltantes[indice]?.precio ? 'border-wine bg-wine/[0.025]' : ''}`}
                      aria-invalid={Boolean(faltantes[indice]?.precio)}
                    />
                  </label>
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                    Stock
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={fila.stock}
                      onChange={(evento) => cambiarFila(indice, 'stock', evento.target.value)}
                      className="campo mt-1.5 py-2"
                    />
                  </label>
                </div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                  Descripción
                  <textarea
                    value={fila.descripcion}
                    onChange={(evento) => cambiarFila(indice, 'descripcion', evento.target.value)}
                    rows={2}
                    className="campo mt-1.5 resize-y py-2 normal-case tracking-normal"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                    Talle
                    <input value={fila.talle} onChange={(evento) => cambiarFila(indice, 'talle', evento.target.value)} className="campo mt-1.5 py-2" />
                  </label>
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                    Color
                    <input value={fila.color} onChange={(evento) => cambiarFila(indice, 'color', evento.target.value)} className="campo mt-1.5 py-2" />
                  </label>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}
