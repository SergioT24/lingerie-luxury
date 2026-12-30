import { Link } from 'react-router-dom'
import { useFavoritos } from '../../context/favoritosContexto'
import { ProductGrid } from '../../components/catalog/ProductGrid'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'

export default function Favoritos() {
  const { favoritos } = useFavoritos()

  return (
    <div className="contenedor pb-20 pt-6">
      <nav aria-label="Miga de pan" className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
        <Link to="/" className="transition-colors hover:text-wine">
          Inicio
        </Link>
        <span>/</span>
        <span className="text-ink/70">Favoritos</span>
      </nav>

      <div className="mt-5 border-b border-ink/10 pb-7">
        <h1 className="titulo-seccion text-[38px] sm:text-5xl">Mis favoritos</h1>
        <p className="mt-3 text-sm font-light text-ink/60">
          {favoritos.length > 0
            ? `Guardaste ${favoritos.length} ${favoritos.length === 1 ? 'pieza' : 'piezas'}. Se conservan en este dispositivo.`
            : 'Guardá las piezas que te gustan para encontrarlas rápido más tarde.'}
        </p>
      </div>

      {favoritos.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no tenés favoritos"
          texto="Tocá el corazón de cualquier producto para guardarlo acá."
          accionTexto="Explorar la colección"
          accionA="/coleccion"
          icono={<Icono nombre="corazon" className="h-7 w-7" />}
        />
      ) : (
        <ProductGrid productos={favoritos} prioridadPrimeras={4} className="mt-9" />
      )}
    </div>
  )
}
