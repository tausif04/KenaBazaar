import { Boxes, ClipboardList, ExternalLink, LayoutDashboard, Package, ShieldCheck, Store } from "lucide-react";
import { StatusBadge } from "../components/ui/Badge";
import { STORE_URL } from "../config/site";
import { useAuth } from "../hooks/useAuth";
import { PanelShell } from "./PanelShell";

const NAV = [
  { to: "/seller", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/seller/products", label: "Products", icon: Package },
  { to: "/seller/inventory", label: "Inventory", icon: Boxes },
  { to: "/seller/orders", label: "Orders", icon: ClipboardList },
  { to: "/seller/profile", label: "Shop profile", icon: Store },
];

export function SellerLayout() {
  const { me, seller } = useAuth();
  // Staff who also run a shop get a shortcut; the server still enforces is_staff on /api/admin/*.
  const nav = me?.is_staff ? [...NAV, { to: "/admin", label: "Staff panel", icon: ShieldCheck }] : NAV;
  return (
    <PanelShell
      nav={nav}
      brandTo="/seller"
      badge="Seller"
      ariaLabel="Seller navigation"
      footer="Seller panel"
      title={seller?.shop_name}
      subtitle={me?.email}
      headerExtra={
        <>
          {STORE_URL && (
            <a href={STORE_URL} className="hidden items-center gap-1 text-sm text-slate-600 hover:text-slate-900 md:inline-flex">
              View store <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          {seller && <StatusBadge status={seller.status} />}
        </>
      }
    />
  );
}
