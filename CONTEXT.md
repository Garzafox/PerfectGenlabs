# Perfect Genlabs storefront

A shop for four powdered *suplementos alimenticios*: one homepage with all four, and a page per product. The visitor builds a cart and closes the order over WhatsApp.
Online payment (Stripe) comes later.

## Language

### Shop

**Producto**:
One of the four tubs (Creatina, Electrolitos Citrus Punch, Colágeno sin sabor, Colágeno Berry), with its printed label facts.
_Avoid_: item, SKU, bote (for the product itself; a *bote* is the physical tub)

**Etiqueta**:
A product's printed label: nutrition table, ingredients in order, precautions and preparation. It is the source of every
product fact the site shows.
_Avoid_: ficha, label data

**Leyenda**:
The legal notice that must follow every price or buy button, in full size.
_Avoid_: disclaimer, fine print

### Ordering

**Carrito**:
The products the visitor has chosen so far and how many of each (at most `MAXIMO_POR_PRODUCTO` of one), in the order they
were added. It lasts as long as the browser tab (sessionStorage), so a reload or a trip to WhatsApp doesn't empty it.
_Avoid_: basket, bag

**Línea**:
One product in the carrito, with its quantity.
_Avoid_: item, row

**Pedido**:
What a carrito adds up to: each línea's importe, the subtotal, the envío and the total, all in MXN with IVA. It is also what gets
sent over WhatsApp (and later to Stripe).
_Avoid_: order totals, checkout, cart summary

**Importe**:
A línea's price times its quantity.
_Avoid_: line total, amount

**Envío**:
The shipping charge on a pedido: a flat fee below the free-shipping threshold, free from it on.
_Avoid_: shipping cost, delivery fee

### Page

**Página de producto**:
A producto's own page at `/<id>` (`/creatina`, `/colageno-berry` …): the tub, price and buy button, the whole etiqueta as
text, how to prepare it, the common questions and the other three. It is what search engines index for each producto.
_Avoid_: PDP, detail page

**Cajón**:
A side drawer over the page; there are two, the carrito and the etiqueta reader. Only one is open at a time.
_Avoid_: drawer, modal, panel

**Aviso**:
The short confirmation after a producto is added to the carrito.
_Avoid_: toast, notification, snackbar

**Lector**:
The 3D label reader inside the etiqueta cajón: it spins the tub, snaps to label panels and zooms.
_Avoid_: viewer, 3D model

### Measurement

**Consentimiento**:
The visitor's choice of which cookie purposes they accept: *medición* (analytics) and *publicidad* (ads), each on its own.
_Avoid_: cookie settings, permissions

**Medición**:
What the site records about visits and shop actions, and where it sends them (Google Analytics, Clarity, Umami). Also the name of
the consent purpose that lets analytics set cookies.
_Avoid_: tracking, analytics (in prose)
