'use client';

import { useState } from 'react';

type Info = {
  supplierUrl: string;
  supplierConfigured: boolean;
  paymentMode: string;
  environment: string;
  mooniepayConfigured: boolean;
  adminEmail: string;
};

export default function SettingsForm({
  settings,
  info,
}: {
  settings: Record<string, unknown>;
  info: Info;
}) {
  const [form, setForm] = useState<Record<string, unknown>>(settings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const payload = {
        site_name: form.site_name,
        support_email: form.support_email,
        fx_rate: Number(form.fx_rate),
        default_markup_pct: Number(form.default_markup_pct),
        min_order_xaf: Number(form.min_order_xaf),
        gateway_fee_pct: Number(form.gateway_fee_pct),
        pass_fee_to_customer: Boolean(form.pass_fee_to_customer),
        supplier_low_balance_usd: Number(form.supplier_low_balance_usd),
        mooniepay_default_method: form.mooniepay_default_method,
        supplier_name: form.supplier_name,
      };
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      setMessage(json.ok ? 'Settings saved.' : json.error);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save}>
      {message && <div className="notice-box">{message}</div>}

      <h3 style={{ fontSize: 15, margin: '0 0 14px' }}>Business</h3>
      <div className="grid grid-2" style={{ gap: 14 }}>
        <div className="field">
          <label>Site name</label>
          <input className="input" value={String(form.site_name ?? '')} onChange={(e) => set('site_name', e.target.value)} />
        </div>
        <div className="field">
          <label>Support email</label>
          <input className="input" value={String(form.support_email ?? '')} onChange={(e) => set('support_email', e.target.value)} />
        </div>
        <div className="field">
          <label>Default markup %</label>
          <input className="input" type="number" step="1" value={Number(form.default_markup_pct ?? 0)} onChange={(e) => set('default_markup_pct', e.target.value)} />
          <span className="hint">Applied to services with no specific markup.</span>
        </div>
        <div className="field">
          <label>Minimum order (FCFA)</label>
          <input className="input" type="number" step="50" value={Number(form.min_order_xaf ?? 0)} onChange={(e) => set('min_order_xaf', e.target.value)} />
        </div>
      </div>

      <h3 style={{ fontSize: 15, margin: '24px 0 14px' }}>Money</h3>
      <div className="grid grid-2" style={{ gap: 14 }}>
        <div className="field">
          <label>FX rate — 1 USD in FCFA</label>
          <input className="input" type="number" step="1" value={Number(form.fx_rate ?? 0)} onChange={(e) => set('fx_rate', e.target.value)} />
          <span className="hint">Supplier rates are normalized to USD for margin calculations; buyers pay FCFA.</span>
        </div>
        <div className="field">
          <label>Gateway fee % (MooniePay)</label>
          <input className="input" type="number" step="0.1" value={Number(form.gateway_fee_pct ?? 0)} onChange={(e) => set('gateway_fee_pct', e.target.value)} />
        </div>
        <div className="field">
          <label>Low supplier balance alert (USD)</label>
          <input className="input" type="number" step="1" value={Number(form.supplier_low_balance_usd ?? 0)} onChange={(e) => set('supplier_low_balance_usd', e.target.value)} />
        </div>
        <div className="field">
          <label>Default payment method</label>
          <select className="select" value={String(form.mooniepay_default_method ?? 'momo_cm')} onChange={(e) => set('mooniepay_default_method', e.target.value)}>
            <option value="momo_cm">MTN Mobile Money</option>
            <option value="om_cm">Orange Money</option>
            <option value="mooniepay_demo">Demo (sandbox)</option>
          </select>
        </div>
      </div>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 20, fontWeight: 600 }}>
        <input type="checkbox" style={{ width: 17, height: 17 }} checked={Boolean(form.pass_fee_to_customer)} onChange={(e) => set('pass_fee_to_customer', e.target.checked)} />
        Pass the gateway fee on to the buyer
      </label>

      <h3 style={{ fontSize: 15, margin: '0 0 14px' }}>Connections</h3>
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">Supplier API</span>
          <span className="mono">{info.supplierUrl || 'not set'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">Supplier key</span>
          <span>{info.supplierConfigured ? '✓ configured' : '✗ missing'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">MooniePay</span>
          <span>{info.mooniepayConfigured ? `✓ live keys (${info.environment})` : '✗ mock / demo mode'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
          <span className="hint">Admin email</span>
          <span>{info.adminEmail}</span>
        </div>
      </div>
      <p className="hint" style={{ marginBottom: 16 }}>
        Secrets (supplier key, MooniePay keys, admin password) are read from environment variables — set them in
        .env.local locally and in your Netlify site settings in production. Never commit them.
      </p>

      <button className="btn btn-primary" disabled={saving}>
        {saving ? <span className="spinner" /> : 'Save settings'}
      </button>
    </form>
  );
}
