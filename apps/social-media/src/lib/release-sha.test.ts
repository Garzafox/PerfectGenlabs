import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findGitDir, readGitSha, resolveReleaseSha, UNKNOWN_SHA } from './release-sha'

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'release-sha-'))
  mkdirSync(join(root, '.git', 'refs', 'heads'), { recursive: true })
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const gitFile = (name: string, text: string) => writeFileSync(join(root, '.git', name), text)

describe('readGitSha', () => {
  it('reads a detached HEAD', () => {
    gitFile('HEAD', `${SHA_A}\n`)
    expect(readGitSha(join(root, '.git'))).toBe(SHA_A)
  })

  it('follows a loose ref', () => {
    gitFile('HEAD', 'ref: refs/heads/staging\n')
    gitFile('refs/heads/staging', `${SHA_A}\n`)
    expect(readGitSha(join(root, '.git'))).toBe(SHA_A)
  })

  it('follows a packed ref', () => {
    gitFile('HEAD', 'ref: refs/heads/staging\n')
    gitFile('packed-refs', `# pack-refs\n${SHA_B} refs/remotes/origin/main\n${SHA_A} refs/heads/staging\n`)
    expect(readGitSha(join(root, '.git'))).toBe(SHA_A)
  })

  it('returns null when the ref is missing or the text is not a commit', () => {
    gitFile('HEAD', 'ref: refs/heads/staging\n')
    expect(readGitSha(join(root, '.git'))).toBeNull()
    gitFile('HEAD', 'not a commit\n')
    expect(readGitSha(join(root, '.git'))).toBeNull()
  })

  it('returns null when there is no HEAD', () => {
    expect(readGitSha(join(root, 'missing'))).toBeNull()
  })
})

describe('resolveReleaseSha', () => {
  it('prefers the override', () => {
    gitFile('HEAD', `${SHA_A}\n`)
    expect(resolveReleaseSha(SHA_B.toUpperCase(), root)).toBe(SHA_B)
  })

  it('ignores an override that is not a commit', () => {
    gitFile('HEAD', `${SHA_A}\n`)
    expect(resolveReleaseSha('latest', root)).toBe(SHA_A)
    expect(resolveReleaseSha('', root)).toBe(SHA_A)
  })

  it('looks in parent folders for the git folder', () => {
    gitFile('HEAD', `${SHA_A}\n`)
    const app = join(root, 'apps', 'web')
    mkdirSync(app, { recursive: true })
    expect(findGitDir(app)).toBe(join(root, '.git'))
    expect(resolveReleaseSha(undefined, app)).toBe(SHA_A)
  })

  it('stops at a git file, as in a worktree, and does not use the parent repository', () => {
    gitFile('HEAD', `${SHA_A}\n`)
    const inner = join(root, 'worktree')
    mkdirSync(inner)
    writeFileSync(join(inner, '.git'), 'gitdir: /elsewhere\n')
    expect(findGitDir(inner)).toBeNull()
    expect(resolveReleaseSha(undefined, inner)).toBe(UNKNOWN_SHA)
  })

  it('reports unknown when no source has a commit', () => {
    rmSync(join(root, '.git'), { recursive: true })
    expect(resolveReleaseSha(undefined, root)).toBe(UNKNOWN_SHA)
  })
})
