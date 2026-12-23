import { authFetch } from './authFetch';

export const INTERNAL_USERNAME_DOMAIN = 'users.nutricalc.local';
export const USERNAME_REGEX = /^[a-z0-9._-]{3,32}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_REGEX.test(normalizeUsername(raw));
}

export function usernameToInternalEmail(rawUsername: string): string {
  const clean = normalizeUsername(rawUsername);
  return `${clean}@${INTERNAL_USERNAME_DOMAIN}`;
}

export function isInternalUsernameEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${INTERNAL_USERNAME_DOMAIN}`);
}

export function extractUsernameFromEmail(email?: string | null): string {
  if (!email) return '';
  const lower = email.trim().toLowerCase();
  const suffix = `@${INTERNAL_USERNAME_DOMAIN}`;
  return lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : '';
}

export function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(8, length)) {
    chars.push(pick(all));
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export interface ServerPasswordHashResult {
  algorithm: string;
  salt: string;
  hash: string;
}

export async function hashPasswordOnServer(password: string): Promise<ServerPasswordHashResult> {
  const resp = await authFetch('/api/auth/hash-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });

  if (!resp.ok) {
    let errMsg = 'שגיאה בהצפנת הסיסמה בשרת';
    try {
      const data = await resp.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return resp.json();
}
