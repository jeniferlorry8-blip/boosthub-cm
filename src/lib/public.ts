import type { Order, Payment } from './orders';

/** Whitelist storefront fields; never pass database rows to client components. */
export function toPublicService(service: Record<string, any>, pricePer1k: number) {
  return {
    id: String(service.id),
    name: String(service.name),
    platform: String(service.platform || 'Other'),
    category: String(service.category || ''),
    type: service.type ? String(service.type) : undefined,
    min_qty: Number(service.min_qty) || 1,
    max_qty: Number(service.max_qty) || 0,
    refill: service.refill ? String(service.refill) : '',
    dripfeed: Boolean(service.dripfeed),
    price_per_1k: pricePer1k,
  };
}

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  return `${(user || '').slice(0, 1)}***@${domain}`;
}

/**
 * Order payload safe to send to a browser.
 *
 * Supplier IDs, supplier statuses, costs and profit are deliberately excluded.
 * Visitors see only their own order, retail price and customer-facing status;
 * fulfilment details remain available only through the admin API.
 */
export function toPublicOrder(order: Order) {
  return {
    id: order.id,
    order_ref: order.order_ref,
    service_name: order.service_name,
    platform: order.platform,
    category: order.category,
    link: order.link,
    quantity: order.quantity,
    price_xaf: order.price_xaf,
    currency: order.currency,
    status: order.status,
    customer_name: order.customer_name ? `${order.customer_name.slice(0, 1)}***` : '',
    customer_email: maskEmail(order.customer_email),
    created_at: order.created_at,
    updated_at: order.updated_at,
    paid_at: order.paid_at,
  };
}

/** Payment payload safe for browser responses; never expose gateway secrets or raw callbacks. */
export function toPublicPayment(payment: Payment) {
  return {
    id: payment.id,
    status: payment.status,
    amount_xaf: payment.amount_xaf,
    currency: payment.currency,
    payment_method: payment.payment_method,
    created_at: payment.created_at,
    updated_at: payment.updated_at,
  };
}
