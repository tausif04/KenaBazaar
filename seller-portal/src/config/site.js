// The shopping site is a separate app; the portal only links out to it.
export const STORE_URL = (import.meta.env.VITE_STORE_URL ?? "").replace(/\/$/, "");
