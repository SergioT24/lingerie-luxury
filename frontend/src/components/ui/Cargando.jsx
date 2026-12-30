export function Cargando({ texto = 'Cargando…', className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-20 text-ink/60 ${className}`} role="status">
      <span className="animar-girar inline-block h-7 w-7 rounded-full border-2 border-blush border-t-wine" />
      <span className="text-xs uppercase tracking-[0.2em]">{texto}</span>
    </div>
  )
}
