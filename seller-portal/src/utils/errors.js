const FIELD_LABELS = { non_field_errors: "", detail: "" };

const label = (key) =>
  key in FIELD_LABELS ? FIELD_LABELS[key] : key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

function extractText(data) {
  if (data == null) return null;
  if (typeof data === "string") return data.length < 240 && !data.trimStart().startsWith("<") ? data : null;
  if (Array.isArray(data)) return data.map((d) => extractText(d) ?? String(d)).join(" ");
  if (typeof data === "object") {
    if (data.detail) return String(data.detail);
    const entries = Object.entries(data);
    if (!entries.length) return null;
    const [key, value] = entries[0];
    const text = extractText(value);
    const prefix = label(key);
    return prefix ? `${prefix}: ${text}` : text;
  }
  return String(data);
}

/** One friendly sentence for any failed request. Never leaks HTML error pages. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) {
    return error?.code === "ECONNABORTED"
      ? "The request timed out. Please try again."
      : "Can't reach the server. Check your connection and try again.";
  }
  const { status, data } = error.response;
  if (status === 429) return "Too many requests. Please wait a bit and try again.";
  if (status >= 500) return "The server had a problem. Please try again shortly.";
  const text = extractText(data);
  if (text) return text;
  return (
    { 401: "Please sign in again.", 403: "You don't have permission to do that.", 404: "We couldn't find that." }[status] ??
    fallback
  );
}

/** DRF validation errors ({field: ["msg"]}) as {field: "msg"}; empty unless HTTP 400. */
export function getFieldErrors(error) {
  const { status, data } = error?.response ?? {};
  if (status !== 400 || !data || typeof data !== "object" || Array.isArray(data)) return {};
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === "detail") continue;
    out[key] = Array.isArray(value) ? value.map(String).join(" ") : String(value);
  }
  return out;
}

/**
 * Copy server-side field errors onto a react-hook-form instance.
 * Returns true when at least one error landed on a known field, so the caller
 * can fall back to a toast for everything else.
 */
export function applyServerErrors(error, setError, knownFields) {
  let applied = false;
  for (const [field, message] of Object.entries(getFieldErrors(error))) {
    if (knownFields.includes(field)) {
      setError(field, { type: "server", message });
      applied = true;
    }
  }
  return applied;
}
