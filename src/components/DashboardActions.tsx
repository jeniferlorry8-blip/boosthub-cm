'use client';

import { useState } from 'react';

export default function DashboardActions() {
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  async function run(action: string) {
    setBusy(action);
    setMessage('');
    try {
      const res = await fetch(`/api/admin/${action}`, { method: 'POST' });
      const json = await res.json();
      setMessage(json.ok ? `Done: ${JSON.stringify(json.data)}` : json.error);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="toolbar">
      <button className="btn btn-sm btn-primary" disabled={!!busy} onClick={() => run('sync-services')}>
        {busy === 'sync-services' ? <span className="spinner" /> : 'Sync services from supplier'}
      </button>
      <button className="btn btn-sm" disabled={!!busy} onClick={() => run('sync-statuses')}>
        {busy === 'sync-statuses' ? <span className="spinner" /> : 'Sync order statuses'}
      </button>
      <div className="spacer" />
      {message && <span className="hint">{message}</span>}
    </div>
  );
}
