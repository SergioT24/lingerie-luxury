import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCarrito } from '../../context/carritoContexto'
import { useAuth } from '../../context/authContexto'
import { crearPedidoApi } from '../../api/pedidos'
import { mensajeDeError } from '../../api/client'
import { INFO_ENVIO, MEDIOS_PAGO, PROVINCIAS } from '../../data/navegacion'
import { formatearPrecio } from '../../utils/format'
import { resolverImagen } from '../../utils/imagenes'
import { Boton } from '../../components/ui/Boton'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'
import { enlaceWhatsappUniversal } from '../../data/contacto'

const DATOS_INICIALES = {
  nombre: '',
  email: '',
  telefono: '',
  direccion: '',
  ciudad: '',
  provincia: '',
  codigoPostal: '',
  medioPago: 'tarjeta',
  notas: '',
}

function validar(formulario) {
  const errores = {}
  if (!formulario.nombre.trim()) errores.nombre = 'Ingresá tu nombre y apellido.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulario.email.trim())) errores.email = 'Ingresá un email válido.'
  if (formulario.telefono.replace(/\D/g, '').length < 8) errores.telefono = 'Ingresá un teléfono de contacto.'
  if (!formulario.direccion.trim()) errores.direccion = 'Ingresá calle, número, piso y departamento.'
  if (!formulario.ciudad.trim()) errores.ciudad = 'Ingresá tu ciudad o localidad.'
  if (!formulario.provincia) errores.provincia = 'Elegí tu provincia.'
  if (!/^\d{4}$/.test(formulario.codigoPostal.trim())) errores.codigoPostal = 'El código postal tiene 4 dígitos.'
  return errores
}

function Campo({ etiqueta, nombre, error, children, ...props }) {
  return (
    <div>
      <label htmlFor={`checkout-${nombre}`} className="etiqueta text-[10px] text-ink/55">
        {etiqueta}
      </label>
      {children || (
        <input
          id={`checkout-${nombre}`}
          name={nombre}
          aria-invalid={Boolean(error)}
          className={`campo mt-2 ${error ? 'border-wine' : ''}`}
          {...props}
        />
      )}
      {error && <p className="mt-1.5 text-xs text-wine">{error}</p>}
    </div>
  )
}

export default function Checkout() {
  const { items, subtotal, vaciarCarrito } = useCarrito()
  const { usuario } = useAuth()

  const [formulario, setFormulario] = useState(() => ({
    ...DATOS_INICIALES,
    nombre: usuario?.nombre || '',
    email: usuario?.email || '',
  }))
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState(null)
  const [pedido, setPedido] = useState(null)
  const [resumen, setResumen] = useState(null)
  const [notificaciones, setNotificaciones] = useState(null)

  const envio = subtotal >= INFO_ENVIO.montoEnvioGratis ? 0 : INFO_ENVIO.costoEnvio
  const total = subtotal + envio

  const cambiar = (evento) => {
    const { name, value } = evento.target
    setFormulario((actual) => ({ ...actual, [name]: value }))
    if (errores[name]) setErrores((actual) => ({ ...actual, [name]: undefined }))
  }

  const enviar = async (evento) => {
    evento.preventDefault()
    const nuevosErrores = validar(formulario)
    setErrores(nuevosErrores)
    if (Object.keys(nuevosErrores).length > 0) {
      setErrorGeneral('Revisá los campos marcados para continuar.')
      return
    }

    setEnviando(true)
    setErrorGeneral(null)
    try {
      const respuesta = await crearPedidoApi({
        items: items.map((item) => ({
          producto_id: item.productoId,
          talle: item.talle,
          color: item.color,
          cantidad: item.cantidad,
        })),
        nombre: formulario.nombre.trim(),
        email: formulario.email.trim(),
        telefono: formulario.telefono.trim(),
        direccion: formulario.direccion.trim(),
        ciudad: formulario.ciudad.trim(),
        provincia: formulario.provincia,
        codigo_postal: formulario.codigoPostal.trim(),
        medio_pago: formulario.medioPago,
        notas: formulario.notas.trim(),
      })
      setResumen({ total, envio, subtotal, cantidad: items.reduce((t, i) => t + i.cantidad, 0), email: formulario.email.trim() })
      setNotificaciones(respuesta.notificaciones || null)
      setPedido(respuesta.pedido)
      vaciarCarrito()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setErrorGeneral(mensajeDeError(error, 'No pudimos registrar tu pedido. Intentá nuevamente.'))
    } finally {
      setEnviando(false)
    }
  }

  // Pedido confirmado
  if (pedido) {
    const mensajePedido = [
      'Hola Lingerie Luxury, confirmo mi pedido.',
      `Pedido: ${pedido.numero}`,
      `Cliente: ${pedido.nombre}`,
      `Teléfono: ${pedido.telefono}`,
      `Entrega: ${pedido.direccion}, ${pedido.ciudad}, ${pedido.provincia} (${pedido.codigo_postal})`,
      '',
      'Productos:',
      ...(pedido.items || []).map((item) =>
        `- ${item.nombre_producto} · ${item.talle} / ${item.color} · ${item.cantidad} u. · $ ${item.subtotal}`,
      ),
      '',
      `Subtotal: $ ${pedido.subtotal}`,
      `Envío: ${pedido.envio === 0 ? 'Gratis' : `$ ${pedido.envio}`}`,
      `Total: $ ${pedido.total}`,
      pedido.notas ? `Notas: ${pedido.notas}` : '',
    ].filter((linea) => linea !== null).join('\n')

    return (
      <div className="contenedor max-w-2xl py-16 text-center sm:py-24">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-wine text-cream">
          <Icono nombre="check" className="h-8 w-8" strokeWidth={1.8} />
        </span>
        <p className="etiqueta mt-7 text-wine">Pedido confirmado</p>
        <h1 className="titulo-seccion mt-3 text-[38px] sm:text-5xl">¡Gracias por tu compra!</h1>
        <p className="mx-auto mt-4 max-w-md text-sm font-light leading-relaxed text-ink/65">
          Registramos tu pedido <strong className="font-medium text-ink">{pedido.numero}</strong>.
          {notificaciones?.email ? (
            <> Te enviamos el detalle y los próximos pasos a <strong className="font-medium text-ink">{resumen?.email}</strong>.</>
          ) : (
            <> Podés consultar el estado desde <strong className="font-medium text-ink">tu cuenta</strong>.</>
          )}
        </p>

        {resumen && (
          <dl className="mx-auto mt-8 max-w-sm space-y-2.5 border-y border-ink/10 py-5 text-sm font-light">
            <div className="flex justify-between">
              <dt className="text-ink/60">Productos ({resumen.cantidad})</dt>
              <dd className="text-ink">{formatearPrecio(resumen.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink/60">Envío</dt>
              <dd className="text-ink">{resumen.envio === 0 ? 'Gratis' : formatearPrecio(resumen.envio)}</dd>
            </div>
            <div className="flex justify-between pt-2 text-base font-normal text-ink">
              <dt>Total</dt>
              <dd className="font-display text-2xl">{formatearPrecio(resumen.total)}</dd>
            </div>
          </dl>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Boton a="/coleccion">Seguir comprando</Boton>
          <a
            href={enlaceWhatsappUniversal(mensajePedido)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 border border-[#25D366] bg-[#25D366] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-white transition-colors hover:border-[#1fbe5c] hover:bg-[#1fbe5c]"
          >
            <Icono nombre="whatsapp" className="h-4 w-4" />
            Enviar pedido por WhatsApp
          </a>
          <Boton a="/cuenta" variante="contorno">
            Ver mis pedidos
          </Boton>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="contenedor">
        <EstadoVacio
          titulo="No hay productos para pagar"
          texto="Agregá productos a tu bolsa para iniciar la compra."
          accionTexto="Explorar la colección"
          accionA="/coleccion"
          icono={<Icono nombre="bolsa" className="h-7 w-7" />}
        />
      </div>
    )
  }

  return (
    <div className="contenedor pb-20 pt-6">
      <nav aria-label="Miga de pan" className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-ink/45">
        <Link to="/" className="transition-colors hover:text-wine">
          Inicio
        </Link>
        <span>/</span>
        <Link to="/carrito" className="transition-colors hover:text-wine">
          Bolsa
        </Link>
        <span>/</span>
        <span className="text-ink/70">Checkout</span>
      </nav>

      <div className="mt-5 border-b border-ink/10 pb-7">
        <h1 className="titulo-seccion text-[38px] sm:text-5xl">Finalizar compra</h1>
        <p className="mt-3 text-sm font-light text-ink/60">Completá tus datos de contacto, envío y pago. Es un paso y listo.</p>
      </div>

      <form onSubmit={enviar} noValidate className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14">
        <div className="space-y-10">
          {/* Contacto */}
          <section>
            <h2 className="flex items-center gap-3 font-display text-[28px] font-medium leading-none text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-medium text-cream">1</span>
              Contacto
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre y apellido" nombre="nombre" value={formulario.nombre} onChange={cambiar} error={errores.nombre} autoComplete="name" placeholder="Sofía Fernández" />
              <Campo etiqueta="Email" nombre="email" type="email" value={formulario.email} onChange={cambiar} error={errores.email} autoComplete="email" placeholder="sofia@email.com" />
              <div className="sm:col-span-2">
                <Campo etiqueta="Teléfono" nombre="telefono" type="tel" value={formulario.telefono} onChange={cambiar} error={errores.telefono} autoComplete="tel" placeholder="11 5555 5555" />
              </div>
            </div>
          </section>

          {/* Envío */}
          <section>
            <h2 className="flex items-center gap-3 font-display text-[28px] font-medium leading-none text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-medium text-cream">2</span>
              Envío
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Campo etiqueta="Dirección" nombre="direccion" value={formulario.direccion} onChange={cambiar} error={errores.direccion} autoComplete="street-address" placeholder="Calle, número, piso y depto." />
              </div>
              <Campo etiqueta="Ciudad o localidad" nombre="ciudad" value={formulario.ciudad} onChange={cambiar} error={errores.ciudad} autoComplete="address-level2" placeholder="Rosario" />
              <Campo etiqueta="Código postal" nombre="codigoPostal" inputMode="numeric" maxLength={4} value={formulario.codigoPostal} onChange={cambiar} error={errores.codigoPostal} autoComplete="postal-code" placeholder="2000" />
              <div className="sm:col-span-2">
                <Campo etiqueta="Provincia" nombre="provincia" error={errores.provincia}>
                  <select
                    id="checkout-provincia"
                    name="provincia"
                    value={formulario.provincia}
                    onChange={cambiar}
                    aria-invalid={Boolean(errores.provincia)}
                    className={`campo mt-2 ${errores.provincia ? 'border-wine' : ''}`}
                  >
                    <option value="">Elegí una provincia</option>
                    {PROVINCIAS.map((provincia) => (
                      <option key={provincia} value={provincia}>
                        {provincia}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
              <div className="sm:col-span-2">
                <Campo etiqueta="Notas para tu pedido (opcional)" nombre="notas">
                  <textarea
                    id="checkout-notas"
                    name="notas"
                    rows={3}
                    value={formulario.notas}
                    onChange={cambiar}
                    placeholder="¿Necesitás factura A? ¿Alguna indicación para la entrega?"
                    className="campo mt-2 resize-y"
                  />
                </Campo>
              </div>
            </div>
            <p className="mt-4 flex items-start gap-2.5 text-xs font-light leading-relaxed text-ink/55">
              <Icono nombre="caja" className="mt-0.5 h-4 w-4 shrink-0 text-wine" />
              Todos los pedidos se embalan en cajas neutras, sin logos ni referencias al contenido.
            </p>
          </section>

          {/* Pago */}
          <section>
            <h2 className="flex items-center gap-3 font-display text-[28px] font-medium leading-none text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-medium text-cream">3</span>
              Medio de pago
            </h2>
            <div className="mt-5 space-y-3">
              {MEDIOS_PAGO.map((medio) => {
                const activo = formulario.medioPago === medio.valor
                return (
                  <label
                    key={medio.valor}
                    className={`flex cursor-pointer items-start gap-3.5 border p-4 transition-colors ${
                      activo ? 'border-wine bg-white/70' : 'border-ink/15 bg-transparent hover:border-ink/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="medioPago"
                      value={medio.valor}
                      checked={activo}
                      onChange={cambiar}
                      className="mt-1 h-3.5 w-3.5 accent-[#7d2340]"
                    />
                    <span>
                      <span className="block text-sm font-normal text-ink">{medio.nombre}</span>
                      <span className="mt-0.5 block text-xs font-light text-ink/55">{medio.detalle}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            <p className="mt-4 text-[11px] font-light leading-relaxed text-ink/45">
              Demo: el pago no se procesa de verdad. En producción acá se integra la pasarela (Mercado Pago, Stripe o la que elijas) y el pedido
              queda pendiente hasta la confirmación del pago.
            </p>
          </section>

          {errorGeneral && (
            <p role="alert" className="border border-wine/25 bg-wine/5 px-4 py-3 text-sm font-light text-wine">
              {errorGeneral}
            </p>
          )}

          <Boton type="submit" variante="oscuro" tamano="lg" disabled={enviando} className="w-full sm:w-auto">
            {enviando ? 'Procesando pedido…' : 'Confirmar pedido'}
            {!enviando && <Icono nombre="flecha-derecha" className="h-4 w-4" />}
          </Boton>
        </div>

        {/* Resumen */}
        <aside className="h-fit bg-shell p-6 sm:p-8 lg:sticky lg:top-36">
          <h2 className="font-display text-[28px] font-medium leading-none text-ink">Tu pedido</h2>

          <ul className="mt-5 space-y-4 border-b border-ink/10 pb-5">
            {items.map((item) => (
              <li key={item.id} className="flex gap-3.5">
                <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden bg-cream">
                  <img src={resolverImagen(item.imagen)} alt={item.nombre} className="h-full w-full object-cover" />
                  <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center bg-ink px-1 text-[10px] font-medium text-cream">
                    {item.cantidad}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-medium leading-tight text-ink">{item.nombre}</p>
                  <p className="mt-1 text-[11px] font-light text-ink/55">
                    Talle {item.talle} · {item.color}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-normal text-ink">{formatearPrecio(item.precio * item.cantidad)}</p>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2.5 text-sm font-light">
            <div className="flex justify-between gap-4">
              <dt className="text-ink/65">Subtotal</dt>
              <dd className="font-normal text-ink">{formatearPrecio(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink/65">Envío</dt>
              <dd className="font-normal text-ink">{envio === 0 ? 'Gratis' : formatearPrecio(envio)}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-ink/15 pt-4">
            <span className="text-sm font-normal text-ink">Total</span>
            <span className="font-display text-[30px] font-medium leading-none text-ink">{formatearPrecio(total)}</span>
          </div>

          {envio > 0 && (
            <p className="mt-3 text-[11px] font-light leading-relaxed text-ink/50">
              Envío gratis en compras desde {formatearPrecio(INFO_ENVIO.montoEnvioGratis)}.
            </p>
          )}
          <p className="mt-3 text-[11px] font-light leading-relaxed text-ink/50">
            Al confirmar aceptás nuestros{' '}
            <Link to="/institucional/terminos-y-condiciones" className="text-wine underline underline-offset-2">
              términos y condiciones
            </Link>
            .
          </p>
        </aside>
      </form>
    </div>
  )
}
