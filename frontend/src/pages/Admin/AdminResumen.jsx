import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchResumenAdmin } from '../../api/admin'
import { mensajeDeError } from '../../api/client'
import { Boton } from '../../components/ui/Boton'
import { Cargando } from '../../components/ui/Cargando'
import { EstadoVacio } from '../../components/ui/EstadoVacio'
import { Icono } from '../../components/ui/Icono'

function Tarjeta({ titulo, valor, detalle, icono, destino }) {
  const contenido = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="etiqueta text-[10px] text-ink/50">{titulo}</p>
        <Icono nombre={icono} className="h-4 w-4 text-wine/70" />
      </div>
      <p className="mt-4 font-display text-[52px] font-medium leading-none text-ink">{valor}</p>
      <p className="mt-3 text-xs font-light leading-relaxed text-ink/55">{detalle}</p>
    </>
  )

  if (destino) {
    return (
      <Link
        to={destino}
        className="group block border border-ink/10 bg-white/60 p-6 transition-colors hover:border-wine/40 hover:bg-white"
      >
        {contenido}
        <span className="mt-4 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-wine opacity-0 transition-opacity group-hover:opacity-100">
          Ver sección <Icono nombre="flecha-derecha" className="h-3 w-3" />
        </span>
      </Link>
    )
  }

  return <div className="border border-ink/10 bg-white/60 p-6">{contenido}</div>
}

const CONSEJOS_FOTOS = [
  'Foto principal vertical 4:5 (1200 × 1500 px), fondo claro y luz natural.',
  'Sumá 2 o 3 fotos por producto: principal, espalda y detalle de encaje.',
  'Usá WebP o AVIF (el backend convierte a WebP automáticamente).',
  'Escribí un texto alternativo descriptivo para SEO y accesibilidad.',
]

export default function AdminResumen() {
  const [resumen, setResumen] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const datos = await fetchResumenAdmin()
      setResumen(datos)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar el resumen.'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  if (cargando) {
    return <Cargando texto="Cargando resumen…" className="py-24" />
  }

  if (error || !resumen) {
    return (
      <div>
        <EstadoVacio
          titulo="No pudimos cargar el resumen"
          texto={error || 'Intentá nuevamente en unos segundos.'}
          icono={<Icono nombre="info" className="h-7 w-7" />}
        />
        <div className="-mt-10 text-center">
          <Boton variante="contorno" onClick={cargar}>
            Reintentar
          </Boton>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="etiqueta text-wine">Resumen</p>
          <h1 className="titulo-seccion mt-2 text-[36px] sm:text-[42px]">Todo lo que pasa en la tienda</h1>
          <p className="mt-2 text-sm font-light text-ink/60">Una vista rápida del catálogo, el stock y los pedidos.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton variante="contorno" tamano="sm" onClick={cargar}>
            Actualizar
          </Boton>
          <Boton a="/admin/productos?nuevo=1" variante="oscuro" tamano="sm">
            <Icono nombre="mas" className="h-4 w-4" />
            Nuevo producto
          </Boton>
        </div>
      </header>

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Tarjeta
          titulo="Productos activos"
          valor={resumen.productos_activos}
          detalle={`De ${resumen.productos_totales} productos cargados en el catálogo.`}
          icono="etiqueta"
          destino="/admin/productos"
        />
        <Tarjeta
          titulo="Pedidos pendientes"
          valor={resumen.pedidos_pendientes}
          detalle={`De ${resumen.pedidos_totales} pedidos recibidos en total.`}
          icono="bolsa"
          destino="/admin/pedidos"
        />
        <Tarjeta
          titulo="Productos sin stock"
          valor={resumen.productos_sin_stock ?? resumen.variantes_sin_stock}
          detalle="Productos con al menos una variante o combinación agotada."
          icono="caja"
          destino="/admin/productos?sin_stock=1"
        />
        <Tarjeta
          titulo="Categorías"
          valor={resumen.categorias}
          detalle="Categorías visibles en la tienda y en el menú."
          icono="panel"
          destino="/admin/categorias"
        />
        <Tarjeta
          titulo="Usuarios registrados"
          valor={resumen.usuarios}
          detalle="Usuarios y administradores con cuenta en la tienda."
          icono="usuario"
          destino="/admin/usuarios"
        />

      </section>
    </div>
  )
}
