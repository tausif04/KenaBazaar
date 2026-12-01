import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ErrorState, FullPageSpinner } from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import PendingReviewScreen from "../pages/seller/PendingReviewScreen";
import RejectedScreen from "../pages/seller/RejectedScreen";
import SuspendedScreen from "../pages/seller/SuspendedScreen";

/** Signed-in users only. While the session is being restored we render nothing decisive. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "booting") return <FullPageSpinner />;
  if (status !== "authenticated") return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Login/register pages bounce signed-in users onward (back to where they were headed, if any). */
export function RedirectIfAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "booting") return <FullPageSpinner />;
  if (status === "authenticated") return <Navigate to={location.state?.from?.pathname ?? "/seller"} replace />;
  return <Outlet />;
}

/**
 * Decides which seller screen to show from the role the SERVER reports in /auth/me/.
 * This is UX only: every /api/seller/* endpoint enforces the same rule on the backend,
 * so hiding or showing screens here is never what protects data.
 */
export function SellerGate() {
  const { me, seller, isLoadingMe, meError, refetchMe } = useAuth();
  if (isLoadingMe) return <FullPageSpinner />;
  if (meError) return <ErrorState error={meError} onRetry={refetchMe} className="min-h-screen justify-center" />;
  if (!seller && me?.is_staff) return <Navigate to="/admin" replace />; // staff without a shop belong in the staff panel
  if (!seller) return <Navigate to="/seller/apply" replace />;
  if (seller.status === "pending") return <PendingReviewScreen />;
  if (seller.status === "rejected") return <RejectedScreen />;
  if (seller.status === "suspended") return <SuspendedScreen />;
  return <Outlet />;
}

/**
 * Marketplace staff only, decided from `is_staff` in /auth/me/. UX only: every /api/admin/*
 * endpoint re-checks is_staff on the server, so a non-staff user who forces this route
 * just gets 403s from the API.
 */
export function StaffGate() {
  const { me, isLoadingMe, meError, refetchMe } = useAuth();
  if (isLoadingMe) return <FullPageSpinner />;
  if (meError) return <ErrorState error={meError} onRetry={refetchMe} className="min-h-screen justify-center" />;
  if (!me?.is_staff) return <Navigate to="/seller" replace />;
  return <Outlet />;
}
