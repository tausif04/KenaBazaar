import { Boxes, Search } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { Badge, Button, Card, EmptyState, ErrorState, FilterTabs, Input, PageHeader, Pagination, TableSkeleton } from "../../components/ui";
import { useInventory, useUpdateStock } from "../../features/seller/hooks";
import { stockSchema } from "../../features/seller/schemas";
import { useDebounce } from "../../hooks/useDebounce";
import { useUrlState } from "../../hooks/useUrlState";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";

const TABS = [
  { value: "", label: "All" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];
const FILTER_PARAMS = { low: { low_stock: true }, out: { out_of_stock: true } };

function StockRow({ variant }) {
  const [value, setValue] = useState(String(variant.stock));
  const [error, setError] = useState("");
  const update = useUpdateStock();
  const dirty = value !== String(variant.stock);

  const save = async () => {
    const parsed = stockSchema.safeParse(value);
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setError("");
    try {
      await update.mutateAsync({ id: variant.id, stock: Number(parsed.data) });
      toast.success(`${variant.sku} set to ${parsed.data}`);
    } catch (e) {
      const fake = { response: e.response };
      if (!applyServerErrors(fake, (_, { message }) => setError(message), ["stock"])) toast.error(getErrorMessage(e));
    }
  };

  return (
    <tr className="hover:bg-slate-50">
      <td className="px-5 py-3">
        <Link to={`/seller/products/${variant.product_id}/edit`} className="font-medium text-slate-900 hover:text-brand-600">{variant.product_name}</Link>
        <p className="text-xs text-slate-500">{[variant.size, variant.color].filter(Boolean).join(" · ") || "Default variant"}</p>
      </td>
      <td className="px-3 py-3 font-mono text-xs">{variant.sku}</td>
      <td className="px-3 py-3">
        <div className="flex items-start gap-2">
          <Input
            aria-label={`Stock for ${variant.sku}`}
            inputMode="numeric"
            className="w-24 tabular-nums"
            value={value}
            error={error}
            onChange={(e) => { setValue(e.target.value); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && dirty && save()}
          />
          {variant.stock === 0 && !dirty && <Badge tone="danger" className="mt-2">Out of stock</Badge>}
        </div>
      </td>
      <td className="px-5 py-3 text-right">
        <Button size="sm" disabled={!dirty} loading={update.isPending} onClick={save}>Save</Button>
      </td>
    </tr>
  );
}

export default function InventoryPage() {
  const { params, update, page } = useUrlState();
  const filter = params.get("filter") ?? "";
  const search = params.get("search") ?? "";
  const [input, setInput] = useState(search);
  const debounced = useDebounce(input);

  useEffect(() => {
    update({ search: debounced, page: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useInventory({
    page, search: search || undefined, ...FILTER_PARAMS[filter],
  });

  return (
    <>
      <PageHeader title="Inventory" subtitle="Update stock quickly. Press Enter or Save to apply." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <FilterTabs label="Stock filter" tabs={TABS} value={filter} onChange={(v) => update({ filter: v, page: "" })} />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input aria-label="Search inventory" placeholder="Search SKU or product" className="pl-9" value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
        </div>

        {isPending && <TableSkeleton cols={4} />}
        {isError && <ErrorState error={error} onRetry={refetch} />}
        {data && data.results.length === 0 && (
          <EmptyState icon={Boxes} title="Nothing to show" message={filter || search ? "No variants match these filters." : "Add a product with variants to manage its stock here."} />
        )}
        {data && data.results.length > 0 && (
          <div className={isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-5 py-2">Product</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2">Stock</th><th className="px-5 py-2" /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* key includes the server value: if stock changes elsewhere (e.g. a sale), the row resets */}
                  {data.results.map((v) => <StockRow key={`${v.id}-${v.stock}`} variant={v} />)}
                </tbody>
              </table>
            </div>
            <Pagination page={page} count={data.count} onPageChange={(n) => update({ page: n > 1 ? String(n) : "" })} />
          </div>
        )}
      </Card>
    </>
  );
}
