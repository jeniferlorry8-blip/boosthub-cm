import { NextResponse } from 'next/server';
import { ApiError } from './orders';

export function ok(data: unknown, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(error: unknown) {
  if (error instanceof Error && error.message === 'Unauthorized') {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (error instanceof ApiError) {
    return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : 'Unexpected error';
  console.error('[api]', error);
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  return req.json() as Promise<T>;
}
