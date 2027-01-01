import OrderLookup from '@/components/OrderLookup';
import PlatformIcon from '@/components/PlatformIcon';

export const dynamic = 'force-dynamic';

export default function OrdersPage() {
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 860 }}>
        <div className="eyebrow">Tracking</div>
        <div className="tracking-heading">
          <PlatformIcon platform="BoostHub" size={42} className="platform-icon" />
          <h2>Track your order</h2>
        </div>
        <p className="sub">Use your checkout email or paste the full order ID from your order link to see amounts and delivery status.</p>
        <OrderLookup />
      </div>
    </section>
  );
}
