import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../api/seller";

/** Query keys in one place, so invalidation never drifts from the queries it targets. */
export const keys = {
  dashboard: ["seller", "dashboard"],
  products: ["seller", "products"],
  product: (id) => ["seller", "product", String(id)],
  inventory: ["seller", "inventory"],
  orders: ["seller", "orders"],
  order: (id) => ["seller", "order", String(id)],
  categories: ["categories"],
};

const page = (queryKey, queryFn) => ({ queryKey, queryFn, placeholderData: keepPreviousData });

export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: api.getDashboard });
export const useCategories = () => useQuery({ queryKey: keys.categories, queryFn: api.getCategories, staleTime: 5 * 60_000 });

export const useProducts = (params) => useQuery(page([...keys.products, params], () => api.listProducts(params)));
export const useProduct = (id) => useQuery({ queryKey: keys.product(id), queryFn: () => api.getProduct(id), enabled: Boolean(id) });

export const useInventory = (params) => useQuery(page([...keys.inventory, params], () => api.listInventory(params)));
export const useOrders = (params) => useQuery(page([...keys.orders, params], () => api.listOrders(params)));
export const useOrder = (id) => useQuery({ queryKey: keys.order(id), queryFn: () => api.getOrder(id) });

/** Anything that changes products, variants, images or stock also changes lists, inventory and the dashboard. */
function useCatalogInvalidation() {
  const qc = useQueryClient();
  return (productId) => {
    qc.invalidateQueries({ queryKey: keys.products });
    qc.invalidateQueries({ queryKey: keys.inventory });
    qc.invalidateQueries({ queryKey: keys.dashboard });
    if (productId) qc.invalidateQueries({ queryKey: keys.product(productId) });
  };
}

export function useSaveProduct() {
  const invalidate = useCatalogInvalidation();
  return useMutation({
    mutationFn: ({ id, body }) => (id ? api.updateProduct(id, body) : api.createProduct(body)),
    onSuccess: (product) => invalidate(product.id),
  });
}

export function useDeleteProduct() {
  const invalidate = useCatalogInvalidation();
  return useMutation({ mutationFn: api.deleteProduct, onSuccess: () => invalidate() });
}

export function useVariantMutations(productId) {
  const invalidate = useCatalogInvalidation();
  const done = () => invalidate(productId);
  return {
    create: useMutation({ mutationFn: (body) => api.createVariant(productId, body), onSuccess: done }),
    update: useMutation({ mutationFn: ({ id, body }) => api.updateVariant(productId, id, body), onSuccess: done }),
    remove: useMutation({ mutationFn: (id) => api.deleteVariant(productId, id), onSuccess: done }),
  };
}

export function useImageMutations(productId) {
  const invalidate = useCatalogInvalidation();
  const done = () => invalidate(productId);
  return {
    upload: useMutation({ mutationFn: (args) => api.uploadImage(productId, args), onSuccess: done }),
    makePrimary: useMutation({ mutationFn: (id) => api.makeImagePrimary(productId, id), onSuccess: done }),
    remove: useMutation({ mutationFn: (id) => api.deleteImage(productId, id), onSuccess: done }),
  };
}

export function useUpdateStock() {
  const invalidate = useCatalogInvalidation();
  return useMutation({ mutationFn: ({ id, stock }) => api.updateStock(id, stock), onSuccess: () => invalidate() });
}

export function useFulfillOrder(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.fulfillOrder(id, body),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(id), order); // the response is the fresh seller-scoped order
      qc.invalidateQueries({ queryKey: keys.orders });
      qc.invalidateQueries({ queryKey: keys.dashboard });
    },
  });
}

export const useSellerProfile = () => useQuery({ queryKey: ["seller", "profile"], queryFn: api.getProfile });

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateProfile,
    onSuccess: (profile) => {
      qc.setQueryData(["seller", "profile"], profile);
      qc.invalidateQueries({ queryKey: ["me"] }); // the header shows the shop name
    },
  });
}

export function useApplyToSell() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.applyToSell,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });
}
