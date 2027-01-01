import { ok, fail } from '@/lib/http';
import { getSettings, setSetting } from '@/lib/settings';
import { mooniepayConfig } from '@/lib/mooniepay';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

const EDITABLE = [
  'fx_rate',
  'default_markup_pct',
  'min_order_xaf',
  'gateway_fee_pct',
  'pass_fee_to_customer',
  'supplier_low_balance_usd',
  'mooniepay_default_method',
  'supplier_name',
  'support_email',
  'site_name',
] as const;

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const settings = await getSettings();
    const mp = mooniepayConfig();
    return ok({
      settings,
      paymentMode: mp.mock ? 'mock' : 'live',
      environment: mp.environment,
      supplierUrl: process.env.SUPPLIER_API_URL || '',
      supplierConfigured: Boolean(process.env.SUPPLIER_API_KEY),
      mooniepayConfigured: !mp.mock,
      adminEmail: process.env.ADMIN_EMAIL || '',
    });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const saved: Record<string, unknown> = {};
    for (const key of EDITABLE) {
      if (body[key] !== undefined) {
        await setSetting(key, body[key]);
        saved[key] = body[key];
      }
    }
    return ok({ saved });
  } catch (e) {
    return fail(e);
  }
}
