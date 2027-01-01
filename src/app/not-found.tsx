import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="section">
      <div className="container center-screen">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 54, fontWeight: 900 }}>404</div>
          <p className="hint" style={{ marginBottom: 18 }}>This page or service does not exist.</p>
          <Link href="/services" className="btn btn-primary">Browse services</Link>
        </div>
      </div>
    </section>
  );
}
