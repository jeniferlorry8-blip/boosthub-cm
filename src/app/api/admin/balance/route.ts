import { ok, fail } from '@/lib/http';
import { getBalance } from '@/lib/supplier';
import { getWalletBalance } from '@/lib/mooniepay';
import { getSettings } from '@/lib/settings';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const settings = await getSettings();

    let supplier: { balance: number; currency: string; balanceUsd: number; error?: string };
    try {
      supplier = await getBalance(settings.fx_rate);
    } catch (e) {
      supplier = { balance: 0, currency: 'USD', balanceUsd: 0, error: (e as Error).message };
    }

    let gateway: { balance?: number; currency?: string; error?: string } = {};
    try {
      const w = await getWalletBalance();
      gateway = w ?? {};
    } catch (e) {
      gateway = { error: (e as Error).message };
    }

    const low = supplier.balanceUsd < settings.supplier_low_balance_usd;

    return ok({
      supplier,
      gateway,
      lowBalance: low,
      thresholdUsd: settings.supplier_low_balance_usd,
    });
  } catch (e) {
    return fail(e);
  }
}
