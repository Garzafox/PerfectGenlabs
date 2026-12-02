import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'

const SHA = /^[0-9a-f]{40}$/

export const UNKNOWN_SHA = 'unknown'

function readText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8').trim()
  } catch {
    return null
  }
}

function refFromPackedRefs(gitDir: string, ref: string): string | null {
  const packed = readText(join(gitDir, 'packed-refs'))
  const line = packed?.split('\n').find((entry) => entry.endsWith(` ${ref}`))
  const sha = line?.split(' ')[0]
  return sha && SHA.test(sha) ? sha : null
}

export function readGitSha(gitDir: string): string | null {
  const head = readText(join(gitDir, 'HEAD'))
  if (head === null) return null
  if (SHA.test(head)) return head
  if (!head.startsWith('ref: ')) return null
  const ref = head.slice('ref: '.length)
  const loose = readText(join(gitDir, ref))
  if (loose !== null && SHA.test(loose)) return loose
  return refFromPackedRefs(gitDir, ref)
}

export function findGitDir(startDir: string): string | null {
  let dir = startDir
  for (;;) {
    const candidate = join(dir, '.git')
    if (existsSync(candidate)) return statSync(candidate).isDirectory() ? candidate : null
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

export function resolveReleaseSha(override: string | undefined, startDir: string): string {
  const given = override?.trim().toLowerCase() ?? ''
  if (SHA.test(given)) return given
  const gitDir = findGitDir(startDir)
  return (gitDir && readGitSha(gitDir)) || UNKNOWN_SHA
}
