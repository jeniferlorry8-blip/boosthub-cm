import { NextResponse } from 'next/server';
import { mooniepayConfig, verifyWebhookSignature } from '@/lib/mooniepay';
import { db } from '@/lib/supabase';
import { handlePaymentCompleted, type Payment } from '@/lib/orders';
import { logSync } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * MooniePay webhook — the heart of the automation.
 * On `transaction.completed` we mark the payment paid and immediately push the
 * order to the supplier API. The buyer's money stays in your MooniePay balance;
 * only the supplier cost (already pre-funded on your supplier wallet) is spent.
 */
async function findPayment(payload: any): Promise<Payment | null> {
  const txId = payload?.transaction_id;
  const externalId = payload?.external_id;
  const orderId = payload?.metadata?.order_id;

  // metadata.order_id is the most specific identifier. external_id is reused
  // when a buyer retries a payment, so it must be the last fallback.
  if (orderId) {
    const { data: order } = await db.from('orders').select('payment_id').eq('id', String(orderId)).maybeSingle();
    if (order?.payment_id) {
      const { data } = await db.from('payments').select('*').eq('id', order.payment_id).maybeSingle();
      if (data) return data as Payment;
    }
  }
  if (txId) {
    const { data } = await db.from('payments').select('*').eq('gateway_tx_id', String(txId)).maybeSingle();
    if (data) return data as Payment;
  }
  if (externalId) {
    const { data } = await db
      .from('payments')
      .select('*')
      .eq('external_id', String(externalId))
      .order('created_at', { ascending: false })
      .limit(1);
    if (data?.[0]) return data[0] as Payment;
  }
  return null;
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' && mooniepayConfig().mock) {
    return NextResponse.json({ ok: false, error: 'MooniePay is not configured for production' }, { status: 503 });
  }
  const raw = await req.text();
  const path = new URL(req.url).pathname;
  const timestamp = req.headers.get('x-ttum-timestamp') ?? '';
  const signature = req.headers.get('x-ttum-signature') ?? '';

  if (!verifyWebhookSignature({ rawBody: raw, timestamp, signature, path })) {
    return NextResponse.json({ ok: false, error: 'invalid signature' }, { status: 401 });
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  const event = String(body?.type ?? '');
  const payload = body?.payload ?? {};
  if (payload?.type && payload.type !== 'payment') {
    return NextResponse.json({ ok: true, ignored: 'not a payment event' });
  }

  const payment = await findPayment(payload);
  if (!payment) {
    await logSync('webhook.unknown', 'error', 'Webhook for an unknown payment', payload);
    return NextResponse.json({ ok: true, ignored: 'payment not found' });
  }

  const status = String(payload?.status ?? '').toLowerCase();
  const fee = payload?.fee !== undefined && payload?.fee !== null ? Number(payload.fee) : payment.fee_xaf;
  const now = new Date().toISOString();

  if (payment.status === 'completed') {
    return NextResponse.json({ ok: true, ignored: 'already processed' });
  }

  if (status === 'completed' || event === 'transaction.completed') {
    if (payload?.amount !== undefined && Number(payload.amount) !== Number(payment.amount_xaf)) {
      await logSync('webhook.mismatch', 'error', 'Payment amount mismatch', payload);
      return NextResponse.json({ ok: true, ignored: 'amount mismatch' });
    }
    if (
      payload?.currency &&
      String(payload.currency).toUpperCase() !== String(payment.currency).toUpperCase()
    ) {
      await logSync('webhook.mismatch', 'error', 'Payment currency mismatch', payload);
      return NextResponse.json({ ok: true, ignored: 'currency mismatch' });
    }
  }

  if (status === 'completed' || event === 'transaction.completed') {
    const { error } = await db
      .from('payments')
      .update({ status: 'completed', fee_xaf: fee, raw: payload, updated_at: now })
      .eq('id', payment.id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

    await handlePaymentCompleted({ ...payment, status: 'completed', fee_xaf: fee } as Payment);
    return NextResponse.json({ ok: true, fulfilled: true });
  }

  if (status === 'processing' || event === 'transaction.processing') {
    await db.from('payments').update({ status: 'pending', raw: payload, updated_at: now }).eq('id', payment.id);
    return NextResponse.json({ ok: true });
  }

  if (['failed', 'cancelled', 'canceled'].includes(status) || event === 'transaction.failed') {
    const orderStatus = status.startsWith('cancel') ? 'cancelled' : 'failed';
    await db.from('payments').update({ status, raw: payload, updated_at: now }).eq('id', payment.id);
    await db
      .from('orders')
      .update({ status: orderStatus, updated_at: now })
      .eq('id', payment.order_id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true, ignored: `unhandled status ${status}` });
}
