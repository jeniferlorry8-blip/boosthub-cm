'use client';

import { useState } from 'react';
import Link from 'next/link';
import { fmtXaf, fmtDate } from '@/lib/format';
import PlatformIcon from '@/components/PlatformIcon';

type Order = {
  id: string;
  order_ref: string;
  service_name: string;
  platform: string;
  status: string;
  price_xaf: number;
  created_at: string;
};

type LookupMode = 'email' | 'id';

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

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderLookup() {
  const [mode, setMode] = useState<LookupMode>('email');
  const [email, setEmail] = useState('');
  const [orderId, setOrderId] = useState('');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function changeMode(nextMode: LookupMode) {
    setMode(nextMode);
    setOrders(null);
    setError('');
  }

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'id') {
        const id = orderId.trim();
        if (!UUID_PATTERN.test(id)) {
          throw new Error('Enter the full order ID from your order link.');
        }
        const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Order not found');
        setOrders([json.data.order]);
        return;
      }

      const res = await fetch(`/api/orders?email=${encodeURIComponent(email)}`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setOrders(json.data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="tabs" aria-label="Order lookup method">
        <button
          type="button"
          className={`tab ${mode === 'email' ? 'active' : ''}`}
          aria-pressed={mode === 'email'}
          onClick={() => changeMode('email')}
        >
          By email
        </button>
        <button
          type="button"
          className={`tab ${mode === 'id' ? 'active' : ''}`}
          aria-pressed={mode === 'id'}
          onClick={() => changeMode('id')}
        >
          By order ID
        </button>
      </div>

      <form onSubmit={lookup} className="toolbar">
        {mode === 'email' ? (
          <input
            className="input"
            style={{ maxWidth: 380 }}
            type="email"
            placeholder="The email you used at checkout"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        ) : (
          <input
            className="input mono"
            style={{ maxWidth: 480 }}
            type="text"
            placeholder="Full order ID (UUID)"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        )}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <span className="spinner" /> : mode === 'email' ? 'Find my orders' : 'Find order'}
        </button>
      </form>
      <p className="hint" style={{ marginTop: -8, marginBottom: 18 }}>
        {mode === 'email'
          ? 'Use the email entered during checkout.'
          : 'Paste the full order ID from your order page link. The short ORD- reference is not enough for lookup.'}
      </p>

      {error && <div className="error-box">{error}</div>}

      {orders && orders.length === 0 && (
        <div className="card">
          {mode === 'email' ? 'No orders found for that email.' : 'No order found for that ID.'}
        </div>
      )}

      {orders && orders.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Service</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="mono">{o.order_ref}</td>
                  <td>
                    <div className="order-service">
                      <PlatformIcon platform={o.platform} size={30} className="platform-icon" />
                      <span>{o.service_name}</span>
                    </div>
                  </td>
                  <td>{fmtXaf(o.price_xaf)}</td>
                  <td><span className={`badge ${o.status}`}>{LABEL[o.status] ?? o.status}</span></td>
                  <td>{fmtDate(o.created_at)}</td>
                  <td><Link href={`/orders/${o.id}`} className="btn btn-sm btn-ghost">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
