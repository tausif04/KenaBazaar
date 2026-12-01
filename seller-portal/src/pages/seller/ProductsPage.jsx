import { Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link, useSearchParams } from "react-router-dom";
import {
  Button, buttonClasses, Card, ConfirmDialog, EmptyState, ErrorState, Input, PageHeader, Pagination, Select, StatusBadge, TableSkeleton,
} from "../../components/ui";
import { ProductThumb } from "../../features/seller/components/ProductThumb";
import { useDeleteProduct, useProducts } from "../../features/seller/hooks";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../utils/errors";
import { formatMoney } from "../../utils/format";

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") ?? 1);
  const search = params.get("search") ?? "";
  const ordering = params.get("ordering") ?? "-created_at";

  const [input, setInput] = useState(search);
  const debounced = useDebounce(input);
  const [toDelete, setToDelete] = useState(null);
  const del = useDeleteProduct();

  const update = (changes) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
      return next;
    }, { replace: true });

  useEffect(() => {
    update({ search: debounced, page: "" }); // new search starts from page 1
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useProducts({ page, search: search || undefined, ordering });

  const confirmDelete = async () => {
    try {
      await del.mutateAsync(toDelete.id);
      toast.success(`"${toDelete.name}" deleted`);
      if (data.results.length === 1 && page > 1) update({ page: String(page - 1) });
    } catch (e) {
      toast.error(getErrorMessage(e)); // e.g. 409: has order history, deactivate instead
    } finally {
      setToDelete(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Everything you sell, including hidden items."
        actions={<Link to="/seller/products/new" className={buttonClasses()}><Plus className="size-4" aria-hidden /> Add product</Link>}
      />
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input aria-label="Search products" placeholder="Search by name or description" className="pl-9" value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
          <Select aria-label="Sort products" value={ordering} onChange={(e) => update({ ordering: e.target.value, page: "" })} wrapperClassName="w-48">
            <option value="-created_at">Newest first</option>
            <option value="regular_price">Price: low to high</option>
            <option value="-regular_price">Price: high to low</option>
          </Select>
        </div>

        {isPending && <TableSkeleton cols={5} />}
        {isError && <ErrorState error={error} onRetry={refetch} />}
        {data && data.results.length === 0 && (
          <EmptyState
            icon={Package}
            title={search ? "No products match your search" : "You haven't added any products yet"}
            message={search ? "Try a different search term." : "Add your first product to start selling."}
            action={!search && <Link to="/seller/products/new" className={buttonClasses()}>Add product</Link>}
          />
        )}
        {data && data.results.length > 0 && (
          <div className={isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-5 py-2">Product</th><th className="px-3 py-2 text-right">Price</th><th className="px-3 py-2 text-right">In stock</th><th className="px-3 py-2">Status</th><th className="px-5 py-2 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.results.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb images={p.images} name={p.name} />
                          <div className="min-w-0">
                            <Link to={`/seller/products/${p.id}/edit`} className="block truncate font-medium text-slate-900 hover:text-brand-600">{p.name}</Link>
                            <p className="truncate text-xs text-slate-500">{p.variants.length} variant{p.variants.length === 1 ? "" : "s"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                        {formatMoney(p.current_price)}
                        {p.sale_price && <span className="ml-1 text-xs text-slate-400 line-through">{formatMoney(p.regular_price)}</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{p.variants.reduce((sum, v) => sum + v.stock, 0)}</td>
                      <td className="px-3 py-3"><StatusBadge status={p.is_active ? "active" : "hidden"} /></td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <Link to={`/seller/products/${p.id}/edit`} className={buttonClasses({ variant: "ghost", size: "sm" })} aria-label={`Edit ${p.name}`}><Pencil className="size-4" /></Link>
                          <Button variant="ghost" size="sm" onClick={() => setToDelete(p)} aria-label={`Delete ${p.name}`}><Trash2 className="size-4 text-red-600" /></Button>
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

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        loading={del.isPending}
        title="Delete this product?"
        message={`"${toDelete?.name}" and its variants and images will be removed. Products that have been ordered can't be deleted: hide them instead.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
