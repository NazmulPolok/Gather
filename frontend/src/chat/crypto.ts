/**
 * Passphrase-encrypted chat backups (Web Crypto: PBKDF2-SHA-256 + AES-256-GCM, random salt and IV).
 *
 * Note: this only protects exported backup files. Messages themselves are NOT end-to-end
 * encrypted; the earlier "E2EE" helpers derived keys from public user ids and were removed.
 */

// Helper: Base64 encode
function bufToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return window.btoa(binary)
}

// Helper: Base64 decode
function base64ToBuf(base64: string): Uint8Array {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Export and encrypt an entire chat history backup file
 */
export async function exportEncryptedBackup(
  messages: any[],
  passphrase: string
): Promise<string> {
  const enc = new TextEncoder()
  const dataStr = JSON.stringify({
    version: '1.0',
    timestamp: new Date().toISOString(),
    messages,
  })

  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)

  const iv = new Uint8Array(12)
  crypto.getRandomValues(iv)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  )

  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 150000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )

  const encryptedBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(dataStr)
  )

  const backupPackage = {
    gather_backup_version: '1.0',
    salt: bufToBase64(salt),
    iv: bufToBase64(iv),
    payload: bufToBase64(encryptedBuf),
  }

  return JSON.stringify(backupPackage, null, 2)
}

/**
 * Decrypt and restore chat history from an encrypted backup string
 */
export async function restoreEncryptedBackup(
  backupJson: string,
  passphrase: string
): Promise<any[]> {
  const parsed = JSON.parse(backupJson)
  if (!parsed.salt || !parsed.iv || !parsed.payload) {
    throw new Error('Invalid backup file format.')
  }

  const salt = base64ToBuf(parsed.salt)
  const iv = base64ToBuf(parsed.iv)
  const payload = base64ToBuf(parsed.payload)

  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  )

  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 150000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  )

  const decryptedBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    payload
  )

  const dec = new TextDecoder()
  const plainText = dec.decode(decryptedBuf)
  const data = JSON.parse(plainText)
  return data.messages || []
}
