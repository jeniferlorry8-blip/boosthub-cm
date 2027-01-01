import { NextResponse } from 'next/server';
import { checkAdminCredentials, signAdminToken, adminCookieHeader, ADMIN_COOKIE } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  if (!checkAdminCredentials(body.email ?? '', body.password ?? '')) {
    return NextResponse.json({ ok: false, error: 'Invalid credentials' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', adminCookieHeader(signAdminToken(body.email!)));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', `${ADMIN_COOKIE}=; Path=/; HttpOnly; Max-Age=0`);
  return res;
}
