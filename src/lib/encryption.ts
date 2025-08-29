import crypto from 'crypto';

// Supported encryption algorithms
export type EncryptionAlgorithm = 'aes-256-cbc' | 'rsa' | 'chacha20-poly1305';

// --- Interfaces ---
export interface EncryptionResult {
  encryptedData: string;
  key: string;
  iv?: string; // IV is not used in RSA
  algorithm: EncryptionAlgorithm;
  authTag?: string; // For AEAD ciphers like ChaCha20-Poly1305
}

export interface DecryptionResult {
  decryptedData: Buffer;
}

// --- Key Generation ---

export function generateEncryptionKey(algorithm: EncryptionAlgorithm): string {
  switch (algorithm) {
    case 'aes-256-cbc':
    case 'chacha20-poly1305':
      return crypto.randomBytes(32).toString('hex');
    case 'rsa':
      // For RSA, we generate a key pair. The 'key' will be the private key.
      const { privateKey } = generateRSAKeyPair();
      return privateKey;
    default:
      throw new Error(`Unsupported algorithm for key generation: ${algorithm}`);
  }
}

export function generateRSAKeyPair(): { publicKey: string; privateKey: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });
  return { publicKey, privateKey };
}

// --- Unified Encryption/Decryption Functions ---

export function encrypt(
  fileBuffer: Buffer,
  algorithm: EncryptionAlgorithm,
  publicKey?: string // Optional public key for RSA
): EncryptionResult {
  switch (algorithm) {
    case 'aes-256-cbc':
      return encryptWithAES(fileBuffer);
    case 'chacha20-poly1305':
      return encryptWithChaCha20(fileBuffer);
    case 'rsa':
      if (!publicKey) {
        throw new Error('RSA encryption requires a public key.');
      }
      return encryptWithRSA(fileBuffer, publicKey);
    default:
      throw new Error(`Unsupported encryption algorithm: ${algorithm}`);
  }
}

export function decrypt(
  encryptedDataBase64: string,
  key: string,
  algorithm: EncryptionAlgorithm,
  ivHex?: string,
  authTag?: string,
  privateKey?: string // For RSA decryption
): DecryptionResult {
  switch (algorithm) {
    case 'aes-256-cbc':
      if (!ivHex) throw new Error('AES decryption requires an IV.');
      return decryptWithAES(encryptedDataBase64, key, ivHex);
    case 'chacha20-poly1305':
      if (!ivHex || !authTag) throw new Error('ChaCha20 decryption requires an IV and authTag.');
      return decryptWithChaCha20(encryptedDataBase64, key, ivHex, authTag);
    case 'rsa':
      if (!privateKey) throw new Error('RSA decryption requires a private key.');
      // For RSA, the 'key' is the encryptedSymmetricKey.
      return decryptWithRSA(encryptedDataBase64, key, privateKey);
    default:
      throw new Error(`Unsupported decryption algorithm: ${algorithm}`);
  }
}


// --- Algorithm-Specific Implementations ---

// AES-256-CBC (existing implementation, slightly adapted)
function encryptWithAES(fileBuffer: Buffer): EncryptionResult {
  const key = crypto.randomBytes(32).toString('hex');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key, 'hex'), iv);
  const encryptedData = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);
  return {
    encryptedData: encryptedData.toString('base64'),
    key,
    iv: iv.toString('hex'),
    algorithm: 'aes-256-cbc',
  };
}

function decryptWithAES(encryptedDataBase64: string, key: string, ivHex: string): DecryptionResult {
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key, 'hex'), Buffer.from(ivHex, 'hex'));
  const encryptedData = Buffer.from(encryptedDataBase64, 'base64');
  const decryptedData = Buffer.concat([decipher.update(encryptedData), decipher.final()]);
  return { decryptedData };
}

// ChaCha20-Poly1305
function encryptWithChaCha20(fileBuffer: Buffer): EncryptionResult {
  const key = crypto.randomBytes(32).toString('hex');
  const iv = crypto.randomBytes(12); // 96-bit IV for ChaCha20
  const cipher = crypto.createCipheriv('chacha20-poly1305', Buffer.from(key, 'hex'), iv, {
    authTagLength: 16
  });
  const encryptedData = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedData: encryptedData.toString('base64'),
    key,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    algorithm: 'chacha20-poly1305',
  };
}

function decryptWithChaCha20(encryptedDataBase64: string, key: string, ivHex: string, authTagHex: string): DecryptionResult {
  const decipher = crypto.createDecipheriv('chacha20-poly1305', Buffer.from(key, 'hex'), Buffer.from(ivHex, 'hex'), {
    authTagLength: 16
  });
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const encryptedData = Buffer.from(encryptedDataBase64, 'base64');
  const decryptedData = Buffer.concat([decipher.update(encryptedData), decipher.final()]);
  return { decryptedData };
}

// RSA (Hybrid Encryption)
function encryptWithRSA(fileBuffer: Buffer, publicKey: string): EncryptionResult {
  // 1. Generate a random symmetric key (AES)
  const symmetricKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(16);

  // 2. Encrypt the file with the symmetric key
  const cipher = crypto.createCipheriv('aes-256-cbc', symmetricKey, iv);
  const encryptedFile = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);

  // 3. Encrypt the symmetric key with the RSA public key
  const encryptedSymmetricKey = crypto.publicEncrypt(
    {
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.concat([symmetricKey, iv]) // Combine key and IV for encryption
  );

  // The 'key' stored in the DB will be the encrypted symmetric key
  return {
    encryptedData: encryptedFile.toString('base64'),
    key: encryptedSymmetricKey.toString('base64'),
    algorithm: 'rsa',
  };
}

function decryptWithRSA(encryptedFileBase64: string, encryptedSymmetricKeyBase64: string, privateKey: string): DecryptionResult {
  // 1. Decrypt the symmetric key and IV with the RSA private key
  const encryptedSymmetricKey = Buffer.from(encryptedSymmetricKeyBase64, 'base64');
  const decryptedKeys = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    encryptedSymmetricKey
  );

  const symmetricKey = decryptedKeys.slice(0, 32);
  const iv = decryptedKeys.slice(32);

  // 2. Decrypt the file with the symmetric key
  const decipher = crypto.createDecipheriv('aes-256-cbc', symmetricKey, iv);
  const encryptedFile = Buffer.from(encryptedFileBase64, 'base64');
  const decryptedData = Buffer.concat([decipher.update(encryptedFile), decipher.final()]);

  return { decryptedData };
}


// --- Utility Functions ---

export function calculateSHA256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
