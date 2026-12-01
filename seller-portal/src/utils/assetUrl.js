import { API_BASE_URL } from "../api/client";

/** Cloudinary returns absolute URLs; fall back to the API origin for relative media paths. */
export function assetUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path, new URL(API_BASE_URL).origin).toString();
}
