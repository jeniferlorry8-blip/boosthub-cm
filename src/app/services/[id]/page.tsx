import Link from 'next/link';
import { notFound } from 'next/navigation';
import OrderForm from '@/components/OrderForm';
import { getService } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { mooniepayConfig } from '@/lib/mooniepay';

export const dynamic = 'force-dynamic';

export default async function ServicePage({ params }: { params: { id: string } }) {
  const service = await getService(params.id);
  if (!service || !service.active) notFound();
  const settings = await getSettings();
  const allowDemo = process.env.NODE_ENV !== 'production' && mooniepayConfig().mock;
  const defaultMethod =
    !allowDemo && settings.mooniepay_default_method === 'mooniepay_demo'
      ? 'momo_cm'
      : settings.mooniepay_default_method;

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 720 }}>
        <Link href="/services" className="hint" style={{ display: 'inline-block', marginBottom: 16 }}>
          ← All services
        </Link>
        <OrderForm
          service={{
            id: service.id,
            name: service.name,
            platform: service.platform,
            category: service.category,
            min_qty: service.min_qty,
            max_qty: service.max_qty,
            refill: service.refill,
            dripfeed: service.dripfeed,
          }}
          defaultMethod={defaultMethod}
          minOrderXaf={settings.min_order_xaf}
          allowDemo={allowDemo}
        />
      </div>
    </section>
  );
}
