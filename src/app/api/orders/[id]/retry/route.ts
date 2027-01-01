import { ok, fail } from '@/lib/http';
import { retryPayment } from '@/lib/orders';
import { toPublicPayment } from '@/lib/public';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const payment = await retryPayment(params.id);
    return ok({ payment: toPublicPayment(payment) });
  } catch (e) {
    return fail(e);
  }
}
