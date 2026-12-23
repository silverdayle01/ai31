export interface EncryptedBackupEnvelope {
  backupFormat: 'nutricalc_encrypted_backup_v1';
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  meta: {
    createdAt: string;
    scopeGroup: string;
    recipesCount: number;
    foodsCount: number;
    createdByEmail?: string;
    createdByRole?: string;
  };
}

const PBKDF2_ITERATIONS = 250_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedBackupEnvelope(data: unknown): data is EncryptedBackupEnvelope {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.backupFormat === 'nutricalc_encrypted_backup_v1' &&
    obj.alg === 'AES-256-GCM' &&
    typeof obj.salt === 'string' &&
    typeof obj.iv === 'string' &&
    typeof obj.ciphertext === 'string'
  );
}

export async function encryptBackupPayload(
  payload: Record<string, any>,
  password: string
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 6) {
    throw new Error('סיסמת ההצפנה חייבת להכיל לפחות 6 תווים');
  }
  if (!crypto?.subtle) {
    throw new Error('הדפדפן אינו תומך בהצפנת Web Crypto AES-256');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, PBKDF2_ITERATIONS);

  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    plaintextBytes
  );

  return {
    backupFormat: 'nutricalc_encrypted_backup_v1',
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
    meta: {
      createdAt: String(payload.createdAt || new Date().toISOString()),
      scopeGroup: String(payload.scopeGroup || ''),
      recipesCount: Array.isArray(payload.recipes) ? payload.recipes.length : Number(payload.recipesCount || 0),
      foodsCount: Array.isArray(payload.foods) ? payload.foods.length : Number(payload.foodsCount || 0),
      createdByEmail: typeof payload.createdByEmail === 'string' ? payload.createdByEmail : undefined,
      createdByRole: typeof payload.createdByRole === 'string' ? payload.createdByRole : undefined,
    },
  };
}

export async function decryptBackupPayload(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<any> {
  if (!password) {
    throw new Error('יש להזין סיסמת פענוח');
  }
  if (!crypto?.subtle) {
    throw new Error('הדפדפן אינו תומך בפענוח Web Crypto AES-256');
  }

  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const iterations = typeof envelope.iterations === 'number' && envelope.iterations >= 100_000
    ? envelope.iterations
    : PBKDF2_ITERATIONS;

  const key = await deriveAesKey(password, salt, iterations);

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      key,
      ciphertext.buffer as ArrayBuffer
    );
    const jsonText = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(jsonText);
  } catch {
    throw new Error('סיסמת הפענוח שגויה או שקובץ הגיבוי נפגם');
  }
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
