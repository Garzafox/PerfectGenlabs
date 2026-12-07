import { config } from '../shared/builders'
import { appError } from '../shared/errors'
import { keyringOf, type Keyring } from './domain/secretBox'

export function channelKeyring(): Keyring {
  const keys = config.channelSecretKeys
  try {
    return keyringOf(keys)
  } catch (error) {
    throw appError('NOT_CONFIGURED', error instanceof Error ? error.message : 'The Channel keyring is not valid.')
  }
}
