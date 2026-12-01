import { Store } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { PanelShell } from "./PanelShell";

const NAV = [{ to: "/admin/sellers", label: "Seller requests", icon: Store }];

export function AdminLayout() {
  const { me } = useAuth();
  return (
    <PanelShell
      nav={NAV}
      brandTo="/admin"
      badge="Staff"
      ariaLabel="Staff navigation"
      footer="Staff panel"
      title={me?.full_name || "Staff"}
      subtitle={me?.email}
    />
  );
}
