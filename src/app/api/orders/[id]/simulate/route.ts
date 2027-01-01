import { NextResponse } from 'next/server';
import { mooniepayConfig, randomId } from '@/lib/mooniepay';
import { db } from '@/lib/supabase';
import { getOrder, handlePaymentCompleted } from '@/lib/orders';
import { toPublicOrder, toPublicPayment } from '@/lib/public';

export const dynamic = 'force-dynamic';

/**
 * Dev-only helper: simulates the buyer approving the mobile-money prompt.
 * Only works while MooniePay is unconfigured (mock mode) so it can never
 * affect a live store.
 */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  if (process.env.NODE_ENV === 'production' || !mooniepayConfig().mock) {
    return NextResponse.json({ ok: false, error: 'Simulation requires local mock payment mode' }, { status: 400 });
  }
  const order = await getOrder(params.id);
  if (!order) return NextResponse.json({ ok: false, error: 'Order not found' }, { status: 404 });
  if (order.status !== 'pending_payment') {
    return NextResponse.json({ ok: false, error: 'Order is not awaiting payment' }, { status: 400 });
  }
  if (!order.payment_id) {
    return NextResponse.json({ ok: false, error: 'Order has no payment' }, { status: 400 });
  }

  const { data: payment, error } = await db
    .from('payments')
    .update({ status: 'completed', gateway_tx_id: randomId('MOCK'), updated_at: new Date().toISOString() })
    .eq('id', order.payment_id)
    .select()
    .single();

  if (error || !payment) {
    return NextResponse.json({ ok: false, error: error?.message ?? 'update failed' }, { status: 500 });
  }

  await handlePaymentCompleted(payment);
  const fresh = await getOrder(order.id);
  return NextResponse.json({
    ok: true,
    data: { payment: toPublicPayment(payment), order: fresh ? toPublicOrder(fresh) : null },
  });
}
