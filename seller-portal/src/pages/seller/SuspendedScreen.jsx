import { Ban } from "lucide-react";
import { StatusScreen } from "./StatusScreen";

export default function SuspendedScreen() {
  return (
    <StatusScreen icon={Ban} tone="bg-red-50 text-red-600" title="Your shop is suspended" showNote>
      {(shop) => (
        <>
          <strong>{shop}</strong> can't list products or fulfil orders right now. If you think this is a mistake,
          please contact KenaBazaar support.
        </>
      )}
    </StatusScreen>
  );
}
