import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { verifyAdminToken, ADMIN_COOKIE } from '@/lib/admin-auth';
import LogoutButton from './LogoutButton';

export default function AdminShell({
  children,
  active,
  title,
  sub,
}: {
  children: React.ReactNode;
  active: string;
  title: string;
  sub?: string;
}) {
  const token = cookies().get(ADMIN_COOKIE)?.value;
  if (!verifyAdminToken(token)) redirect('/admin/login');

  const links = [
    { href: '/admin', label: 'Dashboard', key: 'dashboard' },
    { href: '/admin/services', label: 'Services & pricing', key: 'services' },
    { href: '/admin/orders', label: 'Orders', key: 'orders' },
    { href: '/admin/settings', label: 'Settings', key: 'settings' },
  ];

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        {links.map((l) => (
          <Link key={l.key} href={l.href} className={active === l.key ? 'active' : ''}>
            {l.label}
          </Link>
        ))}
        <div style={{ marginTop: 26, padding: '0 12px' }}>
          <LogoutButton />
          <div className="hint" style={{ marginTop: 10, padding: '0 12px' }}>
            {process.env.ADMIN_EMAIL || 'admin'}
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <h1 className="admin-title">{title}</h1>
        {sub && <p className="admin-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}
