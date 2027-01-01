import { ok, fail } from '@/lib/http';
import { listActiveServices } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { pricePer1k } from '@/lib/pricing';
import { toPublicService } from '@/lib/public';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [services, settings] = await Promise.all([listActiveServices(), getSettings()]);
    const data = services.map((s: any) =>
      toPublicService(
        s,
        pricePer1k(Number(s.cost_per_1k), settings, s.markup_pct, Number(s.markup_fixed_xaf)),
      ),
    );
    return ok(data);
  } catch (e) {
    return fail(e);
  }
}
