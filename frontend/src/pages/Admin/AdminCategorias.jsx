import { useEffect, useState } from 'react'
import {
  actualizarCategoriaAdmin,
  crearCategoriaAdmin,
  eliminarCategoriaAdmin,
  fetchAdminCategorias,
} from '../../api/admin'
import { limpiarCacheCatalogo } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { Aviso, Campo, Casilla, Insignia } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'

const VACIO = { nombre: '', slug: '', descripcion: '', imagen: '', orden: 0, activo: true }

export default function AdminCategorias() {
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [formulario, setFormulario] = useState(VACIO)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)

  const cargar = async () => {
    setCargando(true)
    setError(null)
    try {
      setCategorias(await fetchAdminCategorias())
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar las categorías.'))
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => { cargar() }, [])

  const cambiar = (evento) => {
    const { name, value, type, checked } = evento.target
    setFormulario((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : name === 'orden' ? Number(value) : value,
    }))
  }

  const nuevo = () => {
    setEditando(null)
    setFormulario(VACIO)
    setError(null)
  }

  const editar = (categoria) => {
    setEditando(categoria)
    setFormulario({
      nombre: categoria.nombre,
      slug: categoria.slug,
      descripcion: categoria.descripcion || '',
      imagen: categoria.imagen || '',
      orden: categoria.orden,
      activo: categoria.activo,
    })
    setError(null)
  }

  const guardar = async (evento) => {
    evento.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      if (editando) await actualizarCategoriaAdmin(editando.id, formulario)
      else await crearCategoriaAdmin(formulario)
      limpiarCacheCatalogo()
      setAviso(editando ? 'Categoría actualizada.' : 'Categoría creada.')
      nuevo()
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos guardar la categoría.'))
    } finally {
      setGuardando(false)
    }
  }

  const alternarActivo = async (categoria) => {
    if (categoria.activo) {
      const confirmado = window.confirm(
        `¿Desactivar “${categoria.nombre}”?${categoria.productos ? ` Contiene ${categoria.productos} producto(s), que quedarán sin mostrarse en esta categoría.` : ''}`,
      )
      if (!confirmado) return
    }
    try {
      await actualizarCategoriaAdmin(categoria.id, { activo: !categoria.activo })
      limpiarCacheCatalogo()
      setAviso(`“${categoria.nombre}” quedó ${categoria.activo ? 'inactiva' : 'activa'}.`)
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cambiar el estado.'))
    }
  }

  const eliminar = async (categoria) => {
    if (!window.confirm(`¿Eliminar definitivamente “${categoria.nombre}”? Esta acción no se puede deshacer.`)) return
    try {
      await eliminarCategoriaAdmin(categoria.id)
      limpiarCacheCatalogo()
      setAviso(`“${categoria.nombre}” fue eliminada.`)
      if (editando?.id === categoria.id) nuevo()
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos eliminar la categoría.'))
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="etiqueta text-wine">Catálogo</p>
        <h1 className="titulo-seccion mt-2 text-[36px] sm:text-[42px]">Categorías</h1>
        <p className="mt-2 text-sm font-light text-ink/60">Creá, cambiá, desactivá o eliminá categorías.</p>
      </header>

      {aviso && <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>}
      {error && <Aviso tipo="error" onCerrar={() => setError(null)}>{error}</Aviso>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="overflow-x-auto border border-ink/10 bg-white/60">
          {cargando ? <Cargando texto="Cargando categorías…" className="py-20" /> : (
            <table className="w-full min-w-[700px] text-left">
              <thead>
                <tr className="bg-shell/70 text-[10px] font-medium uppercase tracking-[0.16em] text-ink/50">
                  <th className="px-4 py-3.5">Orden</th>
                  <th className="px-4 py-3.5">Categoría</th>
                  <th className="px-4 py-3.5">Productos</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {categorias.map((categoria) => (
                  <tr key={categoria.id} className="border-t border-ink/8">
                    <td className="px-4 py-3.5 text-sm text-ink/60">{categoria.orden}</td>
                    <td className="px-4 py-3.5">
                      <button type="button" onClick={() => editar(categoria)} className="text-left">
                        <span className="block font-display text-lg font-medium text-ink">{categoria.nombre}</span>
                        <span className="mt-0.5 block text-[11px] text-ink/45">/{categoria.slug}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-ink/70">{categoria.productos}</td>
                    <td className="px-4 py-3.5">
                      {categoria.activo ? <Insignia tono="verde">Activa</Insignia> : <Insignia tono="apagado">Inactiva</Insignia>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => editar(categoria)} title="Editar" className="flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/60 hover:border-wine hover:text-wine">
                          <Icono nombre="editar" className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => alternarActivo(categoria)} className="h-9 border border-ink/15 px-3 text-[10px] font-medium uppercase tracking-[0.12em] text-ink/60 hover:border-wine hover:text-wine">
                          {categoria.activo ? 'Desactivar' : 'Activar'}
                        </button>
                        <button type="button" onClick={() => eliminar(categoria)} title="Eliminar" className="flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/60 hover:border-wine hover:text-wine">
                          <Icono nombre="basura" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {categorias.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-14 text-center text-sm text-ink/55">Todavía no hay categorías.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </section>

        <form onSubmit={guardar} className="h-fit border border-ink/10 bg-shell p-5">
          <p className="etiqueta text-wine">{editando ? 'Editar categoría' : 'Nueva categoría'}</p>
          <div className="mt-5 space-y-4">
            <Campo etiqueta="Nombre" nombre="nombre">
              <input id="admin-nombre" name="nombre" value={formulario.nombre} onChange={cambiar} required maxLength={80} className="campo mt-2" />
            </Campo>
            <Campo etiqueta="Dirección / slug" nombre="slug" ayuda="Ej.: conjuntos. Si se deja vacío al crear, se genera desde el nombre.">
              <input id="admin-slug" name="slug" value={formulario.slug} onChange={cambiar} maxLength={90} className="campo mt-2" />
            </Campo>
            <Campo etiqueta="Descripción" nombre="descripcion">
              <textarea id="admin-descripcion" name="descripcion" value={formulario.descripcion} onChange={cambiar} maxLength={500} rows={3} className="campo mt-2 resize-y" />
            </Campo>
            <Campo etiqueta="Orden" nombre="orden" ayuda="Los números menores aparecen primero.">
              <input id="admin-orden" name="orden" type="number" min="0" value={formulario.orden} onChange={cambiar} className="campo mt-2" />
            </Campo>
            <Campo etiqueta="Imagen" nombre="imagen" ayuda="Ruta opcional de la imagen de categoría.">
              <input id="admin-imagen" name="imagen" value={formulario.imagen} onChange={cambiar} maxLength={255} className="campo mt-2" />
            </Campo>
            <Casilla nombre="activo" etiqueta="Activa" descripcion="Permite mostrar la categoría y sus productos en la tienda." checked={formulario.activo} onChange={cambiar} />
          </div>
          <div className="mt-5 flex gap-2">
            <Boton type="submit" variante="oscuro" disabled={guardando} className="flex-1">
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear categoría'}
            </Boton>
            {editando && <Boton type="button" variante="contorno" onClick={nuevo}>Cancelar</Boton>}
          </div>
        </form>
      </div>
    </div>
  )
}
