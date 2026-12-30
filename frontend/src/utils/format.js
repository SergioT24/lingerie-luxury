const formatoMoneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
})

/** Devuelve "$ 54.900" (sin espacios raros de distinto tipo). */
export function formatearPrecio(valor) {
  return formatoMoneda.format(Number(valor) || 0).replace(/\u00a0/g, ' ')
}

export function calcularDescuento(precio, precioAnterior) {
  if (!precioAnterior || precioAnterior <= precio) return 0
  return Math.round((1 - precio / precioAnterior) * 100)
}

export function textoCuotas(precio, cantidad = 3) {
  if (!precio) return ''
  return `${cantidad} cuotas sin interés de ${formatearPrecio(Math.ceil(precio / cantidad))}`
}

export function formatearFecha(valor) {
  if (!valor) return ''
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(fecha)
}
