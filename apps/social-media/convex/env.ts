import { z } from 'zod'

const schema = z.object({
  SITE_URL: z.url().optional(),
})

export type ConvexEnv = Readonly<{ siteUrl: string | undefined }>

export class ConvexEnvError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(['Invalid Convex environment:', ...issues.map((issue) => `- ${issue}`)].join('\n'))
    this.name = 'ConvexEnvError'
    this.issues = issues
  }
}

export function parseConvexEnv(source: Readonly<Record<string, string | undefined>>): ConvexEnv {
  const present = Object.fromEntries(
    schema.keyof().options.flatMap((name) => {
      const value = source[name]
      return value === undefined || value === '' ? [] : [[name, value]]
    }),
  )
  const parsed = schema.safeParse(present)
  if (!parsed.success) {
    throw new ConvexEnvError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  return Object.freeze({ siteUrl: parsed.data.SITE_URL })
}

export function convexEnv(): ConvexEnv {
  return parseConvexEnv(process.env)
}
