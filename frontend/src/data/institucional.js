/**
 * Páginas institucionales (esqueleto tomado de Cuesta Blanca: /institucional/...).
 * En una próxima etapa se pueden mover a la base de datos y administrar desde el panel.
 */
export const PAGINAS_INSTITUCIONALES = [
  {
    slug: 'quienes-somos',
    titulo: 'Quiénes somos',
    bajada: 'Lingerie Luxury nace de una idea simple: que cada persona se sienta cómoda, deseable y poderosa con lo que lleva puesto.',
    secciones: [
      {
        titulo: 'Nuestra historia',
        parrafos: [
          'Somos un emprendimiento argentino que diseña y selecciona lencería pensando en el cuerpo real. Empezamos con una pequeña colección de conjuntos de encaje y hoy acompañamos a miles de personas en todo el país.',
          'Cada pieza se elige por su calidad, su calce y su diseño. Trabajamos con talles inclusivos y priorizamos telas suaves, avíos duraderos y terminaciones cuidadas.',
        ],
      },
      {
        titulo: 'Nuestro compromiso',
        parrafos: [
          'Creemos en el consumo consciente: producimos en series pequeñas y reponemos solo lo necesario. Buscamos que cada compra sea una experiencia simple, discreta y segura.',
        ],
        lista: [
          'Diseño y control de calidad en Argentina.',
          'Envíos discretos a todo el país.',
          'Atención personalizada antes, durante y después de tu compra.',
        ],
      },
    ],
  },
  {
    slug: 'envios-y-devoluciones',
    titulo: 'Envíos y devoluciones',
    bajada: 'Hacemos todo lo posible para que tu pedido llegue rápido, prolijo y en un paquete discreto.',
    secciones: [
      {
        titulo: 'Envíos',
        parrafos: [
          'Despachamos pedidos de lunes a viernes. Los pedidos confirmados antes de las 15 h se preparan el mismo día.',
          'Envío gratis en compras superiores a $80.000. Para el resto del país el costo se calcula en el checkout según la provincia.',
        ],
        lista: [
          'CABA y GBA: 24 a 48 h hábiles.',
          'Principales ciudades del interior: 2 a 4 días hábiles.',
          'Resto del país: 3 a 6 días hábiles.',
        ],
      },
    ],
  },
  {
    slug: 'preguntas-frecuentes',
    titulo: 'Preguntas frecuentes',
    bajada: 'Las respuestas a las dudas más comunes. Si no encontrás la tuya, escribinos.',
    secciones: [],
    faqs: [
      {
        pregunta: '¿Cómo elijo mi talle?',
        respuesta: 'Cada producto tiene su guía de talles en la ficha. Para corpiños, medí el contorno bajo busto y el contorno de busto; para bombachas y bodys, guiate por tus medidas de cintura y cadera. Ante la duda, escribinos y te asesoramos.',
      },
      {
        pregunta: '¿Los envíos son discretos?',
        respuesta: 'Sí. Todos los pedidos se embalan en cajas neutras sin logos ni referencias al contenido. La descripción del paquete dice “prendas de vestir”.',
      },
      {
        pregunta: '¿Puedo pagar en cuotas?',
        respuesta: 'Sí. Tenés 3 y 6 cuotas sin interés con tarjetas de bancos seleccionados. En el checkout se muestran las opciones disponibles.',
      },
      {
        pregunta: '¿Hacen factura A?',
        respuesta: 'Sí. Al finalizar la compra indicá en las notas que necesitás factura A y tu CUIT.',
      },
      {
        pregunta: '¿Cómo sé si hay stock de mi talle?',
        respuesta: 'En la ficha del producto, los talles sin stock aparecen tachados o deshabilitados. Si tu talle se agotó, escribinos para avisarte cuando vuelva.',
      },
      {
        pregunta: '¿Cuánto tarda en acreditarse una transferencia?',
        respuesta: 'Las transferencias se acreditan dentro de las 24 h hábiles. Una vez confirmado el pago, preparamos tu pedido.',
      },
    ],
  },
  {
    slug: 'contacto',
    titulo: 'Contacto',
    bajada: 'Estamos para ayudarte. Elegí el canal que te resulte más cómodo.',
    secciones: [
      {
        titulo: 'Atención al cliente',
        parrafos: [
          'WhatsApp: +54 9 11 5015-7955 (solo mensajes)',
          'Horario de atención: lunes a viernes de 9 a 18 h.',
        ],
      },
    ],
  },
  {
    slug: 'locales',
    titulo: 'Locales',
    bajada: 'Vení a probarte nuestras piezas y recibí asesoramiento personalizado.',
    secciones: [
      {
        titulo: 'Showroom Palermo',
        parrafos: [
          'Av. Santa Fe 3450, Palermo, CABA.',
          'Lunes a sábados de 11 a 20 h. Atención con turno opcional por WhatsApp.',
        ],
      },
      {
        titulo: 'Showroom Córdoba',
        parrafos: [
          'Av. Cerro de las Rosas 250, Villa Belgrano, Córdoba.',
          'Lunes a viernes de 10 a 19 h y sábados de 10 a 14 h.',
        ],
      },
    ],
  },
  {
    slug: 'terminos-y-condiciones',
    titulo: 'Términos y condiciones',
    bajada: 'Al comprar en Lingerie Luxury aceptás las condiciones que describimos a continuación.',
    secciones: [
      {
        titulo: 'Uso del sitio',
        parrafos: [
          'Este sitio es propiedad de Lingerie Luxury. Los contenidos, imágenes, textos y diseños están protegidos por las leyes de propiedad intelectual y no pueden reproducirse sin autorización previa.',
          'La información de productos, precios y stock puede actualizarse sin previo aviso. Los precios se expresan en pesos argentinos e incluyen impuestos.',
        ],
      },
      {
        titulo: 'Compras y pagos',
        parrafos: [
          'La compra se perfecciona cuando el pago es aprobado. Una vez confirmado, recibirás el detalle de los productos.',
          'Nos reservamos el derecho de cancelar pedidos ante errores evidentes de precio o falta de stock, devolviendo el importe abonado por el mismo medio de pago.',
        ],
      },
      {
        titulo: 'Legislación aplicable',
        parrafos: [
          'Estos términos se rigen por las leyes de la República Argentina. Cualquier controversia se someterá a los tribunales ordinarios de la Ciudad Autónoma de Buenos Aires.',
        ],
      },
    ],
  },
  {
    slug: 'politica-de-privacidad',
    titulo: 'Política de privacidad',
    bajada: 'Cuidamos tus datos personales de acuerdo con la Ley 25.326 de Protección de Datos Personales.',
    secciones: [
      {
        titulo: 'Qué datos recolectamos',
        parrafos: [
          'Recolectamos los datos que nos brindás al crear una cuenta o finalizar una compra: nombre, email, teléfono, dirección de envío y, cuando corresponde, CUIT para facturación.',
          'No almacenamos datos completos de tarjetas de crédito: los pagos son procesados por plataformas externas especializadas.',
        ],
      },
      {
        titulo: 'Para qué los usamos',
        parrafos: [
          'Usamos tus datos para procesar pedidos, coordinar envíos, brindarte soporte y, si lo autorizás, enviarte novedades y promociones. Podés darte de baja en cualquier momento.',
          'No vendemos ni cedemos tus datos a terceros ajenos a la operación del pedido.',
        ],
      },
      {
        titulo: 'Tus derechos',
        parrafos: [
          'Como titular de los datos, podés solicitar su acceso, rectificación o supresión escribiéndonos por WhatsApp. La autoridad de aplicación es la Agencia de Acceso a la Información Pública.',
        ],
      },
    ],
  },
  {
    slug: 'boton-de-arrepentimiento',
    titulo: 'Botón de arrepentimiento',
    bajada: 'De conformidad con la Resolución 424/2020 de la Secretaría de Comercio Interior, podés revocar tu compra dentro de los 10 días corridos de recibido el producto.',
    secciones: [
      {
        titulo: 'Cómo solicitar la revocación',
        parrafos: [
          'Completá el formulario con tu número de pedido o escribinos por WhatsApp dentro del plazo legal. Te responderemos dentro de las 24 h hábiles con las instrucciones para devolver el producto.',
          'El producto debe encontrarse sin uso y en su empaque original. Los costos de devolución corren por cuenta de Lingerie Luxury cuando se trata de una compra a distancia.',
        ],
      },
    ],
    formularioArrepentimiento: true,
  },
]

export function obtenerPaginaInstitucional(slug) {
  return PAGINAS_INSTITUCIONALES.find((p) => p.slug === slug)
}
