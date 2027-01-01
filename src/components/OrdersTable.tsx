'use client';

import { useEffect, useState } from 'react';
import { fmtXaf, fmtDate } from '@/lib/format';

type OrderRow = {
  id: string;
  order_ref: string;
  service_name: string;
  link: string;
  quantity: number;
  price_xaf: number;
  profit_xaf: number;
  cost_usd: number;
  status: string;
  supplier_order_id: string | null;
  supplier_status: string | null;
  customer_name: string;
  customer_email: string;
  created_at: string;
  updated_at: string;
};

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

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending_payment', label: 'Awaiting payment' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'failed', label: 'Failed / cancelled' },
];

export default function OrdersTable({ initial }: { initial: OrderRow[] }) {
  const [orders, setOrders] = useState(initial);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  async function reload() {
    const res = await fetch('/api/admin/orders?limit=200');
    const json = await res.json();
    if (json.ok) setOrders(json.data);
  }

  useEffect(() => {
    const i = setInterval(reload, 12000);
    return () => clearInterval(i);
  }, []);

  async function action(order: OrderRow, kind: 'fulfill' | 'refill') {
    setBusyId(order.id);
    setMessage('');
    try {
      const res = await fetch(`/api/admin/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const json = await res.json();
      setMessage(json.ok ? `${kind} OK for ${order.order_ref}` : json.error);
      await reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusyId('');
    }
  }

  const rows = orders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'failed') return ['failed', 'cancelled', 'refunded'].includes(o.status);
    if (filter === 'in_progress') return ['pending', 'in_progress', 'partial'].includes(o.status);
    return o.status === filter;
  });

  return (
    <>
      <div className="tabs">
        {FILTERS.map((f) => (
          <button key={f.key} className={`tab ${filter === f.key ? 'active' : ''}`} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {message && <div className="notice-box">{message}</div>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Service</th>
              <th>Link</th>
              <th>Qty</th>
              <th>Price</th>
              <th>Profit</th>
              <th>Status</th>
              <th>Supplier</th>
              <th>Customer</th>
              <th>Placed</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={11} className="hint">No orders in this view.</td></tr>}
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="mono">{o.order_ref}</td>
                <td>{o.service_name}</td>
                <td className="mono" style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.link}</td>
                <td className="mono">{o.quantity.toLocaleString()}</td>
                <td>{fmtXaf(o.price_xaf)}</td>
                <td style={{ color: 'var(--good)' }}>{fmtXaf(o.profit_xaf)}</td>
                <td><span className={`badge ${o.status}`}>{LABEL[o.status] ?? o.status}</span></td>
                <td className="mono">{o.supplier_order_id ?? '—'}<div className="hint">{o.supplier_status ?? ''}</div></td>
                <td>{o.customer_name}<div className="hint">{o.customer_email}</div></td>
                <td>{fmtDate(o.created_at)}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {o.supplier_order_id && (
                      <button className="btn btn-sm btn-ghost" disabled={busyId === o.id} onClick={() => action(o, 'refill')} title="Request refill">
                        Refill
                      </button>
                    )}
                    <button className="btn btn-sm btn-ghost" disabled={busyId === o.id} onClick={() => action(o, 'fulfill')} title="Push to supplier / re-sync">
                      {busyId === o.id ? <span className="spinner" /> : 'Sync'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
