import { Boton } from '../ui/Boton'
import { resolverImagen } from '../../utils/imagenes'

/** Banner ancho de promociones. */
export function OutletBanner({ banner }) {
  if (!banner) return null

  return (
    <section className="relative h-[340px] overflow-hidden bg-ink sm:h-[420px]">
      <picture>
        {banner.imagen_mobile && <source media="(max-width: 767px)" srcSet={resolverImagen(banner.imagen_mobile)} />}
        <img
          src={resolverImagen(banner.imagen_desktop)}
          alt={banner.titulo || 'Promos'}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <div className="absolute inset-0 bg-ink/45" />
      <div className="contenedor relative z-10 flex h-full flex-col items-center justify-center text-center text-cream">
        <p className="etiqueta text-cream/75">Precios especiales por tiempo limitado</p>
        <h2 className="mt-3 font-display text-5xl font-medium leading-none sm:text-6xl lg:text-7xl">{banner.titulo}</h2>
        {banner.subtitulo && <p className="mt-4 text-base font-light text-cream/85 sm:text-lg">{banner.subtitulo}</p>}
        {banner.enlace && (
          <Boton a={banner.enlace} variante="claro" className="mt-7">
            {banner.texto_boton || 'Ver promos'}
          </Boton>
        )}
      </div>
    </section>
  )
}
