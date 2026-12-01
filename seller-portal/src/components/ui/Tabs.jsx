import { cn } from "../../utils/cn";

/** Filter tabs backed by URL state (not ARIA tabs: they switch a filter, not a panel). */
export function FilterTabs({ tabs, value, onChange, label = "Filter" }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
            value === t.value ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
