import { Boton } from './Boton'

/** Mensaje para listas vacías, búsquedas sin resultados o errores. */
export function EstadoVacio({ titulo, texto, accionTexto, accionA, icono = null, tono = 'neutral' }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      {icono && <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-blush/60 text-wine">{icono}</div>}
      <h2 className="font-display text-3xl font-medium text-ink">{titulo}</h2>
      {texto && <p className="mt-3 text-sm font-light leading-relaxed text-ink/65">{texto}</p>}
      {accionTexto && accionA && (
        <Boton a={accionA} className="mt-7" variante={tono === 'error' ? 'oscuro' : 'primario'}>
          {accionTexto}
        </Boton>
      )}
    </div>
  )
}
