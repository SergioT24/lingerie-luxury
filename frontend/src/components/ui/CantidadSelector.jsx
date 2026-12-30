import { Icono } from './Icono'

/** Selector de cantidad: − [n] + */
export function CantidadSelector({ cantidad, onCambiar, minimo = 1, maximo = 99, tamano = 'md' }) {
  const claseBtn =
    tamano === 'sm'
      ? 'h-8 w-8'
      : 'h-11 w-11'

  const disminuir = () => onCambiar(Math.max(minimo, cantidad - 1))
  const aumentar = () => onCambiar(Math.min(maximo, cantidad + 1))

  return (
    <div className="inline-flex items-center border border-ink/15 bg-white/60">
      <button
        type="button"
        onClick={disminuir}
        disabled={cantidad <= minimo}
        aria-label="Restar una unidad"
        className={`${claseBtn} flex items-center justify-center text-ink/70 transition-colors hover:text-wine disabled:opacity-30`}
      >
        <Icono nombre="menos" className="h-3.5 w-3.5" />
      </button>
      <span className={`${tamano === 'sm' ? 'w-8 text-xs' : 'w-10 text-sm'} text-center font-normal tabular-nums`}>{cantidad}</span>
      <button
        type="button"
        onClick={aumentar}
        disabled={cantidad >= maximo}
        aria-label="Sumar una unidad"
        className={`${claseBtn} flex items-center justify-center text-ink/70 transition-colors hover:text-wine disabled:opacity-30`}
      >
        <Icono nombre="mas" className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
