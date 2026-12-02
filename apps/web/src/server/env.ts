import { z } from 'zod'

const schema = z.object({
  ASSETS_ARCHIVE: z
    .string()
    .refine((value) => value.startsWith('/'), 'use an absolute path')
    .optional(),
})

export type ServerEnv = Readonly<{ assetsArchive: string | undefined }>

export class ServerEnvError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(['Invalid server environment:', ...issues.map((issue) => `- ${issue}`)].join('\n'))
    this.name = 'ServerEnvError'
    this.issues = issues
  }
}

export function parseServerEnv(source: Readonly<Record<string, string | undefined>>): ServerEnv {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''))
  const parsed = schema.safeParse(present)
  if (!parsed.success) {
    throw new ServerEnvError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  return Object.freeze({ assetsArchive: parsed.data.ASSETS_ARCHIVE })
}

export function loadServerEnv(): ServerEnv {
  return parseServerEnv(process.env)
}
