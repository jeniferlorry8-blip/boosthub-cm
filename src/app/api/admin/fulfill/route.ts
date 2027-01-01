import { ok, fail } from '@/lib/http';
import { fulfillOrder } from '@/lib/orders';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/** Manually (re)push an order to the supplier — used if auto-fulfilment failed. */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const { orderId } = (await req.json()) as { orderId: string };
    const order = await fulfillOrder(orderId);
    return ok(order);
  } catch (e) {
    return fail(e);
  }
}
