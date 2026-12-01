import { LogOut, Menu, X } from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Brand } from "../components/Brand";
import { Button } from "../components/ui";
import { useLogout } from "../hooks/useAuth";
import { closeSidebar, openSidebar } from "../store/uiSlice";
import { cn } from "../utils/cn";

/** Sidebar + top bar shared by the seller panel and the staff panel. */
export function PanelShell({ nav, brandTo, badge, ariaLabel, footer, title, subtitle, headerExtra }) {
  const logout = useLogout();
  const dispatch = useDispatch();
  const open = useSelector((s) => s.ui.sidebarOpen);
  const { pathname } = useLocation();

  useEffect(() => {
    dispatch(closeSidebar()); // a mobile drawer should close after navigating
  }, [pathname, dispatch]);

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => dispatch(closeSidebar())} aria-hidden />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label={ariaLabel}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Brand to={brandTo} badge={badge} />
          <button className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => dispatch(closeSidebar())} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="px-5 py-4 text-xs text-slate-400">{footer}</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => dispatch(openSidebar())} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
            <p className="truncate text-xs text-slate-500">{subtitle}</p>
          </div>
          {headerExtra}
          <Button variant="ghost" size="sm" onClick={logout}>
            <LogOut className="size-4" aria-hidden />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
