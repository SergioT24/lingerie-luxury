import { Link } from 'react-router-dom'

const VARIANTES = {
  primario: 'bg-wine text-cream hover:bg-wine-dark border border-wine hover:border-wine-dark',
  oscuro: 'bg-ink text-cream hover:bg-wine border border-ink hover:border-wine',
  contorno: 'border border-ink/25 text-ink hover:border-wine hover:text-wine bg-transparent',
  claro: 'bg-cream text-ink hover:bg-blush border border-cream',
  fantasma: 'text-ink hover:text-wine bg-transparent border border-transparent',
}

const TAMANOS = {
  sm: 'px-4 py-2 text-[11px] tracking-[0.16em]',
  md: 'px-6 py-3 text-xs tracking-[0.18em]',
  lg: 'px-8 py-4 text-xs tracking-[0.2em]',
}

/**
 * Botón (o enlace con apariencia de botón si recibe la prop `a`).
 */
export function Boton({ children, a, variante = 'primario', tamano = 'md', className = '', ...props }) {
  const clases = `inline-flex items-center justify-center gap-2 font-medium uppercase transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTES[variante] || VARIANTES.primario} ${TAMANOS[tamano] || TAMANOS.md} ${className}`

  if (a) {
    return (
      <Link to={a} className={clases} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button type="button" className={clases} {...props}>
      {children}
    </button>
  )
}
