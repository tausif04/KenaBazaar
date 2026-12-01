import { Clock } from "lucide-react";
import { StatusScreen } from "./StatusScreen";

export default function PendingReviewScreen() {
  return (
    <StatusScreen icon={Clock} tone="bg-amber-50 text-amber-600" title="Your application is under review">
      {(shop) => (
        <>
          Thanks for applying with <strong>{shop}</strong>. We'll email you as soon as it's approved, then you can
          start listing products. This page also re-checks automatically.
        </>
      )}
    </StatusScreen>
  );
}
