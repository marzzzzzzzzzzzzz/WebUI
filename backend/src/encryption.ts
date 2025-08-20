import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';
import * as argon2 from 'argon2';

/**
 * Argon2id password hashing with an injected pepper.  The pepper must be kept
 * secret and stored separately from the database.  Parameters follow the
 * RFC 9106 second recommended option (t=3, p=4, m=64 MiB)【989359324910481†L904-L912】.
 */
export async function hashPassword(password: string, salt: Buffer, pepper: string): Promise<string> {
  const toHash = Buffer.concat([Buffer.from(password, 'utf8'), Buffer.from(pepper, 'utf8')]);
  return await argon2.hash(toHash, {
    type: argon2.argon2id,
    memoryCost: 64 * 1024, // 64 MiB in KiB
    timeCost: 3,
    parallelism: 4,
    salt,
  });
}

export async function verifyPassword(hash: string, password: string, salt: Buffer, pepper: string): Promise<boolean> {
  const toHash = Buffer.concat([Buffer.from(password, 'utf8'), Buffer.from(pepper, 'utf8')]);
  return await argon2.verify(hash, toHash, { salt });
}

/**
 * Encrypt a string (e.g. email address) using AES‑256‑GCM.  The caller must
 * provide a 32‑byte data encryption key (DEK) as a hex string.  Returns the
 * initialization vector, authentication tag and ciphertext, all hex‑encoded.
 */
export function encryptString(value: string, dekHex: string): { iv: string; tag: string; ciphertext: string } {
  const key = Buffer.from(dekHex, 'hex');
  const iv = randomBytes(12); // 96‑bit IV for GCM
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
  };
}

/**
 * Decrypts a string previously encrypted with encryptString.  The caller must
 * supply the same DEK and the returned IV and tag.
 */
export function decryptString(
  encrypted: { iv: string; tag: string; ciphertext: string },
  dekHex: string,
): string {
  const key = Buffer.from(dekHex, 'hex');
  const iv = Buffer.from(encrypted.iv, 'hex');
  const tag = Buffer.from(encrypted.tag, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}