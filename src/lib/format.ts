/** "1 500 FCFA" */
export function fmtXaf(value: number | null | undefined): string {
  const n = Math.round(Number(value ?? 0));
  return `${n.toLocaleString('en-US').replace(/,/g, ' ')} FCFA`;
}

/** "12.50 USD" */
export function fmtUsd(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Supplier rates are quoted per 1 000 — show them the same way. */
export function fmtPer1k(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
}

export function fmtDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function round5(n: number): number {
  return Math.round(n / 5) * 5;
}
