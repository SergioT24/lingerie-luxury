import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icono } from '../ui/Icono'
import { Boton } from '../ui/Boton'
import { SearchOverlay } from './SearchOverlay'
import { useCarrito } from '../../context/carritoContexto'
import { useFavoritos } from '../../context/favoritosContexto'
import { useAuth } from '../../context/authContexto'
import { fetchCategorias } from '../../api/catalogo'
import { ENLACES_PRINCIPALES } from '../../data/navegacion'
import { rutaImagenPublica } from '../../utils/imagenes'

function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center" aria-label="Lingerie Luxury — Inicio">
      <img src={rutaImagenPublica('logo-lingerie-luxury.png')} alt="Lingerie Luxury" width="56" height="56" className="h-11 w-11 rounded-full object-cover sm:h-14 sm:w-14" />
      <span className="ml-2 hidden font-display text-[11px] font-medium tracking-[0.18em] text-ink sm:block">LINGERIE<br />LUXURY</span>
    </Link>
  )
}

function ContadorIcono({ cantidad }) {
  if (!cantidad) return null
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-wine px-1 text-[10px] font-medium leading-none text-cream">
      {cantidad > 99 ? '99+' : cantidad}
    </span>
  )
}

export function Header() {
  const [categorias, setCategorias] = useState([])
  const [menuMovil, setMenuMovil] = useState(false)
  const [megaAbierto, setMegaAbierto] = useState(false)
  const [buscadorAbierto, setBuscadorAbierto] = useState(false)

  const location = useLocation()
  const { usuario, cargandoSesion } = useAuth()
  const { cantidadTotal, abrirCarrito } = useCarrito()
  const { cantidad: cantidadFavoritos } = useFavoritos()

  useEffect(() => {
    let activo = true
    fetchCategorias()
      .then((lista) => {
        if (activo) setCategorias(lista)
      })
      .catch(() => {})
    return () => {
      activo = false
    }
  }, [])

  useEffect(() => {
    setMenuMovil(false)
    setMegaAbierto(false)
    setBuscadorAbierto(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    document.body.style.overflow = menuMovil ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuMovil])

  return (
    <header className="sticky top-0 z-40 bg-cream">
      {/* Barra de anuncios */}
      <div className="bg-wine text-cream">
        <div className="contenedor flex h-9 items-center justify-center gap-8 text-[10px] font-normal uppercase tracking-[0.18em] sm:text-[11px]">
          <span className="hidden md:inline">3 y 6 cuotas sin interés</span>
          <span>Envío gratis desde $ 80.000</span>
        </div>
      </div>

      {/* Fila principal */}
      <div className="border-b border-ink/10">
        <div className="contenedor flex h-[70px] items-center justify-between gap-4 lg:h-20">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMenuMovil(true)}
              aria-label="Abrir menú"
              className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 lg:hidden"
            >
              <Icono nombre="menu" className="h-[22px] w-[22px]" />
            </button>
            <Logo />
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setBuscadorAbierto(true)}
              aria-label="Buscar"
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine"
            >
              <Icono nombre="buscar" className="h-[21px] w-[21px]" />
            </button>
      {!cargandoSesion && <Link
              to={usuario ? '/cuenta' : '/login'}
              aria-label={usuario ? 'Mi cuenta' : 'Ingresar'}
              title={usuario ? `Hola, ${usuario.nombre}` : 'Ingresar'}
              className="hidden h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine sm:flex"
            >
              <Icono nombre="usuario" className="h-[21px] w-[21px]" />
      </Link>}
            <Link
              to="/favoritos"
              aria-label="Favoritos"
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine"
            >
              <Icono nombre="corazon" className="h-[21px] w-[21px]" />
              <ContadorIcono cantidad={cantidadFavoritos} />
            </Link>
            <button
              type="button"
              onClick={abrirCarrito}
              aria-label={`Abrir bolsa de compras (${cantidadTotal} productos)`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-blush/60 hover:text-wine"
            >
              <Icono nombre="bolsa" className="h-[21px] w-[21px]" />
              <ContadorIcono cantidad={cantidadTotal} />
            </button>
          </div>
        </div>
      </div>

      {/* Navegación de escritorio */}
      <nav className="hidden border-b border-ink/10 lg:block" aria-label="Navegación principal">
        <ul className="contenedor flex h-11 items-center justify-center gap-10">
          {ENLACES_PRINCIPALES.map((enlace) =>
            enlace.mega ? (
              <li
                key={enlace.nombre}
                className="relative flex h-full items-center"
                onMouseEnter={() => setMegaAbierto(true)}
                onMouseLeave={() => setMegaAbierto(false)}
              >
                <Link to={enlace.a} className="enlace-nav flex items-center gap-1.5" aria-haspopup="true" aria-expanded={megaAbierto}>
                  {enlace.nombre}
                  <Icono nombre="flecha-abajo" className={`h-3 w-3 transition-transform duration-300 ${megaAbierto ? 'rotate-180' : ''}`} />
                </Link>

                {megaAbierto && (
                  <div className="animar-arriba absolute left-1/2 top-full z-50 w-[620px] -translate-x-1/2 border border-ink/10 bg-cream p-8 shadow-[0_24px_60px_rgba(28,25,23,0.16)]">
                    <div className="grid grid-cols-2 gap-x-10 gap-y-5">
                      {categorias.map((categoria) => (
                        <div key={categoria.id}>
                          <Link to={`/coleccion/${categoria.slug}`} className="group block">
                            <span className="font-display text-2xl font-medium leading-none text-ink transition-colors group-hover:text-wine">
                              {categoria.nombre}
                            </span>
                            <span className="mt-1.5 line-clamp-2 block text-xs font-light leading-relaxed text-ink/55">
                              {categoria.descripcion}
                            </span>
                          </Link>
                          {categoria.subcategorias?.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                              {categoria.subcategorias.map((subcategoria) => (
                                <Link
                                  key={subcategoria.id}
                                  to={`/coleccion/${categoria.slug}?subcategoria=${subcategoria.slug}`}
                                  className="text-[11px] font-light text-ink/55 hover:text-wine"
                                >
                                  {subcategoria.nombre}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="mt-7 flex items-center justify-between border-t border-ink/10 pt-5">
                      <p className="text-xs font-light text-ink/50">Envío gratis desde $ 80.000</p>
                      <Link to="/coleccion" className="etiqueta inline-flex items-center gap-2 text-wine hover:text-wine-dark">
                        Ver toda la colección
                        <Icono nombre="flecha-derecha" className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </li>
            ) : (
              <li key={enlace.nombre}>
                <Link to={enlace.a} className={`enlace-nav ${enlace.destacado ? 'text-wine hover:text-wine-dark' : ''}`}>
                  {enlace.nombre}
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>

      {/* Menú móvil */}
      {menuMovil && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <button type="button" aria-label="Cerrar menú" onClick={() => setMenuMovil(false)} className="absolute inset-0 bg-ink/50" />
          <div className="animar-aparecer absolute left-0 top-0 flex h-full w-[86%] max-w-sm flex-col bg-cream shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuMovil(false)}
                aria-label="Cerrar menú"
                className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-blush/60"
              >
                <Icono nombre="cerrar" className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-6 py-7">
              <p className="etiqueta text-ink/45">Tienda</p>
              <ul className="mt-4 space-y-4">
                <li>
                  <Link to="/coleccion/nuevos-ingresos" className="font-display text-[26px] font-medium leading-none">
                    Nuevos ingresos
                  </Link>
                </li>
                <li>
                  <Link to="/coleccion/promos" className="font-display text-[26px] font-medium leading-none text-wine">
                    Promos
                  </Link>
                </li>
              </ul>

              <p className="etiqueta mt-9 text-ink/45">Categorías</p>
              <ul className="mt-4 space-y-3.5">
                {categorias.map((categoria) => (
                  <li key={categoria.id}>
                    <Link to={`/coleccion/${categoria.slug}`} className="font-display text-[26px] font-medium leading-none">
                      {categoria.nombre}
                    </Link>
                    {categoria.subcategorias?.length > 0 && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-[10px] font-medium uppercase tracking-[0.14em] text-ink/50">
                          Ver subcategorías
                        </summary>
                        <div className="mt-2 space-y-2 border-l border-ink/10 pl-3">
                          {categoria.subcategorias.map((subcategoria) => (
                            <Link
                              key={subcategoria.id}
                              to={`/coleccion/${categoria.slug}?subcategoria=${subcategoria.slug}`}
                              className="block text-sm font-light text-ink/70 hover:text-wine"
                            >
                              {subcategoria.nombre}
                            </Link>
                          ))}
                        </div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>

              <p className="etiqueta mt-9 text-ink/45">Institucional</p>
              <ul className="mt-4 space-y-3 text-sm font-light text-ink/75">
                <li>
                  <Link to="/institucional/quienes-somos">Quiénes somos</Link>
                </li>
                <li>
                  <Link to="/institucional/envios-y-devoluciones">Envíos y devoluciones</Link>
                </li>
                <li>
                  <Link to="/institucional/contacto">Contacto</Link>
                </li>
                <li>
                  <Link to="/institucional/preguntas-frecuentes">Preguntas frecuentes</Link>
                </li>
              </ul>
            </nav>

            <div className="border-t border-ink/10 p-6">
              <Boton a={usuario ? '/cuenta' : '/login'} variante="oscuro" className="w-full">
                {usuario ? `Hola, ${usuario.nombre.split(' ')[0]}` : 'Ingresar / Crear cuenta'}
              </Boton>
            </div>
          </div>
        </div>
      )}

      <SearchOverlay abierto={buscadorAbierto} onCerrar={() => setBuscadorAbierto(false)} />
    </header>
  )
}
