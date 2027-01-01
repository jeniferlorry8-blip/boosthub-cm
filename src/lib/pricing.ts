import { round5 } from './format';

export type PriceBreakdown = {
  costUsd: number;
  costXaf: number;
  priceXaf: number;
  feeXaf: number;
  profitXaf: number;
  markupPct: number;
};

/**
 * Turns a supplier cost (USD per 1 000) into the FCFA price the buyer pays.
 *
 *   costXaf = costPer1k * qty/1000 * fxRate
 *   base     = costXaf * (1 + markup%) + fixed markup
 *   price    = max(base, minimum order), rounded to 5 FCFA
 *   fee      = gateway fee on the final price
 *   profit   = price - cost - fee   (this is what stays in your gateway account)
 */
export function computePricing(opts: {
  costPer1k: number;
  quantity: number;
  markupPct: number | null;
  markupFixedXaf: number;
  fxRate: number;
  minOrderXaf: number;
  gatewayFeePct: number;
  passFeeToCustomer: boolean;
  defaultMarkupPct: number;
}): PriceBreakdown {
  const pct = (opts.markupPct ?? opts.defaultMarkupPct) || 0;
  const costUsd = (Number(opts.costPer1k || 0) * Number(opts.quantity || 0)) / 1000;
  const costXaf = Math.round(costUsd * (opts.fxRate || 1));

  let base = Math.round(costXaf * (1 + pct / 100) + (Number(opts.markupFixedXaf) || 0));

  // Optionally push the gateway fee onto the buyer.
  if (opts.passFeeToCustomer) {
    base = Math.round(base * (1 + (opts.gatewayFeePct || 0) / 100));
  }

  let price = Math.max(round5(base), 100, round5(opts.minOrderXaf || 0));
  const fee = Math.round((price * (opts.gatewayFeePct || 0)) / 100);
  const profit = price - costXaf - fee;

  return {
    costUsd,
    costXaf,
    priceXaf: price,
    feeXaf: fee,
    profitXaf: profit,
    markupPct: pct,
  };
}

/** Price for exactly 1 000 units — used for the "from $x / 1K" labels. */
export function pricePer1k(
  costPer1k: number,
  settings: {
    fx_rate: number;
    default_markup_pct: number;
    gateway_fee_pct: number;
    pass_fee_to_customer: boolean;
    min_order_xaf: number;
  },
  markupPct?: number | null,
  markupFixedXaf?: number
): number {
  return computePricing({
    costPer1k,
    quantity: 1000,
    markupPct: markupPct ?? null,
    markupFixedXaf: markupFixedXaf ?? 0,
    fxRate: settings.fx_rate,
    minOrderXaf: settings.min_order_xaf,
    gatewayFeePct: settings.gateway_fee_pct,
    passFeeToCustomer: settings.pass_fee_to_customer,
    defaultMarkupPct: settings.default_markup_pct,
  }).priceXaf;
}
