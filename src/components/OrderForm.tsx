'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PlatformIcon from '@/components/PlatformIcon';

type Price = {
  priceXaf: number;
  feeXaf: number;
};

export default function OrderForm({
  service,
  defaultMethod,
  minOrderXaf,
  allowDemo,
}: {
  service: {
    id: string;
    name: string;
    platform: string;
    category: string;
    min_qty: number;
    max_qty: number;
    refill: string;
    dripfeed: boolean;
  };
  defaultMethod: string;
  minOrderXaf: number;
  allowDemo: boolean;
}) {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [quantity, setQuantity] = useState(service.min_qty || 100);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState(defaultMethod);
  const [price, setPrice] = useState<Price | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadingPrice(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/services/${service.id}/price?quantity=${quantity}`);
        const json = await res.json();
        if (!cancelled && json.ok) setPrice(json.data);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoadingPrice(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [quantity, service.id]);

  const clamp = (n: number) => {
    const min = service.min_qty || 1;
    const max = service.max_qty || 1000000;
    return Math.min(Math.max(n || min, min), max);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: service.id,
          link,
          quantity: Number(quantity),
          email,
          name,
          phone,
          paymentMethod: method,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Could not create the order');
      router.push(`/checkout/${json.data.order.id}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 18 }}>
        <div className="icon-title">
          <PlatformIcon platform={service.platform} size={50} className="platform-icon" />
          <div>
            <div className="platform-chip" style={{ marginBottom: 8 }}>{service.platform}</div>
            <h2 style={{ margin: 0, fontSize: 20 }}>{service.name}</h2>
            <div className="hint" style={{ marginTop: 6 }}>
              {service.category} · Min {service.min_qty.toLocaleString()} · Max {service.max_qty.toLocaleString()}
              {service.refill ? ` · Refill ${service.refill}` : ''}
            </div>
          </div>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="field">
        <label>Link or username</label>
        <input
          className="input"
          placeholder="https://instagram.com/yourprofile or @username"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          required
        />
      </div>

      <div className="field">
        <label>Quantity — {quantity.toLocaleString()}</label>
        <input
          type="range"
          min={service.min_qty || 1}
          max={Math.min(service.max_qty || 100000, 20000)}
          value={Math.min(quantity, service.max_qty || 20000)}
          onChange={(e) => setQuantity(clamp(Number(e.target.value)))}
          style={{ width: '100%' }}
        />
        <input
          className="input"
          type="number"
          min={service.min_qty || 1}
          max={service.max_qty || undefined}
          value={quantity}
          onChange={(e) => setQuantity(clamp(Number(e.target.value)))}
          style={{ marginTop: 8 }}
        />
      </div>

      <div className="grid grid-2" style={{ gap: 14 }}>
        <div className="field">
          <label>Your name</label>
          <input className="input" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label>Email</label>
          <input
            className="input"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid grid-2" style={{ gap: 14 }}>
        <div className="field">
          <label>Mobile Money number</label>
          <input
            className="input"
            placeholder="+237 6 99 00 00 00"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Payment method</label>
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="momo_cm">MTN Mobile Money</option>
            <option value="om_cm">Orange Money</option>
            {allowDemo && <option value="mooniepay_demo">Demo (sandbox only)</option>}
          </select>
        </div>
      </div>

      <div className="card" style={{ background: 'var(--bg-soft)', marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">Price</span>
          <b style={{ fontSize: 22 }}>
            {loadingPrice || !price ? '…' : `${price.priceXaf.toLocaleString('en-US').replace(/,/g, ' ')} FCFA`}
          </b>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">Payment processing (included)</span>
          <span>{price ? `${price.feeXaf.toLocaleString('en-US').replace(/,/g, ' ')} FCFA` : '…'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: `1px solid var(--border)` }}>
          <span className="hint">Minimum order: {minOrderXaf.toLocaleString('en-US').replace(/,/g, ' ')} FCFA</span>
          <span className="hint">Secure Mobile Money checkout</span>
        </div>
      </div>

      <button className="btn btn-primary btn-block" disabled={submitting || loadingPrice}>
        {submitting ? <span className="spinner" /> : 'Pay with Mobile Money'}
      </button>
      <p className="hint" style={{ marginTop: 12, textAlign: 'center' }}>
        You will receive a prompt on your phone to approve the payment. Delivery starts automatically.
      </p>
    </form>
  );
}
