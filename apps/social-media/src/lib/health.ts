export type CheckStatus = 'ok' | 'fail'

export type Health = Readonly<{ ok: boolean; sha: string; checks: Readonly<Record<string, CheckStatus>> }>

export type HealthInput = Readonly<{ sha: string; probeConvex: () => Promise<boolean> }>

const PROBE_TIMEOUT_MS = 3000

export const reachable = (url: string) => (): Promise<boolean> =>
  fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) }).then(
    () => true,
    () => false,
  )

export function summarize(sha: string, checks: Readonly<Record<string, CheckStatus>>): Health {
  return { ok: Object.values(checks).every((status) => status !== 'fail'), sha, checks }
}

export async function collectHealth(input: HealthInput): Promise<Health> {
  const convex: CheckStatus = (await input.probeConvex()) ? 'ok' : 'fail'
  return summarize(input.sha, { server: 'ok', convex })
}

export function toResponse(health: Health): Response {
  return Response.json(health, { status: health.ok ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}
