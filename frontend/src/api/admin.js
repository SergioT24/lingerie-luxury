/**
 * Capa del panel de administración.
 *
 * VITE_DEMO=true  -> trabaja sobre una copia en memoria del catálogo demo:
 *                    los cambios se ven en la tienda durante la sesión del navegador
 *                    y se pierden al recargar la página.
 * VITE_DEMO=false -> consume /api/admin/* (requiere sesión con rol ADMIN).
 */
import client from './client'
import { MODO_DEMO, construirCatalogoDemo, obtenerProductosDemoRaw } from './catalogo'

export const ESTADOS_PEDIDO = ['PENDIENTE', 'PAGADO', 'PREPARANDO', 'ENVIADO', 'ENTREGADO', 'CANCELADO']

export const TAMANO_MAXIMO_IMAGEN_MB = 8
export const TIPOS_IMAGEN_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

const esperar = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms))

export async function fetchAdminCategorias() {
  if (MODO_DEMO) throw new Error('La gestión de categorías requiere el modo persistente.')
  const { data } = await client.get('/api/admin/categorias')
  return data.categorias
}

export async function crearCategoriaAdmin(cambios) {
  if (MODO_DEMO) throw new Error('La gestión de categorías requiere el modo persistente.')
  const { data } = await client.post('/api/admin/categorias', cambios)
  return data.categoria
}

export async function actualizarCategoriaAdmin(id, cambios) {
  if (MODO_DEMO) throw new Error('La gestión de categorías requiere el modo persistente.')
  const { data } = await client.patch(`/api/admin/categorias/${id}`, cambios)
  return data.categoria
}

export async function eliminarCategoriaAdmin(id) {
  if (MODO_DEMO) throw new Error('La gestión de categorías requiere el modo persistente.')
  const { data } = await client.delete(`/api/admin/categorias/${id}`)
  return data
}

export async function crearSubcategoriaAdmin(categoriaId, cambios) {
  if (MODO_DEMO) throw new Error('La gestión de subcategorías requiere el modo persistente.')
  const { data } = await client.post(`/api/admin/categorias/${categoriaId}/subcategorias`, cambios)
  return data.subcategoria
}

export async function actualizarSubcategoriaAdmin(id, cambios) {
  if (MODO_DEMO) throw new Error('La gestión de subcategorías requiere el modo persistente.')
  const { data } = await client.patch(`/api/admin/subcategorias/${id}`, cambios)
  return data.subcategoria
}

export async function eliminarSubcategoriaAdmin(id) {
  if (MODO_DEMO) throw new Error('La gestión de subcategorías requiere el modo persistente.')
  const { data } = await client.delete(`/api/admin/subcategorias/${id}`)
  return data
}

export async function fetchAdminBanners() {
  if (MODO_DEMO) {
    await esperar()
    return construirCatalogoDemo().banners
  }
  const { data } = await client.get('/api/admin/banners')
  return data.banners
}

export async function actualizarBannerAdmin(id, cambios) {
  if (MODO_DEMO) throw new Error('La edición de banners requiere el modo persistente.')
  const formulario = new FormData()
  for (const [clave, valor] of Object.entries(cambios)) {
    if (valor instanceof File) formulario.append(clave, valor)
    else if (valor !== undefined && valor !== null) formulario.append(clave, String(valor))
  }
  const { data } = await client.put(`/api/admin/banners/${id}`, formulario)
  return data.banner
}

export async function fetchAdminUsuarios() {
  if (MODO_DEMO) {
    await esperar()
    return [
      { id: 1, nombre: 'Admin Demo', email: 'admin@lingerieluxury.com', rol: 'ADMIN', activo: true, google: false },
      { id: 2, nombre: 'Sergio Daniel', email: 'tojosergiodaniel@gmail.com', rol: 'ADMIN', activo: true, google: true },
      { id: 3, nombre: 'Usuario Demo', email: 'cliente@demo.com', rol: 'CLIENTE', activo: true, google: false },
    ]
  }
  const { data } = await client.get('/api/admin/usuarios')
  return data.usuarios
}

export async function actualizarUsuarioAdmin(id, cambios) {
  if (MODO_DEMO) throw new Error('La gestión de usuarios requiere el modo persistente.')
  const { data } = await client.patch(`/api/admin/usuarios/${id}`, cambios)
  return data
}

export async function eliminarUsuarioAdmin(id) {
  if (MODO_DEMO) throw new Error('La gestión de usuarios requiere el modo persistente.')
  const { data } = await client.delete(`/api/admin/usuarios/${id}`)
  return data
}

// ---------------------------------------------------------------------------
// Helpers de modo demo
// ---------------------------------------------------------------------------

let secuenciaDemo = 500
let pedidosDemo = null

function slugify(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function productoDemoArmado(id) {
  return construirCatalogoDemo().productos.find((p) => p.id === Number(id)) || null
}

function rawProductoDemo(id) {
  const raw = obtenerProductosDemoRaw().find((p) => p.id === Number(id))
  if (!raw) throw new Error('No encontramos ese producto.')
  return raw
}

function normalizarPayloadProducto(payload) {
  const variantes = (payload.variantes || [])
    .map((v) => ({
      talle: String(v.talle || '').trim(),
      color: String(v.color || '').trim(),
      color_hex: /^#[0-9a-f]{6}$/i.test(String(v.color_hex || '')) ? v.color_hex : '#1c1917',
      stock: Math.max(0, Number.parseInt(v.stock, 10) || 0),
    }))
    .filter((v) => v.talle && v.color)

  const precioAnterior = payload.precio_anterior
  return {
    nombre: String(payload.nombre || '').trim(),
    slug: String(payload.slug || '').trim(),
    sku: String(payload.sku || '').trim(),
    categoria_id: Number(payload.categoria_id),
    precio: Number(payload.precio),
    precio_anterior: precioAnterior === '' || precioAnterior == null ? null : Number(precioAnterior),
    descripcion_corta: String(payload.descripcion_corta || '').trim(),
    descripcion: String(payload.descripcion || '').trim(),
    destacado: Boolean(payload.destacado),
    nuevo: Boolean(payload.nuevo),
    activo: payload.activo !== false,
    subcategoria_id: payload.subcategoria_id ? Number(payload.subcategoria_id) : null,
    variantes,
  }
}

function guardarEnRawDemo(raw, datos) {
  const categoria = construirCatalogoDemo().categorias.find((c) => c.id === Number(datos.categoria_id))
  if (!categoria) throw new Error('Elegí una categoría válida.')
  if (!datos.slug) datos.slug = slugify(datos.nombre)
  if (!datos.slug) throw new Error('El nombre del producto es obligatorio.')

  const repetido = obtenerProductosDemoRaw().find((p) => p.slug === datos.slug && p.id !== raw.id)
  if (repetido) throw new Error('Ya existe otro producto con ese slug (dirección web).')

  Object.assign(raw, {
    nombre: datos.nombre,
    slug: datos.slug,
    sku: datos.sku || `LL-${String(raw.id).padStart(3, '0')}`,
    categoria_slug: categoria.slug,
    categoria_id: categoria.id,
    precio: datos.precio,
    precio_anterior: datos.precio_anterior,
    descripcion_corta: datos.descripcion_corta,
    descripcion: datos.descripcion,
    destacado: datos.destacado,
    nuevo: datos.nuevo,
    activo: datos.activo,
    subcategoria_id: datos.subcategoria_id,
    variantes: datos.variantes.map((v) => ({ ...v })),
  })
}

function itemPedidoDemo(idBase, slug, talle, color, cantidad) {
  const producto = construirCatalogoDemo().productos.find((p) => p.slug === slug)
  const precio = producto?.precio || 0
  return {
    id: idBase,
    producto_id: producto?.id || null,
    nombre_producto: producto?.nombre || slug,
    talle,
    color,
    cantidad,
    precio_unitario: precio,
    subtotal: precio * cantidad,
  }
}

function inicializarPedidosDemo() {
  if (pedidosDemo) return pedidosDemo

  const armar = (id, numero, estado, cliente, items, diasAtras) => {
    const subtotal = items.reduce((total, item) => total + item.subtotal, 0)
    const envio = subtotal >= 80000 ? 0 : 6990
    return {
      id,
      numero,
      estado,
      ...cliente,
      subtotal,
      envio,
      total: subtotal + envio,
      creado_en: new Date(Date.now() - diasAtras * 86400000).toISOString(),
      items,
    }
  }

  pedidosDemo = [
    armar(
      1,
      'LL-000001',
      'PENDIENTE',
      {
        nombre: 'Sofía Fernández',
        email: 'sofia.fernandez@email.com',
        telefono: '11 5555-1234',
        direccion: 'Av. Santa Fe 1234, piso 5 B',
        ciudad: 'Buenos Aires',
        provincia: 'Ciudad Autónoma de Buenos Aires',
        codigo_postal: '1059',
        medio_pago: 'tarjeta',
        notas: 'Entregar por la tarde después de las 15 h.',
      },
      [itemPedidoDemo(101, 'conjunto-encaje-noir', 'M', 'Negro', 1), itemPedidoDemo(102, 'bombacha-seamless-nude', 'M', 'Nude', 2)],
      0.4,
    ),
    armar(
      2,
      'LL-000002',
      'PREPARANDO',
      {
        nombre: 'Valentina Gómez',
        email: 'valen.gomez@email.com',
        telefono: '341 555-7788',
        direccion: 'Bv. Oroño 540',
        ciudad: 'Rosario',
        provincia: 'Santa Fe',
        codigo_postal: '2000',
        medio_pago: 'mercadopago',
        notas: '',
      },
      [itemPedidoDemo(103, 'pijama-saten-champagne', 'S', 'Champagne', 1)],
      1.2,
    ),
    armar(
      3,
      'LL-000003',
      'ENTREGADO',
      {
        nombre: 'Camila Ruiz',
        email: 'camila.ruiz@email.com',
        telefono: '261 555-9012',
        direccion: 'San Martín 880',
        ciudad: 'Mendoza',
        provincia: 'Mendoza',
        codigo_postal: '5500',
        medio_pago: 'transferencia',
        notas: 'Factura B.',
      },
      [itemPedidoDemo(104, 'body-encaje-etoile', 'S', 'Vino', 1), itemPedidoDemo(105, 'set-medias-velvet', 'Asnico', 'Negro', 1)],
      3.5,
    ),
  ]
  return pedidosDemo
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------

export async function fetchResumenAdmin() {
  if (MODO_DEMO) {
    await esperar()
    const { categorias, productos } = construirCatalogoDemo()
    const pedidos = inicializarPedidosDemo()
    return {
      productos_activos: productos.filter((p) => p.activo).length,
      productos_totales: productos.length,
      categorias: categorias.length,
      pedidos_pendientes: pedidos.filter((p) => p.estado === 'PENDIENTE').length,
      pedidos_totales: pedidos.length,
      usuarios: 3,
      variantes_sin_stock: productos.reduce((total, p) => total + p.variantes.filter((v) => v.stock <= 0).length, 0),
    }
  }
  const { data } = await client.get('/api/admin/resumen')
  return data.resumen
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export async function fetchAdminProductos() {
  if (MODO_DEMO) {
    await esperar()
    return construirCatalogoDemo().productos.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      slug: p.slug,
      sku: p.sku,
      categoria: p.categoria?.nombre || 'Sin categoría',
      subcategoria: p.subcategoria?.nombre || null,
      subcategoria_id: p.subcategoria_id ?? null,
      precio: p.precio,
      precio_anterior: p.precio_anterior,
      activo: p.activo,
      nuevo: p.nuevo,
      destacado: p.destacado,
      imagen_principal: p.imagen_principal,
      stock_total: p.variantes.reduce((total, v) => total + v.stock, 0),
      tiene_stock_agotado: p.variantes.some((variante) => Number(variante.stock) <= 0),
      colores_sin_stock: p.variantes
        .filter((variante) => Number(variante.stock) <= 0)
        .reduce((colores, variante) => {
          if (!colores.some((color) => color.nombre.toLowerCase() === String(variante.color).toLowerCase())) {
            colores.push({
              nombre: variante.color,
              hex: variante.color_hex || '#1c1917',
            })
          }
          return colores
        }, []),
    }))
  }
  const { data } = await client.get('/api/admin/productos')
  return data.productos
}

export async function fetchAdminProducto(id) {
  if (MODO_DEMO) {
    await esperar(120)
    const producto = productoDemoArmado(id)
    if (!producto) throw new Error('No encontramos ese producto.')
    return structuredClone(producto)
  }
  const { data } = await client.get(`/api/admin/productos/${id}`)
  return data.producto
}

export async function crearProductoAdmin(payload) {
  const datos = normalizarPayloadProducto(payload)
  if (MODO_DEMO) {
    await esperar()
    const lista = obtenerProductosDemoRaw()
    const nuevoId = lista.reduce((maximo, p) => Math.max(maximo, p.id), 0) + 1
    const raw = { id: nuevoId, imagenes: [], variantes: [], activo: true }
    guardarEnRawDemo(raw, datos)
    lista.push(raw)
    return productoDemoArmado(nuevoId)
  }
  const { data } = await client.post('/api/admin/productos', datos)
  return data.producto
}

export async function crearProductosCargaMasiva({ categoriaId, subcategoriaId, productos, archivos, onProgreso }) {
  if (!categoriaId) throw new Error('Elegí una categoría.')
  if (!productos.length || !archivos.length) throw new Error('Seleccioná al menos una imagen.')
  if (MODO_DEMO) {
    await esperar(180)
    const lista = obtenerProductosDemoRaw()
    const creados = []
    for (let indice = 0; indice < productos.length; indice += 1) {
      onProgreso?.(Math.round(((indice + 1) / productos.length) * 100))
      const fila = productos[indice]
      const nuevoId = lista.reduce((maximo, producto) => Math.max(maximo, producto.id), 0) + 1
      const categoria = construirCatalogoDemo().categorias.find((item) => item.id === Number(categoriaId))
      if (!categoria) throw new Error('Elegí una categoría válida.')
      const base = fila.nombre || slugify(String(archivos[indice].name).replace(/\.[^.]+$/, ''))
      const raw = {
        id: nuevoId,
        nombre: base,
        slug: `${slugify(base)}-${nuevoId}`,
        sku: fila.sku || `LL-${String(nuevoId).padStart(3, '0')}`,
        categoria_slug: categoria.slug,
        categoria_id: categoria.id,
        subcategoria_id: subcategoriaId ? Number(subcategoriaId) : null,
        precio: Number(fila.precio) || 1,
        precio_anterior: null,
        descripcion_corta: String(fila.descripcion || '').slice(0, 255),
        descripcion: String(fila.descripcion || ''),
        destacado: false,
        nuevo: true,
        activo: true,
        imagenes: [{
          id: `${nuevoId}-img-1`,
          url: URL.createObjectURL(archivos[indice]),
          alt: String(fila.descripcion || base),
          orden: 1,
          principal: true,
        }],
        variantes: [{
          talle: fila.talle || 'Único',
          color: fila.color || 'Sin especificar',
          color_hex: '#1c1917',
          stock: Math.max(0, Number.parseInt(fila.stock, 10) || 0),
        }],
      }
      lista.push(raw)
      creados.push(productoDemoArmado(nuevoId))
    }
    return creados
  }

  const formulario = new FormData()
  formulario.append('categoria_id', String(categoriaId))
  if (subcategoriaId) formulario.append('subcategoria_id', String(subcategoriaId))
  formulario.append('productos', JSON.stringify(productos))
  archivos.forEach((archivo) => formulario.append('imagenes', archivo))
  const { data } = await client.post('/api/admin/productos/carga-masiva', formulario, {
    onUploadProgress: (evento) => {
      if (evento.total) onProgreso?.(Math.round((evento.loaded / evento.total) * 100))
    },
  })
  return data.productos
}

export async function actualizarProductoAdmin(id, payload) {
  const datos = normalizarPayloadProducto(payload)
  if (MODO_DEMO) {
    await esperar()
    const raw = rawProductoDemo(id)
    guardarEnRawDemo(raw, datos)
    return productoDemoArmado(id)
  }
  const { data } = await client.put(`/api/admin/productos/${id}`, datos)
  return data.producto
}

/** Baja lógica: el producto deja de mostrarse en la tienda pero se conserva. */
export async function eliminarProductoAdmin(id) {
  if (MODO_DEMO) {
    await esperar()
    rawProductoDemo(id).activo = false
    return { mensaje: 'Producto dado de baja.' }
  }
  const { data } = await client.delete(`/api/admin/productos/${id}`)
  return data
}

// ---------------------------------------------------------------------------
// Imágenes de productos
// ---------------------------------------------------------------------------

export async function subirImagenAdmin(productoId, { archivo, alt = '', esPrincipal = false }) {
  if (!archivo) throw new Error('Elegí un archivo de imagen.')
  if (!TIPOS_IMAGEN_ACEPTADOS.includes(archivo.type)) {
    throw new Error('Formato no permitido. Usá JPG, PNG, WebP o AVIF.')
  }
  if (archivo.size > TAMANO_MAXIMO_IMAGEN_MB * 1024 * 1024) {
    throw new Error(`La imagen no puede superar los ${TAMANO_MAXIMO_IMAGEN_MB} MB.`)
  }

  if (MODO_DEMO) {
    await esperar(400)
    const raw = rawProductoDemo(productoId)
    const id = `img-demo-${++secuenciaDemo}`
    const orden = raw.imagenes.reduce((maximo, img) => Math.max(maximo, Number(img.orden) || 0), 0) + 1
    const esLaPrimera = raw.imagenes.length === 0
    if (esPrincipal || esLaPrimera) raw.imagenes.forEach((img) => (img.principal = false))
    raw.imagenes.push({
      id,
      url: URL.createObjectURL(archivo),
      alt: alt.trim() || raw.nombre,
      orden,
      principal: Boolean(esPrincipal || esLaPrimera),
    })
    return productoDemoArmado(productoId).imagenes.find((img) => img.id === id)
  }

  const formulario = new FormData()
  formulario.append('archivo', archivo)
  formulario.append('alt_texto', alt.trim())
  formulario.append('es_principal', esPrincipal ? 'true' : 'false')
  const { data } = await client.post(`/api/admin/productos/${productoId}/imagenes`, formulario)
  return data.imagen
}

export async function actualizarImagenAdmin(productoId, imagenId, cambios) {
  if (MODO_DEMO) {
    await esperar(160)
    const raw = rawProductoDemo(productoId)
    const imagen = raw.imagenes.find((img) => String(img.id) === String(imagenId))
    if (!imagen) throw new Error('No encontramos esa imagen.')

    if (cambios.alt !== undefined) imagen.alt = String(cambios.alt).trim()
    if (cambios.orden !== undefined) imagen.orden = Number(cambios.orden) || imagen.orden
    if (cambios.es_principal === true) {
      raw.imagenes.forEach((img) => (img.principal = img === imagen))
    } else if (cambios.es_principal === false && imagen.principal) {
      const otra = raw.imagenes.find((img) => img !== imagen)
      if (otra) {
        imagen.principal = false
        otra.principal = true
      }
    }
    return productoDemoArmado(productoId).imagenes.find((img) => String(img.id) === String(imagenId))
  }

  const { data } = await client.put(`/api/admin/imagenes/${imagenId}`, cambios)
  return data.imagen
}

export async function reemplazarImagenAdmin(productoId, imagenId, archivo) {
  if (!archivo) throw new Error('Elegí una imagen nueva.')
  if (!TIPOS_IMAGEN_ACEPTADOS.includes(archivo.type)) {
    throw new Error('Formato no permitido. Usá JPG, PNG, WebP o AVIF.')
  }
  if (archivo.size > TAMANO_MAXIMO_IMAGEN_MB * 1024 * 1024) {
    throw new Error(`La imagen no puede superar los ${TAMANO_MAXIMO_IMAGEN_MB} MB.`)
  }
  if (MODO_DEMO) {
    await esperar(180)
    const raw = rawProductoDemo(productoId)
    const imagen = raw.imagenes.find((item) => String(item.id) === String(imagenId))
    if (!imagen) throw new Error('No encontramos esa imagen.')
    if (imagen.url?.startsWith('blob:')) URL.revokeObjectURL(imagen.url)
    imagen.url = URL.createObjectURL(archivo)
    return productoDemoArmado(productoId).imagenes.find((item) => String(item.id) === String(imagenId))
  }
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  const { data } = await client.put(`/api/admin/imagenes/${imagenId}`, formulario)
  return data.imagen
}

export async function eliminarImagenAdmin(productoId, imagenId) {
  if (MODO_DEMO) {
    await esperar(160)
    const raw = rawProductoDemo(productoId)
    const indice = raw.imagenes.findIndex((img) => String(img.id) === String(imagenId))
    if (indice === -1) throw new Error('No encontramos esa imagen.')
    const [eliminada] = raw.imagenes.splice(indice, 1)
    if (eliminada.principal && raw.imagenes.length > 0) raw.imagenes[0].principal = true
    if (eliminada.url?.startsWith('blob:')) URL.revokeObjectURL(eliminada.url)
    return { mensaje: 'Imagen eliminada.' }
  }
  const { data } = await client.delete(`/api/admin/imagenes/${imagenId}`)
  return data
}

// ---------------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------------

export async function fetchAdminPedidos() {
  if (MODO_DEMO) {
    await esperar()
    return structuredClone(inicializarPedidosDemo())
  }
  const { data } = await client.get('/api/admin/pedidos')
  return data.pedidos
}

export async function actualizarEstadoPedidoAdmin(id, estado) {
  if (!ESTADOS_PEDIDO.includes(estado)) throw new Error('Estado de pedido inválido.')
  if (MODO_DEMO) {
    await esperar(200)
    const pedido = inicializarPedidosDemo().find((p) => p.id === Number(id))
    if (!pedido) throw new Error('No encontramos ese pedido.')
    pedido.estado = estado
    return structuredClone(pedido)
  }
  const { data } = await client.put(`/api/admin/pedidos/${id}`, { estado })
  return data.pedido
}
