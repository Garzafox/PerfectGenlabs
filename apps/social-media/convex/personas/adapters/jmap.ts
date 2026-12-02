import type { MailSummary } from '../domain/instagramCode'

/* Reads the Persona mail through JMAP on the Stalwart server. The catch-all puts the mail of every Persona address
   into one mailbox, so a query filters by the "to" address. */

const SERVER = 'https://mail.perfect-genlabs.com'

export class MailError extends Error {}

type JmapAddress = { email: string }
type JmapEmail = { from?: JmapAddress[]; subject?: string; preview?: string; receivedAt: string }

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) throw new MailError(`${response.url}: HTTP ${response.status}`)
  return await response.json()
}

/* The newest mails sent to `to`, newest first. */
export async function recentMailTo(apiKey: string, to: string, limit: number): Promise<MailSummary[]> {
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
  const session = await json<{ apiUrl: string; primaryAccounts: Record<string, string> }>(
    await fetch(`${SERVER}/jmap/session`, { headers }),
  )
  const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail']
  const { methodResponses } = await json<{ methodResponses: [string, { type?: string; list?: JmapEmail[] }, string][] }>(
    await fetch(session.apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
        methodCalls: [
          ['Email/query', { accountId, filter: { to }, sort: [{ property: 'receivedAt', isAscending: false }], limit }, 'q'],
          [
            'Email/get',
            {
              accountId,
              '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
              properties: ['from', 'subject', 'preview', 'receivedAt'],
            },
            'g',
          ],
        ],
      }),
    }),
  )
  const failed = methodResponses.find(([name]) => name === 'error')
  if (failed) throw new MailError(`JMAP: ${String(failed[1].type)}`)
  const list: JmapEmail[] = methodResponses.find(([name]) => name === 'Email/get')?.[1].list ?? []
  return list.map((mail) => ({
    from: (mail.from ?? []).map((address) => address.email).join(', '),
    subject: mail.subject ?? '',
    preview: mail.preview ?? '',
    receivedAt: mail.receivedAt,
  }))
}
