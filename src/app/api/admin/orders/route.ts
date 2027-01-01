import { ok, fail } from '@/lib/http';
import { listOrders } from '@/lib/orders';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const status = new URL(req.url).searchParams.get('status') ?? undefined;
    const limit = Number(new URL(req.url).searchParams.get('limit') ?? 100);
    const orders = await listOrders({ status, limit });
    return ok(orders);
  } catch (e) {
    return fail(e);
  }
}
