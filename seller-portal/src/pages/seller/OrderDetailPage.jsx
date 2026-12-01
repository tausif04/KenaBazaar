import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Card, CardBody, CardHeader, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../components/ui";
import { FulfillmentCard } from "../../features/seller/components/FulfillmentCard";
import { useOrder } from "../../features/seller/hooks";
import { formatDateTime, formatMoney } from "../../utils/format";

export default function OrderDetailPage() {
  const { id } = useParams();
  const { data: order, isPending, isError, error, refetch } = useOrder(id);

  return (
    <>
      <Link to="/seller/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" aria-hidden /> Orders
      </Link>
      {isPending && <Skeleton className="h-96" />}
      {isError && <Card><ErrorState error={error} onRetry={refetch} /></Card>}
      {order && (
        <>
          <PageHeader title={`Order #${order.id}`} subtitle={`Paid ${formatDateTime(order.paid_at)}`} actions={<StatusBadge status={order.fulfillment_status} />} />
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Your items in this order" />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr><th className="px-5 py-2">Item</th><th className="px-3 py-2 text-right">Price</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Total</th><th className="px-5 py-2">Shipping</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((i) => (
                      <tr key={i.id}>
                        <td className="px-5 py-3"><p className="font-medium text-slate-900">{i.product_name}</p><p className="font-mono text-xs text-slate-500">{i.sku}</p></td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatMoney(i.price_at_purchase)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{i.quantity}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatMoney(i.line_total)}</td>
                        <td className="px-5 py-3">
                          <StatusBadge status={i.fulfillment_status} />
                          {i.courier && <p className="mt-1 text-xs text-slate-500">{i.courier}{i.tracking_number && ` · ${i.tracking_number}`}</p>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-200 font-semibold">
                      <td className="px-5 py-3" colSpan={3}>Your subtotal</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatMoney(order.subtotal)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader title="Ship to" />
                <CardBody className="space-y-1 text-sm">
                  <p className="font-medium text-slate-900">{order.shipping_name}</p>
                  <p className="text-slate-600">{order.shipping_phone}</p>
                  <p className="whitespace-pre-line text-slate-600">{order.shipping_address}</p>
                </CardBody>
              </Card>
              <FulfillmentCard order={order} />
            </div>
          </div>
        </>
      )}
    </>
  );
}
