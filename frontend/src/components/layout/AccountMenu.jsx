import { Link } from 'react-router-dom'
import { User } from 'lucide-react'
import NavIconButton from './NavIconButton'
import { useAuth } from '../../features/auth/hooks'

// Round profile picture, or a round placeholder icon when the person hasn't uploaded one.
function ProfileCircle({ user, size = 'h-10 w-10' }) {
    return (
        <span
            className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors group-hover:border-orange-500 group-hover:text-orange-600`}
        >
            {user?.avatar ? (
                <img src={user.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
                <User className="h-5 w-5" aria-hidden="true" />
            )}
        </span>
    )
}

// Logged out: a Login link. Logged in: a round profile icon that opens /account.
// Logging out lives on the account page, not in the navbar.
export default function AccountMenu({ mobile = false, onNavigate }) {
    const { user, isAuthenticated } = useAuth()

    if (!isAuthenticated) {
        return mobile ? (
            <Link
                to="/login"
                onClick={onNavigate}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-800"
            >
                <User className="h-5 w-5" aria-hidden="true" /> Login
            </Link>
        ) : (
            <NavIconButton to="/login" icon={User} label="Login" showLabel />
        )
    }

    if (mobile) {
        return (
            <Link
                to="/account"
                onClick={onNavigate}
                className="group flex h-12 flex-1 items-center justify-center gap-3 rounded-lg border border-gray-300 text-sm font-medium text-gray-800"
            >
                <ProfileCircle user={user} size="h-8 w-8" /> My profile
            </Link>
        )
    }

    return (
        <Link
            to="/account"
            aria-label="My profile"
            title="My profile"
            className="group flex min-h-11 items-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
        >
            <ProfileCircle user={user} />
        </Link>
    )
}
