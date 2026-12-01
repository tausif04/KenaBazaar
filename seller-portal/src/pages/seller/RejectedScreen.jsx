import { XCircle } from "lucide-react";
import { StatusScreen } from "./StatusScreen";

export default function RejectedScreen() {
  return (
    <StatusScreen icon={XCircle} tone="bg-red-50 text-red-600" title="Your application wasn't approved" showNote>
      {(shop) => (
        <>
          We couldn't approve <strong>{shop}</strong> this time. Contact KenaBazaar support if you'd like it reviewed again.
        </>
      )}
    </StatusScreen>
  );
}
