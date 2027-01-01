'use client';

import { useState } from 'react';

export type ServiceRow = {
  id: string;
  supplier_service_id: string;
  name: string;
  platform: string;
  category: string;
  cost_per_1k: number;
  price_per_1k: number;
  min_qty: number;
  max_qty: number;
  active: boolean;
  markup_pct: number | null;
  markup_fixed_xaf: number;
  refill: string;
};

export default function ServicesTable({ services }: { services: ServiceRow[] }) {
  const [rows, setRows] = useState(services);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  async function save(row: ServiceRow, patch: Record<string, unknown>) {
    setBusyId(row.id);
    setMessage('');
    try {
      const res = await fetch('/api/admin/services', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, ...patch }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setMessage(`Saved ${row.name}`);
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      {message && <div className="notice-box">{message}</div>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Service</th>
              <th>Category</th>
              <th>Cost /1K</th>
              <th>Price /1K</th>
              <th>Markup %</th>
              <th>Fixed (FCFA)</th>
              <th>Min</th>
              <th>Active</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={9} className="hint">No services — press “Sync services from supplier”.</td></tr>}
            {rows.map((s) => (
              <tr key={s.id}>
                <td>
                  <div style={{ fontWeight: 700 }}>{s.name}</div>
                  <div className="hint mono">#{s.supplier_service_id}</div>
                </td>
                <td>{s.platform}<div className="hint">{s.category}{s.refill ? ` · refill ${s.refill}` : ''}</div></td>
                <td className="mono">${Number(s.cost_per_1k).toFixed(4)}</td>
                <td className="mono">{s.price_per_1k.toLocaleString('en-US').replace(/,/g, ' ')} F</td>
                <td>
                  <input
                    className="input"
                    style={{ width: 82, padding: '7px 9px' }}
                    type="number"
                    step="1"
                    defaultValue={s.markup_pct ?? ''}
                    placeholder={s.markup_pct === null ? 'default' : ''}
                    onBlur={(e) => {
                      const v = e.target.value;
                      const patch = v === '' ? { markup_pct: null } : { markup_pct: Number(v) };
                      if ((s.markup_pct ?? null) !== (v === '' ? null : Number(v))) save(s, patch);
                    }}
                  />
                </td>
                <td>
                  <input
                    className="input"
                    style={{ width: 100, padding: '7px 9px' }}
                    type="number"
                    step="50"
                    defaultValue={s.markup_fixed_xaf || 0}
                    onBlur={(e) => {
                      const v = Number(e.target.value) || 0;
                      if (v !== Number(s.markup_fixed_xaf)) save(s, { markup_fixed_xaf: v });
                    }}
                  />
                </td>
                <td className="mono">{s.min_qty.toLocaleString()}</td>
                <td>
                  <input
                    type="checkbox"
                    defaultChecked={s.active}
                    onChange={(e) => save(s, { active: e.target.checked })}
                    style={{ width: 17, height: 17 }}
                  />
                </td>
                <td>{busyId === s.id ? <span className="spinner" /> : <span className="hint">auto</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
