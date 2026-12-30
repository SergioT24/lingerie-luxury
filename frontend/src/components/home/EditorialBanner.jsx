import { Boton } from '../ui/Boton'
import { resolverImagen } from '../../utils/imagenes'

/** Bloque editorial (imagen + texto) de la home. */
export function EditorialBanner({ banner }) {
  if (!banner) return null

  return (
    <section className="contenedor py-16 lg:py-24">
      <div className="grid items-stretch overflow-hidden bg-shell lg:grid-cols-2">
        <div className="relative min-h-[320px] lg:min-h-[560px]">
          <img
            src={resolverImagen(banner.imagen_desktop)}
            alt={banner.titulo || 'Lingerie Luxury'}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
        <div className="flex flex-col justify-center px-7 py-12 sm:px-12 lg:px-16 lg:py-16">
          <p className="etiqueta text-wine">Nuestra esencia</p>
          <h2 className="titulo-seccion mt-4 text-[36px] sm:text-[44px] lg:text-[52px]">{banner.titulo}</h2>
          {banner.subtitulo && (
            <p className="mt-5 max-w-md text-base font-light leading-relaxed text-ink/70">{banner.subtitulo}</p>
          )}
          <p className="mt-4 max-w-md text-sm font-light leading-relaxed text-ink/55">
            Seleccionamos encajes, satenes y microfibras pensando en tu comodidad real. Piezas para todos los días y
            también para esas noches que se recuerdan.
          </p>
          {banner.enlace && (
            <Boton a={banner.enlace} variante="contorno" className="mt-8 self-start">
              {banner.texto_boton || 'Conocé más'}
            </Boton>
          )}
        </div>
      </div>
    </section>
  )
}
