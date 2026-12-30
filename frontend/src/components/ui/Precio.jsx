import { calcularDescuento, formatearPrecio, textoCuotas } from '../../utils/format'

/**
 * Precio de producto con precio anterior tachado, % de descuento y cuotas.
 */
export function Precio({ precio, precioAnterior, cuotas = true, className = '' }) {
  const descuento = calcularDescuento(precio, precioAnterior)

  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-[15px] font-normal tracking-wide text-ink">{formatearPrecio(precio)}</span>
        {descuento > 0 && (
          <>
            <span className="text-xs font-light text-ink/45 line-through">{formatearPrecio(precioAnterior)}</span>
            <span className="bg-wine px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-cream">-{descuento}% OFF</span>
          </>
        )}
      </div>
      {cuotas && <p className="mt-1 text-[11px] font-light text-ink/55">{textoCuotas(precio, 3)}</p>}
    </div>
  )
}
