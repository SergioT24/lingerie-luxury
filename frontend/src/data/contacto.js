/**
 * Datos de contacto compartidos por el botón flotante, el footer y la página de contacto.
 * Para cambiar el número, configurá VITE_WHATSAPP_NUMERO en frontend/.env
 * (formato internacional sin "+" ni espacios, por ejemplo 5491150157955).
 */
export const WHATSAPP_NUMERO = (import.meta.env.VITE_WHATSAPP_NUMERO || '5491150157955').replace(/[^\d]/g, '')

export const WHATSAPP_MENSAJE =
  import.meta.env.VITE_WHATSAPP_MENSAJE || 'Hola, tengo una consulta sobre Lingerie Luxury'

export const enlaceWhatsappUniversal = (mensaje = WHATSAPP_MENSAJE) =>
  `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`
