import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "../queryClient";
import { mocks } from "./mocks";
import { apiError, ME, renderApp, SELLER } from "./utils";

vi.mock("../api/auth", () => ({
  restoreSession: (...a) => mocks.auth.restore(...a),
  fetchMe: () => Promise.resolve(mocks.auth.me),
  login: (...a) => mocks.auth.login(...a),
  register: (...a) => mocks.auth.register(...a),
  logout: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../api/seller", () => mocks.seller);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.restore.mockResolvedValue("token");
  mocks.auth.me = ME();
  mocks.seller.getDashboard.mockResolvedValue({
    sales: { gross_sales: "250.00", gross_sales_30d: "200.00", units_sold: 3, orders: 2, orders_to_ship: 1 },
    products: { total: 2, active: 1 },
    stock: { out_of_stock: 1, low_stock: 1, threshold: 5 },
    recent_orders: [],
    low_stock_variants: [],
  });
});

describe("route guards (the role comes from /auth/me/)", () => {
  it("sends anonymous visitors to the login page", async () => {
    mocks.auth.restore.mockRejectedValue(new Error("no cookie"));
    renderApp("/seller/products");
    expect(await screen.findByRole("heading", { name: "Seller sign in" })).toBeInTheDocument();
  });

  it("sends a plain customer to the seller application", async () => {
    renderApp("/seller");
    expect(await screen.findByRole("heading", { name: "Become a seller" })).toBeInTheDocument();
  });

  it("shows 'under review' to a pending seller, on any seller URL", async () => {
    mocks.auth.me = ME({ ...SELLER, status: "pending" });
    renderApp("/seller/products");
    expect(await screen.findByRole("heading", { name: /under review/i })).toBeInTheDocument();
    expect(screen.queryByText("Products")).not.toBeInTheDocument();
  });

  it("shows the suspended screen", async () => {
    mocks.auth.me = ME({ ...SELLER, status: "suspended" });
    renderApp("/seller");
    expect(await screen.findByRole("heading", { name: /suspended/i })).toBeInTheDocument();
  });

  it("renders the panel for an approved seller", async () => {
    mocks.auth.me = ME(SELLER);
    renderApp("/seller");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getAllByText("Noor Shop").length).toBeGreaterThan(0);
    expect(await screen.findByText("Gross sales")).toBeInTheDocument();
  });

  it("an approved seller who opens /seller/apply is sent back to the panel", async () => {
    mocks.auth.me = ME(SELLER);
    renderApp("/seller/apply");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("a signed-in user visiting /login is redirected away", async () => {
    mocks.auth.me = ME(SELLER);
    renderApp("/login");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("shows an unknown URL as 404", async () => {
    renderApp("/nope");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
  });
});

describe("403 from a seller endpoint re-checks the role", () => {
  it("invalidates the current user so the guard can decide again", async () => {
    const client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false } });
    const spy = vi.spyOn(client, "invalidateQueries");
    await client.fetchQuery({
      queryKey: ["seller", "products"],
      queryFn: () => Promise.reject(apiError(403, { detail: "An approved seller account is required." }, "/seller/products/")),
    }).catch(() => {});
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ["me"] }));
  });

  it("ignores a 403 from non-seller endpoints", async () => {
    const client = createQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    await client.fetchQuery({ queryKey: ["other"], queryFn: () => Promise.reject(apiError(403, {}, "/orders/")) }).catch(() => {});
    expect(spy).not.toHaveBeenCalled();
  });
});
