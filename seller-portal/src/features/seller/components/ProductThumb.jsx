import { ImageOff } from "lucide-react";
import { assetUrl } from "../../../utils/assetUrl";

/** Fixed-size box so images never cause layout shift. */
export function ProductThumb({ images = [], name, className = "size-12" }) {
  const cover = images.find((i) => i.is_primary) ?? images[0];
  return cover ? (
    <img src={assetUrl(cover.image)} alt={cover.alt_text || name} loading="lazy" className={`${className} shrink-0 rounded-lg border border-slate-200 object-cover`} />
  ) : (
    <span className={`${className} grid shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400`}>
      <ImageOff className="size-5" aria-hidden />
    </span>
  );
}
