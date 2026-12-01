import { cn } from "../../utils/cn";
import { humanize } from "../../utils/format";

const TONES = {
  neutral: "bg-slate-100 text-slate-700",
  brand: "bg-brand-100 text-brand-800",
  success: "bg-green-100 text-green-800",
  warning: "bg-amber-100 text-amber-800",
  danger: "bg-red-100 text-red-800",
  info: "bg-sky-100 text-sky-800",
};

/** One place that decides which colour each backend status gets. */
const STATUS_TONE = {
  pending: "warning",
  approved: "success",
  suspended: "danger",
  rejected: "danger",
  processing: "warning",
  shipped: "info",
  delivered: "success",
  active: "success",
  hidden: "neutral",
  out_of_stock: "danger",
};

export function Badge({ tone = "neutral", className, children }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {children}
    </span>
  );
}

export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] ?? "neutral"}>{humanize(status)}</Badge>;
