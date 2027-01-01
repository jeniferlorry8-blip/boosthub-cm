import { ok, fail } from '@/lib/http';
import { requestRefill } from '@/lib/supplier';
import { getOrder } from '@/lib/orders';
import { isAdminRequest } from '@/lib/admin-auth';
import { logSync } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const { orderId } = (await req.json()) as { orderId: string };
    const order = await getOrder(orderId);
    if (!order || !order.supplier_order_id) throw new Error('Order has no supplier id');

    const result = await requestRefill(order.supplier_order_id);
    await logSync('refill', 'ok', `Refill requested for ${order.order_ref}`, { order_ref: order.order_ref });
    return ok({ result });
  } catch (e) {
    await logSync('refill', 'error', (e as Error).message);
    return fail(e);
  }
}
