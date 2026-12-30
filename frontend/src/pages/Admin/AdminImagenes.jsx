import { useEffect, useRef, useState } from 'react'
import {
  TAMANO_MAXIMO_IMAGEN_MB,
  TIPOS_IMAGEN_ACEPTADOS,
  actualizarImagenAdmin,
  eliminarImagenAdmin,
  reemplazarImagenAdmin,
  subirImagenAdmin,
} from '../../api/admin'
import { MODO_DEMO } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { resolverImagen } from '../../utils/imagenes'
import { Aviso, Casilla, Insignia } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Icono } from '../../components/ui/Icono'

function formatearPeso(bytes = 0) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FilaImagen({ imagen, posicion, total, onGuardarAlt, onMarcarPrincipal, onMover, onEliminar, onReemplazar }) {
  const [alt, setAlt] = useState(imagen.alt || '')
  const [ocupada, setOcupada] = useState(false)
  const [error, setError] = useState(null)
  const reemplazoRef = useRef(null)

  useEffect(() => {
    setAlt(imagen.alt || '')
  }, [imagen.alt])

  const ejecutar = async (accion) => {
    setOcupada(true)
    setError(null)
    try {
      await accion()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos actualizar la imagen.'))
    } finally {
      setOcupada(false)
    }
  }

  const altCambiado = alt.trim() !== (imagen.alt || '').trim()
  const idCampo = `alt-imagen-${imagen.id}`
  const idReemplazo = `reemplazar-imagen-${imagen.id}`

  return (
    <li className={`flex flex-col gap-4 border border-ink/10 bg-white/60 p-4 transition-opacity sm:flex-row ${ocupada ? 'opacity-60' : ''}`}>
      <label
        htmlFor={idReemplazo}
        title="Seleccionar una imagen nueva para reemplazar esta foto"
        aria-label={`Reemplazar imagen ${posicion + 1}: ${imagen.alt || 'foto del producto'}`}
        className={`group relative aspect-[4/5] w-24 shrink-0 cursor-pointer overflow-hidden bg-shell text-left ring-wine transition-[box-shadow,opacity] focus-within:ring-2 focus-within:ring-offset-2 ${ocupada ? 'pointer-events-none' : ''}`}
      >
        <img src={resolverImagen(imagen.url)} alt={imagen.alt || ''} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
        <span
          className="absolute left-0 top-0 flex h-6 w-6 items-center justify-center bg-ink/85 text-[10px] font-medium text-cream"
          title={`Posición ${posicion + 1}`}
        >
          {posicion + 1}
        </span>
        <span className="absolute inset-x-0 bottom-0 translate-y-full bg-ink/80 px-1 py-2 text-center text-[9px] font-medium uppercase tracking-[0.12em] text-cream transition-transform duration-200 group-hover:translate-y-0 group-focus-within:translate-y-0">
          Reemplazar
        </span>
        <input
          ref={reemplazoRef}
          id={idReemplazo}
          type="file"
          accept={TIPOS_IMAGEN_ACEPTADOS.join(',')}
          aria-label={`Seleccionar archivo para reemplazar la imagen ${posicion + 1}`}
          className="sr-only"
          onChange={(evento) => {
            const archivo = evento.target.files?.[0]
            evento.target.value = ''
            if (archivo) ejecutar(() => onReemplazar(archivo))
          }}
        />
      </label>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {imagen.es_principal ? <Insignia tono="vino">Principal</Insignia> : <Insignia>Secundaria</Insignia>}
          <span className="text-[11px] font-light text-ink/45">
            {imagen.es_principal ? 'Se muestra en la grilla, la home y al abrir la ficha.' : posicion === 1 ? 'Al pasar el mouse en la grilla.' : 'Galería de la ficha.'}
          </span>
        </div>

        <label htmlFor={idCampo} className="etiqueta mt-4 block text-[10px] text-ink/55">
          Texto alternativo
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id={idCampo}
            value={alt}
            onChange={(evento) => setAlt(evento.target.value)}
            maxLength={180}
            placeholder="Describí la imagen (ej.: detalle del encaje)"
            className="campo py-2.5"
          />
          <button
            type="button"
            disabled={!altCambiado || ocupada}
            onClick={() => ejecutar(() => onGuardarAlt(alt.trim()))}
            className="shrink-0 border border-ink/20 px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-wine hover:text-wine disabled:cursor-not-allowed disabled:opacity-40"
          >
            Guardar texto
          </button>
        </div>

        {error && <p className="mt-2 text-xs text-wine">{error}</p>}

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {!imagen.es_principal && (
            <button
              type="button"
              disabled={ocupada}
              onClick={() => ejecutar(onMarcarPrincipal)}
              className="inline-flex items-center gap-1.5 border border-wine/30 px-3 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-wine transition-colors hover:bg-wine hover:text-cream disabled:opacity-40"
            >
              <Icono nombre="check" className="h-3.5 w-3.5" />
              Hacer principal
            </button>
          )}
          <button
            type="button"
            disabled={ocupada || posicion === 0}
            onClick={() => ejecutar(() => onMover(posicion - 1))}
            aria-label="Mover antes"
            title="Mover antes"
            className="flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/70 transition-colors hover:border-wine hover:text-wine disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Icono nombre="flecha-izquierda" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={ocupada || posicion === total - 1}
            onClick={() => ejecutar(() => onMover(posicion + 1))}
            aria-label="Mover después"
            title="Mover después"
            className="flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/70 transition-colors hover:border-wine hover:text-wine disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Icono nombre="flecha-derecha" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={ocupada}
            onClick={() => {
              if (window.confirm('¿Eliminar esta imagen? Esta acción no se puede deshacer.')) {
                ejecutar(onEliminar)
              }
            }}
            className="ml-auto inline-flex items-center gap-1.5 px-2 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-ink/50 transition-colors hover:text-wine disabled:opacity-40"
          >
            <Icono nombre="basura" className="h-3.5 w-3.5" />
            Eliminar
          </button>
        </div>
      </div>
    </li>
  )
}

/**
 * Gestor de imágenes de un producto: subir, definir principal, reordenar,
 * editar el texto alternativo y eliminar. Se usa dentro del modal de producto.
 */
export function AdminImagenes({ productoId, imagenes = [], nombreProducto, onRefrescar }) {
  const [archivo, setArchivo] = useState(null)
  const [vistaPrevia, setVistaPrevia] = useState(null)
  const [alt, setAlt] = useState('')
  const [esPrincipal, setEsPrincipal] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [errorSubida, setErrorSubida] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!archivo) {
      setVistaPrevia(null)
      return undefined
    }
    const url = URL.createObjectURL(archivo)
    setVistaPrevia(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  const ordenadas = [...imagenes].sort((a, b) => a.orden - b.orden)

  const elegirArchivo = (evento) => {
    const elegido = evento.target.files?.[0] || null
    setErrorSubida(null)
    setMensaje(null)
    if (!elegido) {
      setArchivo(null)
      return
    }
    if (!TIPOS_IMAGEN_ACEPTADOS.includes(elegido.type)) {
      setArchivo(null)
      evento.target.value = ''
      setErrorSubida('Formato no permitido. Usá JPG, PNG, WebP o AVIF.')
      return
    }
    if (elegido.size > TAMANO_MAXIMO_IMAGEN_MB * 1024 * 1024) {
      setArchivo(null)
      evento.target.value = ''
      setErrorSubida(`La imagen pesa ${formatearPeso(elegido.size)} y el máximo es ${TAMANO_MAXIMO_IMAGEN_MB} MB.`)
      return
    }
    setArchivo(elegido)
  }

  const subir = async (evento) => {
    evento.preventDefault()
    if (!archivo || subiendo) return
    setSubiendo(true)
    setErrorSubida(null)
    setMensaje(null)
    try {
      await subirImagenAdmin(productoId, { archivo, alt, esPrincipal })
      await onRefrescar()
      setArchivo(null)
      setAlt('')
      setEsPrincipal(false)
      if (inputRef.current) inputRef.current.value = ''
      setMensaje(
        MODO_DEMO
          ? 'Imagen agregada al producto (solo en esta sesión de demo).'
          : 'Imagen subida, convertida a WebP y guardada.',
      )
    } catch (err) {
      setErrorSubida(mensajeDeError(err, 'No pudimos subir la imagen.'))
    } finally {
      setSubiendo(false)
    }
  }

  const guardarAlt = async (imagen, nuevoAlt) => {
    await actualizarImagenAdmin(productoId, imagen.id, { alt: nuevoAlt })
    await onRefrescar()
    setMensaje('Texto alternativo actualizado.')
  }

  const marcarPrincipal = async (imagen) => {
    await actualizarImagenAdmin(productoId, imagen.id, { es_principal: true })
    await onRefrescar()
    setMensaje('Listo: actualizamos la imagen principal.')
  }

  const mover = async (imagen, nuevaPosicion) => {
    await actualizarImagenAdmin(productoId, imagen.id, { orden: nuevaPosicion + 1 })
    await onRefrescar()
  }

  const eliminar = async (imagen) => {
    await eliminarImagenAdmin(productoId, imagen.id)
    await onRefrescar()
    setMensaje('Imagen eliminada.')
  }

  const reemplazar = async (imagen, archivo) => {
    await reemplazarImagenAdmin(productoId, imagen.id, archivo)
    await onRefrescar()
    setMensaje('Imagen reemplazada sin modificar su posición.')
  }

  return (
    <div className="space-y-6">
      {mensaje && (
        <Aviso onCerrar={() => setMensaje(null)}>{mensaje}</Aviso>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-[26px] font-medium leading-none text-ink">Fotos de {nombreProducto || 'el producto'}</h3>
            <p className="mt-2 text-xs font-light leading-relaxed text-ink/55">
              La <strong className="font-normal text-ink">principal</strong> se ve en la grilla, en la home y al abrir la ficha. La segunda se muestra al pasar el mouse
              en la grilla y todas aparecen en la galería de la ficha, en el orden de esta lista.
            </p>
          </div>
          <span className="etiqueta text-[10px] text-ink/45">
            {ordenadas.length} {ordenadas.length === 1 ? 'imagen' : 'imágenes'}
          </span>
        </div>

        {ordenadas.length === 0 ? (
          <div className="mt-5 border border-dashed border-ink/20 bg-white/40 px-6 py-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blush/60 text-wine">
              <Icono nombre="imagen" className="h-5 w-5" />
            </span>
            <p className="mt-3 font-display text-2xl font-medium text-ink">Todavía no hay fotos</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm font-light leading-relaxed text-ink/60">
              Subí la primera imagen acá abajo. Mientras no tenga fotos, en la tienda se muestra una imagen de reemplazo.
            </p>
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {ordenadas.map((imagen, indice) => (
              <FilaImagen
                key={imagen.id}
                imagen={imagen}
                posicion={indice}
                total={ordenadas.length}
                onGuardarAlt={(nuevoAlt) => guardarAlt(imagen, nuevoAlt)}
                onMarcarPrincipal={() => marcarPrincipal(imagen)}
                onMover={(nuevaPosicion) => mover(imagen, nuevaPosicion)}
                onEliminar={() => eliminar(imagen)}
                onReemplazar={(archivo) => reemplazar(imagen, archivo)}
              />
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={subir} className="border border-ink/12 bg-shell/60 p-5">
        <h3 className="font-display text-[26px] font-medium leading-none text-ink">Subir una imagen</h3>
        <p className="mt-2 text-xs font-light leading-relaxed text-ink/55">
          {MODO_DEMO
            ? 'En modo demo la imagen se muestra al instante en la tienda, pero no se guarda en el servidor ni se convierte a WebP.'
            : `Formatos JPG, PNG, WebP o AVIF · hasta ${TAMANO_MAXIMO_IMAGEN_MB} MB. El servidor la redimensiona (máximo 1600 px), la convierte a WebP y la guarda con un nombre único.`}
        </p>

        <div className="mt-5 grid gap-5 md:grid-cols-[140px_1fr]">
          <div className="relative aspect-[4/5] w-full overflow-hidden border border-dashed border-ink/20 bg-white/70">
            {vistaPrevia ? (
              <img src={vistaPrevia} alt="Vista previa de la nueva imagen" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink/35">
                <Icono nombre="imagen" className="h-6 w-6" />
                <span className="text-[10px] uppercase tracking-[0.16em]">Vista previa</span>
              </span>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="imagen-archivo" className="etiqueta text-[10px] text-ink/55">
                Archivo de imagen
              </label>
              <input
                ref={inputRef}
                id="imagen-archivo"
                type="file"
                accept={TIPOS_IMAGEN_ACEPTADOS.join(',')}
                onChange={elegirArchivo}
                className="mt-2 block w-full cursor-pointer text-sm font-light text-ink/65 file:mr-4 file:cursor-pointer file:border-0 file:bg-ink file:px-4 file:py-2.5 file:text-[11px] file:font-medium file:uppercase file:tracking-[0.16em] file:text-cream hover:file:bg-wine"
              />
              {archivo && (
                <p className="mt-2 text-[11px] font-light text-ink/50">
                  {archivo.name} · {formatearPeso(archivo.size)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="imagen-alt" className="etiqueta text-[10px] text-ink/55">
                Texto alternativo (opcional)
              </label>
              <input
                id="imagen-alt"
                value={alt}
                onChange={(evento) => setAlt(evento.target.value)}
                maxLength={180}
                placeholder="Ej.: Conjunto Encaje Noir, vista principal"
                className="campo mt-2"
              />
              <p className="mt-1.5 text-[11px] font-light text-ink/45">Si lo dejás vacío, usamos el nombre del producto.</p>
            </div>

            <Casilla
              nombre="imagen-principal"
              etiqueta="Usar como imagen principal"
              descripcion="Reemplaza a la principal actual. Si es la primera foto del producto, se marca sola."
              checked={esPrincipal}
              onChange={(evento) => setEsPrincipal(evento.target.checked)}
            />

            {errorSubida && <Aviso tipo="error">{errorSubida}</Aviso>}

            <Boton type="submit" variante="oscuro" disabled={!archivo || subiendo}>
              <Icono nombre="subir" className="h-4 w-4" />
              {subiendo ? 'Subiendo…' : 'Subir imagen'}
            </Boton>
          </div>
        </div>
      </form>
    </div>
  )
}
