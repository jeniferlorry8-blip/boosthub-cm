import AdminShell from '@/components/AdminShell';
import DashboardActions from '@/components/DashboardActions';
import OrdersTable from '@/components/OrdersTable';
import { listOrders } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  let orders: any[] = [];
  try {
    orders = await listOrders({ limit: 200 });
  } catch {
    orders = [];
  }

  return (
    <AdminShell active="orders" title="Orders" sub="Every order, its cost, your profit and the live supplier status.">
      <DashboardActions />
      <OrdersTable initial={orders} />
    </AdminShell>
  );
}
