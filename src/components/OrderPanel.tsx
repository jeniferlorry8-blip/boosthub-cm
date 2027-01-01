'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fmtXaf, fmtDate } from '@/lib/format';
import PlatformIcon from '@/components/PlatformIcon';

type PublicOrder = {
  id: string;
  order_ref: string;
  service_name: string;
  platform: string;
  category: string;
  link: string;
  quantity: number;
  price_xaf: number;
  status: string;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
};

const LABEL: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  pending: 'Queued',
  in_progress: 'In progress',
  partial: 'Partially delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
  failed: 'Failed',
  refunded: 'Refunded',
};

export default function OrderPanel({
  orderId,
  initial,
  paymentMode,
}: {
  orderId: string;
  initial: PublicOrder;
  paymentMode: 'mock' | 'live';
}) {
  const [order, setOrder] = useState<PublicOrder>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`, { cache: 'no-store' });
        const json = await res.json();
        if (!stop && json.ok) setOrder(json.data.order);
      } catch {
        /* keep last known state */
      }
    };
    const i = setInterval(tick, 4000);
    tick();
    return () => {
      stop = true;
      clearInterval(i);
    };
  }, [orderId]);

  async function simulate() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${orderId}/simulate`, { method: 'POST' });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      if (json.data?.order) setOrder(json.data.order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${orderId}/retry`, { method: 'POST' });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pct = (() => {
    if (order.status === 'completed') return 100;
    if (order.status === 'in_progress') return 55;
    if (order.status === 'partial') return 80;
    if (order.status === 'pending') return 10;
    return 0;
  })();

  const awaiting = order.status === 'pending_payment';

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="hint">Order</div>
          <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{order.order_ref}</div>
        </div>
        <span className={`badge ${order.status}`}>{LABEL[order.status] ?? order.status}</span>
      </div>

      <div style={{ margin: '20px 0 8px' }}>
        <div className="progress">
          <i style={{ width: `${pct}%` }} className={order.status === 'in_progress' ? 'pulse' : ''} />
        </div>
        <div className="hint" style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
          <span className="order-service">
            <PlatformIcon platform={order.platform} size={28} className="platform-icon" />
            <span>{order.service_name}</span>
          </span>
          <span>{pct}%</span>
        </div>
      </div>

      <div className="steps" style={{ marginTop: 18 }}>
        <div className="step"><span className="n">🔗</span><div><b>Target</b><div className="hint mono">{order.link}</div></div></div>
        <div className="step"><span className="n">📦</span><div><b>Quantity</b><div className="hint">{order.quantity.toLocaleString()} · {order.platform}</div></div></div>
        <div className="step"><span className="n">💳</span><div><b>Amount</b><div className="hint">{fmtXaf(order.price_xaf)}</div></div></div>
        <div className="step"><span className="n">🕒</span><div><b>Placed</b><div className="hint">{fmtDate(order.created_at)} · updated {fmtDate(order.updated_at)}</div></div></div>
      </div>

      {awaiting && (
        <div className="notice-box" style={{ marginTop: 18 }}>
          {paymentMode === 'mock'
            ? 'Demo mode: MooniePay is not configured, so no real prompt was sent.'
            : 'Check the phone you entered — a Mobile Money prompt is waiting for your approval.'}
        </div>
      )}

      {error && <div className="error-box" style={{ marginTop: 14 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
        {awaiting && paymentMode === 'mock' && (
          <button className="btn btn-primary" onClick={simulate} disabled={busy}>
            {busy ? <span className="spinner" /> : 'Simulate payment approval'}
          </button>
        )}
        {(awaiting || order.status === 'failed' || order.status === 'cancelled') && paymentMode === 'live' && (
          <button className="btn btn-primary" onClick={retry} disabled={busy}>
            {busy ? <span className="spinner" /> : 'Try payment again'}
          </button>
        )}
        <Link href="/orders" className="btn btn-ghost">Track another order</Link>
      </div>
    </div>
  );
}
