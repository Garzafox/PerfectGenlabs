import { describe, expect, it } from 'vitest'

import { findInstagramCode, type MailSummary } from './instagramCode'

const mail = (subject: string, receivedAt: string, from = 'Instagram <security@mail.instagram.com>', preview = ''): MailSummary => ({
  from,
  subject,
  preview,
  receivedAt,
})

describe('findInstagramCode', () => {
  it('reads the code from the subject', () => {
    expect(findInstagramCode([mail('482913 is your Instagram code', '2026-11-12T22:00:00Z')])).toEqual({
      code: '482913',
      receivedAt: '2026-11-12T22:00:00Z',
    })
  })

  it('takes the newest code', () => {
    const mails = [
      mail('111111 is your Instagram code', '2026-11-12T21:00:00Z'),
      mail('222222 is your Instagram code', '2026-11-12T22:00:00Z'),
    ]
    expect(findInstagramCode(mails)?.code).toBe('222222')
  })

  it('reads the preview when the subject has no code', () => {
    expect(findInstagramCode([mail('Confirm your email', '2026-11-12T22:00:00Z', undefined, 'Your code is 735201.')])?.code).toBe('735201')
  })

  it('ignores mail from other senders and mail with no code', () => {
    expect(findInstagramCode([mail('123456 is your code', '2026-11-12T22:00:00Z', 'someone@example.com')])).toBeNull()
    expect(findInstagramCode([mail('Welcome to Instagram', '2026-11-12T22:00:00Z')])).toBeNull()
  })
})
