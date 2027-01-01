import { db } from './supabase';
import { getSettings, logSync } from './settings';
import { computePricing } from './pricing';
import { addOrder, getOrderStatus } from './supplier';
import { initiatePayment, mooniepayConfig, randomId, verifyPayment } from './mooniepay';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export type Order = {
  id: string;
  order_ref: string;
  service_id: string | null;
  service_name: string;
  platform: string;
  category: string;
  link: string;
  quantity: number;
  cost_usd: number;
  price_xaf: number;
  profit_xaf: number;
  currency: string;
  status: string;
  supplier_order_id: string | null;
  supplier_status: string | null;
  supplier_remains: number | null;
  supplier_start_count: number | null;
  payment_id: string | null;
  customer_email: string;
  customer_name: string;
  customer_phone: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
};

export type Payment = {
  id: string;
  order_id: string;
  gateway: string;
  gateway_tx_id: string | null;
  external_id: string | null;
  amount_xaf: number;
  currency: string;
  status: string;
  payment_method: string | null;
  fee_xaf: number | null;
  raw: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export const ORDER_STATUSES = [
  'pending_payment',
  'pending',
  'in_progress',
  'partial',
  'completed',
  'cancelled',
  'failed',
  'refunded',
] as const;

export const PUBLIC_STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  pending: 'Queued',
  in_progress: 'In progress',
  partial: 'Partially delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
  failed: 'Failed',
  refunded: 'Refunded',
};

function mapSupplierStatus(raw: string): string {
  const s = String(raw || '').toLowerCase();
  if (!s) return 'pending';
  if (/^(pend|waiting|new)/.test(s)) return 'pending';
  if (/partial/.test(s)) return 'partial';
  if (/^(in progress|processing|in_progress|progress|running)/.test(s)) return 'in_progress';
  if (/^(complete|completed|success|done)/.test(s)) return 'completed';
  if (/cancel/.test(s)) return 'cancelled';
  if (/refund/.test(s)) return 'refunded';
  if (/^(fail|failed|error)/.test(s)) return 'failed';
  return 'in_progress';
}

function genOrderRef(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref = '';
  for (let i = 0; i < 6; i++) ref += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `ORD-${ref}`;
}

export function normalizePhone(raw: string): string {
  let digits = String(raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 9 && digits.startsWith('6')) digits = `237${digits}`;
  return `+${digits}`;
}

export async function listActiveServices() {
  const { data, error } = await db
    .from('services')
    .select('*')
    .eq('active', true)
    .order('platform')
    .order('sort_order')
    .order('name');
  if (error) throw new ApiError(500, `Database error: ${error.message}`);
  return data ?? [];
}

export async function getService(id: string) {
  const { data, error } = await db.from('services').select('*').eq('id', id).single();
  if (error || !data) return null;
  return data;
}

export async function createOrder(input: {
  serviceId: string;
  link: string;
  quantity: number | string;
  email: string;
  name: string;
  phone: string;
  paymentMethod?: string;
}): Promise<{ order: Order; payment: Payment }> {
  const cfg = mooniepayConfig();
  if (process.env.NODE_ENV === 'production' && cfg.mock) {
    throw new ApiError(503, 'MooniePay live credentials are required in production.');
  }
  const settings = await getSettings();
  const paymentMethod = input.paymentMethod || settings.mooniepay_default_method;
  if (process.env.NODE_ENV === 'production' && paymentMethod === 'mooniepay_demo') {
    throw new ApiError(400, 'Demo payments are not available in production.');
  }

  const service = await getService(input.serviceId);
  if (!service || !service.active) throw new ApiError(400, 'This service is not available.');

  const quantity = parseInt(String(input.quantity), 10);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new ApiError(400, 'Invalid quantity.');
  if (quantity < service.min_qty) throw new ApiError(400, `Minimum quantity is ${service.min_qty}.`);
  if (service.max_qty > 0 && quantity > service.max_qty) {
    throw new ApiError(400, `Maximum quantity is ${service.max_qty}.`);
  }

  const link = String(input.link || '').trim();
  if (link.length < 4) throw new ApiError(400, 'Please enter a valid link or username.');

  const email = String(input.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Please enter a valid email address.');

  const name = String(input.name || '').trim();
  if (name.length < 2) throw new ApiError(400, 'Please enter your name.');

  const phone = normalizePhone(input.phone || '');
  if (phone.replace(/\D/g, '').length < 9) throw new ApiError(400, 'Please enter a valid phone number.');

  const pricing = computePricing({
    costPer1k: Number(service.cost_per_1k),
    quantity,
    markupPct: service.markup_pct,
    markupFixedXaf: Number(service.markup_fixed_xaf),
    fxRate: settings.fx_rate,
    minOrderXaf: settings.min_order_xaf,
    gatewayFeePct: settings.gateway_fee_pct,
    passFeeToCustomer: settings.pass_fee_to_customer,
    defaultMarkupPct: settings.default_markup_pct,
  });

  // Unique order reference (retry on the rare collision).
  let orderRef = genOrderRef();
  for (let i = 0; i < 5; i++) {
    const { data: existing } = await db.from('orders').select('id').eq('order_ref', orderRef).maybeSingle();
    if (!existing) break;
    orderRef = genOrderRef();
  }

  const { data: order, error: orderError } = await db
    .from('orders')
    .insert({
      order_ref: orderRef,
      service_id: service.id,
      service_name: service.name,
      platform: service.platform,
      category: service.category,
      link,
      quantity,
      cost_usd: pricing.costUsd,
      price_xaf: pricing.priceXaf,
      profit_xaf: pricing.profitXaf,
      currency: 'XAF',
      status: 'pending_payment',
      customer_email: email,
      customer_name: name,
      customer_phone: phone,
      metadata: {},
    })
    .select()
    .single();

  if (orderError || !order) throw new ApiError(500, `Could not create order: ${orderError?.message ?? 'unknown'}`);

  let gatewayTxId: string;
  let raw: Record<string, unknown> = {};

  if (cfg.mock) {
    gatewayTxId = randomId('MOCK');
    raw = { mock: true, note: 'MooniePay is not configured — payment simulated in dev mode.' };
  } else {
    try {
      const initiated = await initiatePayment({
        amount: pricing.priceXaf,
        phone,
        email,
        firstName: name.split(' ')[0] || name,
        lastName: name.split(' ').slice(1).join(' ') || '.',
        paymentMethod,
        externalId: orderRef,
        description: `${service.name} — ${orderRef}`,
        metadata: { order_id: order.id, service_id: service.id },
      });
      gatewayTxId = String(initiated?.transaction_id ?? '');
      raw = initiated ?? {};
      if (!gatewayTxId) throw new ApiError(502, 'Payment gateway did not return a transaction id.');
    } catch (e) {
      await db.from('orders').update({ status: 'failed' }).eq('id', order.id);
      throw new ApiError(502, `Payment initiation failed: ${(e as Error).message}`);
    }
  }

  const { data: payment, error: paymentError } = await db
    .from('payments')
    .insert({
      order_id: order.id,
      gateway: 'mooniepay',
      gateway_tx_id: gatewayTxId,
      external_id: orderRef,
      amount_xaf: pricing.priceXaf,
      currency: 'XAF',
      status: 'pending',
      payment_method: paymentMethod,
      raw,
    })
    .select()
    .single();

  if (paymentError || !payment) throw new ApiError(500, `Could not record payment: ${paymentError?.message}`);

  const { error: linkError } = await db.from('orders').update({ payment_id: payment.id }).eq('id', order.id);
  if (linkError) throw new ApiError(500, `Could not link payment to order: ${linkError.message}`);

  const { data: freshOrder } = await db.from('orders').select('*').eq('id', order.id).single();
  return { order: (freshOrder ?? order) as Order, payment: payment as Payment };
}

/** Called after a confirmed payment: mark paid, then push the order to the supplier API. */
export async function handlePaymentCompleted(payment: Payment): Promise<void> {
  const { data: order } = await db.from('orders').select('*').eq('id', payment.order_id).single();
  if (!order) return;
  if (order.status !== 'pending_payment') return; // idempotent

  await db
    .from('orders')
    .update({ status: 'pending', paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', order.id);

  try {
    await fulfillOrder(order.id);
  } catch (e) {
    await logSync('fulfil', 'error', `Order ${order.order_ref}: ${(e as Error).message}`, {
      order_id: order.id,
    });
    await db
      .from('orders')
      .update({
        metadata: { ...(order.metadata ?? {}), fulfilment_error: (e as Error).message },
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
  }
}

const PAYMENT_POLL_INTERVAL_MS = 15_000;

/**
 * Safety net for a missed webhook. The browser polls order status every few
 * seconds, and the cron job calls this for all unpaid orders as well.
 * Mock mode never calls the real gateway.
 */
export async function syncPaymentStatus(
  orderId: string,
  opts: { force?: boolean } = {}
): Promise<Order | null> {
  const order = await getOrder(orderId);
  if (!order || order.status !== 'pending_payment' || !order.payment_id) return order;

  const { data: payment, error } = await db
    .from('payments')
    .select('*')
    .eq('id', order.payment_id)
    .single();
  if (error || !payment || !payment.gateway_tx_id || mooniepayConfig().mock) return order;

  const lastChecked = new Date(payment.updated_at).getTime();
  if (
    !opts.force &&
    Number.isFinite(lastChecked) &&
    Date.now() - lastChecked < PAYMENT_POLL_INTERVAL_MS
  ) {
    return order;
  }

  try {
    const remote = await verifyPayment(String(payment.gateway_tx_id));
    const status = String(remote?.status ?? '').toLowerCase();
    const now = new Date().toISOString();

    if (status === 'completed') {
      // Never fulfil against a transaction for a different amount or currency.
      if (remote?.amount !== undefined && Number(remote.amount) !== Number(payment.amount_xaf)) {
        throw new Error('MooniePay amount does not match the order');
      }
      if (
        remote?.currency &&
        String(remote.currency).toUpperCase() !== String(payment.currency).toUpperCase()
      ) {
        throw new Error('MooniePay currency does not match the order');
      }
      const fee = remote?.fee == null ? payment.fee_xaf : Number(remote.fee);
      const { data: updated, error: updateError } = await db
        .from('payments')
        .update({ status: 'completed', fee_xaf: fee, raw: remote, updated_at: now })
        .eq('id', payment.id)
        .select()
        .single();
      if (updateError) throw new Error(updateError.message);
      await handlePaymentCompleted(
        (updated ?? { ...payment, status: 'completed', fee_xaf: fee, raw: remote }) as Payment
      );
    } else if (['failed', 'cancelled', 'canceled'].includes(status)) {
      const orderStatus = status.startsWith('cancel') ? 'cancelled' : 'failed';
      const { error: paymentError } = await db
        .from('payments')
        .update({ status, raw: remote, updated_at: now })
        .eq('id', payment.id);
      if (paymentError) throw new Error(paymentError.message);
      const { error: orderError } = await db
        .from('orders')
        .update({ status: orderStatus, updated_at: now })
        .eq('id', order.id);
      if (orderError) throw new Error(orderError.message);
    } else {
      const { error: updateError } = await db
        .from('payments')
        .update({ status: 'pending', raw: remote, updated_at: now })
        .eq('id', payment.id);
      if (updateError) throw new Error(updateError.message);
    }
  } catch (e) {
    await logSync('payment.verify', 'error', (e as Error).message, { order_id: order.id });
  }

  return getOrder(orderId);
}

/** Verify unpaid payments during scheduled sync (webhook fallback). */
export async function syncAllPendingPayments(limit = 30): Promise<{ checked: number; errors: number }> {
  const { data: orders, error } = await db
    .from('orders')
    .select('id')
    .eq('status', 'pending_payment')
    .not('payment_id', 'is', null)
    .limit(limit);
  if (error) throw new ApiError(500, error.message);

  let errors = 0;
  for (const row of orders ?? []) {
    try {
      await syncPaymentStatus(row.id, { force: true });
    } catch (e) {
      errors++;
      await logSync('payment.verify', 'error', (e as Error).message, { order_id: row.id });
    }
  }
  return { checked: (orders ?? []).length, errors };
}

/** Push the order to the supplier (or re-sync it if already pushed). */
export async function fulfillOrder(orderId: string): Promise<Order> {
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order) throw new ApiError(404, 'Order not found');

  if (!order.supplier_order_id) {
    const { data: service } = await db.from('services').select('*').eq('id', order.service_id).maybeSingle();
    if (!service) throw new ApiError(400, 'Service no longer exists for this order');

    const supplierOrderId = await addOrder({
      serviceId: String(service.supplier_service_id),
      link: order.link,
      quantity: order.quantity,
    });

    const { data: updated } = await db
      .from('orders')
      .update({
        supplier_order_id: supplierOrderId,
        status: 'pending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id)
      .select()
      .single();

    await logSync('supplier.add', 'ok', `Order ${order.order_ref} → supplier ${supplierOrderId}`, {
      order_ref: order.order_ref,
      supplier_order_id: supplierOrderId,
    });
    return updated as Order;
  }

  return syncOrderStatus(order.id);
}

export async function syncOrderStatus(orderId: string): Promise<Order> {
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order || !order.supplier_order_id) throw new ApiError(400, 'Order has no supplier id');

  const remote = await getOrderStatus(order.supplier_order_id);
  const status = mapSupplierStatus(remote.status);

  const { data: updated } = await db
    .from('orders')
    .update({
      status,
      supplier_status: remote.status,
      supplier_remains: remote.remains,
      supplier_start_count: remote.startCount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .select()
    .single();

  return updated as Order;
}

/** Poll every order that is still moving. Returns how many were refreshed. */
export async function syncAllPendingStatuses(limit = 60): Promise<{ checked: number; errors: number }> {
  const { data: orders } = await db
    .from('orders')
    .select('id')
    .not('supplier_order_id', 'is', null)
    .in('status', ['pending', 'in_progress', 'partial'])
    .order('updated_at', { ascending: true })
    .limit(limit);

  let errors = 0;
  for (const row of orders ?? []) {
    try {
      await syncOrderStatus(row.id);
    } catch (e) {
      errors++;
      await logSync('sync', 'error', (e as Error).message, { order_id: row.id });
    }
  }
  return { checked: (orders ?? []).length, errors };
}

/** Start a fresh payment attempt for an order that never got paid. */
export async function retryPayment(orderId: string): Promise<Payment> {
  const cfg = mooniepayConfig();
  if (process.env.NODE_ENV === 'production' && cfg.mock) {
    throw new ApiError(503, 'MooniePay live credentials are required in production.');
  }
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order) throw new ApiError(404, 'Order not found');
  if (!['pending_payment', 'failed', 'cancelled'].includes(order.status)) {
    throw new ApiError(400, 'This order cannot be paid again.');
  }

  const settings = await getSettings();
  const paymentMethod = settings.mooniepay_default_method;
  if (process.env.NODE_ENV === 'production' && paymentMethod === 'mooniepay_demo') {
    throw new ApiError(400, 'Demo payments are not available in production.');
  }

  let gatewayTxId: string;
  let raw: Record<string, unknown> = {};
  if (cfg.mock) {
    gatewayTxId = randomId('MOCK');
    raw = { mock: true };
  } else {
    const initiated = await initiatePayment({
      amount: order.price_xaf,
      phone: order.customer_phone,
      email: order.customer_email,
      firstName: order.customer_name.split(' ')[0] || order.customer_name,
      lastName: order.customer_name.split(' ').slice(1).join(' ') || '.',
      paymentMethod,
      externalId: order.order_ref,
      description: `${order.service_name} — ${order.order_ref} (retry)`,
      metadata: { order_id: order.id, retry: true },
    });
    gatewayTxId = String(initiated?.transaction_id ?? '');
    raw = initiated ?? {};
  }

  const { data: payment, error } = await db
    .from('payments')
    .insert({
      order_id: order.id,
      gateway: 'mooniepay',
      gateway_tx_id: gatewayTxId,
      external_id: order.order_ref,
      amount_xaf: order.price_xaf,
      currency: 'XAF',
      status: 'pending',
      payment_method: paymentMethod,
      raw,
    })
    .select()
    .single();

  if (error || !payment) throw new ApiError(500, `Could not record payment: ${error?.message}`);

  await db
    .from('orders')
    .update({ payment_id: payment.id, status: 'pending_payment', updated_at: new Date().toISOString() })
    .eq('id', order.id);

  return payment as Payment;
}

export async function getOrder(orderId: string): Promise<Order | null> {
  const { data } = await db.from('orders').select('*').eq('id', orderId).single();
  return (data as Order) ?? null;
}

export async function getOrderByRef(ref: string): Promise<Order | null> {
  const { data } = await db.from('orders').select('*').eq('order_ref', ref.toUpperCase().trim()).maybeSingle();
  return (data as Order) ?? null;
}

export async function listOrdersByEmail(email: string): Promise<Order[]> {
  const { data } = await db
    .from('orders')
    .select('*')
    .eq('customer_email', email.toLowerCase().trim())
    .order('created_at', { ascending: false })
    .limit(50);
  return (data as Order[]) ?? [];
}

export async function listOrders(opts: { status?: string; limit?: number } = {}): Promise<Order[]> {
  let query = db.from('orders').select('*').order('created_at', { ascending: false }).limit(opts.limit ?? 100);
  if (opts.status) query = query.eq('status', opts.status);
  const { data, error } = await query;
  if (error) throw new ApiError(500, error.message);
  return (data as Order[]) ?? [];
}
