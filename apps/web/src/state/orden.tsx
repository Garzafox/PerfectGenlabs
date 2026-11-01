import { createContext, useContext } from 'react'
import type { Producto } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'

/** The page's product order (shuffled once per load in the route loader). Every list of products uses it. */
const OrdenContext = createContext<readonly Producto[]>(PRODUCTOS)

export const OrdenProvider = OrdenContext.Provider
export const useOrden = () => useContext(OrdenContext)
