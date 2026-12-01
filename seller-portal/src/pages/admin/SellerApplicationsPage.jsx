import { Search, Store } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Button, Card, ConfirmDialog, EmptyState, ErrorState, FilterTabs, Input, PageHeader, Pagination, StatusBadge,
  TableSkeleton, Textarea,
} from "../../components/ui";
import { useReviewSeller, useSellerApplications, useSellerSummary } from "../../features/admin/hooks";
import { useDebounce } from "../../hooks/useDebounce";
import { useUrlState } from "../../hooks/useUrlState";
import { formatDate } from "../../utils/format";
import { getErrorMessage } from "../../utils/errors";

const DEFAULT_TAB = "pending";

/** What staff can do from each status. Mirrors the server's transition table (the server is what enforces it). */
const ACTIONS = {
  pending: [{ action: "approve", label: "Approve" }, { action: "reject", label: "Reject", danger: true }],
  approved: [{ action: "suspend", label: "Suspend", danger: true }],
  suspended: [{ action: "approve", label: "Reinstate" }],
  rejected: [{ action: "approve", label: "Approve" }],
};

const COPY = {
  approve: (s) => ({
    title: `Approve ${s.shop_name}?`,
    message: "They'll get an email and can start listing products straight away.",
    confirm: "Approve",
    done: `${s.shop_name} approved.`,
  }),
  reject: (s) => ({
    title: `Reject ${s.shop_name}?`,
    message: "The applicant is emailed this reason, so say what they should fix.",
    confirm: "Reject application",
    done: `${s.shop_name} rejected.`,
    noteRequired: true,
  }),
  suspend: (s) => ({
    title: `Suspend ${s.shop_name}?`,
    message: "Their products leave the shop and they can't manage orders until reinstated. An optional reason is emailed to them.",
    confirm: "Suspend shop",
    done: `${s.shop_name} suspended.`,
  }),
};

function DecisionDialog({ target, onClose }) {
  const review = useReviewSeller();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const copy = target ? COPY[target.action](target.seller) : null;

  useEffect(() => {
    setNote("");
    setError("");
  }, [target]);

  if (!target) return null;
  const needsNote = target.action !== "approve";

  const confirm = () => {
    if (copy.noteRequired && !note.trim()) {
      setError("A reason is required.");
      return;
    }
    review.mutate(
      { id: target.seller.id, action: target.action, note: note.trim() },
      {
        onSuccess: () => {
          toast.success(copy.done);
          onClose();
        },
        onError: (e) => {
          // 409 = someone else already decided (or the status changed): the list refreshes via onSettled.
          toast.error(getErrorMessage(e));
          onClose();
        },
      },
    );
  };

  return (
    <ConfirmDialog
      open
      title={copy.title}
      message={
        <>
          {copy.message}
          {needsNote && (
            <Textarea
              className="mt-4"
              label={copy.noteRequired ? "Reason (required)" : "Reason (optional)"}
              value={note}
              maxLength={500}
              onChange={(e) => { setNote(e.target.value); setError(""); }}
              error={error}
            />
          )}
        </>
      }
      confirmLabel={copy.confirm}
      danger={target.action !== "approve"}
      loading={review.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}

export default function SellerApplicationsPage() {
  const { params, update, page } = useUrlState();
  const tab = params.get("status") ?? DEFAULT_TAB;
  const search = params.get("search") ?? "";
  const [input, setInput] = useState(search);
  const debounced = useDebounce(input);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    if (debounced !== search) update({ search: debounced, page: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const summary = useSellerSummary();
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useSellerApplications({
    page,
    status: tab === "all" ? undefined : tab,
    search: search || undefined,
  });

  const count = (key) => (summary.data ? ` (${summary.data[key]})` : "");
  const tabs = [
    { value: "pending", label: `Pending${count("pending")}` },
    { value: "approved", label: `Approved${count("approved")}` },
    { value: "suspended", label: `Suspended${count("suspended")}` },
    { value: "rejected", label: `Rejected${count("rejected")}` },
    { value: "all", label: `All${count("total")}` },
  ];

  return (
    <>
      <PageHeader title="Seller requests" subtitle="Review applications, approve new shops and suspend problem ones." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <FilterTabs label="Seller status" tabs={tabs} value={tab} onChange={(v) => update({ status: v === DEFAULT_TAB ? "" : v, page: "" })} />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" aria-hidden />
            <Input aria-label="Search sellers" placeholder="Shop, owner or email" className="pl-9" value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
        </div>

        {isPending && <TableSkeleton cols={6} />}
        {isError && <ErrorState error={error} onRetry={refetch} />}
        {data && data.results.length === 0 && (
          <EmptyState
            icon={Store}
            title={search ? "No sellers match your search" : tab === "pending" ? "No applications waiting" : "No sellers here"}
            message={search ? "Try a different search term." : tab === "pending" ? "New applications will show up here." : undefined}
          />
        )}
        {data && data.results.length > 0 && (
          <div className={isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-2">Shop</th><th className="px-3 py-2">Owner</th><th className="px-3 py-2">Phone</th>
                    <th className="px-3 py-2">Applied</th><th className="px-3 py-2">Status</th><th className="px-5 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.results.map((s) => (
                    <tr key={s.id} className="align-top hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{s.shop_name}</p>
                        <p className="text-xs text-slate-500">{s.product_count} product{s.product_count === 1 ? "" : "s"}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p>{s.owner.full_name || "—"}</p>
                        <p className="text-xs text-slate-500">{s.owner.email}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{s.phone || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDate(s.created_at)}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={s.status} />
                        {s.reviewed_by && (
                          <p className="mt-1 text-xs text-slate-400">by {s.reviewed_by}</p>
                        )}
                        {s.review_note && <p className="mt-1 max-w-xs text-xs text-slate-500">“{s.review_note}”</p>}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-2">
                          {(ACTIONS[s.status] ?? []).map(({ action, label, danger }) => (
                            <Button
                              key={action}
                              size="sm"
                              variant={danger ? "secondary" : "primary"}
                              className={danger ? "text-red-700" : undefined}
                              aria-label={`${label} ${s.shop_name}`}
                              onClick={() => setTarget({ action, seller: s })}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} count={data.count} onPageChange={(n) => update({ page: n > 1 ? String(n) : "" })} />
          </div>
        )}
      </Card>
      <DecisionDialog target={target} onClose={() => setTarget(null)} />
    </>
  );
}
