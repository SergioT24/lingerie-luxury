import { useEffect, useMemo, useState } from 'react'
import { actualizarBannerAdmin, fetchAdminBanners } from '../../api/admin'
import { resolverImagen } from '../../utils/imagenes'
import { Aviso } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'

const NOMBRES = {
  home_hero: 'Hero principal',
  home_editorial: 'Nuestra esencia',
  home_outlet: 'Promos',
}

const DESCRIPCIONES = {
  home_hero: 'Sección superior: primera impresión de la página de inicio. Aparece arriba del bloque de beneficios.',
  home_editorial: 'Sección central: bloque editorial sobre Lingerie Luxury, debajo de categorías y nuevos ingresos.',
  home_outlet: 'Sección de promociones: bloque ancho con ofertas, cerca del final de la página de inicio.',
}

export default function AdminImagenesSitio() {
  const [banners, setBanners] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mensaje, setMensaje] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAdminBanners()
      .then(setBanners)
      .catch((exc) => setError(exc?.response?.data?.error || exc.message))
      .finally(() => setCargando(false))
  }, [])

  const guardar = async (banner, cambios) => {
    setError(null)
    setMensaje(null)
    try {
      const actualizado = await actualizarBannerAdmin(banner.id, cambios)
      setBanners((lista) => lista.map((item) => item.id === banner.id ? actualizado : item))
      setMensaje('Listo: imagen y datos del bloque actualizados.')
    } catch (exc) {
      setError(exc?.response?.data?.error || exc.message)
    }
  }

  if (cargando) return <p className="text-sm text-ink/55">Cargando imágenes por sección…</p>

  return (
    <section className="mx-auto max-w-6xl">
      <p className="etiqueta text-wine">Diseño</p>
      <h1 className="titulo-seccion mt-2 text-[36px] sm:text-[42px]">Imágenes por sección</h1>
      <p className="mt-2 text-sm font-light text-ink/60">Elegí exactamente dónde cambia cada imagen y qué texto acompaña esa sección de la página de inicio.</p>
      {error && <Aviso tipo="error" onCerrar={() => setError(null)}>{error}</Aviso>}
      {mensaje && <div className="mt-5"><Aviso onCerrar={() => setMensaje(null)}>{mensaje}</Aviso></div>}

      <div className="mt-7 space-y-6">
        {banners.map((banner) => (
          <BannerEditor key={banner.id} banner={banner} onGuardar={guardar} />
        ))}
      </div>
    </section>
  )
}

function BannerEditor({ banner, onGuardar }) {
  const [titulo, setTitulo] = useState(banner.titulo || '')
  const [subtitulo, setSubtitulo] = useState(banner.subtitulo || '')
  const [enlace, setEnlace] = useState(banner.enlace || '')
  const [textoBoton, setTextoBoton] = useState(banner.texto_boton || '')
  const [desktop, setDesktop] = useState(null)
  const [mobile, setMobile] = useState(null)

  const cambiado = titulo !== banner.titulo ||
    subtitulo !== (banner.subtitulo || '') ||
    enlace !== (banner.enlace || '') ||
    textoBoton !== (banner.texto_boton || '') ||
    Boolean(desktop) || Boolean(mobile)

  const guardar = () => onGuardar(banner, {
    titulo,
    subtitulo,
    enlace,
    texto_boton: textoBoton,
    ...(desktop ? { imagen_desktop: desktop } : {}),
    ...(mobile ? { imagen_mobile: mobile } : {}),
  })

  return (
    <article className="border border-ink/10 bg-white/60 p-5">
      <div>
        <p className="etiqueta text-[10px] text-wine">Sección de la página de inicio</p>
        <h2 className="mt-1 font-display text-2xl text-ink">{NOMBRES[banner.ubicacion] || banner.ubicacion}</h2>
        <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-ink/60">
          {DESCRIPCIONES[banner.ubicacion] || 'Imagen y contenido de una sección específica de la página de inicio.'}
        </p>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <p className="etiqueta mb-2 text-[10px] text-ink/50">Versión de escritorio</p>
          {desktop ? (
            <ImagenArchivo archivo={desktop} etiqueta="de escritorio" />
          ) : (
            <label className="group relative block aspect-[16/9] cursor-pointer overflow-hidden border border-ink/10 bg-shell">
              <img src={resolverImagen(banner.imagen_desktop)} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 translate-y-full bg-ink/80 px-3 py-2 text-center text-[10px] font-medium uppercase tracking-[0.14em] text-cream transition-transform group-hover:translate-y-0">Reemplazar escritorio</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" aria-label="Reemplazar imagen de escritorio" onChange={(evento) => setDesktop(evento.target.files?.[0] || null)} />
            </label>
          )}
        </div>
        <div>
          <p className="etiqueta mb-2 text-[10px] text-ink/50">Versión móvil</p>
          {mobile ? (
            <ImagenArchivo archivo={mobile} etiqueta="móvil" />
          ) : (
            <label className="group relative block aspect-[16/9] cursor-pointer overflow-hidden border border-ink/10 bg-shell">
              <img src={resolverImagen(banner.imagen_mobile || banner.imagen_desktop)} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 translate-y-full bg-ink/80 px-3 py-2 text-center text-[10px] font-medium uppercase tracking-[0.14em] text-cream transition-transform group-hover:translate-y-0">Reemplazar móvil</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" aria-label="Reemplazar imagen móvil" onChange={(evento) => setMobile(evento.target.files?.[0] || null)} />
            </label>
          )}
        </div>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="text-xs text-ink/55">Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} className="campo mt-2" /></label>
        <label className="text-xs text-ink/55">Texto del botón<input value={textoBoton} onChange={(e) => setTextoBoton(e.target.value)} className="campo mt-2" /></label>
        <label className="text-xs text-ink/55">Subtítulo<input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} className="campo mt-2" /></label>
        <label className="text-xs text-ink/55">Enlace<input value={enlace} onChange={(e) => setEnlace(e.target.value)} className="campo mt-2" /></label>
      </div>
      <div className="mt-5 flex justify-end">
        <Boton variante="oscuro" disabled={!cambiado} onClick={guardar}>{cambiado ? 'Guardar cambios' : 'Listo'}</Boton>
      </div>
    </article>
  )
}

function ImagenArchivo({ archivo, etiqueta }) {
  const preview = useMemo(() => URL.createObjectURL(archivo), [archivo])
  useEffect(() => () => URL.revokeObjectURL(preview), [preview])
  return (
    <div className="relative aspect-[16/9] overflow-hidden border border-ink/10 bg-shell">
      <img src={preview} alt={`Vista previa de la imagen ${etiqueta}`} className="h-full w-full object-cover" />
    </div>
  )
}
