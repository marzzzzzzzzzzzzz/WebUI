import { randomBytes } from 'crypto';
import { PoolClient } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { hashPassword, verifyPassword, encryptString, decryptString } from '../encryption';
import { getConfig } from '../config';
import { query, withTransaction } from '../database';

export interface User {
  id: string;
  username: string;
  email_iv: string;
  email_tag: string;
  email_ciphertext: string;
  password_hash: string;
  salt: Buffer;
  role: string;
  created_at: Date;
}

const cfg = getConfig();

/**
 * Create a new user.  Generates a random salt, hashes the password with
 * Argon2id and the global pepper, encrypts the email address using AES‑GCM,
 * and inserts the record into the database.  Returns the created user ID.
 */
export async function createUser(username: string, email: string, password: string): Promise<string> {
  return withTransaction(async (client: PoolClient) => {
    const id = uuidv4();
    const salt = randomBytes(16);
    const passwordHash = await hashPassword(password, salt, cfg.pepper);
    const encrypted = encryptString(email.toLowerCase(), cfg.dek);
    const role = 'member';
    const text = `INSERT INTO users (id, username, email_iv, email_tag, email_ciphertext, password_hash, salt, role)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`;
    const params = [id, username, encrypted.iv, encrypted.tag, encrypted.ciphertext, passwordHash, salt, role];
    await client.query(text, params);
    return id;
  });
}

/**
 * Find a user by username.  Returns undefined if not found.
 */
export async function findUserByUsername(username: string): Promise<User | undefined> {
  const res = await query<User>('SELECT * FROM users WHERE username = $1', [username]);
  return res.rows[0];
}

/**
 * Verify that a supplied password matches the stored hash for the given user.
 */
export async function checkPassword(user: User, password: string): Promise<boolean> {
  return verifyPassword(user.password_hash, password, user.salt, cfg.pepper);
}

/**
 * Decrypt the email address of a user.  Note that decryption should only occur
 * when absolutely necessary (e.g. sending system emails).  For privacy, the
 * decrypted value is never stored in memory longer than needed.
 */
export function getDecryptedEmail(user: User): string {
  return decryptString({ iv: user.email_iv, tag: user.email_tag, ciphertext: user.email_ciphertext }, cfg.dek);
}