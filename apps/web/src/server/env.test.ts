import { describe, expect, it } from 'vitest'
import { loadServerEnv, parseServerEnv, ServerEnvError } from './env'

describe('server env', () => {
  it('has no archive when the variable is missing or empty', () => {
    expect(parseServerEnv({}).assetsArchive).toBeUndefined()
    expect(parseServerEnv({ ASSETS_ARCHIVE: '' }).assetsArchive).toBeUndefined()
  })

  it('reads the archive folder', () => {
    expect(parseServerEnv({ ASSETS_ARCHIVE: '/data/assets' }).assetsArchive).toBe('/data/assets')
  })

  it('ignores variables that are not in the schema', () => {
    expect(Object.keys(parseServerEnv({ DB_SECRET: 'hunter2' }))).toEqual(['assetsArchive'])
  })

  it('freezes the result', () => {
    expect(Object.isFrozen(parseServerEnv({}))).toBe(true)
  })

  it('fails with one message that names the variable and never shows a value', () => {
    const failing = () => parseServerEnv({ ASSETS_ARCHIVE: 'secret-folder' })
    expect(failing).toThrow(ServerEnvError)
    expect(failing).toThrow(/ASSETS_ARCHIVE/)
    expect(failing).not.toThrow(/secret-folder/)
  })

  it('loads from the real environment', () => {
    expect(loadServerEnv()).toHaveProperty('assetsArchive')
  })
})
