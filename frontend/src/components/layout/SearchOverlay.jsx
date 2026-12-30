import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icono } from '../ui/Icono'

const SUGERENCIAS = [
  { label: 'Conjuntos', a: '/coleccion/conjuntos' },
  { label: 'Corpiños', a: '/coleccion/corpinios' },
  { label: 'Bodys', a: '/coleccion/bodys' },
  { label: 'Pijamas', a: '/coleccion/pijamas' },
  { label: 'Promos', a: '/coleccion/outlet' },
]

/** Buscador a pantalla completa (se abre desde la lupa del header). */
export function SearchOverlay({ abierto, onCerrar }) {
  const [texto, setTexto] = useState('')
  const inputRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!abierto) return undefined
    setTexto('')
    const foco = setTimeout(() => inputRef.current?.focus(), 60)
    const alPresionar = (evento) => {
      if (evento.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', alPresionar)
    return () => {
      clearTimeout(foco)
      window.removeEventListener('keydown', alPresionar)
    }
  }, [abierto, onCerrar])

  if (!abierto) return null

  const buscar = (evento) => {
    evento.preventDefault()
    const q = texto.trim()
    if (!q) return
    onCerrar()
    navigate(`/buscar?q=${encodeURIComponent(q)}`)
  }

  const irA = (ruta) => {
    onCerrar()
    navigate(ruta)
  }

  return (
    <div className="animar-aparecer fixed inset-0 z-[80] overflow-y-auto bg-cream" role="dialog" aria-modal="true" aria-label="Buscar productos">
      <div className="contenedor flex min-h-full flex-col pt-5 sm:pt-7">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar búsqueda"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine"
          >
            <Icono nombre="cerrar" className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center pb-24">
          <p className="etiqueta text-wine">Buscador</p>
          <form onSubmit={buscar} className="mt-5 flex items-center gap-4 border-b border-ink/20 pb-4 focus-within:border-wine">
            <Icono nombre="buscar" className="h-6 w-6 shrink-0 text-ink/45" />
            <input
              ref={inputRef}
              type="search"
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              placeholder="Conjuntos, encaje, satén…"
              aria-label="Buscar productos"
              className="w-full min-w-0 bg-transparent font-display text-3xl font-medium text-ink outline-none placeholder:text-ink/30 sm:text-4xl"
            />
            <button type="submit" className="etiqueta shrink-0 text-wine transition-colors hover:text-wine-dark">
              Buscar
            </button>
          </form>

          <div className="mt-8">
            <p className="text-xs font-light uppercase tracking-[0.18em] text-ink/45">Búsquedas frecuentes</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGERENCIAS.map((sugerencia) => (
                <button
                  key={sugerencia.label}
                  type="button"
                  onClick={() => irA(sugerencia.a)}
                  className="border border-ink/15 px-4 py-2 text-xs font-light tracking-wide text-ink/75 transition-colors hover:border-wine hover:text-wine"
                >
                  {sugerencia.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
