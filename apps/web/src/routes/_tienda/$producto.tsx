import { createFileRoute, notFound } from '@tanstack/react-router'
import { PRODUCTOS } from '#/data/productos'
import { cabezaProducto } from '#/lib/seo'
import { PaginaProducto } from '#/sections/producto/PaginaProducto'

/* One page per product at /creatina, /electrolitos, /colageno and /colageno-berry. Any other single-segment URL is a 404
   (the static routes, /aviso-privacidad and the rest, take precedence over this one). */
export const Route = createFileRoute('/_tienda/$producto')({
  loader: ({ params }) => {
    /* find, not PRODUCTO[...]: an object lookup would also answer "constructor" or "toString" */
    const p = PRODUCTOS.find((x) => x.id === params.producto)
    if (!p) throw notFound()
    return { id: p.id }
  },
  head: ({ loaderData }) => {
    const p = PRODUCTOS.find((x) => x.id === loaderData?.id)
    return p ? cabezaProducto(p) : {}
  },
  component: Producto,
})

function Producto() {
  const { id } = Route.useLoaderData()
  return <PaginaProducto id={id} />
}
