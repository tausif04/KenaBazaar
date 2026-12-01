import { api } from "./client";

const get = (url, params) => api.get(url, { params }).then((r) => r.data);

// Marketplace staff only: the server answers 403 to everyone else.
export const listSellers = (params) => get("/admin/sellers/", params);
export const getSellerSummary = () => get("/admin/sellers/summary/");

/** action: "approve" | "reject" | "suspend". `note` is required for reject, optional for suspend. */
export const reviewSeller = (id, action, note = "") =>
  api.post(`/admin/sellers/${id}/${action}/`, { note }).then((r) => r.data);
