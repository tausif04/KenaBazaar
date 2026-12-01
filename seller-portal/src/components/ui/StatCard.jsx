import { cn } from "../../utils/cn";
import { Card } from "./Card";

const TONES = { brand: "bg-brand-50 text-brand-600", success: "bg-green-50 text-green-600", warning: "bg-amber-50 text-amber-600", danger: "bg-red-50 text-red-600", info: "bg-sky-50 text-sky-600" };

export function StatCard({ icon: Icon, label, value, hint, tone = "brand" }) {
  return (
    <Card className="flex items-start gap-4 p-5">
      {Icon && (
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-lg", TONES[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-bold tabular-nums text-slate-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </Card>
  );
}
