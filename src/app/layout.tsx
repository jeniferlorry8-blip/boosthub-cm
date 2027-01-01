import type { Metadata } from 'next';
import './globals.css';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = {
  title: 'BoostHub CM — Social Media Growth Services',
  description: 'BoostHub CM social media services for Cameroon. Compare FCFA prices, pay with MTN MoMo or Orange Money, and track your order.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings().catch(() => null);
  const name = settings?.site_name ?? 'BoostHub CM';

  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="container inner">
            <a href="/" className="brand">
              <span className="mark">⚡</span>
              {name}
            </a>
            <nav className="nav">
              <a href="/services">Services</a>
              <a href="/orders">Track order</a>
            </nav>
            <div className="header-spacer" />
            <a href="/services" className="btn btn-primary btn-sm">Order now</a>
          </div>
        </header>

        <main>{children}</main>

        <footer className="footer">
          <div className="container">
            <div>© {new Date().getFullYear()} {name}. Payments are processed securely by MooniePay (MTN Mobile Money &amp; Orange Money).</div>
            <div style={{ marginTop: 6 }}>
              Mobile Money checkout · automatic order tracking
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
