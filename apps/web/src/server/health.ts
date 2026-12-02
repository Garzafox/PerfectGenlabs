import { access, constants } from 'node:fs/promises'

import { loadServerEnv } from './env'

export type CheckStatus = 'ok' | 'degraded' | 'fail' | 'off'

export type Health = Readonly<{ ok: boolean; sha: string; checks: Readonly<Record<string, CheckStatus>> }>

export type HealthInput = Readonly<{
  sha: string
  assetsArchive: string | undefined
  probeDir: (dir: string) => Promise<boolean>
}>

export const readableDir = (dir: string): Promise<boolean> =>
  access(dir, constants.R_OK).then(
    () => true,
    () => false,
  )

export function summarize(sha: string, checks: Readonly<Record<string, CheckStatus>>): Health {
  return { ok: Object.values(checks).every((status) => status !== 'fail'), sha, checks }
}

export async function collectHealth(input: HealthInput): Promise<Health> {
  const assetsArchive: CheckStatus = input.assetsArchive ? ((await input.probeDir(input.assetsArchive)) ? 'ok' : 'degraded') : 'off'
  return summarize(input.sha, { server: 'ok', assetsArchive })
}

export function toResponse(health: Health): Response {
  return Response.json(health, { status: health.ok ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}

export async function healthResponse(sha: string): Promise<Response> {
  const health = await collectHealth({ sha, assetsArchive: loadServerEnv().assetsArchive, probeDir: readableDir })
  return toResponse(health)
}
