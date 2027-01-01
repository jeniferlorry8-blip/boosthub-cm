'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import PlatformIcon from '@/components/PlatformIcon';

export type ServiceItem = {
  id: string;
  name: string;
  platform: string;
  category: string;
  price_per_1k: number;
  min_qty: number;
  max_qty: number;
  refill: string;
  dripfeed: boolean;
};

export default function ServicesBrowser({ services }: { services: ServiceItem[] }) {
  const [query, setQuery] = useState('');
  const [platform, setPlatform] = useState('All');

  const platforms = useMemo(
    () => ['All', ...Array.from(new Set(services.map((s) => s.platform || 'Other')))],
    [services]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (platform !== 'All' && (s.platform || 'Other') !== platform) return false;
      if (!q) return true;
      return `${s.name} ${s.platform} ${s.category}`.toLowerCase().includes(q);
    });
  }, [services, query, platform]);

  const grouped = useMemo(() => {
    const map = new Map<string, ServiceItem[]>();
    for (const s of filtered) {
      const key = s.platform || 'Other';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div>
      <div className="toolbar">
        <input
          className="input"
          style={{ maxWidth: 340 }}
          placeholder="Search followers, likes, views…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="spacer" />
        <span className="hint">{filtered.length} services</span>
      </div>

      <div className="tabs">
        {platforms.map((p) => (
          <button key={p} className={`tab ${platform === p ? 'active' : ''}`} onClick={() => setPlatform(p)}>
            {p}
          </button>
        ))}
      </div>

      {grouped.length === 0 && <div className="card">No service matches your search.</div>}

      {grouped.map(([plat, items]) => (
        <div key={plat} style={{ marginBottom: 30 }}>
          <h3 className="icon-title" style={{ margin: '0 0 12px', fontSize: 16 }}>
            <PlatformIcon platform={plat} size={30} className="platform-icon" />
            <span>{plat}</span>
          </h3>
          <div className="grid" style={{ gap: 10 }}>
            {items.map((s) => (
              <Link key={s.id} href={`/services/${s.id}`} className="service-row">
                <PlatformIcon platform={s.platform} size={38} className="platform-icon service-row-icon" />
                <div className="grow">
                  <div className="name">{s.name}</div>
                  <div className="meta">
                    {s.category} · Min {s.min_qty.toLocaleString()} · Max {s.max_qty.toLocaleString()}
                    {s.refill ? ' · Refill ✓' : ''}
                  </div>
                </div>
                <div className="price">
                  <b>{s.price_per_1k.toLocaleString('en-US').replace(/,/g, ' ')} F</b>
                  <span>per 1 000</span>
                </div>
                <span className="btn btn-sm btn-ghost">Order</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
