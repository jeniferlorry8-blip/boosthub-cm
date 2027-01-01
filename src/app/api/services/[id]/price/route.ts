import { ok, fail } from '@/lib/http';
import { getService } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { computePricing } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const service = await getService(params.id);
    if (!service || !service.active) return fail(new Error('Service not available'));

    const quantity = Math.max(1, parseInt(new URL(req.url).searchParams.get('quantity') ?? '1000', 10) || 1000);
    const settings = await getSettings();

    const breakdown = computePricing({
      costPer1k: Number(service.cost_per_1k),
      quantity,
      markupPct: service.markup_pct,
      markupFixedXaf: Number(service.markup_fixed_xaf),
      fxRate: settings.fx_rate,
      minOrderXaf: settings.min_order_xaf,
      gatewayFeePct: settings.gateway_fee_pct,
      passFeeToCustomer: settings.pass_fee_to_customer,
      defaultMarkupPct: settings.default_markup_pct,
    });

    return ok({
      service: {
        id: service.id,
        name: service.name,
        platform: service.platform,
        category: service.category,
        min_qty: service.min_qty,
        max_qty: service.max_qty,
        refill: service.refill,
        dripfeed: service.dripfeed,
      },
      quantity,
      priceXaf: breakdown.priceXaf,
      feeXaf: breakdown.feeXaf,
    });
  } catch (e) {
    return fail(e);
  }
}
