import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MODO_DEMO } from '../../api/catalogo'
import { obtenerPaginaInstitucional } from '../../data/institucional'
import { Boton } from '../../components/ui/Boton'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'
import { enlaceWhatsappUniversal } from '../../data/contacto'

function FormularioArrepentimiento() {
  const [datos, setDatos] = useState({ pedido: '', email: '', motivo: '' })
  const [enviado, setEnviado] = useState(false)

  const cambiar = (evento) => setDatos((actual) => ({ ...actual, [evento.target.name]: evento.target.value }))

  const enviar = (evento) => {
    evento.preventDefault()
    setEnviado(true)
  }

  if (enviado) {
    return (
      <div className="border border-wine/20 bg-wine/5 p-5 text-sm font-light leading-relaxed text-ink/80">
        <p className="font-normal text-ink">Recibimos tu solicitud de revocación.</p>
        <p className="mt-2">
          Te vamos a responder a <strong className="font-normal">{datos.email}</strong> dentro de las 24 h hábiles con las instrucciones para
          devolver el producto.{MODO_DEMO && ' (En modo demo no se envía nada a ningún servidor).'}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="border border-ink/10 bg-white/50 p-5 sm:p-6">
      <h2 className="font-display text-[28px] font-medium leading-none text-ink">Solicitar la revocación</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="arrepentimiento-pedido" className="etiqueta text-[10px] text-ink/55">
            Número de pedido
          </label>
          <input
            id="arrepentimiento-pedido"
            name="pedido"
            required
            value={datos.pedido}
            onChange={cambiar}
            placeholder="LL-000001"
            className="campo mt-2"
          />
        </div>
        <div>
          <label htmlFor="arrepentimiento-email" className="etiqueta text-[10px] text-ink/55">
            Email de la compra
          </label>
          <input
            id="arrepentimiento-email"
            name="email"
            type="email"
            required
            value={datos.email}
            onChange={cambiar}
            placeholder="tu@email.com"
            className="campo mt-2"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="arrepentimiento-motivo" className="etiqueta text-[10px] text-ink/55">
            Motivo (opcional)
          </label>
          <textarea
            id="arrepentimiento-motivo"
            name="motivo"
            rows={3}
            value={datos.motivo}
            onChange={cambiar}
            placeholder="Contanos brevemente por qué querés devolver el producto."
            className="campo mt-2 resize-y"
          />
        </div>
      </div>
      <Boton type="submit" variante="oscuro" className="mt-5">
        Enviar solicitud
      </Boton>
    </form>
  )
}

export default function Institucional() {
  const { slug } = useParams()
  const pagina = obtenerPaginaInstitucional(slug)

  if (!pagina) {
    return (
      <EstadoVacio
        titulo="No encontramos esa página"
        texto="Puede que el enlace haya cambiado o que la página ya no exista."
        accionTexto="Volver al inicio"
        accionA="/"
      />
    )
  }

  return (
    <div>
      <div className="border-b border-ink/10 bg-shell/60">
        <div className="contenedor pb-10 pt-6 lg:pb-14">
          <nav aria-label="Miga de pan" className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
            <Link to="/" className="transition-colors hover:text-wine">
              Inicio
            </Link>
            <span>/</span>
            <span>Institucional</span>
            <span>/</span>
            <span className="text-ink/70">{pagina.titulo}</span>
          </nav>
          <h1 className="titulo-seccion mt-5 max-w-3xl text-[38px] sm:text-5xl lg:text-[56px]">{pagina.titulo}</h1>
          <p className="mt-5 max-w-2xl text-[15px] font-light leading-relaxed text-ink/65">{pagina.bajada}</p>
        </div>
      </div>

      <div className="contenedor grid gap-10 pb-20 pt-10 lg:grid-cols-[1fr_280px] lg:gap-16 lg:pt-14">
        <article className="max-w-3xl">
          {pagina.secciones.map((seccion) => (
            <section key={seccion.titulo} className="mb-10 last:mb-0">
              <h2 className="font-display text-[30px] font-medium leading-tight text-ink sm:text-[34px]">{seccion.titulo}</h2>
              <div className="mt-4 space-y-3.5">
                {seccion.parrafos.map((parrafo) => (
                  <p key={parrafo} className="text-[15px] font-light leading-relaxed text-ink/75">
                    {parrafo}
                  </p>
                ))}
              </div>
              {seccion.lista && (
                <ul className="mt-4 space-y-2.5">
                  {seccion.lista.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[15px] font-light leading-relaxed text-ink/75">
                      <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-wine" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {pagina.faqs && (
            <div className="border-t border-ink/10">
              {pagina.faqs.map((faq) => (
                <details key={faq.pregunta} className="group border-b border-ink/10 py-5">
                  <summary className="flex items-center justify-between gap-5 text-base font-normal text-ink sm:text-lg">
                    {faq.pregunta}
                    <Icono nombre="mas" className="h-4 w-4 shrink-0 text-ink/50 transition-transform duration-300 group-open:rotate-45" />
                  </summary>
                  <p className="mt-3 pr-6 text-[15px] font-light leading-relaxed text-ink/70">{faq.respuesta}</p>
                </details>
              ))}
            </div>
          )}

          {pagina.formularioArrepentimiento && (
            <div className="mt-8">
              <FormularioArrepentimiento />
            </div>
          )}

          {pagina.slug === 'contacto' && (
            <div className="mt-6 flex flex-wrap gap-3">
              <Boton a={enlaceWhatsappUniversal()} variante="contorno" tamano="sm">
                <Icono nombre="whatsapp" className="h-4 w-4" />
                Escribir por WhatsApp
              </Boton>
            </div>
          )}
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-36 border border-ink/10 bg-shell/60 p-6">
            <p className="etiqueta text-wine">¿Necesitás ayuda?</p>
            <p className="mt-3 font-display text-2xl font-medium leading-tight text-ink">Estamos para acompañarte.</p>
            <p className="mt-2.5 text-sm font-light leading-relaxed text-ink/60">
              Escribinos y te respondemos de lunes a viernes de 9 a 18 h.
            </p>
            <Link
              to="/institucional/contacto"
              className="mt-5 inline-flex items-center gap-2 border-b border-ink/30 pb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-wine hover:text-wine"
            >
              Contactanos
              <Icono nombre="flecha-derecha" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
