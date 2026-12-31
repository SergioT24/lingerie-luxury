import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/authContexto'
import { USUARIOS_DEMO, solicitarResetApi } from '../../api/auth'
import { MODO_DEMO } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { Boton } from '../../components/ui/Boton'
import { Icono } from '../../components/ui/Icono'
import { rutaImagenPublica } from '../../utils/imagenes'

export default function Login() {
  const { login, loginMfa, loginGoogle, autenticado } = useAuth()
  const googleBoton = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const destino = location.state?.desde || '/cuenta'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [codigoMfa, setCodigoMfa] = useState('')
  const [mfaPendiente, setMfaPendiente] = useState(false)
  const [mfaEmail, setMfaEmail] = useState('')
  const [resetEnviado, setResetEnviado] = useState(false)
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (MODO_DEMO) return
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) return
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => {
      window.google?.accounts?.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setError(null)
          setEnviando(true)
          try {
            const usuario = await loginGoogle(credential)
            if (usuario) navigate(usuario.rol === 'ADMIN' ? '/admin' : '/cuenta', { replace: true })
          } catch (err) {
            if (err?.response?.data?.mfa_requerido) {
              setMfaPendiente(true)
              setMfaEmail(err.response.data.email || '')
            }
            setError(mensajeDeError(err, 'No pudimos iniciar sesión con Google.'))
          } finally {
            setEnviando(false)
          }
        },
      })
      window.google?.accounts?.id.renderButton(googleBoton.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 360,
        locale: 'es',
      })
    }
    document.head.appendChild(script)
  }, [navigate, loginGoogle])

  if (autenticado) return <Navigate to={destino} replace />

  const enviar = async (evento) => {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      const usuario = mfaPendiente
        ? await loginMfa(mfaEmail || email.trim(), codigoMfa)
        : await login(email.trim(), password)
      if (usuario) navigate(usuario.rol === 'ADMIN' ? '/admin' : destino, { replace: true })
      else if (MODO_DEMO) throw new Error('Modo demo: el ingreso no verifica cuentas reales.')
    } catch (err) {
      if (err?.response?.data?.mfa_requerido) {
        setMfaPendiente(true)
        setMfaEmail(err.response.data.email || email.trim())
      }
      setError(mensajeDeError(err, 'Email o contraseña incorrectos.'))
    } finally {
      setEnviando(false)
    }
  }

  const solicitarReset = async () => {
    setError(null)
    try {
      await solicitarResetApi(email.trim())
      setResetEnviado(true)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos solicitar el restablecimiento.'))
    }
  }

  return (
    <div className="contenedor py-8 lg:py-14">
      <div className="grid items-stretch gap-0 overflow-hidden lg:grid-cols-2">
        {/* Imagen editorial */}
        <div className="relative hidden min-h-[620px] lg:block">
          <img src={rutaImagenPublica('banners/editorial-01.svg')} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-ink/60 via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-12 text-cream">
            <p className="etiqueta text-cream/75">Tu cuenta Lingerie Luxury</p>
            <p className="mt-4 max-w-sm font-display text-4xl font-medium leading-[1.05]">
              Guardá tus favoritos, seguí tus pedidos y comprá más rápido.
            </p>
          </div>
        </div>

        {/* Formulario */}
        <div className="flex items-center justify-center bg-shell px-6 py-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-md">
            <p className="etiqueta text-wine">Mi cuenta</p>
            <h1 className="mt-3 font-display text-[40px] font-medium leading-none text-ink sm:text-5xl">Ingresá a tu cuenta</h1>
            <p className="mt-4 text-sm font-light leading-relaxed text-ink/65">
              ¿Es tu primera vez por acá?{' '}
              <Link to="/registro" className="text-wine underline underline-offset-4 hover:text-wine-dark">
                Creá tu cuenta
              </Link>{' '}
              en menos de un minuto.
            </p>

            <form onSubmit={enviar} className="mt-8 space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="etiqueta text-[10px] text-ink/55">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  placeholder="tu@email.com"
                  className="campo mt-2"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="etiqueta text-[10px] text-ink/55">
                    Contraseña
                  </label>
                  {MODO_DEMO ? <span className="text-[11px] text-ink/40">¿Olvidaste tu contraseña?</span> : <button type="button" onClick={solicitarReset} className="text-[11px] font-light text-ink/50 underline underline-offset-2 hover:text-wine">¿Olvidaste tu contraseña?</button>}
                </div>
                <div className="relative mt-2">
                  <input
                    id="login-password"
                    type={mostrarPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(evento) => setPassword(evento.target.value)}
                    placeholder="Tu contraseña"
                    className="campo pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassword((visible) => !visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.14em] text-ink/45 hover:text-wine"
                    aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {mostrarPassword ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
              </div>

              {mfaPendiente && (
                <div>
                  <label htmlFor="login-mfa" className="etiqueta text-[10px] text-ink/55">
                    Código enviado por correo
                  </label>
                  <input
                    id="login-mfa"
                    name="codigoMfa"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={codigoMfa}
                    onChange={(evento) => setCodigoMfa(evento.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6 dígitos"
                    className="campo mt-2 text-base tracking-[0.25em]"
                  />
                  <p className="mt-2 text-xs font-light text-ink/55">Vence en 10 minutos. Para recibir otro código, ingresá nuevamente usuario y contraseña.</p>
                </div>
              )}

              {error && (
                <p role="alert" className="border border-wine/25 bg-wine/5 px-4 py-3 text-sm font-light text-wine">
                  {error}
                </p>
              )}

              <Boton type="submit" variante="oscuro" tamano="lg" disabled={enviando} className="w-full">
                {enviando ? 'Ingresando…' : 'Ingresar'}
              </Boton>
            </form>

            {!MODO_DEMO && (
              <>
                <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-ink/40">
                  <span className="h-px flex-1 bg-ink/10" />
                  o
                  <span className="h-px flex-1 bg-ink/10" />
                </div>
                <div ref={googleBoton} className="flex min-h-11 justify-center" />
              </>
            )}

            {resetEnviado && <p role="status" className="mt-4 border border-emerald-700/20 bg-emerald-700/5 px-4 py-3 text-sm font-light text-ink/70">Si el correo está registrado, te enviamos instrucciones para restablecer la contraseña.</p>}
                  {MODO_DEMO && (
            <div className="mt-7 border border-ink/10 bg-white/50 p-4">
                <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ink/55">
                  <Icono nombre="info" className="h-4 w-4 text-wine" />
                  Modo demo · usuarios de prueba
                </p>
                <ul className="mt-3 space-y-2.5">
                  {USUARIOS_DEMO.map((cuenta) => (
                    <li key={cuenta.email} className="flex flex-wrap items-center justify-between gap-2 text-xs font-light text-ink/70">
                      <span>
                        <strong className="font-normal text-ink">{cuenta.email}</strong> · {cuenta.password}{' '}
                        <span className="text-ink/45">({cuenta.rol === 'ADMIN' ? 'admin' : 'usuario'})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(cuenta.email)
                          setPassword(cuenta.password)
                          setError(null)
                        }}
                        className="text-[10px] uppercase tracking-[0.16em] text-wine underline underline-offset-4 hover:text-wine-dark"
                      >
                        Completar
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
