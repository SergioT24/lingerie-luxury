import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmarResetApi } from '../../api/auth'
import { mensajeDeError } from '../../api/client'
import { Boton } from '../../components/ui/Boton'

export default function RestablecerContrasena() {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const enviar = async (evento) => {
    evento.preventDefault()
    setError('')
    if (password.length < 12) return setError('La contraseña debe tener al menos 12 caracteres.')
    if (password !== confirmar) return setError('Las contraseñas no coinciden.')
    setGuardando(true)
    try {
      const respuesta = await confirmarResetApi(params.get('token') || '', password)
      setMensaje(respuesta.mensaje)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos actualizar la contraseña.'))
    } finally { setGuardando(false) }
  }

  return (
    <div className="contenedor flex min-h-[55vh] items-center justify-center py-14">
      <form onSubmit={enviar} className="w-full max-w-md border border-ink/10 bg-shell p-8 sm:p-12">
        <p className="etiqueta text-wine">Seguridad de cuenta</p>
        <h1 className="mt-3 font-display text-4xl font-medium text-ink">Nueva contraseña</h1>
        {mensaje ? <p role="status" className="mt-5 text-sm text-ink/70">{mensaje} <Link to="/login" className="text-wine underline">Ingresar</Link></p> : <>
          <label className="etiqueta mt-7 block text-[10px] text-ink/55">Contraseña nueva<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} className="campo mt-2 normal-case tracking-normal" /></label>
          <label className="etiqueta mt-4 block text-[10px] text-ink/55">Repetir contraseña<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} className="campo mt-2 normal-case tracking-normal" /></label>
          {error && <p role="alert" className="mt-4 text-sm text-wine">{error}</p>}
          <Boton type="submit" variante="oscuro" disabled={guardando} className="mt-6 w-full">{guardando ? 'Guardando…' : 'Actualizar contraseña'}</Boton>
        </>}
      </form>
    </div>
  )
}
