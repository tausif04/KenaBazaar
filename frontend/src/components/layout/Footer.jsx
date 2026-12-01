
import { Link } from 'react-router-dom'
import {
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  ArrowUpRight,
} from 'lucide-react'

import { SITE } from '../../config/site'

const SHOP_LINKS = [
  { label: 'All products', to: '/products' },
  { label: 'New arrivals', to: '/products?ordering=-created_at' },
  { label: 'Lowest price first', to: '/products?ordering=regular_price' },
  { label: 'Shopping cart', to: '/cart' },
  { label: 'Wishlist', to: '/wishlist' },
]

const ACCOUNT_LINKS = [
  { label: 'My orders', to: '/orders' },
  { label: 'My account', to: '/account' },
  { label: 'Log in', to: '/login' },
  { label: 'Create an account', to: '/register' },
  { label: 'Reset password', to: '/forgot-password' },
]

const linkClass =
  'text-sm text-gray-600 transition-colors duration-200 hover:text-orange-600 focus-visible:text-orange-600 focus-visible:outline-none focus-visible:underline'

function LinkColumn({ title, links }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-5 text-sm font-bold uppercase tracking-wider text-gray-900">
        {title}
      </h2>

      <ul className="space-y-3">
        {links.map((item) => (
          <li key={item.label}>
            <Link
              to={item.to}
              className={`${linkClass} inline-flex items-center gap-1 group`}
            >
              {item.label}
              <ArrowUpRight
                className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function ContactItem({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-3">
      <Icon
        className="mt-0.5 h-4 w-4 shrink-0 text-orange-600"
        aria-hidden="true"
      />
      <span className="text-sm leading-6 text-gray-600">
        {children}
      </span>
    </li>
  )
}

export default function Footer() {
  const { email, phone, address, hours } = SITE
  const hasContact = email || phone || address

  return (
    <footer className="mt-14 border-t border-gray-200 bg-[#f8f8f8]">

      {/* Main Footer */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">

        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-12">

          {/* Brand and Contact */}
          <div>
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
                <Store className="h-5 w-5" aria-hidden="true" />
              </div>

              <span className="text-2xl font-extrabold tracking-tight text-gray-900">
                Kena<span className="text-orange-600">Bazaar</span>
              </span>
            </Link>

            <p className="mt-4 max-w-xs text-sm leading-7 text-gray-600">
              {SITE.tagline}
            </p>

            {hasContact && (
              <div className="mt-6">
                <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-gray-900">
                  Get in touch
                </h2>

                <ul className="space-y-3">
                  {address && (
                    <ContactItem icon={MapPin}>
                      {address}
                    </ContactItem>
                  )}

                  {phone && (
                    <ContactItem icon={Phone}>
                      <a
                        href={`tel:${phone.replace(/\s/g, '')}`}
                        className={linkClass}
                      >
                        {phone}
                      </a>

                      {hours && (
                        <span className="mt-1 block text-xs text-gray-500">
                          {hours}
                        </span>
                      )}
                    </ContactItem>
                  )}

                  {email && (
                    <ContactItem icon={Mail}>
                      <a href={`mailto:${email}`} className={linkClass}>
                        {email}
                      </a>
                    </ContactItem>
                  )}
                </ul>
              </div>
            )}
          </div>

          {/* Shopping */}
          <LinkColumn title="Shop" links={SHOP_LINKS} />

          {/* Account */}
          <LinkColumn title="Customer account" links={ACCOUNT_LINKS} />

          {/* Payments */}
          <div>
            <h2 className="mb-5 text-sm font-bold uppercase tracking-wider text-gray-900">
              Payments & Security
            </h2>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
                  <CreditCard className="h-5 w-5 text-gray-700" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    Secure payments
                  </p>
                  <p className="mt-1 text-xs leading-5 text-gray-500">
                    Checkout powered by Stripe.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
                  <ShieldCheck className="h-5 w-5 text-green-600" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    Secure checkout
                  </p>
                  <p className="mt-1 text-xs leading-5 text-gray-500">
                    Payment processing through Stripe Checkout.
                  </p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-center sm:px-6 md:flex-row md:text-left lg:px-8">

          <p className="text-xs text-gray-500">
            © {new Date().getFullYear()} {SITE.name}. All rights reserved.
          </p>

          <p className="text-xs text-gray-500">
            Your everyday shopping destination.
          </p>

        </div>
      </div>

    </footer>
  )
}
