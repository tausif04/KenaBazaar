import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { cn } from "../../utils/cn";
import { MAX_IMAGE_MB, imageProblem } from "../../utils/images";
import { Button } from "./Button";

/**
 * Pick / replace / remove one image. Nothing is uploaded here: the parent form sends the file
 * on Save. Reports { file, remove } so the parent can build the request and a live preview. `resetKey` clears the pending choice after a successful save.
 */
export function ImagePicker({ label, currentUrl, onChange, shape = "square", fallback, resetKey }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setFile(null);
    setRemoved(false);
    setError("");
  }, [resetKey]);

  const preview = useObjectUrl(file);

  const shown = preview ?? (removed ? null : currentUrl);
  const emit = (next) => onChange?.(next); // { file, remove }

  const pick = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!chosen) return;
    const problem = imageProblem(chosen);
    setError(problem);
    if (problem) return;
    setFile(chosen);
    setRemoved(false);
    emit({ file: chosen, remove: false });
  };

  const remove = () => {
    setFile(null);
    setRemoved(true);
    setError("");
    emit({ file: null, remove: true });
  };

  return (
    <div>
      {label && <p className="mb-1 text-sm font-medium text-slate-700">{label}</p>}
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "grid size-20 shrink-0 place-items-center overflow-hidden border border-slate-200 bg-slate-100 text-slate-400",
            shape === "round" ? "rounded-full" : "rounded-xl",
          )}
        >
          {shown ? <img src={shown} alt={label ? `${label} preview` : "Preview"} className="size-full object-cover" /> : fallback}
        </div>
        <div className="space-y-2">
          <input id={inputId} ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
              <ImagePlus className="size-4" aria-hidden /> {shown ? "Change" : "Choose image"}
            </Button>
            {shown && (
              <Button type="button" variant="ghost" size="sm" onClick={remove}>
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-500">JPEG, PNG or WebP, up to {MAX_IMAGE_MB} MB.</p>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
