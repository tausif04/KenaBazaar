export const MAX_IMAGE_MB = 5;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/** Friendly message for a file the server would reject anyway (it re-checks; this just saves a round trip). */
export function imageProblem(file) {
  if (!ALLOWED.includes(file.type)) return "Use a JPEG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `Image must be ${MAX_IMAGE_MB} MB or smaller.`;
  return "";
}
