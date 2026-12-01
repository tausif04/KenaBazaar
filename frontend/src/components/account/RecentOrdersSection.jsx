import { Link } from 'react-router-dom'
import { Package } from 'lucide-react'
import { useOrders } from '../../features/orders/hooks'
import { EmptyState, ErrorState } from '../common/StateMessage'
import { formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/getErrorMessage'
import { buttonClasses } from '../../utils/ui'

const STATUS_STYLES = {
    paid: 'bg-green-50 text-green-700',
    pending: 'bg-amber-50 text-amber-700',
    cancelled: 'bg-red-50 text-red-700',
}
const RECENT = 3

const formatDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '\u2014'

export default function RecentOrdersSection() {
    const { data, isLoading, isError, error, refetch } = useOrders()

    if (isLoading) return <div className="h-32 animate-pulse rounded-xl bg-gray-100" role="status" aria-label="Loading orders" />
    if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
    if (data.length === 0) {
        return (
            <EmptyState
                icon={Package}
                title="No orders yet"
                message="When you place an order it will show up here."
                action={<Link to="/products" className={buttonClasses('primary', 'md')}>Start shopping</Link>}
            />
        )
    }

    const recent = [...data].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, RECENT)
    return (
        <div>
            <ul className="divide-y divide-gray-100">
                {recent.map((order) => (
                    <li key={order.id}>
                        <Link to={`/orders/${order.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-gray-50">
                            <div>
                                <p className="font-medium text-gray-900">Order #{order.id}</p>
                                <p className="text-xs text-gray-600">{formatDate(order.paid_at ?? order.created_at)}</p>
                            </div>
                            <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[order.status] ?? 'bg-gray-100 text-gray-700'}`}
                            >
                                {order.status}
                            </span>
                            <span className="w-24 text-right font-semibold">{formatPrice(order.total)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <Link to="/orders" className="mt-3 inline-block text-sm font-semibold text-orange-600 hover:underline">
                View all {data.length} order{data.length === 1 ? '' : 's'}
            </Link>
        </div>
    )
}
