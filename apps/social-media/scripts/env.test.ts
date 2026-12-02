import { describe, expect, it } from 'vitest'
import { loadScriptEnv, parseScriptEnv, ScriptEnvError } from './env'

describe('script env', () => {
  it('has no extra origins by default', () => {
    expect(parseScriptEnv({}).liveBrowserOrigins).toEqual([])
    expect(parseScriptEnv({ LIVE_BROWSER_ORIGINS: '' }).liveBrowserOrigins).toEqual([])
  })

  it('splits and trims the origin list', () => {
    const env = parseScriptEnv({ LIVE_BROWSER_ORIGINS: 'https://a.example.com, https://b.example.com' })
    expect(env.liveBrowserOrigins).toEqual(['https://a.example.com', 'https://b.example.com'])
  })

  it('freezes the result', () => {
    expect(Object.isFrozen(parseScriptEnv({}))).toBe(true)
  })

  it('fails with one message that names the variable and shows no value', () => {
    const failing = () => parseScriptEnv({ LIVE_BROWSER_ORIGINS: 'secret-value-123' })
    expect(failing).toThrow(ScriptEnvError)
    expect(failing).toThrow(/LIVE_BROWSER_ORIGINS/)
    expect(failing).not.toThrow(/secret-value-123/)
  })

  it('loads from the real environment', () => {
    expect(loadScriptEnv()).toHaveProperty('liveBrowserOrigins')
  })
})
