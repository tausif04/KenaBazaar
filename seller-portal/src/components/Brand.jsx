import { ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

export function Brand({ to = "/", className = "", badge = "Seller" }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2 font-bold text-slate-900 ${className}`}>
      <span className="grid size-9 place-items-center rounded-lg bg-brand-500 text-white">
        <ShoppingBag className="size-5" aria-hidden />
      </span>
      <span className="text-lg tracking-tight">KenaBazaar</span>
      <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">{badge}</span>
    </Link>
  );
}
