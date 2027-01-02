/**
 * Capa de catálogo.
 *
 * VITE_DEMO=true  -> usa los datos de src/data/catalogo.json (funciona sin backend).
 * VITE_DEMO=false -> consume la API Flask (/api/productos, /api/categorias, /api/banners).
 *
 * Las dos fuentes devuelven exactamente la misma forma de datos.
 */
import client from './client'
import datosDemo from '../data/catalogo.json'
import { rutaImagenPublica } from '../utils/imagenes'

export const MODO_DEMO = import.meta.env.VITE_DEMO !== 'false'

const esperar = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))
const urlPublica = rutaImagenPublica

// ---------- Construcción de datos demo con la misma forma que la API ----------

function construirCategoriasDemo() {
  return [...datosDemo.categorias]
    .sort((a, b) => a.orden - b.orden)
    .map((c) => ({
      id: c.id,
      nombre: c.nombre,
      slug: c.slug,
      descripcion: c.descripcion,
      imagen: urlPublica(c.imagen),
      orden: c.orden,
      subcategorias: (c.subcategorias || []).filter((subcategoria) => subcategoria.activo !== false),
    }))
}

let productosDemoRaw = null

/**
 * Productos "crudos" del modo demo (misma forma que catalogo.json).
 * El panel admin en modo demo modifica este mismo arreglo, así los cambios
 * se ven en la tienda durante la sesión del navegador.
 */
export function obtenerProductosDemoRaw() {
  if (!productosDemoRaw) {
    productosDemoRaw = datosDemo.productos.map((p) => ({
      ...p,
      activo: p.activo !== false,
      categoria_id: datosDemo.categorias.find((c) => c.slug === p.categoria_slug)?.id ?? null,
      imagenes: p.imagenes.map((img, i) => ({ ...img, id: img.id || `${p.id}-img-${i + 1}` })),
      variantes: p.variantes.map((v) => ({ ...v })),
    }))
  }
  return productosDemoRaw
}

function construirProductosDemo(categorias) {
  return obtenerProductosDemoRaw().map((p) => {
    const categoria = categorias.find((c) => c.slug === p.categoria_slug || c.id === p.categoria_id)
    const imagenes = [...p.imagenes]
      .sort((a, b) => a.orden - b.orden)
      .map((img, i) => ({
        id: img.id || `${p.id}-img-${i + 1}`,
        url: img.url || urlPublica(img.archivo),
        alt: img.alt || '',
        orden: img.orden,
        es_principal: Boolean(img.principal),
      }))
    const principal = imagenes.find((img) => img.es_principal) || imagenes[0] || null
    const hover = imagenes.find((img) => img !== principal) || null

    const colores = []
    const talles = []
    for (const v of p.variantes) {
      if (!colores.some((c) => c.nombre === v.color)) colores.push({ nombre: v.color, hex: v.color_hex })
      if (!talles.includes(v.talle)) talles.push(v.talle)
    }

    return {
      id: p.id,
      nombre: p.nombre,
      slug: p.slug,
      sku: p.sku,
      categoria: categoria ? { id: categoria.id, nombre: categoria.nombre, slug: categoria.slug } : null,
      categoria_id: categoria?.id ?? p.categoria_id ?? null,
      subcategoria: p.subcategoria_id
        ? (categoria?.subcategorias || []).find((subcategoria) => subcategoria.id === p.subcategoria_id) || null
        : null,
      subcategoria_id: p.subcategoria_id ?? null,
      precio: p.precio,
      precio_anterior: p.precio_anterior ?? null,
      en_oferta: Boolean(p.precio_anterior && p.precio_anterior > p.precio),
      descripcion_corta: p.descripcion_corta || '',
      descripcion: p.descripcion || '',
      destacado: Boolean(p.destacado),
      nuevo: Boolean(p.nuevo),
      activo: p.activo !== false,
      imagen_principal: principal?.url || null,
      imagen_hover: hover?.url || null,
      imagenes,
      colores,
      talles,
      variantes: p.variantes.map((v, i) => ({
        id: v.id || `${p.id}-v${i + 1}`,
        talle: v.talle,
        color: v.color,
        color_hex: v.color_hex,
        stock: Number(v.stock) || 0,
      })),
    }
  })
}

/** Devuelve el catálogo demo ya armado con la misma forma que la API. */
export function construirCatalogoDemo() {
  const categorias = construirCategoriasDemo()
  return { categorias, productos: construirProductosDemo(categorias) }
}

function construirBannersDemo(ubicacion) {
  return [...datosDemo.banners]
    .filter((b) => !ubicacion || b.ubicacion === ubicacion)
    .sort((a, b) => a.orden - b.orden)
    .map((b) => ({
      id: b.id,
      titulo: b.titulo,
      subtitulo: b.subtitulo,
      imagen_desktop: urlPublica(b.imagen_desktop),
      imagen_mobile: urlPublica(b.imagen_mobile || b.imagen_desktop),
      enlace: b.enlace,
      texto_boton: b.texto_boton,
      ubicacion: b.ubicacion,
      orden: b.orden,
    }))
}

// ---------- API pública ----------

let cacheCategorias = null

export async function fetchCategorias() {
  if (cacheCategorias) return cacheCategorias
  if (MODO_DEMO) {
    await esperar(60)
    cacheCategorias = construirCategoriasDemo()
    return cacheCategorias
  }
  const { data } = await client.get('/api/categorias')
  cacheCategorias = data.categorias
  return cacheCategorias
}

export function limpiarCacheCatalogo() {
  cacheCategorias = null
}

export async function fetchBanners(ubicacion) {
  if (MODO_DEMO) {
    await esperar(60)
    return construirBannersDemo(ubicacion)
  }
  const { data } = await client.get('/api/banners', { params: ubicacion ? { ubicacion } : {} })
  return data.banners
}

/**
 * Lista de productos con filtros básicos.
 * filtros: { categoria, promos, nuevo, destacado, q }
 */
export async function fetchProductos(filtros = {}) {
  if (MODO_DEMO) {
    await esperar()
    const categorias = await fetchCategorias()
    let productos = construirProductosDemo(categorias).filter((p) => p.activo)
    const { categoria, subcategoria, promos, nuevo, destacado, q } = filtros

    if (categoria && categoria !== 'todo') {
      productos = productos.filter((p) => p.categoria?.slug === categoria)
    }
    if (subcategoria && subcategoria !== 'todo') {
      productos = productos.filter((p) => p.subcategoria?.slug === subcategoria)
    }
    if (promos) productos = productos.filter((p) => p.en_oferta)
    if (nuevo) productos = productos.filter((p) => p.nuevo)
    if (destacado) productos = productos.filter((p) => p.destacado)
    if (q && q.trim()) {
      const texto = q.trim().toLowerCase()
      productos = productos.filter((p) =>
        [p.nombre, p.descripcion_corta, p.categoria?.nombre, p.sku].some((campo) =>
          String(campo || '').toLowerCase().includes(texto),
        ),
      )
    }
    return productos
  }

  const params = {}
  if (filtros.categoria && filtros.categoria !== 'todo') params.categoria = filtros.categoria
  if (filtros.subcategoria && filtros.subcategoria !== 'todo') params.subcategoria = filtros.subcategoria
  if (filtros.promos) params.promos = 'true'
  if (filtros.nuevo) params.nuevo = 'true'
  if (filtros.destacado) params.destacado = 'true'
  if (filtros.q) params.q = filtros.q

  const { data } = await client.get('/api/productos', { params })
  return data.productos
}

export async function fetchProducto(slug) {
  if (MODO_DEMO) {
    await esperar()
    const categorias = await fetchCategorias()
    const producto = construirProductosDemo(categorias).find((p) => p.slug === slug && p.activo)
    if (!producto) throw new Error('No encontramos ese producto.')
    return producto
  }
  const { data } = await client.get(`/api/productos/${slug}`)
  return data.producto
}
