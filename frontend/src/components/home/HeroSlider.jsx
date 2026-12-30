import { useCallback, useEffect, useState } from 'react'
import { Icono } from '../ui/Icono'
import { Boton } from '../ui/Boton'
import { resolverImagen } from '../../utils/imagenes'

/**
 * Hero de la home: carrusel de banners (home_hero).
 * Cada banner tiene imagen de escritorio y de mobile; se sirve la que corresponde con <picture>.
 */
export function HeroSlider({ banners = [] }) {
  const [indice, setIndice] = useState(0)
  const total = banners.length

  const ir = useCallback(
    (paso) => {
      if (total < 1) return
      setIndice((actual) => (actual + paso + total) % total)
    },
    [total],
  )

  useEffect(() => {
    if (total < 2) return undefined
    const timer = setInterval(() => setIndice((actual) => (actual + 1) % total), 6500)
    return () => clearInterval(timer)
  }, [total])

  if (total === 0) return null

  const activo = banners[Math.min(indice, total - 1)]

  return (
    <section className="relative h-[74vh] min-h-[520px] max-h-[780px] overflow-hidden bg-ink" aria-roledescription="carrusel" aria-label="Colecciones destacadas">
      {banners.map((banner, i) => (
        <div
          key={banner.id}
          className={`absolute inset-0 transition-opacity duration-1000 ease-out ${i === indice ? 'z-10 opacity-100' : 'z-0 opacity-0'}`}
          aria-hidden={i !== indice}
        >
          <picture>
            {banner.imagen_mobile && <source media="(max-width: 767px)" srcSet={resolverImagen(banner.imagen_mobile)} />}
            <img
              src={resolverImagen(banner.imagen_desktop)}
              alt={banner.titulo || 'Lingerie Luxury'}
              className="h-full w-full object-cover"
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'auto'}
            />
          </picture>
          <div className="absolute inset-0 bg-linear-to-r from-ink/65 via-ink/30 to-transparent" />
          <div className="absolute inset-0 bg-linear-to-t from-ink/40 via-transparent to-transparent" />
        </div>
      ))}

      <div className="contenedor relative z-20 flex h-full items-end pb-20 sm:items-center sm:pb-0">
        <div key={activo.id} className="animar-aparecer max-w-2xl text-cream">
          <p className="etiqueta mb-4 text-cream/80">Lingerie Luxury · Nueva temporada</p>
          <h1 className="font-display text-[46px] font-medium leading-[0.98] sm:text-6xl lg:text-7xl">{activo.titulo}</h1>
          {activo.subtitulo && <p className="mt-5 max-w-md text-base font-light leading-relaxed text-cream/85 sm:text-lg">{activo.subtitulo}</p>}
          {activo.enlace && (
            <Boton a={activo.enlace} variante="claro" tamano="lg" className="mt-8">
              {activo.texto_boton || 'Ver colección'}
            </Boton>
          )}
        </div>
      </div>

      {total > 1 && (
        <>
          <div className="absolute bottom-7 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5">
            {banners.map((banner, i) => (
              <button
                key={banner.id}
                type="button"
                onClick={() => setIndice(i)}
                aria-label={`Ir al banner ${i + 1}`}
                aria-current={i === indice}
                className={`h-1.5 rounded-full transition-all duration-500 ${i === indice ? 'w-8 bg-cream' : 'w-1.5 bg-cream/50 hover:bg-cream/80'}`}
              />
            ))}
          </div>
          <div className="absolute bottom-5 right-5 z-20 hidden gap-2 sm:flex">
            <button
              type="button"
              onClick={() => ir(-1)}
              aria-label="Banner anterior"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/40 text-cream transition-colors hover:border-cream hover:bg-cream hover:text-ink"
            >
              <Icono nombre="flecha-izquierda" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => ir(1)}
              aria-label="Banner siguiente"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/40 text-cream transition-colors hover:border-cream hover:bg-cream hover:text-ink"
            >
              <Icono nombre="flecha-derecha" className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
