import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icono } from '../ui/Icono'
import { Boton } from '../ui/Boton'
import { ENLACES_FOOTER } from '../../data/navegacion'
import { enlaceWhatsappUniversal } from '../../data/contacto'
import { rutaImagenPublica } from '../../utils/imagenes'

function ColumnaEnlaces({ titulo, enlaces }) {
  return (
    <div>
      <h3 className="etiqueta text-cream/45">{titulo}</h3>
      <ul className="mt-5 space-y-3">
        {enlaces.map((enlace) => (
          <li key={enlace.a}>
            <Link to={enlace.a} className="text-sm font-light text-cream/75 transition-colors hover:text-cream">
              {enlace.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Footer() {
  const [email, setEmail] = useState('')
  const [suscrito, setSuscrito] = useState(false)

  const suscribir = (evento) => {
    evento.preventDefault()
    if (!email.trim()) return
    setSuscrito(true)
    setEmail('')
  }

  return (
    <footer className="mt-auto">
      {/* Newsletter */}
      <section className="border-t border-ink/10 bg-shell">
        <div className="contenedor grid items-center gap-7 py-12 lg:grid-cols-2 lg:gap-16 lg:py-16">
          <div>
            <p className="etiqueta text-wine">Club Lingerie Luxury</p>
            <h2 className="titulo-seccion mt-3 text-[32px] sm:text-4xl">Novedades y beneficios exclusivos</h2>
            <p className="mt-3 max-w-md text-sm font-light leading-relaxed text-ink/60">
              Sumate y recibí primero lanzamientos, descuentos especiales y consejos para elegir tu talle ideal.
            </p>
          </div>
          <div>
            {suscrito ? (
              <p className="border border-wine/20 bg-white/60 px-5 py-4 text-sm font-light text-ink">
                ¡Gracias por sumarte! Pronto vas a recibir nuestras novedades en tu correo.
              </p>
            ) : (
              <form onSubmit={suscribir} className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  placeholder="Tu email"
                  aria-label="Tu email"
                  className="campo flex-1 bg-white/70"
                />
                <Boton type="submit" variante="oscuro" className="shrink-0">
                  Suscribirme
                </Boton>
              </form>
            )}
            <p className="mt-3 text-[11px] font-light text-ink/45">
              Al suscribirte aceptás nuestra política de privacidad. Podés darte de baja cuando quieras.
            </p>
          </div>
        </div>
      </section>

      {/* Cuerpo del footer */}
      <div className="bg-ink text-cream/75">
        <div className="contenedor grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-3 leading-none" aria-label="Lingerie Luxury — Inicio">
              <img src={rutaImagenPublica('logo-lingerie-luxury.png')} alt="" width="64" height="64" loading="lazy" className="h-14 w-14 rounded-full object-cover" />
              <span className="font-display text-sm font-medium tracking-[0.16em] text-cream">LINGERIE<br />LUXURY</span>
            </Link>
            <p className="mt-5 max-w-xs text-sm font-light leading-relaxed text-cream/60">
              Lencería diseñada para sentirte cómoda, deseable y única. Envíos discretos a todo el país.
            </p>
            <div className="mt-6 flex gap-2.5">
              <a
                href="https://www.instagram.com/lingerieluxuryok/?hl=es"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram de Lingerie Luxury"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-cream hover:text-cream"
              >
                <Icono nombre="instagram" className="h-[18px] w-[18px]" />
              </a>
              <a
                href={enlaceWhatsappUniversal()}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp de Lingerie Luxury"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-cream hover:text-cream"
              >
                <Icono nombre="whatsapp" className="h-[18px] w-[18px]" />
              </a>
            </div>
          </div>

          <ColumnaEnlaces titulo="Comprar" enlaces={ENLACES_FOOTER.comprar} />
          <ColumnaEnlaces titulo="Ayuda" enlaces={ENLACES_FOOTER.ayuda} />
          <ColumnaEnlaces titulo="Nosotros" enlaces={ENLACES_FOOTER.nosotros} />
        </div>

        <div className="border-t border-cream/10">
          <div className="contenedor flex flex-col gap-3 py-5 text-[11px] font-light tracking-wide text-cream/45 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Lingerie Luxury. Todos los derechos reservados.</p>
            <p>Visa · Mastercard · Amex · Mercado Pago · Transferencia</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
