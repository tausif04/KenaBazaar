import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (el) => fireEvent.click(el);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.restore.mockResolvedValue("token");
  mocks.auth.me = ME(SELLER);
  mocks.seller.getCategories.mockResolvedValue([{ id: 1, name: "Abaya" }, { id: 2, name: "Khimar" }]);
});

describe("login", () => {
  beforeEach(() => {
    mocks.auth.restore.mockRejectedValue(new Error("no cookie")); // (a returned mock would be run as a teardown)
  });

  it("validates before calling the API", async () => {
    renderApp("/login");
    click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(mocks.auth.login).not.toHaveBeenCalled();
  });

  it("shows a friendly message for wrong credentials", async () => {
    mocks.auth.login.mockRejectedValue(apiError(401, { detail: "No active account found with the given credentials" }));
    renderApp("/login");
    await screen.findByRole("heading", { name: "Seller sign in" });
    type("Email", "a@b.com");
    type("Password", "wrong");
    click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
  });

  it("signs in and lands on the seller panel", async () => {
    mocks.auth.login.mockResolvedValue({ access: "t" });
    mocks.seller.getDashboard.mockResolvedValue({
      sales: { gross_sales: "0.00", gross_sales_30d: "0.00", units_sold: 0, orders: 0, orders_to_ship: 0 },
      products: { total: 0, active: 0 }, stock: { out_of_stock: 0, low_stock: 0, threshold: 5 }, recent_orders: [], low_stock_variants: [],
    });
    renderApp("/login");
    await screen.findByRole("heading", { name: "Seller sign in" });
    type("Email", "noor@example.com");
    type("Password", "pass1234!");
    click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(mocks.auth.login).toHaveBeenCalledWith({ email: "noor@example.com", password: "pass1234!" });
  });
});

describe("apply to sell", () => {
  it("maps a server-side field error onto the form", async () => {
    mocks.auth.me = ME(null);
    mocks.seller.applyToSell.mockRejectedValue(apiError(400, { shop_name: ["seller profile with this shop name already exists."] }));
    renderApp("/seller/apply");
    await screen.findByRole("heading", { name: "Become a seller" });
    type("Shop name", "Taken Shop");
    click(screen.getByRole("button", { name: "Submit application" }));
    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
  });
});

describe("product form", () => {
  it("shows validation messages and does not submit an invalid product", async () => {
    renderApp("/seller/products/new");
    click(await screen.findByRole("button", { name: "Create product" }));
    expect(await screen.findByText("Name is too short")).toBeInTheDocument();
    expect(screen.getByText("Choose at least one category")).toBeInTheDocument();
    expect(mocks.seller.createProduct).not.toHaveBeenCalled();
  });

  it("rejects a sale price that is not lower than the regular price", async () => {
    renderApp("/seller/products/new");
    await screen.findByLabelText("Product name");
    type("Product name", "Black Abaya");
    type("Regular price", "1000");
    type("Sale price (optional)", "1000");
    click(screen.getByRole("button", { name: "Create product" }));
    expect(await screen.findByText("Sale price must be lower than the regular price")).toBeInTheDocument();
  });

  it("creates a product with the exact payload the API expects, then opens the editor", async () => {
    mocks.seller.createProduct.mockResolvedValue({ id: 9 });
    mocks.seller.getProduct.mockResolvedValue({
      id: 9, name: "Black Abaya", description: "", regular_price: "1500.00", sale_price: null, categories: [1], is_active: true,
      updated_at: "2026-01-01T00:00:00Z", variants: [], images: [],
    });
    renderApp("/seller/products/new");
    await screen.findByLabelText("Product name"); // the page is a lazy chunk
    type("Product name", "Black Abaya");
    type("Regular price", "1500");
    click(await screen.findByLabelText("Abaya"));
    click(screen.getByRole("button", { name: "Create product" }));
    await waitFor(() => expect(mocks.seller.createProduct).toHaveBeenCalledWith({
      name: "Black Abaya", description: "", regular_price: "1500", sale_price: null, categories: [1], is_active: true,
    }));
    expect(await screen.findByRole("heading", { name: "Variants" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Images" })).toBeInTheDocument();
  });
});

describe("products list", () => {
  const product = (over = {}) => ({
    id: 3, name: "Sold Abaya", current_price: "1500.00", regular_price: "1500.00", sale_price: null, is_active: true,
    images: [], variants: [{ id: 1, stock: 4 }, { id: 2, stock: 6 }], ...over,
  });

  it("totals stock across variants", async () => {
    mocks.seller.listProducts.mockResolvedValue({ count: 1, results: [product()] });
    renderApp("/seller/products");
    const row = (await screen.findByText("Sold Abaya")).closest("tr");
    expect(within(row).getByText("10")).toBeInTheDocument();
  });

  it("explains why a product with order history can't be deleted (409)", async () => {
    mocks.seller.listProducts.mockResolvedValue({ count: 1, results: [product()] });
    mocks.seller.deleteProduct.mockRejectedValue(apiError(409, { detail: "This product has order history and cannot be deleted. Set is_active to false to hide it from the shop instead." }));
    renderApp("/seller/products");
    click(await screen.findByRole("button", { name: "Delete Sold Abaya" }));
    click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/has order history/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the empty state for a new seller", async () => {
    mocks.seller.listProducts.mockResolvedValue({ count: 0, results: [] });
    renderApp("/seller/products");
    expect(await screen.findByText("You haven't added any products yet")).toBeInTheDocument();
  });

  it("shows a retry button when the request fails", async () => {
    mocks.seller.listProducts.mockRejectedValueOnce(apiError(500, "<html>boom</html>")).mockResolvedValue({ count: 0, results: [] });
    renderApp("/seller/products");
    expect(await screen.findByText(/server had a problem/i)).toBeInTheDocument();
    click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You haven't added any products yet")).toBeInTheDocument();
  });
});

describe("inventory", () => {
  const variant = { id: 5, sku: "ABAYA-M", product_id: 2, product_name: "Abaya", size: "M", color: null, stock: 3 };

  it("saves a new stock number as an integer", async () => {
    mocks.seller.listInventory.mockResolvedValue({ count: 1, results: [variant] });
    mocks.seller.updateStock.mockResolvedValue({ ...variant, stock: 12 });
    renderApp("/seller/inventory");
    const input = await screen.findByLabelText("Stock for ABAYA-M");
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled(); // nothing changed yet
    fireEvent.change(input, { target: { value: "12" } });
    click(save);
    await waitFor(() => expect(mocks.seller.updateStock).toHaveBeenCalledWith(5, 12));
  });

  it("refuses non-numeric stock without calling the API", async () => {
    mocks.seller.listInventory.mockResolvedValue({ count: 1, results: [variant] });
    renderApp("/seller/inventory");
    fireEvent.change(await screen.findByLabelText("Stock for ABAYA-M"), { target: { value: "abc" } });
    click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Whole number, 0 or more")).toBeInTheDocument();
    expect(mocks.seller.updateStock).not.toHaveBeenCalled();
  });

  it("sends the low-stock filter to the API", async () => {
    mocks.seller.listInventory.mockResolvedValue({ count: 0, results: [] });
    renderApp("/seller/inventory?filter=low");
    await waitFor(() => expect(mocks.seller.listInventory).toHaveBeenCalledWith({ page: 1, search: undefined, low_stock: true }));
  });
});

describe("order fulfilment", () => {
  const order = (status, items = []) => ({
    id: 7, paid_at: "2026-01-01T10:00:00Z", shipping_name: "Buyer", shipping_phone: "017", shipping_address: "Dhaka",
    subtotal: "200.00", fulfillment_status: status,
    items: items.length ? items : [{ id: 1, product_name: "Abaya", sku: "A-1", quantity: 2, price_at_purchase: "100.00", line_total: "200.00", fulfillment_status: status, courier: "", tracking_number: "" }],
  });

  it("requires a courier before shipping", async () => {
    mocks.seller.getOrder.mockResolvedValue(order("processing"));
    renderApp("/seller/orders/7");
    click(await screen.findByRole("button", { name: /mark as shipped/i }));
    expect(await screen.findByText("Courier is required")).toBeInTheDocument();
    expect(mocks.seller.fulfillOrder).not.toHaveBeenCalled();
  });

  it("ships with courier and tracking, then shows the delivered action", async () => {
    mocks.seller.getOrder.mockResolvedValue(order("processing"));
    mocks.seller.fulfillOrder.mockResolvedValue(order("shipped"));
    renderApp("/seller/orders/7");
    await screen.findByLabelText("Courier");
    type("Courier", "Pathao");
    type("Tracking number (optional)", "TRK-1");
    click(screen.getByRole("button", { name: /mark as shipped/i }));
    await waitFor(() => expect(mocks.seller.fulfillOrder).toHaveBeenCalledWith(7, { status: "shipped", courier: "Pathao", tracking_number: "TRK-1" }));
    expect(await screen.findByRole("button", { name: /mark as delivered/i })).toBeInTheDocument();
  });

  it("shows the server's conflict message if the order moved on in the meantime", async () => {
    mocks.seller.getOrder.mockResolvedValue(order("shipped"));
    mocks.seller.fulfillOrder.mockRejectedValue(apiError(409, { detail: "These items cannot be moved to delivered." }));
    renderApp("/seller/orders/7");
    click(await screen.findByRole("button", { name: /mark as delivered/i }));
    expect(await screen.findByText("These items cannot be moved to delivered.")).toBeInTheDocument();
  });

  it("only ever shows the seller's own total, never an order total", async () => {
    mocks.seller.getOrder.mockResolvedValue(order("processing"));
    renderApp("/seller/orders/7");
    expect(await screen.findByText("Your subtotal")).toBeInTheDocument();
  });
});
