import { createHmac, timingSafeEqual } from 'crypto';

export const ADMIN_COOKIE = 'smm_admin';

function productionAdminConfigured(): boolean {
  return process.env.NODE_ENV !== 'production' || Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
}

function credentials() {
  return {
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    password: process.env.ADMIN_PASSWORD || 'admin',
  };
}

export function checkAdminCredentials(email: string, password: string): boolean {
  if (!productionAdminConfigured()) return false;
  const { email: e, password: p } = credentials();
  const okUser = safeEqual(email, e);
  const okPass = safeEqual(password, p);
  return okUser && okPass;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function signAdminToken(email: string): string {
  const sig = createHmac('sha256', credentials().password).update(`admin.${email}`).digest('base64url');
  return `${Buffer.from(email).toString('base64url')}.${sig}`;
}

export function verifyAdminToken(token: string | null | undefined): boolean {
  if (!productionAdminConfigured() || !token) return false;
  const [emailPart, sig] = token.split('.');
  if (!emailPart || !sig) return false;
  let email = '';
  try {
    email = Buffer.from(emailPart, 'base64url').toString('utf8');
  } catch {
    return false;
  }
  const expected = createHmac('sha256', credentials().password).update(`admin.${email}`).digest('base64url');
  return safeEqual(sig, expected) && safeEqual(email, credentials().email);
}

export function isAdminRequest(req: Request): boolean {
  const cookie = req.headers.get('cookie') || '';
  const match = cookie.match(new RegExp(`${ADMIN_COOKIE}=([^;]+)`));
  return verifyAdminToken(match?.[1] ? decodeURIComponent(match[1]) : null);
}

export function adminCookieHeader(token: string) {
  return `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`;
}
