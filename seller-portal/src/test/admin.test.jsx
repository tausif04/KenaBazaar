import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mocks } from "./mocks";
import { apiError, ME, renderApp, SELLER } from "./utils";

vi.mock("../api/auth", () => ({
  restoreSession: (...a) => mocks.auth.restore(...a),
  fetchMe: (...a) => mocks.auth.fetchMe(...a),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../api/seller", () => mocks.seller);
vi.mock("../api/admin", () => mocks.admin);

const row = (over = {}) => ({
  id: 7, shop_name: "Z-Store", slug: "z-store", phone: "01700000000", status: "pending",
  created_at: "2026-11-10T10:00:00Z", owner: { id: 3, email: "zed@example.com", full_name: "Zed" },
  product_count: 0, review_note: "", reviewed_at: null, reviewed_by: null, ...over,
});
const page = (results) => ({ count: results.length, results });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.restore.mockResolvedValue("token");
  mocks.auth.fetchMe = vi.fn().mockResolvedValue({ ...ME(), is_staff: false });
  mocks.admin.getSellerSummary.mockResolvedValue({ pending: 1, approved: 0, suspended: 0, rejected: 0, total: 1 });
  mocks.admin.listSellers.mockResolvedValue(page([row()]));
});

describe("Check status button", () => {
  const pending = { ...SELLER, status: "pending" };

  it("re-reads the status and says so when nothing changed", async () => {
    mocks.auth.fetchMe.mockResolvedValue(ME(pending));
    renderApp("/seller");
    const button = await screen.findByRole("button", { name: "Check status" });
    expect(mocks.auth.fetchMe).toHaveBeenCalledTimes(1);

    fireEvent.click(button);

    expect(await screen.findByText(/still under review/i)).toBeInTheDocument();   // toast feedback
    expect(mocks.auth.fetchMe).toHaveBeenCalledTimes(2);                          // really hit the API
    expect(screen.getByText(/last checked at/i)).toBeInTheDocument();
  });

  it("moves the seller to the dashboard once staff approved them", async () => {
    mocks.auth.fetchMe.mockResolvedValueOnce(ME(pending)).mockResolvedValue(ME({ ...SELLER, status: "approved" }));
    mocks.seller.getDashboard.mockResolvedValue({
      sales: { gross_sales: "0.00", gross_sales_30d: "0.00", units_sold: 0, orders: 0, orders_to_ship: 0 },
      products: { total: 0, active: 0 }, stock: { out_of_stock: 0, low_stock: 0, threshold: 5 },
      recent_orders: [], low_stock_variants: [],
    });
    renderApp("/seller");
    fireEvent.click(await screen.findByRole("button", { name: "Check status" }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("reports a failed check instead of failing silently", async () => {
    mocks.auth.fetchMe.mockResolvedValueOnce(ME(pending)).mockRejectedValue(apiError(500));
    renderApp("/seller");
    fireEvent.click(await screen.findByRole("button", { name: "Check status" }));
    expect(await screen.findByText(/couldn't check your status/i)).toBeInTheDocument();
  });

  it("shows the staff's reason on a rejected application", async () => {
    mocks.auth.fetchMe.mockResolvedValue(ME({ ...SELLER, status: "rejected", review_note: "Phone number is invalid" }));
    renderApp("/seller");
    expect(await screen.findByRole("heading", { name: /wasn't approved/i })).toBeInTheDocument();
    expect(screen.getByText("Phone number is invalid")).toBeInTheDocument();
  });
});

describe("staff route guard", () => {
  it("sends a non-staff user away from /admin", async () => {
    mocks.auth.fetchMe.mockResolvedValue(ME(SELLER));
    mocks.seller.getDashboard.mockResolvedValue({
      sales: { gross_sales: "0.00", gross_sales_30d: "0.00", units_sold: 0, orders: 0, orders_to_ship: 0 },
      products: { total: 0, active: 0 }, stock: { out_of_stock: 0, low_stock: 0, threshold: 5 },
      recent_orders: [], low_stock_variants: [],
    });
    renderApp("/admin/sellers");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(mocks.admin.listSellers).not.toHaveBeenCalled();
  });

  it("sends a staff user without a shop from /seller to the staff panel", async () => {
    mocks.auth.fetchMe.mockResolvedValue({ ...ME(), is_staff: true });
    renderApp("/seller");
    expect(await screen.findByRole("heading", { name: "Seller requests" })).toBeInTheDocument();
  });
});

describe("seller requests page", () => {
  beforeEach(() => {
    mocks.auth.fetchMe.mockResolvedValue({ ...ME(), is_staff: true });
  });

  it("lists pending applications with owner details and counts on the tabs", async () => {
    renderApp("/admin/sellers");
    expect(await screen.findByText("Z-Store")).toBeInTheDocument();
    expect(screen.getByText("zed@example.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pending (1)" })).toBeInTheDocument();
    expect(mocks.admin.listSellers).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
  });

  it("approves after confirmation, then refreshes the list", async () => {
    mocks.admin.reviewSeller.mockResolvedValue(row({ status: "approved" }));
    renderApp("/admin/sellers");
    fireEvent.click(await screen.findByRole("button", { name: "Approve Z-Store" }));
    const dialog = await screen.findByRole("dialog");
    expect(mocks.admin.reviewSeller).not.toHaveBeenCalled();             // a click alone changes nothing
    mocks.admin.listSellers.mockResolvedValue(page([]));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(mocks.admin.reviewSeller).toHaveBeenCalledWith(7, "approve", ""));
    expect(await screen.findByText("Z-Store approved.")).toBeInTheDocument();
    expect(await screen.findByText("No applications waiting")).toBeInTheDocument();
  });

  it("will not reject without a reason", async () => {
    renderApp("/admin/sellers");
    fireEvent.click(await screen.findByRole("button", { name: "Reject Z-Store" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject application" }));
    expect(await within(dialog).findByText("A reason is required.")).toBeInTheDocument();
    expect(mocks.admin.reviewSeller).not.toHaveBeenCalled();
  });

  it("rejects with the typed reason", async () => {
    mocks.admin.reviewSeller.mockResolvedValue(row({ status: "rejected" }));
    renderApp("/admin/sellers");
    fireEvent.click(await screen.findByRole("button", { name: "Reject Z-Store" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/reason/i), { target: { value: "Invalid phone" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject application" }));
    await waitFor(() => expect(mocks.admin.reviewSeller).toHaveBeenCalledWith(7, "reject", "Invalid phone"));
  });

  it("explains a conflict (someone else decided first) and refreshes", async () => {
    mocks.admin.reviewSeller.mockRejectedValue(apiError(409, { detail: "Cannot approve a seller whose status is “Approved”." }));
    renderApp("/admin/sellers");
    fireEvent.click(await screen.findByRole("button", { name: "Approve Z-Store" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(await screen.findByText(/Cannot approve a seller/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.admin.listSellers.mock.calls.length).toBeGreaterThan(1));
  });

  it("offers Suspend for approved and Reinstate for suspended shops", async () => {
    mocks.admin.listSellers.mockResolvedValue(page([row({ id: 1, shop_name: "Live", status: "approved" }), row({ id: 2, shop_name: "Paused", status: "suspended" })]));
    renderApp("/admin/sellers?status=all");
    expect(await screen.findByRole("button", { name: "Suspend Live" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reinstate Paused" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve Live" })).not.toBeInTheDocument();
  });
});
