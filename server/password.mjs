// Shared by the client, local set-up and tests. Treat the derived value as a credential.
const utf = new TextEncoder()
export function hex(buf) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}
export async function pbkdf(input, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', utf.encode(input), 'PBKDF2', false, ['deriveBits'])
  return hex(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: utf.encode(salt), iterations },
      key,
      256,
    ),
  )
}
export function credential(user, pass) {
  return pbkdf(pass, 'staff-housing:v1:' + user.trim().toLowerCase(), 600000)
}
export async function verifier(proof, salt, secret) {
  if (!secret || secret.length < 32) throw Error('Missing server configuration')
  const key = await crypto.subtle.importKey(
    'raw',
    utf.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, utf.encode(proof))
  return pbkdf(hex(mac), salt, 100000)
}
