import { useCallback, useEffect, useMemo, useState } from 'react'
import { ESTADOS_PEDIDO, actualizarEstadoPedidoAdmin, fetchAdminPedidos } from '../../api/admin'
import { mensajeDeError } from '../../api/client'
import { Aviso } from '../../components/admin/Campos'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { Icono } from '../../components/ui/Icono'
import { formatearFecha, formatearPrecio } from '../../utils/format'

const TONOS_ESTADO = {
  PENDIENTE: 'border-amber-600/30 bg-amber-500/10 text-amber-800',
  PAGADO: 'border-sky-600/30 bg-sky-500/10 text-sky-800',
  PREPARANDO: 'border-indigo-600/30 bg-indigo-500/10 text-indigo-800',
  ENVIADO: 'border-violet-600/30 bg-violet-500/10 text-violet-800',
  ENTREGADO: 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800',
  CANCELADO: 'border-ink/20 bg-ink/5 text-ink/55',
}

const NOMBRES_PAGO = {
  tarjeta: 'Tarjeta de crédito o débito',
  mercadopago: 'Mercado Pago',
  transferencia: 'Transferencia bancaria',
}

const nombreEstado = (estado) => estado.charAt(0) + estado.slice(1).toLowerCase()

export default function AdminPedidos() {
  const [pedidos, setPedidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [intento, setIntento] = useState(0)

  const [filtroEstado, setFiltroEstado] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')
  const [actualizandoId, setActualizandoId] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [errorAccion, setErrorAccion] = useState(null)

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true)
    setError(null)
    try {
      const lista = await fetchAdminPedidos()
      setPedidos(Array.isArray(lista) ? lista : [])
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar los pedidos.'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, intento])

  useEffect(() => {
    if (!aviso) return undefined
    const timer = setTimeout(() => setAviso(null), 5000)
    return () => clearTimeout(timer)
  }, [aviso])

  const conteos = useMemo(() => {
    const totales = { TODOS: pedidos.length }
    ESTADOS_PEDIDO.forEach((estado) => {
      totales[estado] = 0
    })
    pedidos.forEach((pedido) => {
      if (totales[pedido.estado] !== undefined) totales[pedido.estado] += 1
    })
    return totales
  }, [pedidos])

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return pedidos.filter((pedido) => {
      if (filtroEstado !== 'TODOS' && pedido.estado !== filtroEstado) return false
      if (!texto) return true
      return [pedido.numero, pedido.nombre, pedido.email, pedido.telefono].some((campo) =>
        String(campo || '').toLowerCase().includes(texto),
      )
    })
  }, [pedidos, filtroEstado, busqueda])

  const cambiarEstado = async (pedido, nuevoEstado) => {
    if (nuevoEstado === pedido.estado) return
    setActualizandoId(pedido.id)
    setErrorAccion(null)
    try {
      const actualizado = await actualizarEstadoPedidoAdmin(pedido.id, nuevoEstado)
      setPedidos((lista) =>
        lista.map((item) => (item.id === pedido.id ? { ...item, ...(actualizado || {}), estado: nuevoEstado } : item)),
      )
      setAviso(`Pedido ${pedido.numero} actualizado a “${nombreEstado(nuevoEstado)}”.`)
    } catch (err) {
      setErrorAccion(mensajeDeError(err, 'No pudimos actualizar el estado del pedido.'))
    } finally {
      setActualizandoId(null)
    }
  }

  const filtros = [{ valor: 'TODOS', nombre: 'Todos' }, ...ESTADOS_PEDIDO.map((estado) => ({ valor: estado, nombre: nombreEstado(estado) }))]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta text-wine">Ventas</p>
          <h1 className="titulo-seccion mt-2 text-[36px] sm:text-[42px]">Pedidos</h1>
          <p className="mt-2 text-sm font-light text-ink/60">Seguí el estado de cada compra y actualizalo cuando avance.</p>
        </div>
        <Boton variante="contorno" tamano="sm" onClick={() => cargar(true)}>
          Actualizar
        </Boton>
      </header>

      {aviso && <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>}
      {errorAccion && (
        <Aviso tipo="error" onCerrar={() => setErrorAccion(null)}>
          {errorAccion}
        </Aviso>
      )}

      <div className="flex flex-col gap-4 border border-ink/10 bg-white/50 p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos por estado">
          {filtros.map((filtro) => {
            const activo = filtroEstado === filtro.valor
            return (
              <button
                key={filtro.valor}
                type="button"
                onClick={() => setFiltroEstado(filtro.valor)}
                aria-pressed={activo}
                className={`inline-flex items-center gap-2 border px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                  activo
                    ? 'border-ink bg-ink text-cream'
                    : 'border-ink/15 bg-white/60 text-ink/60 hover:border-wine hover:text-wine'
                }`}
              >
                {filtro.nombre}
                <span className={`text-[10px] ${activo ? 'text-cream/65' : 'text-ink/40'}`}>{conteos[filtro.valor] ?? 0}</span>
              </button>
            )
          })}
        </div>

        <div className="relative w-full xl:w-72">
          <Icono nombre="buscar" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por número, clienta o email…"
            aria-label="Buscar pedidos"
            className="campo py-2.5 pl-10"
          />
        </div>
      </div>

      {cargando ? (
        <Cargando texto="Cargando pedidos…" className="py-20" />
      ) : error && pedidos.length === 0 ? (
        <div className="border border-wine/25 bg-wine/5 px-5 py-8 text-center">
          <p className="font-display text-2xl font-medium text-ink">No pudimos cargar los pedidos</p>
          <p className="mt-2 text-sm font-light text-ink/60">{error}</p>
          <Boton variante="contorno" tamano="sm" className="mt-5" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="border border-dashed border-ink/20 bg-white/40 px-6 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blush/60 text-wine">
            <Icono nombre="bolsa" className="h-6 w-6" />
          </span>
          <p className="mt-4 font-display text-3xl font-medium text-ink">
            {pedidos.length === 0 ? 'Todavía no hay pedidos' : 'No hay pedidos con ese filtro'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm font-light leading-relaxed text-ink/60">
            {pedidos.length === 0
              ? 'Cuando una clienta compre desde la tienda, el pedido va a aparecer acá para que puedas seguirlo.'
              : 'Probá con otro estado o limpiá la búsqueda.'}
          </p>
          {pedidos.length > 0 && (
            <Boton
              variante="contorno"
              tamano="sm"
              className="mt-5"
              onClick={() => {
                setFiltroEstado('TODOS')
                setBusqueda('')
              }}
            >
              Ver todos los pedidos
            </Boton>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs font-light uppercase tracking-[0.14em] text-ink/50">
            {filtrados.length} {filtrados.length === 1 ? 'pedido' : 'pedidos'} de {pedidos.length}
          </p>

          <div className="space-y-4">
            {filtrados.map((pedido) => {
              const items = Array.isArray(pedido.items) ? pedido.items : []
              const cantidadTotal = items.reduce((total, item) => total + (Number(item.cantidad) || 0), 0)
              const actualizando = actualizandoId === pedido.id

              return (
                <article key={pedido.id} className="border border-ink/10 bg-white/60">
                  <div className="flex flex-wrap items-center justify-between gap-5 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-[28px] font-medium leading-none text-ink">{pedido.numero}</h2>
                        {pedido.creado_en && <span className="text-[11px] font-light text-ink/45">{formatearFecha(pedido.creado_en)}</span>}
                      </div>
                      <p className="mt-2 truncate text-sm font-light text-ink/75">
                        {pedido.nombre}
                        {pedido.email && <span className="text-ink/45"> · {pedido.email}</span>}
                      </p>
                      <p className="mt-1 text-xs font-light text-ink/45">
                        {cantidadTotal} {cantidadTotal === 1 ? 'unidad' : 'unidades'} ·{' '}
                        {NOMBRES_PAGO[pedido.medio_pago] || pedido.medio_pago || 'Sin medio de pago'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-end gap-5">
                      <div className="text-right">
                        <p className="etiqueta text-[10px] text-ink/45">Total</p>
                        <p className="mt-1.5 font-display text-[28px] font-medium leading-none text-ink">{formatearPrecio(pedido.total)}</p>
                      </div>
                      <div>
                        <label htmlFor={`estado-pedido-${pedido.id}`} className="etiqueta block text-[10px] text-ink/45">
                          Estado
                        </label>
                        <select
                          id={`estado-pedido-${pedido.id}`}
                          value={pedido.estado}
                          onChange={(evento) => cambiarEstado(pedido, evento.target.value)}
                          disabled={actualizando}
                          className={`mt-1.5 cursor-pointer border px-3 py-2 text-[11px] font-medium uppercase tracking-[0.14em] outline-none transition-opacity disabled:cursor-wait disabled:opacity-60 ${
                            TONOS_ESTADO[pedido.estado] || TONOS_ESTADO.PENDIENTE
                          }`}
                        >
                          {ESTADOS_PEDIDO.map((estado) => (
                            <option key={estado} value={estado} className="bg-cream text-ink">
                              {nombreEstado(estado)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <details className="group border-t border-ink/10">
                    <summary className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink/55 transition-colors hover:text-wine">
                      Ver productos, envío y notas
                      <Icono nombre="flecha-abajo" className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                    </summary>

                    <div className="grid gap-7 border-t border-ink/8 px-5 py-5 lg:grid-cols-[1.1fr_1fr]">
                      <div>
                        <h3 className="etiqueta text-[10px] text-ink/45">Productos</h3>
                        <ul className="mt-3 divide-y divide-ink/8 border-y border-ink/8">
                          {items.map((item) => (
                            <li key={item.id} className="flex items-start justify-between gap-4 py-2.5 text-sm font-light">
                              <span className="text-ink/75">
                                <strong className="font-normal text-ink">{item.cantidad} ×</strong> {item.nombre_producto}
                                <span className="mt-0.5 block text-xs text-ink/45">
                                  Talle {item.talle} · {item.color} · {formatearPrecio(item.precio_unitario)} c/u
                                </span>
                              </span>
                              <span className="shrink-0 font-normal text-ink">{formatearPrecio(item.subtotal)}</span>
                            </li>
                          ))}
                          {items.length === 0 && <li className="py-3 text-xs font-light text-ink/45">Sin detalle de productos.</li>}
                        </ul>

                        <dl className="mt-4 space-y-1.5 text-sm font-light">
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink/55">Subtotal</dt>
                            <dd className="text-ink">{formatearPrecio(pedido.subtotal)}</dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink/55">Envío</dt>
                            <dd className="text-ink">{Number(pedido.envio) === 0 ? 'Gratis' : formatearPrecio(pedido.envio)}</dd>
                          </div>
                          <div className="flex justify-between gap-4 border-t border-ink/10 pt-2 text-base font-normal text-ink">
                            <dt>Total</dt>
                            <dd>{formatearPrecio(pedido.total)}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        <div>
                          <h3 className="etiqueta text-[10px] text-ink/45">Envío</h3>
                          <p className="mt-2.5 text-sm font-light leading-relaxed text-ink/75">
                            {pedido.nombre}
                            <br />
                            {pedido.direccion}
                            <br />
                            {pedido.ciudad}, {pedido.provincia} ({pedido.codigo_postal})
                            {pedido.telefono && (
                              <>
                                <br />
                                Tel.: {pedido.telefono}
                              </>
                            )}
                          </p>
                        </div>
                        <div>
                          <h3 className="etiqueta text-[10px] text-ink/45">Pago y notas</h3>
                          <p className="mt-2.5 text-sm font-light leading-relaxed text-ink/75">
                            {NOMBRES_PAGO[pedido.medio_pago] || pedido.medio_pago || 'Sin especificar'}
                          </p>
                          {pedido.notas ? (
                            <p className="mt-2.5 border-l-2 border-blush pl-3 text-sm font-light italic leading-relaxed text-ink/60">
                              “{pedido.notas}”
                            </p>
                          ) : (
                            <p className="mt-2.5 text-xs font-light text-ink/40">Sin notas de la clienta.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </details>
                </article>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
