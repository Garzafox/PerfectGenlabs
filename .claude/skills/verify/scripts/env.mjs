const PORT = /^\d{1,5}$/
const RUN_NAME = /^[A-Za-z0-9._-]+$/

export class VerifyEnvError extends Error {
  constructor(issues) {
    super(['Invalid verify environment:', ...issues.map((issue) => `- ${issue}`)].join('\n'))
    this.name = 'VerifyEnvError'
    this.issues = issues
  }
}

export function parseVerifyEnv(source) {
  const issues = []
  const port = source.VERIFY_PORT || undefined
  const run = source.VERIFY_RUN || undefined
  if (port !== undefined && !PORT.test(port)) issues.push('VERIFY_PORT: use digits only')
  if (run !== undefined && !RUN_NAME.test(run)) issues.push('VERIFY_RUN: use letters, digits, dot, dash and underscore')
  if (issues.length > 0) throw new VerifyEnvError(issues)
  return Object.freeze({ port, run, processEnv: Object.freeze({ ...source }) })
}

export const verifyEnv = parseVerifyEnv(process.env)
