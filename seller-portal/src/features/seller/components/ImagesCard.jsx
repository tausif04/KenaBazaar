import { ImagePlus, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState } from "../../../components/ui";
import { assetUrl } from "../../../utils/assetUrl";
import { getErrorMessage } from "../../../utils/errors";
import { useImageMutations } from "../hooks";

// Same rules the server enforces; checking here only saves the seller a pointless upload.
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export function ImagesCard({ product }) {
  const { upload, makePrimary, remove } = useImageMutations(product.id);
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const onFiles = async (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // allow choosing the same file again
    if (!files.length) return;
    setBusy(true);
    let uploaded = 0;
    // One at a time: the first upload becomes the cover, and the server serialises that decision.
    for (const file of files) {
      if (!TYPES.includes(file.type)) { toast.error(`${file.name}: use a JPEG, PNG or WebP image.`); continue; }
      if (file.size > MAX_BYTES) { toast.error(`${file.name}: images must be 5 MB or smaller.`); continue; }
      try {
        await upload.mutateAsync({ file, altText: product.name });
        uploaded += 1;
      } catch (e) {
        toast.error(`${file.name}: ${getErrorMessage(e)}`);
        break; // e.g. the 8-image limit: stop instead of failing the rest one by one
      }
    }
    setBusy(false);
    if (uploaded) toast.success(`${uploaded} image${uploaded === 1 ? "" : "s"} uploaded`);
  };

  const setCover = async (image) => {
    try { await makePrimary.mutateAsync(image.id); toast.success("Cover image updated"); }
    catch (e) { toast.error(getErrorMessage(e)); }
  };

  const confirmDelete = async () => {
    try { await remove.mutateAsync(toDelete.id); toast.success("Image deleted"); }
    catch (e) { toast.error(getErrorMessage(e)); }
    finally { setToDelete(null); }
  };

  return (
    <Card>
      <CardHeader
        title="Images"
        description="JPEG, PNG or WebP, up to 5 MB each. The cover image is shown first."
        actions={
          <>
            <input ref={inputRef} type="file" accept={TYPES.join(",")} multiple hidden onChange={onFiles} data-testid="image-input" />
            <Button size="sm" loading={busy} onClick={() => inputRef.current?.click()}><ImagePlus className="size-4" aria-hidden /> Upload images</Button>
          </>
        }
      />
      {product.images.length === 0 ? (
        <EmptyState icon={ImagePlus} title="No images yet" message="Products with photos sell far better. Upload at least one." />
      ) : (
        <ul className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 lg:grid-cols-4">
          {product.images.map((img) => (
            <li key={img.id} className="overflow-hidden rounded-lg border border-slate-200">
              <div className="relative aspect-square bg-slate-100">
                <img src={assetUrl(img.image)} alt={img.alt_text || product.name} loading="lazy" className="size-full object-cover" />
                {img.is_primary && <Badge tone="brand" className="absolute left-2 top-2 shadow-sm">Cover</Badge>}
              </div>
              <div className="flex items-center justify-between gap-1 p-2">
                {img.is_primary ? <span className="px-2 text-xs text-slate-400">Current cover</span> : (
                  <Button size="sm" variant="ghost" onClick={() => setCover(img)} loading={makePrimary.isPending && makePrimary.variables === img.id}>
                    <Star className="size-4" aria-hidden /> Make cover
                  </Button>
                )}
                <Button size="sm" variant="ghost" aria-label="Delete image" onClick={() => setToDelete(img)}><Trash2 className="size-4 text-red-600" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        loading={remove.isPending}
        title="Delete this image?"
        message={toDelete?.is_primary ? "This is the cover image. Another image will become the cover." : "This can't be undone."}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </Card>
  );
}
