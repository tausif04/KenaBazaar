import { AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "../../utils/cn";
import { getErrorMessage } from "../../utils/errors";
import { Button } from "./Button";

export const Spinner = ({ className }) => (
  <Loader2 role="status" aria-label="Loading" className={cn("size-5 animate-spin text-brand-500", className)} />
);

export const FullPageSpinner = () => (
  <div className="grid min-h-screen place-items-center">
    <Spinner className="size-8" />
  </div>
);

export const Skeleton = ({ className }) => <div aria-hidden className={cn("animate-pulse rounded-md bg-slate-200", className)} />;

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className="h-5" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {Icon && <Icon className="mb-3 size-10 text-slate-300" aria-hidden />}
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <AlertTriangle className="mb-3 size-9 text-red-400" aria-hidden />
      <p className="max-w-md text-sm text-slate-700">{getErrorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
