import client from './client'
import { MODO_DEMO } from './catalogo'

const esperar = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * payload: { items: [{ producto_id, talle, color, cantidad }], nombre, email, telefono,
 *            direccion, ciudad, provincia, codigo_postal, medio_pago, notas }
 * El backend calcula precios, envío y total: nunca confía en totales enviados por el navegador.
 */
export async function crearPedidoApi(payload) {
  if (MODO_DEMO) {
    await esperar()
    return {
      pedido: {
        id: Date.now(),
        numero: `LL-DEMO-${String(Date.now()).slice(-5)}`,
        estado: 'PENDIENTE',
        ...payload,
      },
      notificaciones: { email: false, whatsapp: false },
    }
  }
  const { data } = await client.post('/api/pedidos', payload)
  return data
}

export async function fetchMisPedidosApi() {
  if (MODO_DEMO) {
    await esperar(100)
    return []
  }
  const { data } = await client.get('/api/pedidos/mios')
  return data.pedidos
}
