import { EstadoVacio } from '../components/ui/EstadoVacio'

export default function NotFound() {
  return (
    <div className="contenedor">
      <EstadoVacio
        titulo="Página no encontrada"
        texto="La dirección que buscás no existe o fue movida. Probá desde el inicio o mirá la colección."
        accionTexto="Volver al inicio"
        accionA="/"
      />
    </div>
  )
}
