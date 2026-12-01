import { useState } from "react";
import { Card, ErrorState, PageHeader, Skeleton } from "../../components/ui";
import { OwnerCard } from "../../components/profile/OwnerCard";
import { PasswordCard } from "../../components/profile/PasswordCard";
import { ShopDetailsCard } from "../../components/profile/ShopDetailsCard";
import { ShopPreview } from "../../components/profile/ShopPreview";
import { useSellerProfile } from "../../features/seller/hooks";

export default function ProfilePage() {
  const { data, isPending, isError, error, refetch } = useSellerProfile();
  const [draft, setDraft] = useState(null); // unsaved shop edits, for the live preview
  return (
    <>
      <PageHeader title="Shop profile" subtitle="Your shop, your account and how shoppers see you." />
      {isPending && <Skeleton className="h-72 max-w-2xl" />}
      {isError && <Card><ErrorState error={error} onRetry={refetch} /></Card>}
      {data && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <ShopDetailsCard profile={data} onDraftChange={setDraft} />
            <OwnerCard />
            <PasswordCard />
          </div>
          <div className="lg:sticky lg:top-20">
            <ShopPreview profile={data} draft={draft} />
          </div>
        </div>
      )}
    </>
  );
}
