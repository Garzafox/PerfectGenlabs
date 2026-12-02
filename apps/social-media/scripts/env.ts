import { z } from 'zod'

const origins = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ''),
  )
  .pipe(z.array(z.url()))

const schema = z.object({
  LIVE_BROWSER_ORIGINS: origins.default([]),
})

export type ScriptEnv = Readonly<{ liveBrowserOrigins: readonly string[] }>

export class ScriptEnvError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(['Invalid script environment:', ...issues.map((issue) => `- ${issue}`)].join('\n'))
    this.name = 'ScriptEnvError'
    this.issues = issues
  }
}

export function parseScriptEnv(source: Readonly<Record<string, string | undefined>>): ScriptEnv {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''))
  const parsed = schema.safeParse(present)
  if (!parsed.success) {
    throw new ScriptEnvError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  return Object.freeze({ liveBrowserOrigins: Object.freeze(parsed.data.LIVE_BROWSER_ORIGINS) })
}

export function loadScriptEnv(): ScriptEnv {
  return parseScriptEnv(process.env)
}
