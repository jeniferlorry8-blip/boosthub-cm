import { ok, fail } from '@/lib/http';
import { syncAllPendingStatuses, syncAllPendingPayments } from '@/lib/orders';
import { getBalance } from '@/lib/supplier';
import { getSettings, logSync } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * Scheduled job. Call it from any external cron (cron-job.org, GitHub Actions,
 * Netlify scheduled function, ...) every few minutes:
 *
 *   GET https://your-site/api/cron/sync?secret=CRON_SECRET
 */
export async function GET(req: Request) {
  const secret = new URL(req.url).searchParams.get('secret') ?? '';
  const expected = process.env.CRON_SECRET || '';
  if (!expected || secret !== expected) return fail(new Error('Unauthorized'));

  try {
    const settings = await getSettings();
    const paymentSync = await syncAllPendingPayments();
    const sync = await syncAllPendingStatuses();

    let supplier: { balance: number; currency: string; balanceUsd: number; error?: string };
    try {
      supplier = await getBalance(settings.fx_rate);
    } catch (e) {
      supplier = { balance: 0, currency: 'USD', balanceUsd: 0, error: (e as Error).message };
    }

    const low = supplier.balanceUsd < settings.supplier_low_balance_usd;
    if (low) {
      await logSync(
        'balance.low',
        'error',
        `Supplier balance ${supplier.balance} ${supplier.currency} (about $${supplier.balanceUsd.toFixed(2)}) is below $${settings.supplier_low_balance_usd}`,
        supplier
      );
    }

    return ok({ paymentSync, sync, supplier, lowBalance: low });
  } catch (e) {
    return fail(e);
  }
}
