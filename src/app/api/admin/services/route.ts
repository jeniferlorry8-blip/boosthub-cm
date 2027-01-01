import { ok, fail } from '@/lib/http';
import { db } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function PUT(req: Request) {
  if (!isAdminRequest(req)) return fail(new Error('Unauthorized'));
  try {
    const body = (await req.json()) as {
      id: string;
      markup_pct?: number | null;
      markup_fixed_xaf?: number;
      active?: boolean;
      sort_order?: number;
    };

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.markup_pct !== undefined) patch.markup_pct = body.markup_pct;
    if (body.markup_fixed_xaf !== undefined) patch.markup_fixed_xaf = body.markup_fixed_xaf;
    if (body.active !== undefined) patch.active = body.active;
    if (body.sort_order !== undefined) patch.sort_order = body.sort_order;

    const { data, error } = await db.from('services').update(patch).eq('id', body.id).select().single();
    if (error) throw new Error(error.message);
    return ok(data);
  } catch (e) {
    return fail(e);
  }
}
