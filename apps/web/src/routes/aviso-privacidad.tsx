import { createFileRoute } from '@tanstack/react-router'
import { CookieBanner } from '#/drawers/CookieBanner'
import { CORREO, DOMICILIO, RAZON_SOCIAL, TEL_HREF, TELEFONO } from '#/data/negocio'
import { reabrirCookies } from '#/lib/consentimiento'
import { cabeza } from '#/lib/seo'
import { CabeceraSimple } from '#/sections/CabeceraSimple'
import { Footer } from '#/sections/Footer'
import s from './aviso-privacidad.module.css'

/* The privacy notice, moved here from the old site (perfectgenlabs.com.mx/aviso-privacidad.html, last changed 18-12-2016).
   Same sections, with the current address and phone, the 2025 LFPDPPP authority and the Google cookies section
   (Analytics and Ads, consented separately), Microsoft Clarity, which shares Analytics' consent, and Umami, which needs no
   consent because it stores nothing in the browser.
   Change ACTUALIZADO whenever the text changes. */
const ACTUALIZADO = '4 de octubre de 2026'

export const Route = createFileRoute('/aviso-privacidad')({
  head: () =>
    cabeza({
      ruta: '/aviso-privacidad',
      titulo: 'Aviso de privacidad · Perfect Genlabs',
      descripcion: `Aviso de privacidad de ${RAZON_SOCIAL}: datos personales, cookies y derechos ARCO.`,
    }),
  component: AvisoPrivacidad,
})

const Correo = () => <a href={`mailto:${CORREO}`}>{CORREO}</a>
const Telefono = () => <a href={TEL_HREF}>{TELEFONO}</a>

function Responsable() {
  return (
    <>
      <h2>Responsable</h2>
      <p>
        En cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (en lo sucesivo, “la Ley”),
        hacemos de su conocimiento que {RAZON_SOCIAL} (en lo sucesivo, PERFECT GENLABS) se compromete a proteger la información personal
        proporcionada por sus usuarios (en lo sucesivo, “Datos Personales”) y es el responsable de su tratamiento en los términos de la Ley,
        cuando sean recabados a través del sitio de Internet, WhatsApp, correo electrónico, medios impresos o vía telefónica.
      </p>
      <p>
        El usuario podrá contactar a PERFECT GENLABS en cualquier momento a través del correo electrónico <Correo />, en el teléfono{' '}
        <Telefono /> o directamente en {DOMICILIO}.
      </p>
      <p>
        Protegemos y salvaguardamos sus datos personales para evitar su daño, pérdida, destrucción, robo, extravío o alteración, así como su
        tratamiento no autorizado.
      </p>
    </>
  )
}

function DatosPersonales() {
  return (
    <>
      <h2>Datos personales</h2>
      <p>
        La información deberá ser veraz y completa. El usuario responderá en todo momento por los datos proporcionados y en ningún caso
        PERFECT GENLABS será responsable de la veracidad de los mismos.
      </p>
      <p>
        Al hacer un pedido o contactarnos, le solicitamos: nombre completo, teléfonos, dirección postal, correo electrónico y datos de
        facturación. Sus datos personales serán tratados con base en los principios de licitud, consentimiento, información, calidad,
        finalidad, lealtad, proporcionalidad y responsabilidad en términos de la Ley.
      </p>
      <p>
        Se mantendrá la confidencialidad de sus datos personales estableciendo y manteniendo de forma efectiva las medidas de seguridad
        administrativas, técnicas y físicas para evitar su daño, pérdida, alteración, destrucción, uso, acceso o divulgación indebida.
      </p>
      <p>
        El envío de sus datos a través del sitio de Internet o por cualquier otro medio implica su consentimiento para el tratamiento de los
        datos personales por parte de PERFECT GENLABS.
      </p>
    </>
  )
}

function CookiesIntro() {
  return (
    <>
      <h2>Cookies y tecnologías de rastreo</h2>
      <p>
        Este sitio utiliza servicios de Google LLC y de Microsoft Corporation que guardan cookies en su navegador, agrupados en dos
        finalidades. Cada finalidad se activa solo si usted la acepta en el aviso de cookies que aparece al entrar al sitio. Puede aceptar
        las dos, solo una o ninguna:
      </p>
      <ul>
        <li>
          <b>Medición (Google Analytics y Microsoft Clarity)</b>, para entender cómo se usa el sitio y mejorarlo.
        </li>
        <li>
          <b>Publicidad (Google Ads)</b>, para saber si nuestros anuncios en Google traen pedidos y para mostrarle anuncios de PERFECT
          GENLABS.
        </li>
      </ul>
      <p>
        Si no acepta una finalidad, no se guardan sus cookies; el sitio únicamente envía a Google avisos de visita sin cookies ni
        identificadores, que Google usa para estimar el número total de visitas y de pedidos. Microsoft Clarity no se carga en absoluto
        hasta que acepte la medición.
      </p>
    </>
  )
}

function CookiesUmami() {
  return (
    <>
      <h3>Conteo de visitas sin cookies (Umami)</h3>
      <p>
        Para saber cuántas personas visitan el sitio, acepten o no las cookies, contamos las visitas con Umami, un programa que funciona en
        un servidor administrado por PERFECT GENLABS. Umami no guarda cookies ni ningún otro dato en su navegador, y la información no se
        comparte con terceros. Registra:
      </p>
      <ul>
        <li>Las páginas que visita y el sitio o anuncio desde el que llegó.</li>
        <li>
          Las mismas acciones que se envían a Google Analytics: ver la etiqueta de un producto, agregar o quitar productos del carrito (con
          productos, cantidades e importes), iniciar un pedido y el medio de contacto que elige.
        </li>
        <li>Datos técnicos del dispositivo: tipo de dispositivo, sistema operativo, navegador, idioma y resolución de pantalla.</li>
        <li>Su ubicación aproximada (país, región o ciudad), calculada a partir de su dirección IP. Umami no almacena la dirección IP.</li>
      </ul>
      <p>
        Para no contar dos veces a la misma persona, Umami calcula un identificador a partir de su dirección IP y su navegador, que cambia
        cada mes y no permite saber quién es usted. Consultamos la información de forma agregada, en reportes estadísticos, y no la
        utilizamos con fines publicitarios.
      </p>
    </>
  )
}

function CookiesAnalytics() {
  return (
    <>
      <h3>Medición (Google Analytics)</h3>
      <p>
        Con su aceptación, Google Analytics guarda las cookies <code>_ga</code> y <code>_ga_&lt;ID&gt;</code>, con duración de hasta 2 años,
        y recaba:
      </p>
      <ul>
        <li>Las secciones y productos que consulta, incluida la información de etiqueta de cada producto.</li>
        <li>
          Las interacciones con el carrito: productos agregados o quitados, cantidades, el contenido del carrito y el inicio de un pedido.
        </li>
        <li>El medio de contacto que elige (WhatsApp, teléfono o correo electrónico), sin el contenido de la conversación.</li>
        <li>Datos técnicos del dispositivo: tipo de dispositivo, sistema operativo, navegador, idioma y resolución de pantalla.</li>
        <li>
          Su ubicación aproximada (país, región o ciudad), calculada a partir de su dirección IP. Google Analytics no almacena la dirección
          IP.
        </li>
      </ul>
      <p>
        Google Analytics no recaba su nombre, teléfono, correo electrónico, domicilio ni datos de pago, y no utilizamos esta información
        para identificarle personalmente. Consultamos la información de forma agregada, en reportes estadísticos. Si solo acepta la
        medición, no la utilizamos con fines publicitarios.
      </p>
    </>
  )
}

function CookiesClarity() {
  return (
    <>
      <h3>Medición (Microsoft Clarity)</h3>
      <p>
        Con su aceptación, Microsoft Clarity guarda las cookies <code>_clck</code> (con duración de hasta 1 año) y <code>_clsk</code> (1
        día) en este sitio, además de cookies propias en los dominios de Microsoft, y recaba:
      </p>
      <ul>
        <li>
          Cómo navega el sitio: desplazamientos, clics, toques y movimientos del cursor, con los que se generan mapas de calor y grabaciones
          de cada visita.
        </li>
        <li>
          El contenido de la página tal como se le mostró. Clarity oculta el texto que se escribe en los campos de los formularios antes de
          enviarlo.
        </li>
        <li>
          El nombre de las acciones que también se envían a Google Analytics, como agregar un producto al carrito o iniciar un pedido, sin
          cantidades ni importes.
        </li>
        <li>Datos técnicos del dispositivo y su ubicación aproximada, calculada a partir de su dirección IP.</li>
      </ul>
      <p>
        Revisamos las grabaciones para encontrar partes del sitio difíciles de usar. No las utilizamos con fines publicitarios ni para
        identificarle personalmente, y no autorizamos a Microsoft a usarlas para publicidad. Microsoft Corporation trata esta información
        por cuenta de PERFECT GENLABS y puede procesarla en servidores ubicados fuera de México, incluidos los Estados Unidos. Puede
        consultar cómo la trata en la{' '}
        <a href="https://www.microsoft.com/es-mx/privacy/privacystatement" target="_blank" rel="noopener">
          Declaración de privacidad de Microsoft
        </a>
        .
      </p>
    </>
  )
}

function CookiesAds() {
  return (
    <>
      <h3>Publicidad (Google Ads)</h3>
      <p>
        Con su aceptación, Google guarda las cookies <code>_gcl_au</code> y <code>_gcl_aw</code> (con duración de hasta 90 días) en este
        sitio, además de cookies propias en los dominios de Google, y la información de navegación que recaba Google Analytics se comparte
        con Google Ads para:
      </p>
      <ul>
        <li>Saber si una visita que llegó desde un anuncio de Google terminó en un pedido (medición de conversiones).</li>
        <li>
          Mostrarle anuncios de PERFECT GENLABS en Google y en sitios asociados a Google, a partir de las secciones y productos que consultó
          (remarketing).
        </li>
      </ul>
      <p>
        Google puede relacionar esta información con su cuenta de Google si inició sesión y activó la personalización de anuncios. Puede
        administrar los anuncios que Google le muestra en{' '}
        <a href="https://myadcenter.google.com/?hl=es-419" target="_blank" rel="noopener">
          Mi Centro de anuncios
        </a>
        .
      </p>
    </>
  )
}

function CookiesTransferencia() {
  return (
    <>
      <h3>Transferencia a Google y cómo cambiar su decisión</h3>
      <p>
        Google LLC trata esta información por cuenta de PERFECT GENLABS y puede procesarla en servidores ubicados fuera de México, incluidos
        los Estados Unidos. Puede consultar cómo Google trata la información en su{' '}
        <a href="https://policies.google.com/privacy?hl=es-419" target="_blank" rel="noopener">
          Política de Privacidad
        </a>{' '}
        y en{' '}
        <a href="https://policies.google.com/technologies/partner-sites?hl=es-419" target="_blank" rel="noopener">
          Cómo utiliza Google la información de los sitios web o aplicaciones que utilizan nuestros servicios
        </a>
        .
      </p>
      <p>
        Puede cambiar su decisión en cualquier momento en{' '}
        <button type="button" className={s.enlace} onClick={reabrirCookies}>
          Configurar cookies
        </button>{' '}
        o con el enlace <b>Cookies</b> al pie del sitio; si retira una finalidad o elige “Rechazar”, se eliminan de su navegador las cookies
        de este sitio que correspondan y, si retira la medición, se detiene Microsoft Clarity. También puede bloquear o borrar las cookies
        desde la configuración de su navegador, o instalar el{' '}
        <a href="https://tools.google.com/dlpage/gaoptout?hl=es" target="_blank" rel="noopener">
          complemento de inhabilitación de Google Analytics
        </a>
        .
      </p>
    </>
  )
}

function UsoInformacion() {
  return (
    <>
      <h2>Uso de la información</h2>
      <p>
        La información solicitada permite a PERFECT GENLABS contactar a los usuarios y potenciales clientes cuando sea necesario para
        completar los procedimientos de compra. Asimismo, PERFECT GENLABS utilizará la información obtenida para:
      </p>
      <ul>
        <li>Procurar un servicio eficiente.</li>
        <li>Informar sobre nuevos productos o servicios relacionados con los adquiridos por el cliente.</li>
        <li>Dar cumplimiento a obligaciones contraídas con nuestros clientes.</li>
        <li>Informar sobre cambios de nuestros productos o servicios.</li>
        <li>Proveer una mejor atención al usuario.</li>
      </ul>
      <p>
        Los datos personales o empresariales proporcionados por el usuario formarán parte de un archivo que contendrá su información. El
        usuario puede modificar su información en cualquier momento escribiendo a <Correo />.
      </p>
    </>
  )
}

function LimitacionUso() {
  return (
    <>
      <h2>Limitación de uso y divulgación de información</h2>
      <p>
        En nuestro programa de notificación de promociones, ofertas y servicios a través de correo electrónico, solo PERFECT GENLABS tiene
        acceso a la información recabada. Este tipo de publicidad se realiza mediante avisos y mensajes promocionales de correo electrónico,
        que solo serán enviados a usted y a aquellos contactos registrados para tal propósito. Puede dejar de recibirlos en cualquier
        momento escribiendo a <Correo />.
      </p>
    </>
  )
}

function DerechosArco() {
  return (
    <>
      <h2>Derechos ARCO (acceso, rectificación, cancelación y oposición)</h2>
      <p>
        El área responsable del manejo y la administración de los datos personales es Servicio al Cliente, a quien puede contactar en el
        correo electrónico <Correo />, en el teléfono <Telefono /> o en {DOMICILIO}.
      </p>
    </>
  )
}

function EjercerArco() {
  return (
    <>
      <h2>Para ejercer sus derechos ARCO y revocar el consentimiento otorgado</h2>
      <p>
        Como titular de datos personales, el usuario podrá ejercer los derechos ARCO (acceso, rectificación, cancelación y oposición al
        tratamiento de sus datos personales) o revocar el consentimiento que haya otorgado a PERFECT GENLABS para el tratamiento de sus
        datos personales, enviando su solicitud al área de Servicio al Cliente al correo electrónico <Correo />.
      </p>
      <p>Dicha solicitud deberá contener por lo menos:</p>
      <ol className={s.incisos}>
        <li>Nombre y domicilio u otro medio para comunicarle la respuesta a su solicitud.</li>
        <li>Los documentos que acrediten su identidad o, en su caso, la representación legal.</li>
        <li>La descripción clara y precisa de los datos personales respecto de los que se solicita ejercer alguno de los derechos ARCO.</li>
        <li>
          En su caso, la manifestación expresa de revocar su consentimiento al tratamiento de sus datos personales y, por tanto, de que no
          se usen.
        </li>
        <li>Cualquier otro elemento que facilite la localización de los datos personales.</li>
      </ol>
      <p>
        Su petición deberá ir acompañada de los fundamentos por los que solicita dicha revocación y de una identificación oficial del
        titular de los datos o de su apoderado. En un plazo máximo de 20 (veinte) días hábiles atenderemos su solicitud y le informaremos
        sobre su procedencia a través del correo electrónico del que provenga la petición. Le pedimos que actualice sus datos cada vez que
        cambien, lo que nos permitirá brindarle un servicio eficiente y personalizado.
      </p>
    </>
  )
}

function TransferenciasTerceros() {
  return (
    <>
      <h2>Transferencias de información con terceros</h2>
      <p>
        PERFECT GENLABS únicamente realiza remisiones de datos para cumplir con las obligaciones contraídas con los clientes, y remite por
        cuenta de PERFECT GENLABS los datos de navegación descritos en la sección de cookies a Google LLC, para su medición estadística y,
        si usted lo acepta, para la medición y personalización de anuncios, y a Microsoft Corporation, solo si usted acepta la medición,
        para su medición estadística. PERFECT GENLABS solo compartirá datos con terceros cuando así lo requiera una orden judicial, para
        cumplir con las disposiciones procesales.
      </p>
    </>
  )
}

function CambiosAviso() {
  return (
    <>
      <h2>Cambios en el aviso de privacidad</h2>
      <p>
        Nos reservamos el derecho de efectuar en cualquier momento modificaciones o actualizaciones al presente aviso de privacidad, para la
        atención de novedades legislativas o jurisprudenciales, políticas internas, nuevos requerimientos para la prestación u ofrecimiento
        de nuestros servicios o productos y prácticas del mercado. Estas modificaciones estarán disponibles al público en esta página.
      </p>
    </>
  )
}

function Aceptacion() {
  return (
    <>
      <h2>Aceptación de los términos</h2>
      <p>
        Si el usuario utiliza los servicios del sitio de PERFECT GENLABS, significa que ha leído, entendido y aceptado los términos de este
        aviso de privacidad.
      </p>
    </>
  )
}

function Autoridad() {
  return (
    <>
      <h2>Autoridad</h2>
      <p>
        Si el usuario considera que han sido vulnerados sus derechos respecto de la protección de datos personales, tiene el derecho de
        acudir a la autoridad correspondiente para defender su ejercicio. La autoridad es la Secretaría Anticorrupción y Buen Gobierno; su
        sitio web es{' '}
        <a href="https://portal-transparencia.buengobierno.gob.mx/proteccion-de-datos-personales/" target="_blank" rel="noopener">
          portal-transparencia.buengobierno.gob.mx
        </a>
        .
      </p>
    </>
  )
}

function UltimaActualizacion() {
  return (
    <>
      <h2>Fecha de la última actualización</h2>
      <p>Este aviso de privacidad fue modificado el {ACTUALIZADO}.</p>
    </>
  )
}

function AvisoPrivacidad() {
  return (
    <>
      <CabeceraSimple />
      <main className={`wrap ${s.aviso}`}>
        <h1>Aviso de privacidad</h1>
        <p className={s.fecha}>Última actualización: {ACTUALIZADO}</p>

        <Responsable />
        <DatosPersonales />
        <CookiesIntro />
        <CookiesUmami />
        <CookiesAnalytics />
        <CookiesClarity />
        <CookiesAds />
        <CookiesTransferencia />
        <UsoInformacion />
        <LimitacionUso />
        <DerechosArco />
        <EjercerArco />
        <TransferenciasTerceros />
        <CambiosAviso />
        <Aceptacion />
        <Autoridad />
        <UltimaActualizacion />
      </main>
      <Footer />
      <CookieBanner />
    </>
  )
}
