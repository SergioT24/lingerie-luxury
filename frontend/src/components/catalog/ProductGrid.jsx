import { ProductCard } from './ProductCard'

/** Grilla responsive de productos: 2 columnas en mobile, 4 en desktop. */
export function ProductGrid({ productos, prioridadPrimeras = 0, className = '' }) {
  return (
    <div className={`grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 ${className}`}>
      {productos.map((producto, i) => (
        <ProductCard key={producto.id} producto={producto} prioridad={i < prioridadPrimeras} />
      ))}
    </div>
  )
}
