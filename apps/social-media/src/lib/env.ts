import { z } from 'zod'

const schema = z.object({
  VITE_CONVEX_URL: z.url(),
  VITE_CONVEX_SITE_URL: z.url(),
})

export type ClientEnv = Readonly<{ convexUrl: string; convexSiteUrl: string }>

export class ClientEnvError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(
      [
        'Invalid client environment. Run `npx convex dev` once, or pass the variables to the build.',
        ...issues.map((issue) => `- ${issue}`),
      ].join('\n'),
    )
    this.name = 'ClientEnvError'
    this.issues = issues
  }
}

export function parseClientEnv(source: Readonly<Record<string, unknown>>): ClientEnv {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''))
  const parsed = schema.safeParse(present)
  if (!parsed.success) {
    throw new ClientEnvError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  return Object.freeze({ convexUrl: parsed.data.VITE_CONVEX_URL, convexSiteUrl: parsed.data.VITE_CONVEX_SITE_URL })
}

export const clientEnv = parseClientEnv(import.meta.env)
