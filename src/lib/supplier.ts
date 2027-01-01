/**
 * Generic SMM supplier adapter for the industry-standard "v2" panel API.
 *
 * Works with SMMLIN, SMMExclusive, 9SMM, Jeskie Panel, FollowerPanel,
 * JustAnotherPanel and the vast majority of reseller panels. Actions used:
 * services, add, status, balance, refill.
 *
 * Supplier rates are normalized to USD per 1,000 when services are synced.
 * This keeps the existing storefront pricing and order schema unchanged while
 * allowing suppliers whose base currency is XAF (for example Jeskie Cameroon).
 */

export class SupplierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupplierError';
  }
}

export type SupplierService = {
  id: string;
  name: string;
  type: string;
  category: string;
  /** Normalized USD cost per 1,000, used by the existing pricing code. */
  rate: number;
  /** Original supplier rate and currency, retained for sync logging/debugging. */
  sourceRate?: number;
  sourceCurrency?: string;
  min: number;
  max: number;
  dripfeed: boolean;
  refill: string;
};

export type SupplierBalance = {
  balance: number;
  currency: string;
  /** USD equivalent, used for low-balance warnings. */
  balanceUsd: number;
};

export type SupplierServiceOptions = {
  fxRate?: number;
  /** Override when the supplier does not identify its service currency. */
  rateCurrency?: string;
};

function cfg() {
  const base = (process.env.SUPPLIER_API_URL || 'https://jeskieinc.com/api/v2').replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production') {
    try {
      const hostname = new URL(base).hostname.toLowerCase();
      if (['localhost', '127.0.0.1', '::1'].includes(hostname) || hostname.endsWith('.local')) {
        throw new SupplierError('A public supplier API URL is required in production.');
      }
    } catch (error) {
      if (error instanceof SupplierError) throw error;
      throw new SupplierError('SUPPLIER_API_URL must be a valid public URL in production.');
    }
  }
  return {
    base,
    key: process.env.SUPPLIER_API_KEY || '',
    mode: (process.env.SUPPLIER_HTTP_MODE || 'post').toLowerCase(),
    rateCurrency: (process.env.SUPPLIER_RATE_CURRENCY || '').trim().toUpperCase(),
    fxRate: Number(process.env.FX_RATE_USD_XAF || 655),
  };
}

function num(value: unknown): number {
  const n = parseFloat(String(value ?? '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function int(value: unknown): number {
  const n = parseInt(String(value ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
}

function normalizeCurrency(value: unknown, fallback = 'USD'): string {
  const raw = String(value ?? fallback ?? 'USD').trim().toUpperCase();
  if (['XAF', 'FCFA', 'CFA', 'CFA francs', 'CFA FRANCS'].includes(raw)) return 'XAF';
  if (['USD', 'US$', 'DOLLAR', 'DOLLARS'].includes(raw)) return 'USD';
  return raw || 'USD';
}

function toUsd(amount: number, currency: string, fxRate: number): number {
  if (currency === 'USD') return amount;
  if (currency === 'XAF') {
    const rate = Number(fxRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new SupplierError('A positive FX_RATE_USD_XAF is required to convert XAF supplier rates');
    }
    return amount / rate;
  }
  throw new SupplierError(`Unsupported supplier currency: ${currency}`);
}

async function call(action: string, params: Record<string, string | number> = {}): Promise<any> {
  const { base, key, mode } = cfg();
  if (!base) throw new SupplierError('SUPPLIER_API_URL is not configured');
  if (!key) throw new SupplierError('SUPPLIER_API_KEY is not configured');

  const body = new URLSearchParams({ key, action, ...params } as Record<string, string>);
  const qs = body.toString();

  let res: Response;
  try {
    res =
      mode === 'get'
        ? await fetch(`${base}?${qs}`, { method: 'GET', headers: { Accept: 'application/json' } })
        : await fetch(base, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
            body: qs,
          });
  } catch (e) {
    throw new SupplierError(`Supplier unreachable: ${(e as Error).message}`);
  }

  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new SupplierError(`Supplier returned non-JSON (HTTP ${res.status})`);
  }

  if (!res.ok) {
    throw new SupplierError(json?.error_msg || json?.message || `Supplier returned HTTP ${res.status}`);
  }
  if (json && json.error !== undefined && json.error !== false && json.error !== 'false' && json.error !== null) {
    throw new SupplierError(String(json.error_msg || json.message || json.error));
  }
  return json;
}

function normalizeService(raw: any, opts: SupplierServiceOptions = {}): SupplierService {
  const config = cfg();
  const sourceRate = num(raw?.rate ?? raw?.price ?? raw?.cost);
  const sourceCurrency = normalizeCurrency(
    raw?.currency ??
      raw?.rate_currency ??
      raw?.rateCurrency ??
      opts.rateCurrency ??
      config.rateCurrency ??
      'USD'
  );

  return {
    id: String(raw?.service ?? raw?.service_id ?? raw?.serviceId ?? raw?.id ?? ''),
    name: String(raw?.name ?? raw?.service_name ?? ''),
    type: String(raw?.type ?? ''),
    category: String(raw?.category ?? raw?.platform ?? ''),
    rate: toUsd(sourceRate, sourceCurrency, opts.fxRate ?? config.fxRate),
    sourceRate,
    sourceCurrency,
    min: int(raw?.min ?? raw?.minimum ?? 0),
    max: int(raw?.max ?? raw?.maximum ?? 0),
    dripfeed: ['1', 'true', 'True', true].includes(raw?.dripfeed ?? raw?.drip_feed),
    refill: String(raw?.refill ?? ''),
  };
}

export async function getServices(opts: SupplierServiceOptions = {}): Promise<SupplierService[]> {
  const json = await call('services');
  const arr = Array.isArray(json) ? json : json?.services ?? json?.data ?? [];
  if (!Array.isArray(arr)) throw new SupplierError('Unexpected services payload');
  return arr.map((service) => normalizeService(service, opts)).filter((s) => s.id && s.name);
}

export async function addOrder(opts: {
  serviceId: string;
  link: string;
  quantity: number;
  comments?: string;
  username?: string;
}): Promise<string> {
  const params: Record<string, string | number> = {
    service: opts.serviceId,
    link: opts.link,
    quantity: opts.quantity,
  };
  if (opts.comments) params.comments = opts.comments;
  if (opts.username) params.username = opts.username;

  const json = await call('add', params);
  const id = json?.order ?? json?.order_id ?? json?.orderId ?? json?.id;
  if (id === undefined || id === null || id === '') {
    throw new SupplierError('Supplier did not return an order id');
  }
  return String(id);
}

export async function getOrderStatus(orderId: string): Promise<{ status: string; remains: number; startCount: number }> {
  const json = await call('status', { order: orderId });
  return {
    status: String(json?.status ?? '').toLowerCase().trim(),
    remains: int(json?.remains),
    startCount: int(json?.start_count),
  };
}

export async function getBalance(fxRate?: number): Promise<SupplierBalance> {
  const json = await call('balance');
  const balance = num(json?.balance ?? json?.data?.balance);
  const currency = normalizeCurrency(
    json?.currency ?? json?.data?.currency ?? cfg().rateCurrency ?? 'USD'
  );
  return {
    balance,
    currency,
    balanceUsd: toUsd(balance, currency, fxRate ?? cfg().fxRate),
  };
}

export async function requestRefill(orderId: string): Promise<unknown> {
  return call('refill', { order: orderId });
}

/** Local test double: scripts/mock-supplier.mjs */
export const SUPPLIER_MODES = ['post', 'get'] as const;
