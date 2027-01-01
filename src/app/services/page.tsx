import ServicesBrowser from '@/components/ServicesBrowser';
import { listActiveServices } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { pricePer1k } from '@/lib/pricing';
import { toPublicService } from '@/lib/public';

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const settings = await getSettings();
  let services: any[] = [];
  try {
    services = await listActiveServices();
  } catch {
    services = [];
  }

  const items = services.map((s) =>
    toPublicService(
      s,
      pricePer1k(Number(s.cost_per_1k), settings, s.markup_pct, Number(s.markup_fixed_xaf)),
    ),
  );

  return (
    <section className="section">
      <div className="container">
        <div className="eyebrow">Catalogue</div>
        <h2>All services</h2>
        <p className="sub">
          {items.length} services across your favourite platforms. Compare quantity limits and FCFA pricing,
          then pay securely with MTN MoMo or Orange Money.
        </p>
        <ServicesBrowser services={items} />
      </div>
    </section>
  );
}
