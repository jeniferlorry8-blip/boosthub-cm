import { NextResponse } from 'next/server';
import { mooniepayConfig } from '@/lib/mooniepay';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mp = mooniepayConfig();
  return NextResponse.json({
    ok: true,
    time: new Date().toISOString(),
    paymentMode: mp.mock ? 'mock' : 'live',
    environment: mp.environment,
  });
}
