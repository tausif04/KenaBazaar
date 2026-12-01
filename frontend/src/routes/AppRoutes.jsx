import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { SITE } from '../config/site'
import MainLayout from '../layouts/MainLayout'
import ProtectedRoute from './ProtectedRoute'
import Placeholder from '../pages/Placeholder'
import NotFound from '../pages/NotFound'
import HomePage from '../pages/HomePage'
import ProductsPage from '../pages/ProductsPage'
import ProductDetailsPage from '../pages/ProductDetailsPage'
import CartPage from '../pages/CartPage'
import WishlistPage from '../pages/WishlistPage'
import LoginPage from '../pages/LoginPage'
import RegisterPage from '../pages/RegisterPage'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import CheckoutPage from '../pages/CheckoutPage'
import OrderSuccessPage from '../pages/OrderSuccessPage'
import OrdersPage from '../pages/OrdersPage'
import AccountPage from '../pages/AccountPage'
import OrderDetailPage from '../pages/OrderDetailPage'


const page = (title) => <Placeholder title={title} />

// Sellers have their own portal. Old /seller links (bookmarks, emails) are sent there.
function SellerPortalRedirect() {
  useEffect(() => {
    if (SITE.sellerPortalUrl) window.location.replace(SITE.sellerPortalUrl)
  }, [])
  return SITE.sellerPortalUrl ? null : <NotFound />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* Customer store (built) */}
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailsPage />} />
        <Route path="/cart" element={<CartPage />} />

        {/* Authentication (built). The pages redirect logged-in users themselves. */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:uid/:token" element={<ResetPasswordPage />} />

        {/* Requires login */}
        <Route element={<ProtectedRoute />}>
          <Route path="/order/success" element={<OrderSuccessPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/account" element={<AccountPage />} />
        </Route>

        <Route path="/seller/*" element={<SellerPortalRedirect />} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
