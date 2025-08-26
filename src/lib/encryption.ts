import crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';

export interface EncryptionResult {
  encryptedData: string;
  iv: string;
  key: string;
}

export interface DecryptionResult {
  decryptedData: Buffer;
}

export function encryptFile(fileBuffer: Buffer, key?: string): EncryptionResult {
  // Generate random key if not provided
  const encryptionKey = key || crypto.randomBytes(32).toString('hex');
  const keyBuffer = Buffer.from(encryptionKey, 'hex');
  
  // Generate random IV
  const iv = crypto.randomBytes(16);
  
  // Create cipher
  const cipher = crypto.createCipheriv(ALGORITHM, keyBuffer, iv);
  
  // Encrypt the data
  const encryptedData = Buffer.concat([
    cipher.update(fileBuffer),
    cipher.final()
  ]);
  
  return {
    encryptedData: encryptedData.toString('base64'),
    iv: iv.toString('hex'),
    key: encryptionKey,
  };
}

export function decryptFile(encryptedDataBase64: string, key: string, ivHex: string): DecryptionResult {
  const encryptedData = Buffer.from(encryptedDataBase64, 'base64');
  const keyBuffer = Buffer.from(key, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  
  // Create decipher
  const decipher = crypto.createDecipheriv(ALGORITHM, keyBuffer, iv);
  
  // Decrypt the data
  const decryptedData = Buffer.concat([
    decipher.update(encryptedData),
    decipher.final()
  ]);
  
  return {
    decryptedData,
  };
}

export function calculateSHA256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString('hex');
}