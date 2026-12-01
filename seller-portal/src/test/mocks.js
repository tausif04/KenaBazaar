import { vi } from "vitest";

/** Shared mock state (plain module so every test file can import it): tests set `auth.me` / `auth.restore` and `seller.*` before rendering. */
export const mocks = {
  account: { getAccountProfile: vi.fn(), updateAccountProfile: vi.fn(), changePassword: vi.fn() },
  admin: { listSellers: vi.fn(), getSellerSummary: vi.fn(), reviewSeller: vi.fn() },
  auth: { me: null, restore: vi.fn(), login: vi.fn(), register: vi.fn() },
  seller: {
    getDashboard: vi.fn(), getCategories: vi.fn(), listProducts: vi.fn(), getProduct: vi.fn(),
    createProduct: vi.fn(), updateProduct: vi.fn(), deleteProduct: vi.fn(),
    listInventory: vi.fn(), updateStock: vi.fn(), listOrders: vi.fn(), getOrder: vi.fn(), fulfillOrder: vi.fn(),
    getProfile: vi.fn(), updateProfile: vi.fn(), applyToSell: vi.fn(),
    createVariant: vi.fn(), updateVariant: vi.fn(), deleteVariant: vi.fn(),
    uploadImage: vi.fn(), makeImagePrimary: vi.fn(), deleteImage: vi.fn(),
  },
};
