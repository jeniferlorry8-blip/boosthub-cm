import AdminShell from '@/components/AdminShell';
import SettingsForm from '@/components/SettingsForm';
import { getSettings } from '@/lib/settings';
import { mooniepayConfig } from '@/lib/mooniepay';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const settings = await getSettings();
  const mp = mooniepayConfig();

  return (
    <AdminShell active="settings" title="Settings" sub="Pricing rules, currency conversion and service connections.">
      <SettingsForm
        settings={settings as unknown as Record<string, unknown>}
        info={{
          supplierUrl: process.env.SUPPLIER_API_URL || '',
          supplierConfigured: Boolean(process.env.SUPPLIER_API_KEY),
          paymentMode: mp.mock ? 'mock' : 'live',
          environment: mp.environment,
          mooniepayConfigured: !mp.mock,
          adminEmail: process.env.ADMIN_EMAIL || '',
        }}
      />
    </AdminShell>
  );
}
