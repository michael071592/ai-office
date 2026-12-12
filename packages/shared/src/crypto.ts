import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // recommended for GCM

function getKey(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY must be 32 bytes (base64-encoded)');
  }
  return key;
}

export interface EncryptedPayload {
  encryptedValue: string; // base64
  nonce: string; // base64
}

export function encrypt(plaintext: string, keyBase64: string): EncryptedPayload {
  const key = getKey(keyBase64);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Store ciphertext + tag together.
  const packed = Buffer.concat([ciphertext, tag]);
  return {
    encryptedValue: packed.toString('base64'),
    nonce: iv.toString('base64'),
  };
}

export function decrypt(payload: EncryptedPayload, keyBase64: string): string {
  const key = getKey(keyBase64);
  const iv = Buffer.from(payload.nonce, 'base64');
  const packed = Buffer.from(payload.encryptedValue, 'base64');
  if (packed.length < 16) {
    throw new Error('Encrypted payload is too short');
  }
  const tag = packed.subarray(packed.length - 16);
  const ciphertext = packed.subarray(0, packed.length - 16);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

export function generateEncryptionKey(): string {
  return randomBytes(32).toString('base64');
}
