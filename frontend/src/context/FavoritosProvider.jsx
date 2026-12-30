import { useCallback, useEffect, useMemo, useState } from 'react'
import { FavoritosContext } from './favoritosContexto'

const CLAVE_FAVORITOS = 'll_favoritos'

function leerFavoritosGuardados() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_FAVORITOS))
    return Array.isArray(guardado) ? guardado : []
  } catch {
    return []
  }
}

/** Guarda una copia liviana del producto para poder mostrar /favoritos sin volver a pedir la API. */
function resumenProducto(producto) {
  return {
    id: producto.id,
    nombre: producto.nombre,
    slug: producto.slug,
    precio: producto.precio,
    precio_anterior: producto.precio_anterior,
    en_oferta: producto.en_oferta,
    imagen_principal: producto.imagen_principal,
    imagen_hover: producto.imagen_hover,
    categoria: producto.categoria,
  }
}

export function FavoritosProvider({ children }) {
  const [favoritos, setFavoritos] = useState(leerFavoritosGuardados)

  useEffect(() => {
    localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos))
  }, [favoritos])

  const esFavorito = useCallback((id) => favoritos.some((p) => p.id === id), [favoritos])

  const alternarFavorito = useCallback((producto) => {
    setFavoritos((actuales) => {
      if (actuales.some((p) => p.id === producto.id)) {
        return actuales.filter((p) => p.id !== producto.id)
      }
      return [...actuales, resumenProducto(producto)]
    })
  }, [])

  const quitarFavorito = useCallback((id) => {
    setFavoritos((actuales) => actuales.filter((p) => p.id !== id))
  }, [])

  const valor = useMemo(
    () => ({
      favoritos,
      cantidad: favoritos.length,
      esFavorito,
      alternarFavorito,
      quitarFavorito,
    }),
    [favoritos, esFavorito, alternarFavorito, quitarFavorito],
  )

  return <FavoritosContext.Provider value={valor}>{children}</FavoritosContext.Provider>
}
