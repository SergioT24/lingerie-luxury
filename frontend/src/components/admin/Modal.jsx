import { useEffect } from 'react'
import { Icono } from '../ui/Icono'

const ANCHOS = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-5xl',
}

/**
 * Modal accesible y reutilizable del panel.
 * Cierra con Escape, con el botón ✕ o haciendo clic en el fondo.
 */
export function Modal({ titulo, subtitulo, etiqueta = 'Panel', onCerrar, children, ancho = 'lg', pie = null }) {
  useEffect(() => {
    const alPresionar = (evento) => {
      if (evento.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', alPresionar)
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alPresionar)
      document.body.style.overflow = overflowAnterior
    }
  }, [onCerrar])

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-ink/55 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar()
      }}
    >
      <div className={`animar-aparecer my-auto w-full ${ANCHOS[ancho] || ANCHOS.lg} bg-cream shadow-2xl`}>
        <header className="flex items-start justify-between gap-4 border-b border-ink/10 bg-shell px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <p className="etiqueta text-wine">{etiqueta}</p>
            <h2 className="mt-1.5 truncate font-display text-[30px] font-medium leading-none text-ink">{titulo}</h2>
            {subtitulo && <p className="mt-2 text-xs font-light leading-relaxed text-ink/55">{subtitulo}</p>}
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar ventana"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink/60 transition-colors hover:bg-blush/70 hover:text-wine"
          >
            <Icono nombre="cerrar" className="h-5 w-5" />
          </button>
        </header>

        <div className="px-5 py-6 sm:px-7">{children}</div>

        {pie && (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-ink/10 bg-shell/60 px-5 py-4 sm:px-7">{pie}</footer>
        )}
      </div>
    </div>
  )
}
