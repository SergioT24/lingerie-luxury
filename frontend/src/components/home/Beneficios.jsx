import { Icono } from '../ui/Icono'

const ITEMS = [
  { icono: 'camion', titulo: 'Envío discreto', texto: 'A todo el país en 24 a 72 h' },
  { icono: 'tarjeta', titulo: 'Cuotas sin interés', texto: '3 y 6 cuotas con bancos seleccionados' },
  { icono: 'escudo', titulo: 'Compra protegida', texto: 'Pagos 100% seguros' },
]

/** Franja de beneficios debajo del hero. */
export function Beneficios() {
  return (
    <section className="border-y border-ink/8 bg-white">
      <div className="contenedor grid grid-cols-1 gap-5 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {ITEMS.map((item) => (
          <div key={item.titulo} className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-wine/25 text-wine">
              <Icono nombre={item.icono} className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-ink">{item.titulo}</p>
              <p className="mt-0.5 text-xs font-light text-ink/60">{item.texto}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
