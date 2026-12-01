/* Channel secrets: generated passwords, encrypted with AES-256-GCM before they go into the database.
   The key is CHANNEL_SECRET_KEY (32 random bytes in base64), only in the Convex env of each deployment.
   Each value gets a new random 12-byte IV. The Channel ID is the additional data, so an encrypted value copied to
   another Channel does not decrypt. Use these functions only in actions: queries and mutations have a seeded
   random generator. */

/* The key version of new values. Increase it when you add key rotation. */
export const KEY_VERSION = 1

export type SecretBox = { ciphertext: string; iv: string; keyVersion: number }

const KEY_BYTES = 32
const IV_BYTES = 12
const PASSWORD_LENGTH = 20
const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SYMBOLS = '!#$%&*+-=?@_'
const ALPHABET = LOWER + UPPER + DIGITS + SYMBOLS

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}

/* An index in [0, size) with no bias: values above the largest multiple of size are drawn again. */
function randomIndex(size: number): number {
  const limit = 256 - (256 % size)
  const byte = new Uint8Array(1)
  do {
    crypto.getRandomValues(byte)
  } while ((byte[0] ?? 0) >= limit)
  return (byte[0] ?? 0) % size
}

/* A 20-character password with at least one lowercase letter, uppercase letter, digit and symbol. Characters that look
   alike (l, I, O, 0, 1) are not used, because a person can need to type the password on a phone. */
export function generatePassword(): string {
  const sets = [LOWER, UPPER, DIGITS, SYMBOLS]
  const chars = sets.map((set) => set.charAt(randomIndex(set.length)))
  while (chars.length < PASSWORD_LENGTH) chars.push(ALPHABET.charAt(randomIndex(ALPHABET.length)))
  // Fisher-Yates shuffle, so the required characters are not always at the start.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    const atI = chars[i] ?? ''
    chars[i] = chars[j] ?? ''
    chars[j] = atI
  }
  return chars.join('')
}

async function importKey(keyBase64: string): Promise<CryptoKey> {
  const raw = fromBase64(keyBase64)
  if (raw.length !== KEY_BYTES) {
    throw new Error(`CHANNEL_SECRET_KEY must be ${KEY_BYTES} bytes in base64. Make one with \`openssl rand -base64 32\`.`)
  }
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function encryptSecret(plaintext: string, keyBase64: string, additionalData: string): Promise<SecretBox> {
  const key = await importKey(keyBase64)
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(additionalData) },
    key,
    encoder.encode(plaintext),
  )
  return { ciphertext: toBase64(new Uint8Array(sealed)), iv: toBase64(iv), keyVersion: KEY_VERSION }
}

/* Throws when the key, the IV or the additional data is wrong, or when someone changed the ciphertext. */
export async function decryptSecret(box: SecretBox, keyBase64: string, additionalData: string): Promise<string> {
  if (box.keyVersion !== KEY_VERSION) {
    throw new Error(`This secret uses key version ${box.keyVersion}. Only version ${KEY_VERSION} is known.`)
  }
  const key = await importKey(keyBase64)
  const opened = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(box.iv), additionalData: encoder.encode(additionalData) },
    key,
    fromBase64(box.ciphertext),
  )
  return decoder.decode(opened)
}
