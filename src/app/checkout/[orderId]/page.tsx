import { notFound } from 'next/navigation';
import OrderPanel from '@/components/OrderPanel';
import { getOrder } from '@/lib/orders';
import { toPublicOrder } from '@/lib/public';
import { mooniepayConfig } from '@/lib/mooniepay';
import PlatformIcon from '@/components/PlatformIcon';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ params }: { params: { orderId: string } }) {
  const order = await getOrder(params.orderId);
  if (!order) notFound();

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 680 }}>
        <div className="eyebrow">Checkout</div>
        <div className="tracking-heading">
          <PlatformIcon platform={order.platform} size={42} className="platform-icon" />
          <h2 style={{ marginTop: 0 }}>Complete your payment</h2>
        </div>
        <p className="sub">Your order is reserved. Approve the Mobile Money prompt on your phone; the order page will update automatically.</p>
        <OrderPanel
          orderId={order.id}
          initial={toPublicOrder(order)}
          paymentMode={mooniepayConfig().mock ? 'mock' : 'live'}
        />
      </div>
    </section>
  );
}
