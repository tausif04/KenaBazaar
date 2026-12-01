import { api } from "./client";

const get = (url, params) => api.get(url, { params }).then((r) => r.data);

// application & profile
export const applyToSell = (body) => api.post("/seller/apply/", body).then((r) => r.data);
export const getProfile = () => get("/seller/profile/");
export const updateProfile = (body) => api.patch("/seller/profile/", body).then((r) => r.data);

// dashboard
export const getDashboard = () => get("/seller/dashboard/");

// catalog
export const getCategories = () =>
  get("/categories/").then((d) => (Array.isArray(d) ? d : d.results ?? []));

// products
export const listProducts = (params) => get("/seller/products/", params);
export const getProduct = (id) => get(`/seller/products/${id}/`);
export const createProduct = (body) => api.post("/seller/products/", body).then((r) => r.data);
export const updateProduct = (id, body) => api.patch(`/seller/products/${id}/`, body).then((r) => r.data);
export const deleteProduct = (id) => api.delete(`/seller/products/${id}/`);

// variants
export const createVariant = (productId, body) =>
  api.post(`/seller/products/${productId}/variants/`, body).then((r) => r.data);
export const updateVariant = (productId, id, body) =>
  api.patch(`/seller/products/${productId}/variants/${id}/`, body).then((r) => r.data);
export const deleteVariant = (productId, id) => api.delete(`/seller/products/${productId}/variants/${id}/`);

// images (multipart: let the browser set the boundary, so no manual Content-Type)
export const uploadImage = (productId, { file, altText = "", isPrimary = false }) => {
  const form = new FormData();
  form.append("image", file);
  if (altText) form.append("alt_text", altText);
  if (isPrimary) form.append("is_primary", "true");
  return api.post(`/seller/products/${productId}/images/`, form).then((r) => r.data);
};
export const makeImagePrimary = (productId, id) =>
  api.post(`/seller/products/${productId}/images/${id}/make-primary/`).then((r) => r.data);
export const deleteImage = (productId, id) => api.delete(`/seller/products/${productId}/images/${id}/`);

// inventory
export const listInventory = (params) => get("/seller/inventory/", params);
export const updateStock = (id, stock) => api.patch(`/seller/inventory/${id}/`, { stock }).then((r) => r.data);

// orders
export const listOrders = (params) => get("/seller/orders/", params);
export const getOrder = (id) => get(`/seller/orders/${id}/`);
export const fulfillOrder = (id, body) => api.post(`/seller/orders/${id}/fulfillment/`, body).then((r) => r.data);
