import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Route, Routes } from "react-router-dom";
import { FullPageSpinner } from "./components/ui";
import { AuthLayout } from "./layouts/AuthLayout";
import { AdminLayout } from "./layouts/AdminLayout";
import { SellerLayout } from "./layouts/SellerLayout";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import RegisterPage from "./pages/RegisterPage";
import { RedirectIfAuth, RequireAuth, SellerGate, StaffGate } from "./routes/guards";
import { bootstrapSession } from "./store/authSlice";

// The seller panel is a separate chunk: shoppers and the login screen never download it.
const SellerApplicationsPage = lazy(() => import("./pages/admin/SellerApplicationsPage"));
const ApplyPage = lazy(() => import("./pages/seller/ApplyPage"));
const DashboardPage = lazy(() => import("./pages/seller/DashboardPage"));
const InventoryPage = lazy(() => import("./pages/seller/InventoryPage"));
const OrderDetailPage = lazy(() => import("./pages/seller/OrderDetailPage"));
const OrdersPage = lazy(() => import("./pages/seller/OrdersPage"));
const ProductFormPage = lazy(() => import("./pages/seller/ProductFormPage"));
const ProductsPage = lazy(() => import("./pages/seller/ProductsPage"));
const ProfilePage = lazy(() => import("./pages/seller/ProfilePage"));

export default function App() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const status = useSelector((s) => s.auth.status);

  // Page load: turn the HttpOnly refresh cookie (if any) back into an access token.
  useEffect(() => {
    dispatch(bootstrapSession());
  }, [dispatch]);

  // Signed out (by the user or by an expired session): drop every cached response.
  useEffect(() => {
    if (status === "anonymous") queryClient.clear();
  }, [status, queryClient]);

  return (
    <Suspense fallback={<FullPageSpinner />}>
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route element={<RedirectIfAuth />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/seller/apply" element={<ApplyPage />} />
        <Route path="/seller" element={<SellerGate />}>
          <Route element={<SellerLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<ProductFormPage />} />
            <Route path="products/:id/edit" element={<ProductFormPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>
        <Route path="/admin" element={<StaffGate />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="sellers" replace />} />
            <Route path="sellers" element={<SellerApplicationsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
