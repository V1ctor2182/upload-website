import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ALGORITHM = 'aes-256-gcm';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-key-change-this-in-production-32';

// Ensure key is 32 bytes
const getKey = (): Buffer => {
  const key = Buffer.from(ENCRYPTION_KEY);
  if (key.length !== 32) {
    throw new Error('Encryption key must be 32 bytes');
  }
  return key;
};

export interface EncryptedData {
  encrypted: string;
  iv: string;
  authTag: string;
}

/**
 * Encrypt OAuth tokens using AES-256-GCM
 */
export function encryptToken(token: string): EncryptedData {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);

  let encrypted = cipher.update(token, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

/**
 * Decrypt OAuth tokens
 */
export function decryptToken(encryptedData: EncryptedData): string {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKey(),
    Buffer.from(encryptedData.iv, 'hex')
  );

  decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));

  let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Store encrypted token as JSON string
 */
export function encryptTokenForDB(token: string): string {
  return JSON.stringify(encryptToken(token));
}

/**
 * Retrieve and decrypt token from JSON string
 */
export function decryptTokenFromDB(encryptedJson: string): string {
  const encryptedData: EncryptedData = JSON.parse(encryptedJson);
  return decryptToken(encryptedData);
}
