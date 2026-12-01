import { AlertTriangle, ClipboardList, Package, PackageX, TrendingUp, Truck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardHeader, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../components/ui";
import { useDashboard } from "../../features/seller/hooks";
import { formatDate, formatMoney } from "../../utils/format";

function StatsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)}
    </div>
  );
}

export default function DashboardPage() {
  const { data, isPending, isError, error, refetch } = useDashboard();

  return (
    <>
      <PageHeader title="Dashboard" subtitle="How your shop is doing." />
      {isPending && <StatsSkeleton />}
      {isError && <Card><ErrorState error={error} onRetry={refetch} /></Card>}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard icon={Wallet} label="Gross sales" value={formatMoney(data.sales.gross_sales)} hint={`${data.sales.units_sold} units sold`} />
            <StatCard icon={TrendingUp} tone="success" label="Last 30 days" value={formatMoney(data.sales.gross_sales_30d)} />
            <StatCard icon={ClipboardList} tone="info" label="Paid orders" value={data.sales.orders} />
            <StatCard icon={Truck} tone="warning" label="Orders to ship" value={data.sales.orders_to_ship} hint="Waiting on you" />
            <StatCard icon={Package} label="Active products" value={`${data.products.active} / ${data.products.total}`} hint="Active / total" />
            <StatCard
              icon={PackageX}
              tone="danger"
              label="Stock alerts"
              value={data.stock.low_stock + data.stock.out_of_stock}
              hint={`${data.stock.out_of_stock} out of stock · ${data.stock.low_stock} low (≤ ${data.stock.threshold})`}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader title="Recent orders" actions={<Link to="/seller/orders" className="text-sm font-medium text-brand-600 hover:underline">View all</Link>} />
              {data.recent_orders.length === 0 ? (
                <EmptyState icon={ClipboardList} title="No orders yet" message="Paid orders containing your products will show up here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr><th className="px-5 py-2">Order</th><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Date</th><th className="px-3 py-2 text-right">Subtotal</th><th className="px-5 py-2">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recent_orders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-medium"><Link to={`/seller/orders/${o.id}`} className="text-brand-600 hover:underline">#{o.id}</Link></td>
                          <td className="px-3 py-3">{o.shipping_name}</td>
                          <td className="px-3 py-3 text-slate-500">{formatDate(o.paid_at)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatMoney(o.subtotal)}</td>
                          <td className="px-5 py-3"><StatusBadge status={o.fulfillment_status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader title="Low stock" actions={<Link to="/seller/inventory?filter=low" className="text-sm font-medium text-brand-600 hover:underline">Manage</Link>} />
              {data.low_stock_variants.length === 0 ? (
                <EmptyState icon={AlertTriangle} title="Stock looks healthy" message="Items running low will be listed here." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.low_stock_variants.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{v.product_name}</p>
                        <p className="truncate text-xs text-slate-500">{[v.size, v.color].filter(Boolean).join(" · ") || "Default"} · {v.sku}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.stock === 0 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                        {v.stock === 0 ? "Out" : `${v.stock} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
