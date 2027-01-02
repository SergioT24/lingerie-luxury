import { useCallback, useEffect, useMemo, useState } from 'react'
import { CarritoContext } from './carritoContexto'
import { INFO_ENVIO } from '../data/navegacion'
import { useAuth } from './authContexto'

const CLAVE_CARRITO_INVITADA = 'll_carrito'

function claveCarrito(email) {
  return email ? `ll_carrito:${email.toLowerCase()}` : CLAVE_CARRITO_INVITADA
}

function leerCarritoGuardado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO))
    return Array.isArray(guardado) ? guardado : []
  } catch {
    return []
  }
}

/**
 * Un ítem del carrito:
 * { id, productoId, slug, nombre, precio, precio_anterior, imagen, talle, color, colorHex, cantidad, stock }
 * El id es la combinación producto + talle + color.
 */
export function CarritoProvider({ children }) {
  const { usuario } = useAuth()
  const [items, setItems] = useState(() => leerCarritoGuardado())
  const [carritoAbierto, setCarritoAbierto] = useState(false)

  useEffect(() => {
    try {
      const clave = claveCarrito(usuario?.email)
      const guardado = JSON.parse(localStorage.getItem(clave))
      if (usuario?.email) {
        if (Array.isArray(guardado)) setItems(guardado)
        else setItems(leerCarritoGuardado())
      } else {
        setItems(Array.isArray(guardado) ? guardado : [])
      }
    } catch {
      setItems([])
    }
  }, [usuario?.email])

  useEffect(() => {
    localStorage.setItem(claveCarrito(usuario?.email), JSON.stringify(items))
  }, [items, usuario?.email])

  const abrirCarrito = useCallback(() => setCarritoAbierto(true), [])
  const cerrarCarrito = useCallback(() => setCarritoAbierto(false), [])

  const agregarItem = useCallback((producto, variante, cantidad = 1) => {
    const id = `${producto.id}|${variante.talle}|${variante.color}`
    const stock = Number(variante.stock) || 0
    setItems((actuales) => {
      const existente = actuales.find((item) => item.id === id)
      if (existente) {
        return actuales.map((item) =>
          item.id === id
            ? { ...item, cantidad: Math.min(stock, item.cantidad + cantidad) }
            : item,
        )
      }
      return [
        ...actuales,
        {
          id,
          productoId: producto.id,
          slug: producto.slug,
          nombre: producto.nombre,
          precio: producto.precio,
          precio_anterior: producto.precio_anterior,
          imagen: producto.imagen_principal,
          talle: variante.talle,
          color: variante.color,
          colorHex: variante.color_hex,
          cantidad: Math.min(stock, Math.max(1, cantidad)),
          stock,
        },
      ]
    })
  }, [])

  const quitarItem = useCallback((id) => {
    setItems((actuales) => actuales.filter((item) => item.id !== id))
  }, [])

  const actualizarCantidad = useCallback((id, cantidad) => {
    setItems((actuales) =>
      actuales.map((item) =>
        item.id === id
          ? { ...item, cantidad: Math.min(item.stock, Math.max(1, Number(cantidad) || 1)) }
          : item,
      ),
    )
  }, [])

  const vaciarCarrito = useCallback(() => setItems([]), [])

  const valor = useMemo(() => {
    const cantidadTotal = items.reduce((total, item) => total + item.cantidad, 0)
    const subtotal = items.reduce((total, item) => total + item.precio * item.cantidad, 0)
    const envioEstimado =
      subtotal === 0 || subtotal >= INFO_ENVIO.montoEnvioGratis ? 0 : INFO_ENVIO.costoEnvio
    const total = subtotal + envioEstimado

    return {
      items,
      cantidadTotal,
      subtotal,
      envioEstimado,
      total,
      carritoAbierto,
      abrirCarrito,
      cerrarCarrito,
      agregarItem,
      quitarItem,
      actualizarCantidad,
      vaciarCarrito,
    }
  }, [
    items,
    carritoAbierto,
    abrirCarrito,
    cerrarCarrito,
    agregarItem,
    quitarItem,
    actualizarCantidad,
    vaciarCarrito,
  ])

  return <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>
}
