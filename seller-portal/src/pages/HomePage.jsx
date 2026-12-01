import { BarChart3, ClipboardList, ExternalLink, Package, Store, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";
import { buttonClasses } from "../components/ui";
import { STORE_URL } from "../config/site";
import { useAuth } from "../hooks/useAuth";

const FEATURES = [
  { icon: Package, title: "List your products", text: "Add products with sizes, colours, photos and your own prices." },
  { icon: ClipboardList, title: "Manage orders", text: "See every paid order that includes your items, with the shipping details." },
  { icon: Truck, title: "Ship and track", text: "Mark parcels as shipped with a courier and tracking number." },
  { icon: BarChart3, title: "Watch your sales", text: "A dashboard with sales, orders to ship and low-stock alerts." },
];

const STEPS = ["Register your shop", "We review your application", "Start listing and selling"];

/** Public landing page of the seller portal. */
export default function HomePage() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Brand />
        <div className="flex items-center gap-2">
          {STORE_URL && (
            <a href={STORE_URL} className="hidden items-center gap-1 text-sm text-slate-600 hover:text-slate-900 sm:inline-flex">
              Visit the store <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          {signedIn ? (
            <Link to="/seller" className={buttonClasses({ size: "sm" })}>Open dashboard</Link>
          ) : (
            <Link to="/login" className={buttonClasses({ variant: "secondary", size: "sm" })}>Seller sign in</Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="py-14 text-center sm:py-20">
          <span className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-500">
            <Store className="size-8" aria-hidden />
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">Sell on KenaBazaar</h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Open your shop, list your products and reach shoppers across Bangladesh. This is the seller portal:
            shopping happens on the main store.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={signedIn ? "/seller" : "/register"} className={buttonClasses({ size: "lg" })}>
              {signedIn ? "Open dashboard" : "Register your shop"}
            </Link>
            {!signedIn && <Link to="/login" className={buttonClasses({ variant: "secondary", size: "lg" })}>Seller sign in</Link>}
          </div>
        </section>

        <section aria-label="What you get" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="mb-3 grid size-10 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon className="size-5" aria-hidden /></span>
              <h2 className="font-semibold text-slate-900">{title}</h2>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </section>

        <section aria-label="How it works" className="mt-14">
          <h2 className="text-center text-xl font-bold text-slate-900">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">{i + 1}</span>
                <span className="text-sm font-medium text-slate-800">{s}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
