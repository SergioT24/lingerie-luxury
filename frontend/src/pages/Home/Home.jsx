import { useEffect, useState } from 'react'
import { fetchBanners, fetchCategorias, fetchProductos } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { HeroSlider } from '../../components/home/HeroSlider'
import { Beneficios } from '../../components/home/Beneficios'
import { CategoryTiles } from '../../components/home/CategoryTiles'
import { SeccionProductos } from '../../components/home/SeccionProductos'
import { EditorialBanner } from '../../components/home/EditorialBanner'
import { OutletBanner } from '../../components/home/OutletBanner'
import { Cargando } from '../../components/ui/Cargando'
import { EstadoVacio } from '../../components/ui/EstadoVacio'

const ESTADO_INICIAL = {
  cargando: true,
  error: null,
  hero: [],
  editorial: null,
  outlet: null,
  categorias: [],
  nuevos: [],
  destacados: [],
}

/**
 * Home con el mismo esqueleto que Cuesta Blanca:
 * hero -> beneficios -> categorías -> nuevos ingresos -> editorial -> más elegidos -> outlet.
 */
export default function Home() {
  const [contenido, setContenido] = useState(ESTADO_INICIAL)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true

    async function cargar() {
      try {
        const [hero, editorial, outlet, categorias, nuevos, destacados] = await Promise.all([
          fetchBanners('home_hero'),
          fetchBanners('home_editorial'),
          fetchBanners('home_outlet'),
          fetchCategorias(),
          fetchProductos({ nuevo: true }),
          fetchProductos({ destacado: true }),
        ])
        if (!activo) return
        setContenido({
          cargando: false,
          error: null,
          hero,
          editorial: editorial[0] || null,
          outlet: outlet[0] || null,
          categorias,
          nuevos,
          destacados,
        })
      } catch (error) {
        if (activo) {
          setContenido((actual) => ({ ...actual, cargando: false, error: mensajeDeError(error, 'No pudimos cargar la tienda.') }))
        }
      }
    }

    cargar()
    return () => {
      activo = false
    }
  }, [intento])

  if (contenido.cargando) {
    return <Cargando texto="Preparando la colección…" className="min-h-[70vh]" />
  }

  if (contenido.error) {
    return (
      <div className="contenedor">
        <EstadoVacio
          titulo="No pudimos cargar la tienda"
          texto={contenido.error}
          icono={<span className="text-xl">!</span>}
        />
        <div className="-mt-10 pb-20 text-center">
          <button
            type="button"
            onClick={() => {
              setContenido((actual) => ({ ...actual, cargando: true, error: null }))
              setIntento((n) => n + 1)
            }}
            className="etiqueta border border-ink/25 px-6 py-3 text-ink transition-colors hover:border-wine hover:text-wine"
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <HeroSlider banners={contenido.hero} />
      <Beneficios />
      <CategoryTiles categorias={contenido.categorias} />

      <SeccionProductos
        titulo="Nuevos ingresos"
        bajada="Lo último que sumamos a la colección. Piezas nuevas todas las semanas."
        productos={contenido.nuevos.slice(0, 8)}
        enlace="/coleccion/nuevos-ingresos"
        enlaceTexto="Ver todos"
        className="pt-4 sm:pt-8"
      />

      <EditorialBanner banner={contenido.editorial} />

      <SeccionProductos
        titulo="Los más elegidos"
        bajada="Los favoritos de nuestras clientas, esos que siempre vuelven."
        productos={contenido.destacados.slice(0, 4)}
        enlace="/coleccion"
        enlaceTexto="Ver colección"
        className="pt-4 sm:pt-8"
      />

      <OutletBanner banner={contenido.outlet} />
    </>
  )
}
