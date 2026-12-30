import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmarMfaApi, setupMfaLinkApi } from '../../api/auth'
import { mensajeDeError } from '../../api/client'
import { Boton } from '../../components/ui/Boton'

export default function SeguridadAdmin() {
  const [params] = useSearchParams()
  const [setup, setSetup] = useState(null)
  const [codigo, setCodigo] = useState('')
  const [codigosRespaldo, setCodigosRespaldo] = useState([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const token = useMemo(() => params.get('token') || '', [params])
  const [urlInvalida, setUrlInvalida] = useState(false)

  useEffect(() => {
    let activo = true
    if (!token) {
      setUrlInvalida(true)
      setCargando(false)
      return undefined
    }
    setupMfaLinkApi(token).then((datos) => {
      if (activo) {
        setSetup(datos)
        window.history.replaceState({}, document.title, '/admin/seguridad')
      }
    }).catch((err) => {
      if (activo) setError(mensajeDeError(err, 'El enlace no es válido o venció.'))
    }).finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [token])

  const activar = async (evento) => {
    evento.preventDefault()
    setError('')
    try {
      const respuesta = await confirmarMfaApi(codigo)
      setCodigosRespaldo(respuesta.codigos_respaldo || [])
    } catch (err) { setError(mensajeDeError(err, 'No pudimos activar 2FA.')) }
  }

  if (cargando) return <div className="contenedor py-20 text-center">Preparando la verificación en dos pasos…</div>
  if ((error && !setup) || urlInvalida) return <div className="contenedor py-20 text-center"><p role="alert" className="text-wine">{error || 'Falta el enlace temporal de seguridad. Solicitá uno nuevo desde Ingresar.'}</p><Link to="/login" className="mt-5 inline-block text-wine underline">Volver al ingreso</Link></div>

  return (
    <div className="contenedor flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-xl border border-ink/10 bg-shell p-8 sm:p-12">
        <p className="etiqueta text-wine">Seguridad del panel</p>
        <h1 className="mt-3 font-display text-4xl font-medium">Activá 2FA</h1>
        {codigosRespaldo.length ? <>
          <p className="mt-4 text-sm font-light">La verificación quedó activa. Guardá estos códigos en un lugar seguro; cada uno sirve una sola vez.</p>
          <pre className="mt-5 grid grid-cols-2 gap-2 bg-white/70 p-4 text-sm">{codigosRespaldo.join('\n')}</pre>
          <Link to="/admin" className="mt-6 inline-block text-wine underline">Ir al panel</Link>
        </> : setup && <>
          <p className="mt-3 text-sm font-light leading-relaxed">Escaneá el QR con Google Authenticator, 1Password u otra app TOTP. No compartas el secreto ni una captura de esta pantalla.</p>
          <img src={`data:image/png;base64,${setup.qr_png_base64}`} alt="QR para configurar 2FA" className="mx-auto mt-5 h-52 w-52 border bg-white p-2" />
          <details className="mt-4 text-xs"><summary>Ingresar clave manualmente</summary><code className="mt-2 block break-all select-all">{setup.secreto}</code></details>
          <form onSubmit={activar} className="mt-3 space-y-4">
            <label className="etiqueta block text-[10px]">Código de 6 dígitos<input required inputMode="numeric" autoComplete="one-time-code" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))} className="campo mt-2 text-base tracking-[0.25em]" /></label>
            {error && <p role="alert" className="text-sm text-wine">{error}</p>}
            <Boton type="submit" variante="oscuro" className="w-full">Confirmar y activar</Boton>
          </form>
        </>}
      </div>
    </div>
  )
}
