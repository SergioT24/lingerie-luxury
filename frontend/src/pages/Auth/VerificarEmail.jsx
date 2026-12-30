import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { verificarEmailApi } from '../../api/auth'

export default function VerificarEmail() {
  const [params] = useSearchParams()
  const location = useLocation()
  const token = useMemo(() => params.get('token') || '', [params])
  const [estado, setEstado] = useState('cargando')
  const [mensaje, setMensaje] = useState('Estamos verificando tu correo…')

  useEffect(() => {
    let activo = true
    if (!token) {
      setEstado('error')
      setMensaje('Falta el enlace de verificación. Solicitá uno nuevo desde el registro.')
      return () => { activo = false }
    }
    verificarEmailApi(token).then((respuesta) => {
      if (activo) {
        setEstado('ok')
        setMensaje(respuesta.mensaje)
        window.history.replaceState({}, document.title, '/verificar-email')
      }
    }).catch((error) => {
      if (activo) { setEstado('error'); setMensaje(error.response?.data?.error || 'El enlace no es válido o venció.') }
    })
    return () => { activo = false }
  }, [token, location.key])

  return (
    <div className="contenedor flex min-h-[55vh] items-center justify-center py-14">
      <div className="max-w-lg border border-ink/10 bg-shell p-8 text-center sm:p-12">
        <p className="etiqueta text-wine">Lingerie Luxury</p>
        <h1 className="mt-3 font-display text-4xl font-medium text-ink">{estado === 'ok' ? 'Correo confirmado' : estado === 'error' ? 'No pudimos verificarlo' : 'Un momento…'}</h1>
        <p role={estado === 'error' ? 'alert' : 'status'} className="mt-4 text-sm font-light leading-relaxed text-ink/65">{mensaje}</p>
        {estado === 'ok' && <Link to="/login" className="mt-7 inline-block text-sm text-wine underline underline-offset-4">Ingresar a mi cuenta</Link>}
        {estado === 'error' && <Link to="/registro" className="mt-7 inline-block text-sm text-wine underline underline-offset-4">Solicitar otro enlace</Link>}
      </div>
    </div>
  )
}
