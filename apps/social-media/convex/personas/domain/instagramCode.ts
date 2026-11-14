/* Finds the Instagram confirmation code in a Persona's mail. Instagram puts the 6-digit code in the subject, for
   example "123456 is your Instagram code", and in the text. */

export type MailSummary = { from: string; subject: string; preview: string; receivedAt: string }

export type FoundCode = { code: string; receivedAt: string }

const CODE = /\b(\d{6})\b/

function isFromInstagram(mail: MailSummary): boolean {
  return /instagram|facebookmail|meta/i.test(mail.from)
}

/* The code of the newest Instagram mail that has one, or null. `mails` can be in any order. */
export function findInstagramCode(mails: MailSummary[]): FoundCode | null {
  const newestFirst = [...mails].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  for (const mail of newestFirst) {
    if (!isFromInstagram(mail)) continue
    const match = CODE.exec(mail.subject) ?? CODE.exec(mail.preview)
    if (match) return { code: match[1]!, receivedAt: mail.receivedAt }
  }
  return null
}
