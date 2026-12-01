import { Link, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import toast from 'react-hot-toast'
import AddressesSection from '../components/account/AddressesSection'
import PasswordSection from '../components/account/PasswordSection'
import ProfileSection from '../components/account/ProfileSection'
import RecentOrdersSection from '../components/account/RecentOrdersSection'
import { useLogout } from '../features/auth/hooks'
import { buttonClasses } from '../utils/ui'

function Section({ title, action, children }) {
    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-gray-900">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    )
}

export default function AccountPage() {
    const navigate = useNavigate()
    const logout = useLogout()
    const handleLogout = () =>
        logout.mutate(undefined, {
            onSettled: () => {
                toast.success('Logged out')
                navigate('/', { replace: true })
            },
        })

    return (
        <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">My account</h1>
                    <p className="mt-1 text-sm text-gray-600">Your details, addresses and recent orders in one place.</p>
                </div>
                <button type="button" onClick={handleLogout} disabled={logout.isPending} className={buttonClasses('outline', 'md')}>
                    <LogOut className="h-4 w-4" aria-hidden="true" /> {logout.isPending ? 'Logging out…' : 'Log out'}
                </button>
            </div>

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
                <div className="space-y-6">
                    <Section title="Profile"><ProfileSection /></Section>
                    <Section title="Change password"><PasswordSection /></Section>
                </div>
                <div className="space-y-6">
                    <Section
                        title="Recent orders"
                        action={<Link to="/orders" className="text-sm font-semibold text-orange-600 hover:underline">All orders</Link>}
                    >
                        <RecentOrdersSection />
                    </Section>
                    <Section title="Saved addresses"><AddressesSection /></Section>
                </div>
            </div>
        </div>
    )
}
