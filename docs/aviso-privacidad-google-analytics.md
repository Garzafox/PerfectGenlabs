# Aviso de privacidad: Google Analytics section (GGG-58)

The notice now lives in this app at `/aviso-privacidad` ([`src/routes/aviso-privacidad.tsx`](../src/routes/aviso-privacidad.tsx)),
and every "Aviso de privacidad" link points there. The old page (https://perfectgenlabs.com.mx/aviso-privacidad.html) loaded
Universal Analytics and the Facebook Pixel without consent, listed the old Rio Orinoco address and phone, and named the IFAI,
which no longer exists.

This section replaced the old **COOKIES Y CÓMO SE UTILIZAN**, whose text ("Si continúas navegando en PERFECT GENLABS
recomendamos su uso") described implied consent and contradicted the banner.

## Text to publish

> **COOKIES Y TECNOLOGÍAS DE RASTREO**
>
> Este sitio utiliza Google Analytics, un servicio de medición de Google LLC, para entender cómo se usa el sitio y mejorarlo.
> Google Analytics solo guarda cookies en su navegador (_ga y _ga_&lt;ID&gt;, con duración de hasta 2 años) si usted lo
> acepta en el aviso de cookies que aparece al entrar al sitio. Si no acepta, no se guardan cookies de Google Analytics; el
> sitio únicamente envía a Google avisos de visita sin cookies ni identificadores, que Google usa para estimar el número total
> de visitas.
>
> Con su aceptación, Google Analytics recaba:
>
> - Las secciones y productos que consulta, incluida la información de etiqueta de cada producto.
> - Las interacciones con el carrito: productos agregados o quitados, cantidades, el contenido del carrito y el inicio de un
>   pedido.
> - El medio de contacto que elige (WhatsApp, teléfono o correo electrónico), sin el contenido de la conversación.
> - Datos técnicos del dispositivo: tipo de dispositivo, sistema operativo, navegador, idioma y resolución de pantalla.
> - Su ubicación aproximada (país, región o ciudad), calculada a partir de su dirección IP. Google Analytics no almacena la
>   dirección IP.
>
> Google Analytics no recaba su nombre, teléfono, correo electrónico, domicilio ni datos de pago, y no utilizamos esta
> información con fines publicitarios ni para identificarle personalmente. Consultamos la información de forma agregada,
> en reportes estadísticos.
>
> Google LLC trata esta información por cuenta de PERFECT GENLABS y puede procesarla en servidores ubicados fuera de México,
> incluidos los Estados Unidos. Puede consultar cómo Google trata la información en su Política de Privacidad
> (https://policies.google.com/privacy) y en "Cómo utiliza Google la información de los sitios web o aplicaciones que
> utilizan nuestros servicios" (https://policies.google.com/technologies/partner-sites).
>
> Puede cambiar su decisión en cualquier momento con el enlace **Cookies** al pie del sitio; si la cambia a "Rechazar", se
> eliminan las cookies de Google Analytics de su navegador. También puede bloquear o borrar las cookies desde la
> configuración de su navegador, o instalar el complemento de inhabilitación de Google Analytics
> (https://tools.google.com/dlpage/gaoptout).

## Notes for the maintainer

- **Claims are checked against the code.** Consent default, cookie deletion on reject and the event list come from
  `src/lib/analytics.ts`, `src/state/ui.tsx`, `src/state/carrito.tsx` and `src/drawers/CartDrawer.tsx`. If an event is
  added, update the list above.
- **Cookieless pings.** The site uses Consent Mode v2: before acceptance, Google still receives pings without cookies. The
  issue asked for "only after the visitor accepts". That holds for cookies, but not for every signal sent to Google, so the
  draft says so explicitly. If you would rather Google receive nothing until "Aceptar", the code has to stop loading gtag.js
  before consent (basic Consent Mode). Then this sentence can go.
- **Microsoft Clarity.** Added in GGG-62 under the medición purpose, with its own subsection in the notice. Unlike GA it sends
  nothing before consent: `cargarClarity` only runs once medición is accepted. Clarity always gets `ad_Storage: denied`,
  because we don't use Microsoft Ads.
- **Umami.** Counts visits from everyone, consent or not, so its subsection sits outside the two purposes. It needs no
  consent because the tracker writes nothing to the browser: no cookies and no storage. It only reads
  `localStorage['umami.disabled']`, which is the switch for leaving your own visits out. It runs on our Dokploy server, so
  nothing reaches a third party. The visitor ID is a hash of site, IP and user agent with a salt that changes every month
  (`src/app/api/send/route.ts` in Umami v3.0.3). The database keeps country, region and city, but not the IP. If you
  change any of this, check the subsection in the notice.

## Sources

- **Authority (Autoridad section).** The new LFPDPPP was published in the DOF on 20 March 2025 and took effect on
  21 March 2025. It repealed the 2010 law, dissolved the INAI (formerly IFAI) and moved private-sector data protection to the
  Secretaría Anticorrupción y Buen Gobierno.
  - [Normatic AI: México cambió su ley de datos personales y el INAI ya no existe](https://normatic.ai/blog/mexico-nueva-lfpdppp-2025-fin-del-inai/)
  - [Hogan Lovells: Nueva Ley Federal de Protección de Datos de México](https://www.hlc.com/es/publications/mexicos-new-federal-data-protection-law-what-it-means-for-companies)
  - [gob.mx/buengobierno](https://www.gob.mx/buengobierno): "La Protección de Datos Personales es ahora atribución de la
    Secretaría Anticorrupción y Buen Gobierno". The notice links to its
    [protección de datos personales page](https://portal-transparencia.buengobierno.gob.mx/proteccion-de-datos-personales/).
- **Google links in the cookies section.**
  - [Política de Privacidad de Google](https://policies.google.com/privacy?hl=es-419)
  - [Cómo utiliza Google la información de los sitios que usan sus servicios](https://policies.google.com/technologies/partner-sites?hl=es-419)
  - [Complemento de inhabilitación de Google Analytics](https://tools.google.com/dlpage/gaoptout?hl=es)
- **Old notice.** The text this page replaces: https://perfectgenlabs.com.mx/aviso-privacidad.html (last changed
  18 December 2016). Contact details now come from `src/data/negocio.ts` (address as printed on the labels).
- **Issue.** [GGG-58](https://linear.app/gggfox-projects/issue/GGG-58/add-a-google-analytics-section-to-the-aviso-de-privacidad).
