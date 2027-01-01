import { ok, fail, readJson } from '@/lib/http';
import { createOrder, listOrdersByEmail } from '@/lib/orders';
import { toPublicOrder, toPublicPayment } from '@/lib/public';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const email = new URL(req.url).searchParams.get('email') ?? '';
    if (!email) return fail(new Error('email is required'));
    const orders = await listOrdersByEmail(email);
    return ok(orders.map((order) => toPublicOrder(order)));
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    const body = await readJson<{
      serviceId?: string;
      link?: string;
      quantity?: number | string;
      email?: string;
      name?: string;
      phone?: string;
      paymentMethod?: string;
    }>(req);

    if (!body.serviceId) return fail(new Error('serviceId is required'));

    const { order, payment } = await createOrder({
      serviceId: body.serviceId,
      link: body.link ?? '',
      quantity: body.quantity ?? 0,
      email: body.email ?? '',
      name: body.name ?? '',
      phone: body.phone ?? '',
      paymentMethod: body.paymentMethod,
    });

    return ok({ order: toPublicOrder(order), payment: toPublicPayment(payment) }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
