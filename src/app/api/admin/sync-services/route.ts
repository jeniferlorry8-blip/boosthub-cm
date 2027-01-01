import { ok, fail } from '@/lib/http';
import { getBalance, getServices } from '@/lib/supplier';
import { db } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { getSettings, logSync } from '@/lib/settings';

export const dynamic = 'force-dynamic';

function guessCategory(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('follow')) return 'Followers';
  if (n.includes('like')) return 'Likes';
  if (n.includes('view') || n.includes('play') || n.includes('impression')) return 'Views';
  if (n.includes('comment')) return 'Comments';
  if (n.includes('subscriber')) return 'Subscribers';
  if (n.includes('review') || n.includes('rating')) return 'Reviews';
  if (n.includes('member') || n.includes('group') || n.includes('channel') || n.includes('telegram')) return 'Members';
  if (n.includes('share') || n.includes('repost')) return 'Shares';
  if (n.includes('story')) return 'Story';
  if (n.includes('save') || n.includes('bookmark')) return 'Saves';
  if (n.includes('traffic') || n.includes('visitor')) return 'Traffic';
  return 'Other';
}

/** Pull the supplier catalogue and upsert it into the local services table. */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const settings = await getSettings();
    // Jeskie's Cameroon account can use XAF while other v2 suppliers use USD.
    // Prefer an explicit override; otherwise use the supplier's balance
    // currency so rates are not accidentally treated as dollars.
    let rateCurrency = (process.env.SUPPLIER_RATE_CURRENCY || '').trim().toUpperCase();
    if (!rateCurrency) {
      const balance = await getBalance(settings.fx_rate);
      rateCurrency = balance.currency;
    }
    const remote = await getServices({ fxRate: settings.fx_rate, rateCurrency });
    let inserted = 0;
    let updated = 0;

    for (const s of remote) {
      const row = {
        supplier_service_id: s.id,
        name: s.name,
        platform: s.category || 'Other',
        category: guessCategory(s.name),
        type: s.type,
        cost_per_1k: s.rate,
        min_qty: s.min,
        max_qty: s.max,
        dripfeed: s.dripfeed,
        refill: s.refill,
        updated_at: new Date().toISOString(),
      };

      const { data: existing } = await db
        .from('services')
        .select('id')
        .eq('supplier_service_id', s.id)
        .maybeSingle();

      if (existing) {
        const { error } = await db.from('services').update(row).eq('supplier_service_id', s.id);
        if (error) throw new Error(error.message);
        updated++;
      } else {
        const { error } = await db.from('services').insert(row as never);
        if (error) throw new Error(error.message);
        inserted++;
      }
    }

    const syncedCurrency = remote[0]?.sourceCurrency ?? rateCurrency;
    await logSync('sync.services', 'ok', `${inserted} added, ${updated} updated`, {
      total: remote.length,
      inserted,
      updated,
      sourceCurrency: syncedCurrency,
      fxRate: settings.fx_rate,
    });

    return ok({ total: remote.length, inserted, updated, sourceCurrency: syncedCurrency });
  } catch (e) {
    await logSync('sync.services', 'error', (e as Error).message);
    return fail(e);
  }
}
