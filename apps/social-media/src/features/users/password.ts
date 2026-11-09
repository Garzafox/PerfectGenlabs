/* Letters and digits that are easy to read aloud and to type: no 0/O, 1/l/I. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/* A temporary password for a new user or a reset. 16 characters from 55 give about 92 bits. */
export function temporaryPassword(
  length = 16,
  randomBytes: (size: number) => Uint8Array = (size) => crypto.getRandomValues(new Uint8Array(size)),
) {
  const limit = 256 - (256 % ALPHABET.length)
  let password = ''
  while (password.length < length) {
    for (const byte of randomBytes(length)) {
      /* Bytes at or above `limit` are skipped, so each character has the same chance. */
      if (byte < limit && password.length < length) {
        password += ALPHABET[byte % ALPHABET.length]
      }
    }
  }
  return password
}
