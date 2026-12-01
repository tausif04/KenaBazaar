import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { fetchMe, logout } from "../api/auth";
import { signedOut } from "../store/authSlice";

/** Session state (Redux) + current user (TanStack Query). `seller` is null for plain customers. */
export function useAuth() {
  const status = useSelector((s) => s.auth.status);
  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    enabled: status === "authenticated",
    staleTime: 60_000,
    // While the application is waiting for staff, quietly re-check every 30s so the
    // seller lands on the dashboard without having to press anything.
    refetchInterval: (query) => (query.state.data?.seller?.status === "pending" ? 30_000 : false),
  });
  return {
    status,
    me: meQuery.data ?? null,
    seller: meQuery.data?.seller ?? null,
    isLoadingMe: status === "authenticated" && meQuery.isPending,
    meError: meQuery.error,
    refetchMe: meQuery.refetch,
    isRefetchingMe: meQuery.isRefetching,
    lastCheckedAt: meQuery.dataUpdatedAt || null,
  };
}

const STILL = {
  pending: "Still under review. We'll email you as soon as there's a decision.",
  suspended: "Your shop is still suspended.",
  rejected: "Your application is still marked as not approved.",
};

/**
 * The "Check status" button. Re-reads /auth/me/ and ALWAYS tells the person what happened:
 * a refetch that returns the same status changes nothing on screen, which feels broken.
 */
export function useCheckStatus() {
  const { seller, refetchMe, isRefetchingMe, lastCheckedAt } = useAuth();
  const check = async () => {
    const before = seller?.status;
    const result = await refetchMe();
    if (result.isError) {
      toast.error("Couldn't check your status. Please try again.");
      return;
    }
    const after = result.data?.seller?.status;
    if (after === "approved") toast.success("You're approved! Opening your dashboard…");
    else if (after && after !== before) toast(`Your status changed to “${after}”.`);
    else toast(STILL[after] ?? "Status checked.", { icon: "🕒" });
  };
  return { check, checking: isRefetchingMe, lastCheckedAt, seller };
}

/** Forget the session in this browser only (no server call). Used after a password change,
 *  when the server has already ended every session and cleared the cookie. */
export function useLocalSignOut() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return () => {
    dispatch(signedOut());
    queryClient.clear(); // never leave one user's data in memory for the next login
    navigate("/login", { replace: true });
  };
}

export function useLogout() {
  const signOutLocally = useLocalSignOut();
  return async () => {
    await logout();
    signOutLocally();
  };
}
