import { useEffect, useState } from 'react'
import {
  actualizarCategoriaAdmin,
  crearCategoriaAdmin,
  actualizarSubcategoriaAdmin,
  crearSubcategoriaAdmin,
  eliminarCategoriaAdmin,
  eliminarSubcategoriaAdmin,
  fetchAdminCategorias,
} from '../../api/admin'
import { limpiarCacheCatalogo } from '../../api/catalogo'
import { mensajeDeError } from '../../api/client'
import { Aviso, Campo, Casilla, Insignia } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'
import {
  cargarBorrador,
  guardarBorrador,
  limpiarBorrador,
  marcarCambioPendiente,
  borrarCambioPendiente,
  confirmarCambiosPendientes,
} from '../../utils/adminDrafts'

const VACIO = { nombre: '', slug: '', descripcion: '', imagen: '', orden: 0, activo: true }
const SUBCATEGORIA_VACIA = { nombre: '', slug: '', descripcion: '', orden: 0, activo: true }

export default function AdminCategorias() {
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [formulario, setFormulario] = useState(VACIO)
  const [subcategoriaEditando, setSubcategoriaEditando] = useState(null)
  const [subcategoriaFormulario, setSubcategoriaFormulario] = useState(SUBCATEGORIA_VACIA)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [baseFormulario, setBaseFormulario] = useState(null)
  const [baseSubcategoria, setBaseSubcategoria] = useState(null)

  const cargar = async () => {
    setCargando(true)
    setError(null)
    try {
      const lista = await fetchAdminCategorias()
      setCategorias(lista)
      const borrador = cargarBorrador('categoria')
      if (borrador) {
        const categoria = lista.find((item) => item.id === borrador.id) || null
        setEditando(categoria)
        setFormulario(borrador.formulario)
        setSubcategoriaFormulario(borrador.subcategoria || SUBCATEGORIA_VACIA)
        setSubcategoriaEditando(borrador.subcategoriaEditando || null)
        setBaseFormulario(borrador.baseFormulario)
      }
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
    setSubcategoriaEditando(null)
    setSubcategoriaFormulario(SUBCATEGORIA_VACIA)
    setError(null)
    setBaseFormulario(null)
    limpiarBorrador('categoria')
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
    setSubcategoriaEditando(null)
    setSubcategoriaFormulario(SUBCATEGORIA_VACIA)
    setError(null)
    setBaseFormulario({
      nombre: categoria.nombre,
      slug: categoria.slug,
      descripcion: categoria.descripcion || '',
      imagen: categoria.imagen || '',
      orden: categoria.orden,
      activo: categoria.activo,
    })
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
      limpiarBorrador('categoria')
      nuevo()
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos guardar la categoría.'))
    } finally {
      setGuardando(false)
    }
  }

  const cambiarSubcategoria = (evento) => {
    const { name, value, type, checked } = evento.target
    setSubcategoriaFormulario((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : name === 'orden' ? Number(value) : value,
    }))
  }

  const editarSubcategoria = (subcategoria) => {
    setSubcategoriaEditando(subcategoria)
    const siguiente = {
      nombre: subcategoria.nombre,
      slug: subcategoria.slug,
      descripcion: subcategoria.descripcion || '',
      orden: subcategoria.orden,
      activo: subcategoria.activo,
    }
    setSubcategoriaFormulario(siguiente)
    setBaseSubcategoria(siguiente)
  }

  const guardarSubcategoria = async (evento) => {
    evento?.preventDefault()
    if (!editando) return
    if (!subcategoriaEditando && !subcategoriaFormulario.nombre.trim()) {
      setError('Escribí el nombre solo si querés agregar una subcategoría.')
      document.getElementById('subcategoria-nombre')?.focus()
      return
    }
    setGuardando(true)
    setError(null)
    try {
      if (subcategoriaEditando) {
        await actualizarSubcategoriaAdmin(subcategoriaEditando.id, subcategoriaFormulario)
        setAviso('Subcategoría actualizada.')
      } else {
        await crearSubcategoriaAdmin(editando.id, subcategoriaFormulario)
        setAviso('Subcategoría creada.')
      }
      setSubcategoriaEditando(null)
      setSubcategoriaFormulario(SUBCATEGORIA_VACIA)
      await cargar()
      const actualizadas = await fetchAdminCategorias()
      setEditando(actualizadas.find((categoria) => categoria.id === editando.id) || null)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos guardar la subcategoría.'))
    } finally {
      setGuardando(false)
    }
  }

  const eliminarSubcategoria = async (subcategoria) => {
    if (!window.confirm(`¿Eliminar “${subcategoria.nombre}”? Los productos quedarán sin esta subcategoría.`)) return
    try {
      await eliminarSubcategoriaAdmin(subcategoria.id)
      setAviso('Subcategoría eliminada.')
      if (subcategoriaEditando?.id === subcategoria.id) {
        setSubcategoriaEditando(null)
        setSubcategoriaFormulario(SUBCATEGORIA_VACIA)
      }
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos eliminar la subcategoría.'))
    }
  }

  const categoriaCambiada = Boolean(
    editando && baseFormulario && JSON.stringify(formulario) !== JSON.stringify(baseFormulario),
  )
  const subcategoriaCambiada = subcategoriaEditando
    ? Boolean(baseSubcategoria && JSON.stringify(subcategoriaFormulario) !== JSON.stringify(baseSubcategoria))
    : Boolean(subcategoriaFormulario.nombre.trim())

  useEffect(() => {
    if (!editando && !categoriaCambiada && !subcategoriaCambiada) return
    if (!categoriaCambiada && !subcategoriaCambiada) {
      borrarCambioPendiente('categoria')
      return
    }
    guardarBorrador('categoria', 'actual', {
      id: editando?.id || null,
      formulario,
      baseFormulario,
      subcategoria: subcategoriaFormulario,
      subcategoriaEditando: subcategoriaEditando
        ? { id: subcategoriaEditando.id }
        : null,
    })
    marcarCambioPendiente(
      'categoria',
      `Categoría: ${formulario.nombre || 'sin nombre'} — cambios sin guardar`,
      '/admin/categorias',
    )
  }, [editando, formulario, subcategoriaFormulario, subcategoriaEditando, categoriaCambiada, subcategoriaCambiada, baseFormulario])

  const descartarCambiosCategoria = () => {
    if (!window.confirm('¿Descartar los cambios sin guardar de esta categoría?')) return
    if (baseFormulario) setFormulario(baseFormulario)
    setSubcategoriaEditando(null)
    setSubcategoriaFormulario(SUBCATEGORIA_VACIA)
    setBaseSubcategoria(null)
    limpiarBorrador('categoria')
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
            {editando && (
              <div className="border-t border-ink/10 pt-5">
                <p className="etiqueta text-wine">Subcategorías</p>
                <div className="mt-3 space-y-2">
                  {(editando.subcategorias || []).map((subcategoria) => (
                    <div key={subcategoria.id} className="flex items-center justify-between gap-2 border border-ink/10 bg-white/70 px-3 py-2">
                      <button type="button" onClick={() => editarSubcategoria(subcategoria)} className="min-w-0 text-left">
                        <span className="block truncate text-sm text-ink">{subcategoria.nombre}</span>
                        <span className="block text-[10px] text-ink/45">/{subcategoria.slug} · {subcategoria.productos} productos</span>
                      </button>
                      <button type="button" onClick={() => eliminarSubcategoria(subcategoria)} title={`Eliminar ${subcategoria.nombre}`} className="flex h-8 w-8 shrink-0 items-center justify-center border border-ink/15 text-ink/50 hover:border-wine hover:text-wine">
                        <Icono nombre="basura" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {(!editando.subcategorias || editando.subcategorias.length === 0) && (
                    <p className="text-xs font-light text-ink/45">Todavía no tiene subcategorías.</p>
                  )}
                </div>
                <div className="mt-4 space-y-3 border-t border-ink/10 pt-4">
                  <Campo etiqueta={subcategoriaEditando ? 'Editar subcategoría' : 'Nueva subcategoría (opcional)'} nombre="subcategoria-nombre">
                    <input id="subcategoria-nombre" name="nombre" value={subcategoriaFormulario.nombre} onChange={cambiarSubcategoria} maxLength={80} placeholder="Dejalo vacío si no querés agregar una subcategoría" className="campo mt-2" />
                  </Campo>
                  <Campo etiqueta="Dirección / slug" nombre="subcategoria-slug">
                    <input id="subcategoria-slug" name="slug" value={subcategoriaFormulario.slug} onChange={cambiarSubcategoria} maxLength={90} className="campo mt-2" />
                  </Campo>
                  <Campo etiqueta="Descripción" nombre="subcategoria-descripcion">
                    <textarea id="subcategoria-descripcion" name="descripcion" value={subcategoriaFormulario.descripcion} onChange={cambiarSubcategoria} maxLength={500} rows={2} className="campo mt-2 resize-y" />
                  </Campo>
                  <Campo etiqueta="Orden" nombre="subcategoria-orden">
                    <input id="subcategoria-orden" name="orden" type="number" min="0" value={subcategoriaFormulario.orden} onChange={cambiarSubcategoria} className="campo mt-2" />
                  </Campo>
                  <Casilla nombre="activo" etiqueta="Activa" checked={subcategoriaFormulario.activo} onChange={cambiarSubcategoria} />
                  <div className="flex gap-2">
                    <Boton
                      type="button"
                      variante="contorno"
                      disabled={guardando || (!subcategoriaEditando && !subcategoriaFormulario.nombre.trim())}
                      onClick={guardarSubcategoria}
                      className="flex-1"
                    >
                      {guardando ? 'Guardando…' : subcategoriaEditando ? 'Guardar subcategoría' : 'Agregar subcategoría'}
                    </Boton>
                    {subcategoriaEditando && (
                      <Boton type="button" variante="fantasma" onClick={() => { setSubcategoriaEditando(null); setSubcategoriaFormulario(SUBCATEGORIA_VACIA) }}>
                        Cancelar
                      </Boton>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="mt-5 flex gap-2">
            {categoriaCambiada && (
              <Boton type="button" variante="contorno" onClick={descartarCambiosCategoria}>
                Descartar cambios
              </Boton>
            )}
            <Boton type="submit" variante="oscuro" disabled={guardando || (editando ? !categoriaCambiada : !formulario.nombre.trim())} className="flex-1">
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear categoría'}
            </Boton>
            {editando && <Boton type="button" variante="contorno" onClick={nuevo}>Cancelar</Boton>}
          </div>
        </form>
      </div>
    </div>
  )
}
