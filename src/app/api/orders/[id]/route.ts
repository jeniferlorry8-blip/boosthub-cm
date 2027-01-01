import { ok, fail } from '@/lib/http';
import { getOrder, syncPaymentStatus } from '@/lib/orders';
import { toPublicOrder } from '@/lib/public';
import { mooniepayConfig } from '@/lib/mooniepay';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/**
 * Order status. The id is an unguessable UUID, so no login is required —
 * but personal data is masked for non-admin callers.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    // Webhook first; direct verification is a fallback when a webhook was missed.
    await syncPaymentStatus(params.id);
    const order = await getOrder(params.id);
    if (!order) return fail(new Error('Order not found'));

    const admin = isAdminRequest(req);
    return ok({
      order: admin ? order : toPublicOrder(order),
      paymentMode: mooniepayConfig().mock ? 'mock' : 'live',
    });
  } catch (e) {
    return fail(e);
  }
}
