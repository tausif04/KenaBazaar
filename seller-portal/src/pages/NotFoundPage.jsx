import { Link } from "react-router-dom";
import { buttonClasses } from "../components/ui";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-6xl font-bold text-brand-500">404</p>
        <h1 className="mt-2 text-xl font-semibold text-slate-900">Page not found</h1>
        <Link to="/" className={buttonClasses({ className: "mt-6" })}>Back to home</Link>
      </div>
    </div>
  );
}
