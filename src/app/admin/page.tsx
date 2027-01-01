import Link from 'next/link';
import AdminShell from '@/components/AdminShell';
import DashboardActions from '@/components/DashboardActions';
import { db } from '@/lib/supabase';
import { getBalance } from '@/lib/supplier';
import { getWalletBalance } from '@/lib/mooniepay';
import { getSettings } from '@/lib/settings';
import { fmtXaf, fmtUsd, fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

const LABEL: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  pending: 'Queued',
  in_progress: 'In progress',
  partial: 'Partial',
  completed: 'Completed',
  cancelled: 'Cancelled',
  failed: 'Failed',
  refunded: 'Refunded',
};

export default async function AdminDashboard() {
  const settings = await getSettings();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let totalOrders = 0;
  let todayOrders = 0;
  let revenue = 0;
  let profit = 0;
  let recent: any[] = [];
  let supplier: { balance: number; currency: string; balanceUsd: number; error?: string } = {
    balance: 0,
    currency: 'USD',
    balanceUsd: 0,
  };
  let gateway: { balance?: number; currency?: string; error?: string; mock?: boolean } = {};

  try {
    const [allCount, paid, todayCount, recentRes] = await Promise.all([
      db.from('orders').select('id', { count: 'exact', head: true }),
      db.from('orders').select('price_xaf, profit_xaf').in('status', ['pending', 'in_progress', 'partial', 'completed']),
      db.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', today.toISOString()),
      db.from('orders').select('*').order('created_at', { ascending: false }).limit(8),
    ]);
    totalOrders = allCount.count ?? 0;
    todayOrders = todayCount.count ?? 0;
    for (const row of paid.data ?? []) {
      revenue += Number(row.price_xaf) || 0;
      profit += Number(row.profit_xaf) || 0;
    }
    recent = recentRes.data ?? [];
  } catch (e) {
    supplier.error = `Orders query failed: ${(e as Error).message}`;
  }

  try {
    supplier = await getBalance(settings.fx_rate);
  } catch (e) {
    supplier = { balance: 0, currency: 'USD', balanceUsd: 0, error: (e as Error).message };
  }
  try {
    gateway = (await getWalletBalance()) ?? {};
  } catch (e) {
    gateway = { error: (e as Error).message };
  }

  const low = supplier.balanceUsd < settings.supplier_low_balance_usd;
  const supplierBalanceLabel =
    supplier.currency === 'XAF' ? fmtXaf(supplier.balance) : `${fmtUsd(supplier.balance)} ${supplier.currency}`;

  return (
    <AdminShell active="dashboard" title="Dashboard" sub="Money in, orders out — the whole reseller loop at a glance.">
      {supplier.error && <div className="notice-box">Supplier API: {supplier.error}</div>}
      {low && !supplier.error && (
        <div className="notice-box">
          ⚠️ Supplier wallet is low: {fmtUsd(supplier.balanceUsd)} (threshold {fmtUsd(settings.supplier_low_balance_usd)}).
          Current supplier balance: {supplierBalanceLabel}. Top it up to avoid interrupted delivery.
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card"><b>{totalOrders}</b><span>total orders</span></div>
        <div className="stat-card"><b>{todayOrders}</b><span>orders today</span></div>
        <div className="stat-card"><b>{fmtXaf(revenue)}</b><span>collected (paid orders)</span></div>
        <div className="stat-card"><b>{fmtXaf(profit)}</b><span>your profit</span></div>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 22 }}>
        <div className="stat-card">
          <span>Supplier wallet</span>
          <b style={{ marginTop: 6, color: low ? 'var(--warn)' : 'var(--good)' }}>
            {supplier.error ? 'unavailable' : supplierBalanceLabel}
          </b>
        </div>
        <div className="stat-card">
          <span>MooniePay balance{gateway.mock ? ' (demo)' : ''}</span>
          <b style={{ marginTop: 6 }}>
            {gateway.error
              ? 'unavailable'
              : gateway.balance != null
                ? `${fmtXaf(gateway.balance)} ${gateway.currency || 'XAF'}`
                : 'your profit stays here'}
          </b>
        </div>
      </div>

      <DashboardActions />

      <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Recent orders</h3>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th><th>Service</th><th>Amount</th><th>Profit</th><th>Status</th><th>Placed</th><th />
            </tr>
          </thead>
          <tbody>
            {recent.length === 0 && <tr><td colSpan={7} className="hint">No orders yet.</td></tr>}
            {recent.map((o) => (
              <tr key={o.id}>
                <td className="mono">{o.order_ref}</td>
                <td>{o.service_name}</td>
                <td>{fmtXaf(o.price_xaf)}</td>
                <td>{fmtXaf(o.profit_xaf)}</td>
                <td><span className={`badge ${o.status}`}>{LABEL[o.status] ?? o.status}</span></td>
                <td>{fmtDate(o.created_at)}</td>
                <td><Link href="/admin/orders" className="btn btn-sm btn-ghost">Orders</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
