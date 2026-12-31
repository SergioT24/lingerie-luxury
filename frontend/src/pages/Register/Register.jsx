import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/authContexto'
import { mensajeDeError } from '../../api/client'
import { Boton } from '../../components/ui/Boton'
import { rutaImagenPublica } from '../../utils/imagenes'

export default function Register() {
  const { registrar, autenticado } = useAuth()

  const [formulario, setFormulario] = useState({
    nombre: '',
    email: '',
    password: '',
    confirmarPassword: '',
    acepta: false,
  })
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [registroPendiente, setRegistroPendiente] = useState(false)

  if (autenticado) return <Navigate to="/cuenta" replace />

  const cambiar = (evento) => {
    const { name, value, type, checked } = evento.target
    setFormulario((actual) => ({ ...actual, [name]: type === 'checkbox' ? checked : value }))
  }

  const enviar = async (evento) => {
    evento.preventDefault()
    setError(null)

    if (!formulario.nombre.trim()) return setError('Ingresá tu nombre y apellido.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulario.email.trim())) return setError('Ingresá un email válido.')
    if (formulario.password.length < 12) return setError('La contraseña debe tener al menos 12 caracteres.')
    if (formulario.password !== formulario.confirmarPassword) return setError('Las contraseñas no coinciden.')
    if (!formulario.acepta) return setError('Para crear tu cuenta tenés que aceptar los términos y condiciones.')

    setEnviando(true)
    try {
      const usuario = await registrar({
        nombre: formulario.nombre.trim(),
        email: formulario.email.trim(),
        password: formulario.password,
        confirmarPassword: formulario.confirmarPassword,
      })
      if (!usuario) throw new Error('Modo demo: no se creó una cuenta real ni se envió un correo. Activá el backend para probar el registro.')
      setRegistroPendiente(true)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos crear tu cuenta. Intentá nuevamente.'))
    } finally {
      setEnviando(false)
    }
  }

  if (registroPendiente) {
    return (
      <div className="contenedor flex min-h-[55vh] items-center justify-center py-14">
        <div className="max-w-lg border border-ink/10 bg-shell p-8 text-center sm:p-12">
          <p className="etiqueta text-wine">Un paso más</p>
          <h1 className="mt-3 font-display text-4xl font-medium text-ink">Revisá tu correo</h1>
          <p className="mt-4 text-sm font-light leading-relaxed text-ink/65">Te enviamos un enlace para verificar tu dirección. Confirmala antes de iniciar sesión. Si no llega, revisá spam o solicitá un nuevo enlace desde Ingresar.</p>
          <Link to="/login" className="mt-7 inline-block text-sm text-wine underline underline-offset-4">Volver a ingresar</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="contenedor py-8 lg:py-14">
      <div className="grid items-stretch gap-0 overflow-hidden lg:grid-cols-2">
        <div className="relative hidden min-h-[700px] lg:block">
          <img src={rutaImagenPublica('banners/hero-02-mobile.svg')} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-ink/60 via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-12 text-cream">
            <p className="etiqueta text-cream/75">Te damos la bienvenida al club</p>
            <p className="mt-4 max-w-sm font-display text-4xl font-medium leading-[1.05]">
              Sumate a Lingerie Luxury y estrená tu primera compra con beneficios.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center bg-shell px-6 py-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-md">
            <p className="etiqueta text-wine">Crear cuenta</p>
            <h1 className="mt-3 font-display text-[40px] font-medium leading-none text-ink sm:text-5xl">Sumate a Lingerie Luxury</h1>
            <p className="mt-4 text-sm font-light leading-relaxed text-ink/65">
              ¿Ya tenés cuenta?{' '}
              <Link to="/login" className="text-wine underline underline-offset-4 hover:text-wine-dark">
                Ingresá acá
              </Link>
              .
            </p>

            <form onSubmit={enviar} className="mt-8 space-y-4" noValidate>
              <div>
                <label htmlFor="registro-nombre" className="etiqueta text-[10px] text-ink/55">
                  Nombre y apellido
                </label>
                <input
                  id="registro-nombre"
                  name="nombre"
                  type="text"
                  autoComplete="name"
                  value={formulario.nombre}
                  onChange={cambiar}
                  placeholder="Sofía Fernández"
                  className="campo mt-2"
                />
              </div>
              <div>
                <label htmlFor="registro-email" className="etiqueta text-[10px] text-ink/55">
                  Email
                </label>
                <input
                  id="registro-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={formulario.email}
                  onChange={cambiar}
                  placeholder="tu@email.com"
                  className="campo mt-2"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="registro-password" className="etiqueta text-[10px] text-ink/55">
                    Contraseña
                  </label>
                  <input
                    id="registro-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    value={formulario.password}
                    onChange={cambiar}
                    minLength={12}
                    placeholder="Mínimo 12 caracteres"
                    className="campo mt-2"
                  />
                </div>
                <div>
                  <label htmlFor="registro-confirmar" className="etiqueta text-[10px] text-ink/55">
                    Repetir contraseña
                  </label>
                  <input
                    id="registro-confirmar"
                    name="confirmarPassword"
                    type="password"
                    autoComplete="new-password"
                    value={formulario.confirmarPassword}
                    onChange={cambiar}
                    placeholder="Otra vez"
                    className="campo mt-2"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 pt-1 text-xs font-light leading-relaxed text-ink/65">
                <input
                  type="checkbox"
                  name="acepta"
                  checked={formulario.acepta}
                  onChange={cambiar}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#7d2340]"
                />
                <span>
                  Acepto los{' '}
                  <Link to="/institucional/terminos-y-condiciones" className="text-wine underline underline-offset-2">
                    términos y condiciones
                  </Link>{' '}
                  y la{' '}
                  <Link to="/institucional/politica-de-privacidad" className="text-wine underline underline-offset-2">
                    política de privacidad
                  </Link>
                  .
                </span>
              </label>

              {error && (
                <p role="alert" className="border border-wine/25 bg-wine/5 px-4 py-3 text-sm font-light text-wine">
                  {error}
                </p>
              )}

              <Boton type="submit" variante="oscuro" tamano="lg" disabled={enviando} className="w-full">
                {enviando ? 'Enviando verificación…' : 'Crear mi cuenta'}
              </Boton>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
