import AdminShell from '@/components/AdminShell';
import DashboardActions from '@/components/DashboardActions';
import ServicesTable, { ServiceRow } from '@/components/ServicesTable';
import { db } from '@/lib/supabase';
import { getSettings } from '@/lib/settings';
import { pricePer1k } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export default async function AdminServicesPage() {
  const settings = await getSettings();
  let services: ServiceRow[] = [];
  try {
    const { data } = await db.from('services').select('*').order('platform').order('name');
    services = (data ?? []).map((s: any) => ({
      ...s,
      price_per_1k: pricePer1k(Number(s.cost_per_1k), settings, s.markup_pct, Number(s.markup_fixed_xaf)),
    }));
  } catch {
    services = [];
  }

  return (
    <AdminShell
      active="services"
      title="Services & pricing"
      sub="Prices are supplier cost + your markup, converted to FCFA. Leave markup % empty to use the global default."
    >
      <DashboardActions />
      <ServicesTable services={services} />
    </AdminShell>
  );
}
