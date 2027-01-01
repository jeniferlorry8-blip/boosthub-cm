import { notFound } from 'next/navigation';
import OrderPanel from '@/components/OrderPanel';
import { getOrder } from '@/lib/orders';
import { toPublicOrder } from '@/lib/public';
import { mooniepayConfig } from '@/lib/mooniepay';
import PlatformIcon from '@/components/PlatformIcon';

export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }: { params: { orderId: string } }) {
  const order = await getOrder(params.orderId);
  if (!order) notFound();

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 680 }}>
        <div className="eyebrow">Order status</div>
        <div className="tracking-heading">
          <PlatformIcon platform={order.platform} size={42} className="platform-icon" />
          <h2 style={{ marginTop: 0 }}>Order tracking</h2>
        </div>
        <p className="sub">This page refreshes automatically. Keep your order reference for any questions.</p>
        <OrderPanel
          orderId={order.id}
          initial={toPublicOrder(order)}
          paymentMode={mooniepayConfig().mock ? 'mock' : 'live'}
        />
      </div>
    </section>
  );
}
