import { useCallback, useEffect, useMemo, useState } from 'react'
import { FavoritosContext } from './favoritosContexto'
import { useAuth } from './authContexto'

const CLAVE_FAVORITOS_INVITADA = 'll_favoritos'

function claveFavoritos(email) {
  return email ? `ll_favoritos:${email.toLowerCase()}` : CLAVE_FAVORITOS_INVITADA
}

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
  const { usuario } = useAuth()
  const [favoritos, setFavoritos] = useState(() => leerFavoritosGuardados())

  useEffect(() => {
    try {
      const clave = claveFavoritos(usuario?.email)
      const guardado = JSON.parse(localStorage.getItem(clave))
      if (usuario?.email) {
        if (Array.isArray(guardado)) setFavoritos(guardado)
        else setFavoritos(leerFavoritosGuardados())
      } else {
        setFavoritos(Array.isArray(guardado) ? guardado : [])
      }
    } catch {
      setFavoritos([])
    }
  }, [usuario?.email])

  useEffect(() => {
    localStorage.setItem(claveFavoritos(usuario?.email), JSON.stringify(favoritos))
  }, [favoritos, usuario?.email])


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
