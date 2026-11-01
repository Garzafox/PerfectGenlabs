import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { buscarArchivado } from './archivo'

let dir: string

beforeAll(async () => {
  const raiz = await mkdtemp(join(tmpdir(), 'archivo-'))
  dir = join(raiz, 'assets')
  await mkdir(dir)
  await writeFile(join(dir, 'Footer-B8nSJYWP.css'), '.footer{}')
  await writeFile(join(dir, 'index-CwsuvWQU.js'), 'export{}')
  await writeFile(join(raiz, 'secreto.txt'), 'no')
})

describe('buscarArchivado', () => {
  it('serves a stylesheet from an earlier build', async () => {
    const a = await buscarArchivado(dir, '/assets/Footer-B8nSJYWP.css')
    expect(a?.tipo).toBe('text/css; charset=utf-8')
    expect(String(a?.cuerpo)).toBe('.footer{}')
  })

  it('serves scripts with their type', async () => {
    expect((await buscarArchivado(dir, '/assets/index-CwsuvWQU.js'))?.tipo).toBe('text/javascript; charset=utf-8')
  })

  it('misses what no build ever shipped', async () => {
    expect(await buscarArchivado(dir, '/assets/styles-OLDHASH0.css')).toBeNull()
  })

  it('only answers under /assets/', async () => {
    expect(await buscarArchivado(dir, '/Footer-B8nSJYWP.css')).toBeNull()
  })

  it('never leaves the archive', async () => {
    expect(await buscarArchivado(dir, '/assets/../secreto.txt')).toBeNull()
    expect(await buscarArchivado(dir, '/assets/%2e%2e%2fsecreto.txt')).toBeNull()
    expect(await buscarArchivado(dir, '/assets/sub/Footer-B8nSJYWP.css')).toBeNull()
  })
})
