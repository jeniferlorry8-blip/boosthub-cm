import { createHmac, timingSafeEqual } from 'crypto';

/**
 * MooniePay client (https://moonie.gitbook.io/mooniepay).
 *
 * Every request is HMAC-SHA256 signed over:
 *   {publicKey}.{timestamp}.{METHOD}.{path}.{payload}
 * and sent with the four X-TTUM-* headers.
 *
 * If no keys are configured the module runs in MOCK mode so the whole
 * order → pay → fulfil loop can be exercised locally without real money.
 */

const API_BASE = 'https://api.pay.movemoonie.com';

export type MoonieConfig = {
  publicKey: string;
  secretKey: string;
  environment: string;
  webhookSecret: string;
  mock: boolean;
};

export function mooniepayConfig(): MoonieConfig {
  const publicKey = process.env.MOONIEPAY_PUBLIC_KEY || '';
  const secretKey = process.env.MOONIEPAY_SECRET_KEY || '';
  const environment = process.env.MOONIEPAY_ENVIRONMENT || 'sandbox';
  const webhookSecret = process.env.MOONIEPAY_WEBHOOK_SECRET || secretKey;
  const mock = !secretKey || publicKey.startsWith('pk_test_mock') || environment === 'mock';
  return { publicKey, secretKey, environment, webhookSecret, mock };
}

function sign(secret: string, publicKey: string, timestamp: number, method: string, path: string, payload: string): string {
  return createHmac('sha256', secret)
    .update(`${publicKey}.${timestamp}.${method}.${path}.${payload}`)
    .digest('hex');
}

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

async function request<T = any>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  query?: Record<string, string>
): Promise<T> {
  const cfg = mooniepayConfig();
  const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query).toString()}` : '';
  const payloadStr = method === 'GET' ? (qs.replace(/^\?/, '') ?? '') : JSON.stringify(body ?? {});
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sign(cfg.secretKey, cfg.publicKey, timestamp, method, path, payloadStr);

  const res = await fetch(`${API_BASE}${path}${qs}`, {
    method,
    headers: {
      Authorization: cfg.publicKey,
      'X-TTUM-Timestamp': String(timestamp),
      'X-TTUM-Signature': signature,
      'X-TTUM-Environment': cfg.environment,
      'Content-Type': 'application/json',
    },
    body: method === 'GET' ? undefined : payloadStr,
  });

  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`MooniePay returned non-JSON (HTTP ${res.status})`);
  }
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `MooniePay error (HTTP ${res.status})`);
  }
  return json?.data ?? json;
}

export type InitiateArgs = {
  amount: number;
  phone: string;
  email: string;
  firstName: string;
  lastName: string;
  paymentMethod: string;
  externalId: string;
  description: string;
  metadata?: Record<string, unknown>;
};

export async function initiatePayment(args: InitiateArgs): Promise<any> {
  const cfg = mooniepayConfig();
  const payload = {
    payment_method: args.paymentMethod,
    amount: args.amount,
    phone_number: args.phone,
    customer: {
      first_name: args.firstName,
      last_name: args.lastName,
      email: args.email,
      metadata: { order_ref: args.externalId },
    },
    external_id: args.externalId,
    description: args.description,
    metadata: { order_ref: args.externalId, ...(args.metadata ?? {}) },
  };

  if (cfg.mock) {
    return {
      transaction_id: randomId('MOCK'),
      ref: randomId('mockref'),
      external_id: args.externalId,
      type: 'payment',
      status: 'processing',
      amount: args.amount,
      currency: 'XAF',
      description: args.description,
      payment_method: { code: args.paymentMethod, name: 'Mock payment' },
      metadata: payload.metadata,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  return request('POST', '/v1/payments/initiate', payload);
}

export async function retrievePayment(transactionId: string, byExternalId = false): Promise<any> {
  return request('GET', `/v1/payments/${encodeURIComponent(transactionId)}`, undefined, {
    ...(byExternalId ? { identifier_type: 'external_id' } : {}),
  });
}

export async function verifyPayment(transactionId: string): Promise<any> {
  return request('GET', `/v1/payments/${encodeURIComponent(transactionId)}/verify`);
}

export async function getWalletBalance(): Promise<any> {
  const cfg = mooniepayConfig();
  if (cfg.mock) {
    return { balance: 1_000_000, currency: 'XAF', mock: true };
  }
  const data = await request('GET', '/v1/wallets/balance', undefined, { currency: 'XAF' });
  if (Array.isArray(data)) {
    const wallet = data.find((w: any) => w?.currency?.code === 'XAF') ?? data[0];
    return {
      balance: Number(wallet?.available_balance ?? 0),
      currency: wallet?.currency?.code ?? 'XAF',
      wallets: data,
    };
  }
  return data;
}

/** Verify an incoming webhook. `path` is the pathname of your webhook URL. */
export function verifyWebhookSignature(opts: {
  rawBody: string;
  timestamp: string;
  signature: string;
  path: string;
}): boolean {
  const cfg = mooniepayConfig();
  // Mock signatures are only for local development. Production must fail
  // closed when live MooniePay credentials are absent.
  if (cfg.mock) return process.env.NODE_ENV !== 'production';
  const timestamp = Number(opts.timestamp);
  if (!Number.isFinite(timestamp) || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
    return false;
  }
  const expected = sign(cfg.webhookSecret, cfg.publicKey, timestamp, 'POST', opts.path, opts.rawBody);
  const a = Buffer.from(opts.signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function safeEqualString(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export { randomId };
