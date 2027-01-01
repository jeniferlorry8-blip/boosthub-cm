'use client';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="section">
      <div className="container center-screen">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, fontWeight: 900, marginBottom: 10 }}>Something broke</div>
          <p className="hint" style={{ marginBottom: 18 }}>
            Usually this means the database is not connected yet — check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
          </p>
          <button className="btn btn-primary" onClick={reset}>Try again</button>
        </div>
      </div>
    </section>
  );
}
