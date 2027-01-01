import Link from 'next/link';
import PlatformIcon from '@/components/PlatformIcon';
import { listActiveServices } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { pricePer1k } from '@/lib/pricing';
import { fmtXaf } from '@/lib/format';
import { toPublicService } from '@/lib/public';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const settings = await getSettings();
  let services: any[] = [];
  try {
    services = await listActiveServices();
  } catch {
    services = [];
  }

  const publicServices = services.map((s) =>
    toPublicService(
      s,
      pricePer1k(Number(s.cost_per_1k), settings, s.markup_pct, Number(s.markup_fixed_xaf)),
    ),
  );
  const platforms = Array.from(new Set(publicServices.map((s) => s.platform)));
  const popular = publicServices.slice(0, 6);

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-layout">
            <div className="hero-copy">
              <div className="eyebrow">BoostHub CM · Cameroon</div>
              <h1>
                Grow your social media with <span className="grad">fast, simple ordering</span>
              </h1>
              <p className="lead">
                Choose followers, likes, views or subscribers, pay securely with MTN MoMo or Orange Money,
                and follow every order in one place.
              </p>
              <div className="hero-cta">
                <Link href="/services" className="btn btn-primary">Browse services</Link>
                <Link href="/orders" className="btn btn-ghost">Track an order</Link>
              </div>

              <div className="hero-stats">
                <div className="stat"><b>{services.length}</b><span>live services</span></div>
                <div className="stat"><b>{platforms.length}</b><span>platforms</span></div>
                <div className="stat"><b>FCFA</b><span>local pricing</span></div>
                <div className="stat"><b>24/7</b><span>order tracking</span></div>
              </div>
            </div>
            <div className="hero-visual">
              <img
                className="hero-image"
                src="/images/boosthub-hero.jpg"
                alt="Illustration of a phone showing social media growth and Mobile Money payments"
              />
              <div className="hero-caption">Illustration only · delivery times vary by service</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="eyebrow">Catalogue</div>
          <h2>Popular services</h2>
          <p className="sub">Find a service, check the quantity limits, and see your FCFA price before checkout.</p>

          {popular.length === 0 ? (
            <div className="card">
              <b>No services yet.</b>
              <p className="hint" style={{ marginTop: 8 }}>Please check back soon while the catalogue is being prepared.</p>
            </div>
          ) : (
            <div className="grid grid-3">
              {popular.map((s) => (
                <Link key={s.id} href={`/services/${s.id}`} className="card hover popular-card">
                  <div className="popular-card-heading">
                    <PlatformIcon platform={s.platform} size={44} />
                    <span className="platform-chip">{s.platform || 'Other'}</span>
                  </div>
                  <div className="popular-card-info">
                    <div>
                      <div className="popular-card-name">{s.name}</div>
                      <div className="hint" style={{ marginTop: 6 }}>
                        Min {s.min_qty.toLocaleString()} · Max {(s.max_qty || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="popular-price">
                      <b>{fmtXaf(s.price_per_1k)}</b>
                      <span>per 1 000</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="eyebrow">How it works</div>
          <h2>From checkout to delivery in three steps</h2>
          <p className="sub">Choose, pay, and track — without needing to contact support for every update.</p>
          <div className="grid grid-3">
            <div className="card">
              <div className="step"><span className="n">1</span><div><b>Choose your service</b><div className="hint">Pick a platform, enter your profile link or username, and select the quantity.</div></div></div>
            </div>
            <div className="card">
              <div className="step"><span className="n">2</span><div><b>Pay with Mobile Money</b><div className="hint">Approve the secure prompt with MTN MoMo or Orange Money in FCFA.</div></div></div>
            </div>
            <div className="card">
              <div className="step"><span className="n">3</span><div><b>Follow your order</b><div className="hint">Use your order page to see the payment and delivery status as it updates.</div></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card cta-card">
            <div>
              <div className="eyebrow">Ready when you are</div>
              <h2>Start ordering in seconds</h2>
              <p className="sub">Browse the catalogue and see the exact FCFA price before you pay.</p>
            </div>
            <Link href="/services" className="btn btn-primary">See all services</Link>
          </div>
        </div>
      </section>
    </>
  );
}
