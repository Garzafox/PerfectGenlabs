import { useMemo } from 'react'
import { Outlet, createFileRoute } from '@tanstack/react-router'
import { PRODUCTO } from '#/data/productos'
import { ordenProductos, validarBusqueda } from '#/lib/orden'
import { Marco } from '#/sections/Marco'

/* The store: the homepage and the product pages share one Marco, mounted here, so the carrito, the cajones and the aviso
   live on while the visitor moves between them. Each page renders only its header and <main>. */
export const Route = createFileRoute('/_tienda')({
  validateSearch: validarBusqueda,
  loaderDeps: ({ search }) => ({ fijo: search.orden === 'fijo' }),
  /* shuffled on the server for each page load; the client hydrates with the same order (dehydrated loader data) and keeps
     it while moving between store pages */
  loader: ({ deps }) => ({ orden: ordenProductos(deps.fijo) }),
  staleTime: Infinity,
  component: Tienda,
})

function Tienda() {
  const { orden } = Route.useLoaderData()
  const productos = useMemo(() => orden.map((id) => PRODUCTO[id]), [orden])
  return (
    <Marco orden={productos}>
      <Outlet />
    </Marco>
  )
}
