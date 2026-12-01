import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonClasses, Card, EmptyState, ErrorState, FilterTabs, PageHeader, Pagination, StatusBadge, TableSkeleton } from "../../components/ui";
import { useOrders } from "../../features/seller/hooks";
import { useUrlState } from "../../hooks/useUrlState";
import { formatDate, formatMoney } from "../../utils/format";

const TABS = [
  { value: "", label: "All" },
  { value: "processing", label: "To ship" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
];

export default function OrdersPage() {
  const { params, update, page } = useUrlState();
  const status = params.get("status") ?? "";
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useOrders({ page, fulfillment_status: status || undefined });

  return (
    <>
      <PageHeader title="Orders" subtitle="Paid orders that include your products." />
      <Card>
        <div className="border-b border-slate-100 p-4">
          <FilterTabs label="Order status" tabs={TABS} value={status} onChange={(v) => update({ status: v, page: "" })} />
        </div>
        {isPending && <TableSkeleton cols={6} />}
        {isError && <ErrorState error={error} onRetry={refetch} />}
        {data && data.results.length === 0 && (
          <EmptyState icon={ClipboardList} title="No orders here" message={status ? "No orders in this state." : "When customers pay for your products, their orders appear here."} />
        )}
        {data && data.results.length > 0 && (
          <div className={isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-5 py-2">Order</th><th className="px-3 py-2">Paid on</th><th className="px-3 py-2">Ship to</th><th className="px-3 py-2 text-right">Items</th><th className="px-3 py-2 text-right">Your subtotal</th><th className="px-3 py-2">Status</th><th className="px-5 py-2" /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.results.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium">#{o.id}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDate(o.paid_at)}</td>
                      <td className="px-3 py-3">{o.shipping_name}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatMoney(o.subtotal)}</td>
                      <td className="px-3 py-3"><StatusBadge status={o.fulfillment_status} /></td>
                      <td className="px-5 py-3 text-right"><Link to={`/seller/orders/${o.id}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>View</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} count={data.count} onPageChange={(n) => update({ page: n > 1 ? String(n) : "" })} />
          </div>
        )}
      </Card>
    </>
  );
}
