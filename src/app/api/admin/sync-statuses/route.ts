import { ok, fail } from '@/lib/http';
import { syncAllPendingStatuses } from '@/lib/orders';
import { isAdminRequest } from '@/lib/admin-auth';
import { logSync } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const result = await syncAllPendingStatuses();
    await logSync('sync.statuses', 'ok', `checked ${result.checked}, ${result.errors} errors`, result);
    return ok(result);
  } catch (e) {
    return fail(e);
  }
}
