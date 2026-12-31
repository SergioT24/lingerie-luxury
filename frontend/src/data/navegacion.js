/**
 * Navegación y datos comerciales del sitio.
 * Las categorías del menú se piden a la API (o al JSON demo): ver api/catalogo.js.
 */

export const ENLACES_PRINCIPALES = [
  { nombre: 'Nuevos ingresos', a: '/coleccion/nuevos-ingresos' },
  { nombre: 'Colección', a: '/coleccion', mega: true },
  { nombre: 'Promos', a: '/coleccion/promos', destacado: true },
  { nombre: 'Nosotros', a: '/institucional/quienes-somos' },
]

/** Secciones que no son categorías reales de la base, sino vistas filtradas. */
export const COLECCIONES_ESPECIALES = {
  'nuevos-ingresos': {
    titulo: 'Nuevos ingresos',
    descripcion: 'Lo último que sumamos a la colección. Piezas nuevas todas las semanas.',
    filtro: { nuevo: true },
  },
  promos: {
    titulo: 'Promos',
    descripcion: 'Piezas seleccionadas con descuento. Unidades limitadas.',
    filtro: { promos: true },
  },
  outlet: {
    titulo: 'Promos',
    descripcion: 'Piezas seleccionadas con descuento. Unidades limitadas.',
    filtro: { promos: true },
  },
}

export const INFO_ENVIO = {
  montoEnvioGratis: 80000,
  costoEnvio: 6990,
}

export const ENLACES_FOOTER = {
  comprar: [
    { nombre: 'Nuevos ingresos', a: '/coleccion/nuevos-ingresos' },
    { nombre: 'Conjuntos', a: '/coleccion/conjuntos' },
    { nombre: 'Corpiños', a: '/coleccion/corpinios' },
    { nombre: 'Bombachas', a: '/coleccion/bombachas' },
    { nombre: 'Bodys', a: '/coleccion/bodys' },
    { nombre: 'Pijamas', a: '/coleccion/pijamas' },
    { nombre: 'Accesorios', a: '/coleccion/accesorios' },
    { nombre: 'Promos', a: '/coleccion/promos' },
  ],
  ayuda: [
    { nombre: 'Envíos y devoluciones', a: '/institucional/envios-y-devoluciones' },
    { nombre: 'Preguntas frecuentes', a: '/institucional/preguntas-frecuentes' },
    { nombre: 'Contacto', a: '/institucional/contacto' },
    { nombre: 'Botón de arrepentimiento', a: '/institucional/boton-de-arrepentimiento' },
  ],
  nosotros: [
    { nombre: 'Quiénes somos', a: '/institucional/quienes-somos' },
    { nombre: 'Locales', a: '/institucional/locales' },
    { nombre: 'Términos y condiciones', a: '/institucional/terminos-y-condiciones' },
    { nombre: 'Política de privacidad', a: '/institucional/politica-de-privacidad' },
  ],
}

export const PROVINCIAS = [
  'Ciudad Autónoma de Buenos Aires',
  'Buenos Aires',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Córdoba',
  'Corrientes',
  'Entre Ríos',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Neuquén',
  'Río Negro',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  'Tierra del Fuego',
  'Tucumán',
]

export const MEDIOS_PAGO = [
  { valor: 'tarjeta', nombre: 'Tarjeta de crédito o débito', detalle: 'Hasta 6 cuotas sin interés con bancos seleccionados.' },
  { valor: 'mercadopago', nombre: 'Mercado Pago', detalle: 'Pagá con dinero en cuenta o tarjetas guardadas.' },
  { valor: 'transferencia', nombre: 'Transferencia bancaria', detalle: 'Recibís los datos por email al confirmar el pedido.' },
]
