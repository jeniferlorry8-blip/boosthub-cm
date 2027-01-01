import { db } from './supabase';

export type Settings = {
  site_name: string;
  site_url: string;
  fx_rate: number;
  default_markup_pct: number;
  min_order_xaf: number;
  gateway_fee_pct: number;
  pass_fee_to_customer: boolean;
  supplier_low_balance_usd: number;
  mooniepay_default_method: string;
  supplier_name: string;
  support_email: string;
};

const envDefaults: Settings = {
  site_name: process.env.NEXT_PUBLIC_SITE_NAME || 'BoostHub CM',
  site_url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  fx_rate: Number(process.env.FX_RATE_USD_XAF || 655),
  default_markup_pct: Number(process.env.DEFAULT_MARKUP_PCT || 30),
  min_order_xaf: Number(process.env.MIN_ORDER_XAF || 500),
  gateway_fee_pct: 1.5,
  pass_fee_to_customer: false,
  supplier_low_balance_usd: Number(process.env.SUPPLIER_LOW_BALANCE_USD || 10),
  mooniepay_default_method: process.env.MOONIEPAY_DEFAULT_METHOD || 'momo_cm',
  supplier_name: 'SMM Supplier',
  support_email: '',
};

type SettingsGlobal = typeof globalThis & { __smmPanelSettingsCache?: Settings };
const settingsGlobal = globalThis as SettingsGlobal;

/** Resolved settings: database value wins, then env, then built-in default. */
export async function getSettings(): Promise<Settings> {
  // Share the cache across Next.js route module graphs in development too.
  if (settingsGlobal.__smmPanelSettingsCache) return settingsGlobal.__smmPanelSettingsCache;
  let stored: Record<string, unknown> = {};
  try {
    const { data, error } = await db.from('settings').select('key, value');
    if (!error) {
      for (const row of data ?? []) {
        stored[row.key] = row.value;
      }
    }
  } catch {
    // DB not reachable yet — fall back to env defaults.
  }
  const resolved = { ...envDefaults, ...(stored as Partial<Settings>) };
  settingsGlobal.__smmPanelSettingsCache = resolved;
  return resolved;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  const { error } = await db
    .from('settings')
    // jsonb parameters must contain a JSON document, including for strings and
    // numbers (pg-mem and Postgres both reject a raw unquoted string here).
    .upsert({ key, value: JSON.stringify(value) as never, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw new Error(`Failed to save setting: ${error.message}`);
  delete settingsGlobal.__smmPanelSettingsCache;
}

export function clearSettingsCache(): void {
  delete settingsGlobal.__smmPanelSettingsCache;
}

export async function logSync(
  action: string,
  status: 'ok' | 'error' = 'ok',
  message?: string,
  payload?: unknown
): Promise<void> {
  try {
    await db.from('sync_logs').insert({
      action,
      status,
      message: message ?? null,
      payload: (payload ?? {}) as never,
    });
  } catch {
    // logging must never break the main flow
  }
}
