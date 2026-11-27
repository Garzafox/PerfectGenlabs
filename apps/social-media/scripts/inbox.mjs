// Reads the catch-all inbox (inbox@creators.perfect-genlabs.com) through JMAP, with the API key from secrets.sops.env.
//   pnpm --filter @perfect-genlabs/social-media inbox          the 20 newest emails
//   pnpm --filter @perfect-genlabs/social-media inbox 3        the text of email number 3 in that list
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SERVIDOR = 'https://mail.perfect-genlabs.com'
const LIMITE = 20

// sops decrypts to stdout only, so the key never touches the disk.
const secretos = fileURLToPath(new URL('../secrets.sops.env', import.meta.url))
const { STALWART_API_KEY: clave } = JSON.parse(execFileSync('sops', ['decrypt', '--output-type', 'json', secretos], { encoding: 'utf8' }))
const cabeceras = { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' }

const sesion = await fetch(`${SERVIDOR}/jmap/session`, { headers: cabeceras }).then(respuesta)
const cuenta = sesion.primaryAccounts['urn:ietf:params:jmap:mail']

async function jmap(llamadas) {
  const { methodResponses } = await fetch(sesion.apiUrl, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify({ using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'], methodCalls: llamadas }),
  }).then(respuesta)
  const error = methodResponses.find(([nombre]) => nombre === 'error')
  if (error) throw new Error(`JMAP: ${error[1].type} ${error[1].description ?? ''}`)
  return methodResponses
}

async function respuesta(r) {
  if (!r.ok) throw new Error(`${r.url}: HTTP ${r.status}`)
  return r.json()
}

const direcciones = (lista) => (lista ?? []).map((d) => d.email).join(', ')

// Email/query gives the IDs, newest first; Email/get reads them in the same request through a back-reference.
const [, [, { list: correos }]] = await jmap([
  ['Email/query', { accountId: cuenta, sort: [{ property: 'receivedAt', isAscending: false }], limit: LIMITE }, 'q'],
  [
    'Email/get',
    {
      accountId: cuenta,
      '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
      properties: ['receivedAt', 'from', 'to', 'subject', 'preview'],
    },
    'g',
  ],
])

const numero = Number(process.argv[2])
if (!numero) {
  if (correos.length === 0) console.log('The inbox is empty.')
  correos.forEach((c, i) => {
    console.log(`${String(i + 1).padStart(2)}  ${c.receivedAt}  ${direcciones(c.from)} → ${direcciones(c.to)}`)
    console.log(`    ${c.subject ?? '(no subject)'}`)
  })
} else {
  const elegido = correos[numero - 1]
  if (!elegido) {
    console.error(`No email number ${numero}: the list has ${correos.length}.`)
    process.exit(1)
  }
  const [
    [
      ,
      {
        list: [correo],
      },
    ],
  ] = await jmap([
    [
      'Email/get',
      {
        accountId: cuenta,
        ids: [elegido.id],
        properties: ['receivedAt', 'from', 'to', 'subject', 'textBody', 'bodyValues'],
        fetchTextBodyValues: true,
      },
      'g',
    ],
  ])
  console.log(`From:    ${direcciones(correo.from)}`)
  console.log(`To:      ${direcciones(correo.to)}`)
  console.log(`Date:    ${correo.receivedAt}`)
  console.log(`Subject: ${correo.subject ?? '(no subject)'}\n`)
  console.log(correo.textBody.map((parte) => correo.bodyValues[parte.partId]?.value ?? '').join('\n'))
}
