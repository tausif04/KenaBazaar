import { useId } from "react";
import { cn } from "../../utils/cn";

const control =
  "block w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 " +
  "disabled:bg-slate-100 disabled:text-slate-500";

function Shell({ id, label, error, hint, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const aria = (id, error, hint) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});
const border = (error) => (error ? "border-red-400" : "border-slate-300");

export function Input({ label, error, hint, className, wrapperClassName, ref, ...props }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={wrapperClassName}>
      <input id={id} ref={ref} className={cn(control, "h-10", border(error), className)} {...aria(id, error, hint)} {...props} />
    </Shell>
  );
}

export function Textarea({ label, error, hint, className, wrapperClassName, ref, ...props }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={wrapperClassName}>
      <textarea id={id} ref={ref} rows={4} className={cn(control, "py-2", border(error), className)} {...aria(id, error, hint)} {...props} />
    </Shell>
  );
}

export function Select({ label, error, hint, className, wrapperClassName, children, ref, ...props }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={wrapperClassName}>
      <select id={id} ref={ref} className={cn(control, "h-10", border(error), className)} {...aria(id, error, hint)} {...props}>
        {children}
      </select>
    </Shell>
  );
}

export function Checkbox({ label, hint, className, ref, ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2 text-sm text-slate-800">
        <input id={id} ref={ref} type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 accent-brand-500" {...props} />
        <span>
          {label}
          {hint && <span className="block text-xs text-slate-500">{hint}</span>}
        </span>
      </label>
    </div>
  );
}
