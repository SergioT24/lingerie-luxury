import { useEffect, useState } from 'react'
import { actualizarUsuarioAdmin, eliminarUsuarioAdmin, fetchAdminUsuarios } from '../../api/admin'
import { Boton } from '../../components/ui/Boton'

export default function AdminUsuarios() {
  const [usuarios, setUsuarios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = () => {
    setCargando(true)
    fetchAdminUsuarios()
      .then(setUsuarios)
      .catch((exc) => setError(exc?.response?.data?.error || exc.message))
      .finally(() => setCargando(false))
  }

  useEffect(cargar, [])

  const cambiarActivo = async (usuario) => {
    setError('')
    if (usuario.activo && !window.confirm(`¿Desactivar a ${usuario.nombre || usuario.email}? La cuenta no podrá iniciar sesión hasta que vuelva a activarse.`)) return
    try {
      const respuesta = await actualizarUsuarioAdmin(usuario.id, { activo: !usuario.activo })
      setUsuarios((actuales) => actuales.map((item) => item.id === usuario.id ? respuesta.usuario : item))
    } catch (exc) {
      setError(exc?.response?.data?.error || exc.message)
    }
  }

  const eliminar = async (usuario) => {
    if (!window.confirm(`¿Eliminar definitivamente a ${usuario.email}? Esta acción no se puede deshacer.`)) return
    setError('')
    try {
      await eliminarUsuarioAdmin(usuario.id)
      setUsuarios((actuales) => actuales.filter((item) => item.id !== usuario.id))
    } catch (exc) {
      setError(exc?.response?.data?.error || exc.message)
    }
  }

  return (
    <section>
      <div>
        <p className="etiqueta text-wine">Accesos</p>
        <h1 className="mt-2 font-display text-3xl text-ink">Usuarios</h1>
      </div>

      {error && <p role="alert" className="mt-5 border border-wine/20 bg-wine/5 px-4 py-3 text-sm text-wine">{error}</p>}

      {cargando ? (
        <p className="mt-8 text-sm text-ink/55">Cargando usuarios…</p>
      ) : (
        <div className="mt-7 overflow-x-auto border border-ink/10 bg-cream">
          <table className="w-full min-w-[720px] text-left">
            <thead className="border-b border-ink/10 bg-shell/50">
              <tr>
                <th className="px-5 py-4 text-[10px] uppercase tracking-[0.14em] text-ink/50">Usuario</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-[0.14em] text-ink/50">Acceso</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-[0.14em] text-ink/50">Rol</th>
                <th className="px-5 py-4 text-right text-[10px] uppercase tracking-[0.14em] text-ink/50">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((usuario) => (
                <tr
                  key={usuario.id}
                  className={
                    usuario.activo
                      ? 'border-b border-ink/5 last:border-0'
                      : 'border-b border-y-2 border-wine/70 bg-wine/[0.09] shadow-[inset_5px_0_0_#7d2340] last:border-0'
                  }
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <p className={`text-sm font-normal ${usuario.activo ? 'text-ink' : 'text-wine line-through decoration-wine/45'}`}>{usuario.nombre}</p>
                      {!usuario.activo && (
                        <span className="border-2 border-wine bg-wine px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                          Desactivado
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink/55">{usuario.email}</p>
                  </td>
                  <td className="px-5 py-4 text-xs text-ink/65">
                    {usuario.google ? 'Google' : 'Contraseña'} ·{' '}
                    {usuario.activo ? (
                      <span className="font-medium text-emerald-800">Activo</span>
                    ) : (
                      <span
                        role="status"
                        aria-label="Cuenta desactivada"
                        className="inline-flex items-center gap-1.5 border border-wine bg-wine/10 px-2 py-1 font-bold uppercase tracking-[0.12em] text-wine"
                      >
                        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-wine" />
                        Inactivo
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={usuario.rol === 'ADMIN' ? 'bg-wine/10 px-2 py-1 text-xs text-wine' : 'bg-ink/5 px-2 py-1 text-xs text-ink/65'}>
                      {usuario.rol}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => cambiarActivo(usuario)}
                        className={
                          usuario.activo
                            ? 'border border-ink/15 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-ink/65 hover:border-wine hover:text-wine'
                            : 'border-2 border-wine bg-wine px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white hover:bg-wine-dark'
                        }
                      >
                        {usuario.activo ? 'Desactivar' : 'Activar'}
                      </button>
                      <Boton type="button" variante="oscuro" tamano="sm" onClick={() => eliminar(usuario)}>Eliminar</Boton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
