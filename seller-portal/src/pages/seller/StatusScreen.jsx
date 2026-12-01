import { Brand } from "../../components/Brand";
import { Button } from "../../components/ui";
import { useCheckStatus, useLogout } from "../../hooks/useAuth";
import { cn } from "../../utils/cn";

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Shared shell for the pending / suspended / rejected screens: icon, message, working "Check status". */
export function StatusScreen({ icon: Icon, tone, title, children, showNote = false }) {
  const { check, checking, lastCheckedAt, seller } = useCheckStatus();
  const logout = useLogout();
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Brand className="mb-6" />
        <span className={cn("mx-auto mb-4 grid size-14 place-items-center rounded-full", tone)}>
          <Icon className="size-7" aria-hidden />
        </span>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{children(seller?.shop_name)}</p>
        {showNote && seller?.review_note && (
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-left text-sm text-slate-700">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Reason from our team</span>
            {seller.review_note}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="secondary" onClick={check} loading={checking}>{checking ? "Checking…" : "Check status"}</Button>
          <Button variant="ghost" onClick={logout}>Sign out</Button>
        </div>
        {lastCheckedAt && (
          <p className="mt-4 text-xs text-slate-400" aria-live="polite">
            Last checked at {timeFmt.format(new Date(lastCheckedAt))}
          </p>
        )}
      </div>
    </div>
  );
}
