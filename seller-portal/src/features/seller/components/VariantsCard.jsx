import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, Input } from "../../../components/ui";
import { applyServerErrors, getErrorMessage } from "../../../utils/errors";
import { useVariantMutations } from "../hooks";
import { toVariantPayload, variantSchema } from "../schemas";

const FIELDS = ["size", "color", "sku", "stock"];

/** One form used for both "add" and "edit" rows. */
function VariantRowForm({ defaultValues, submitLabel, onSubmit, onCancel }) {
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(variantSchema), defaultValues });

  const submit = async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(getErrorMessage(error));
    }
  };

  return (
    <tr className="bg-brand-50/40">
      <td className="px-3 py-2 align-top"><Input aria-label="Size" placeholder="M" error={errors.size?.message} {...register("size")} /></td>
      <td className="px-3 py-2 align-top"><Input aria-label="Color" placeholder="Black" error={errors.color?.message} {...register("color")} /></td>
      <td className="px-3 py-2 align-top"><Input aria-label="SKU" placeholder="ABAYA-M-BLK" error={errors.sku?.message} {...register("sku")} /></td>
      <td className="px-3 py-2 align-top"><Input aria-label="Stock" inputMode="numeric" error={errors.stock?.message} {...register("stock")} /></td>
      <td className="px-3 py-2 align-top">
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={handleSubmit(submit)} loading={isSubmitting}>{submitLabel}</Button>
          <Button size="sm" variant="secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        </div>
      </td>
    </tr>
  );
}

export function VariantsCard({ product }) {
  const { create, update, remove } = useVariantMutations(product.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success("Variant deleted");
    } catch (e) {
      toast.error(getErrorMessage(e)); // 409: has order history; set stock to 0 instead
    } finally {
      setToDelete(null);
    }
  };

  const variants = product.variants;
  return (
    <Card>
      <CardHeader
        title="Variants"
        description="Each size/color you sell is a variant with its own SKU and stock."
        actions={!adding && <Button size="sm" onClick={() => { setAdding(true); setEditingId(null); }}><Plus className="size-4" aria-hidden /> Add variant</Button>}
      />
      {variants.length === 0 && !adding ? (
        <EmptyState title="No variants yet" message="Customers can only buy a product once it has at least one variant with stock." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-2">Size</th><th className="px-3 py-2">Color</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2">Stock</th><th className="px-3 py-2 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {variants.map((v) =>
                editingId === v.id ? (
                  <VariantRowForm
                    key={v.id}
                    submitLabel="Save"
                    defaultValues={{ size: v.size ?? "", color: v.color ?? "", sku: v.sku, stock: String(v.stock) }}
                    onSubmit={async (values) => {
                      await update.mutateAsync({ id: v.id, body: toVariantPayload(values) });
                      toast.success("Variant saved");
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <tr key={v.id}>
                    <td className="px-3 py-3">{v.size || "—"}</td>
                    <td className="px-3 py-3">{v.color || "—"}</td>
                    <td className="px-3 py-3 font-mono text-xs">{v.sku}</td>
                    <td className="px-3 py-3 tabular-nums">{v.stock}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" aria-label={`Edit ${v.sku}`} onClick={() => { setEditingId(v.id); setAdding(false); }}><Pencil className="size-4" /></Button>
                        <Button variant="ghost" size="sm" aria-label={`Delete ${v.sku}`} onClick={() => setToDelete(v)}><Trash2 className="size-4 text-red-600" /></Button>
                      </div>
                    </td>
                  </tr>
                ),
              )}
              {adding && (
                <VariantRowForm
                  submitLabel="Add"
                  defaultValues={{ size: "", color: "", sku: "", stock: "0" }}
                  onSubmit={async (values) => {
                    await create.mutateAsync(toVariantPayload(values));
                    toast.success("Variant added");
                    setAdding(false);
                  }}
                  onCancel={() => setAdding(false)}
                />
              )}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        loading={remove.isPending}
        title="Delete this variant?"
        message={`${toDelete?.sku} will be removed. Variants that have been ordered can't be deleted: set their stock to 0 instead.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </Card>
  );
}
