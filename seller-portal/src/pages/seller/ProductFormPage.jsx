import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, Card, CardBody, CardHeader, Checkbox, ErrorState, Input, PageHeader, Skeleton, Textarea } from "../../components/ui";
import { ImagesCard } from "../../features/seller/components/ImagesCard";
import { VariantsCard } from "../../features/seller/components/VariantsCard";
import { useCategories, useProduct, useSaveProduct } from "../../features/seller/hooks";
import { productSchema, toProductPayload } from "../../features/seller/schemas";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";
import { cn } from "../../utils/cn";

const FIELDS = ["name", "description", "regular_price", "sale_price", "categories", "is_active"];

const toFormValues = (p) => ({
  name: p?.name ?? "",
  description: p?.description ?? "",
  regular_price: p?.regular_price ?? "",
  sale_price: p?.sale_price ?? "",
  categories: p?.categories ?? [],
  is_active: p?.is_active ?? true,
});

function DetailsForm({ product }) {
  const isEdit = Boolean(product);
  const navigate = useNavigate();
  const save = useSaveProduct();
  const { data: categories = [], isPending: loadingCategories } = useCategories();
  const {
    register, control, handleSubmit, setError, reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(productSchema), defaultValues: toFormValues(product) });

  // After a save the server returns the canonical product: re-sync the form (and clear "dirty").
  useEffect(() => {
    if (product) reset(toFormValues(product));
  }, [product?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (values) => {
    try {
      const saved = await save.mutateAsync({ id: product?.id, body: toProductPayload(values) });
      if (isEdit) {
        toast.success("Product saved");
      } else {
        toast.success("Product created. Now add variants and images.");
        navigate(`/seller/products/${saved.id}/edit`, { replace: true });
      }
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <CardHeader title="Details" />
        <CardBody className="space-y-4">
          <Input label="Product name" error={errors.name?.message} {...register("name")} />
          <Textarea label="Description" error={errors.description?.message} {...register("description")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Regular price" inputMode="decimal" placeholder="1500" error={errors.regular_price?.message} {...register("regular_price")} />
            <Input label="Sale price (optional)" inputMode="decimal" placeholder="1299" hint="Leave empty if not on sale." error={errors.sale_price?.message} {...register("sale_price")} />
          </div>

          <Controller
            name="categories"
            control={control}
            render={({ field }) => (
              <fieldset>
                <legend className="mb-1 text-sm font-medium text-slate-700">Categories</legend>
                {loadingCategories ? <Skeleton className="h-9 w-64" /> : categories.length === 0 ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">No categories exist yet. Ask a KenaBazaar admin to add some, then come back.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c) => {
                      const checked = field.value.includes(c.id);
                      return (
                        <label key={c.id} className={cn("cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-500", checked ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50")}>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={() => field.onChange(checked ? field.value.filter((id) => id !== c.id) : [...field.value, c.id])}
                          />
                          {c.name}
                        </label>
                      );
                    })}
                  </div>
                )}
                {errors.categories && <p role="alert" className="mt-1 text-xs text-red-600">{errors.categories.message}</p>}
              </fieldset>
            )}
          />

          <Checkbox label="Visible in the shop" hint="Untick to hide this product without deleting it." {...register("is_active")} />
        </CardBody>
        <div className="flex justify-end gap-3 border-t border-slate-100 px-5 py-4">
          <Link to="/seller/products" className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</Link>
          <Button type="submit" loading={isSubmitting} disabled={isEdit && !isDirty}>{isEdit ? "Save changes" : "Create product"}</Button>
        </div>
      </Card>
    </form>
  );
}

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data: product, isPending, isError, error, refetch } = useProduct(id);

  return (
    <>
      <Link to="/seller/products" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" aria-hidden /> Products
      </Link>
      <PageHeader title={isEdit ? product?.name ?? "Edit product" : "New product"} subtitle={isEdit ? "Update details, variants and images." : "Start with the basics. You'll add variants and images next."} />
      {isEdit && isPending && <Skeleton className="h-96" />}
      {isEdit && isError && <Card><ErrorState error={error} onRetry={refetch} /></Card>}
      {(!isEdit || product) && (
        <div className="space-y-6">
          <DetailsForm key={product?.id ?? "new"} product={isEdit ? product : undefined} />
          {isEdit && <VariantsCard product={product} />}
          {isEdit && <ImagesCard product={product} />}
        </div>
      )}
    </>
  );
}
