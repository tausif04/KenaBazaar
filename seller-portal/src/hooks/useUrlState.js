import { useSearchParams } from "react-router-dom";

/** List filters live in the URL, so a filtered page can be bookmarked, shared and survives refresh. */
export function useUrlState() {
  const [params, setParams] = useSearchParams();
  const update = (changes) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
      return next;
    }, { replace: true });
  return { params, update, page: Number(params.get("page") ?? 1) };
}
