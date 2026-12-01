import { fireEvent, screen } from "@testing-library/react";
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
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Submit application" }));

function fillForm(over = {}) {
  const v = { "Full name": "Noor Jahan", Email: "noor@example.com", Password: "Str0ng!Pass1", "Confirm password": "Str0ng!Pass1", "Shop name": "Noor Shop", ...over };
  for (const [label, value] of Object.entries(v)) type(label, value);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.restore.mockRejectedValue(new Error("no cookie")); // start signed out
  mocks.auth.register.mockResolvedValue({});
  mocks.auth.login.mockResolvedValue({ access: "t" });
  mocks.seller.applyToSell.mockResolvedValue({ status: "pending" });
  mocks.auth.me = ME({ ...SELLER, status: "pending" });
});

describe("seller portal landing page", () => {
  it("invites visitors to register their shop", async () => {
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Sell on KenaBazaar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register your shop" })).toHaveAttribute("href", "/register");
  });

  it("offers the dashboard to a signed-in seller", async () => {
    mocks.auth.restore.mockResolvedValue("token");
    mocks.auth.me = ME(SELLER);
    renderApp("/");
    expect((await screen.findAllByRole("link", { name: "Open dashboard" })).length).toBeGreaterThan(0);
  });
});

describe("register your shop", () => {
  it("validates account and shop fields before calling the API", async () => {
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    submit();
    expect(await screen.findByText("Enter your full name")).toBeInTheDocument();
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Shop name needs at least 3 characters")).toBeInTheDocument();
    expect(mocks.auth.register).not.toHaveBeenCalled();
  });

  it("checks the password confirmation", async () => {
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm({ "Confirm password": "different" });
    submit();
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(mocks.auth.register).not.toHaveBeenCalled();
  });

  it("creates the account, signs in, applies, then shows 'under review' (in that order)", async () => {
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm();
    submit();
    expect(await screen.findByRole("heading", { name: /under review/i })).toBeInTheDocument();

    expect(mocks.auth.register).toHaveBeenCalledWith({ full_name: "Noor Jahan", email: "noor@example.com", password: "Str0ng!Pass1", password2: "Str0ng!Pass1" });
    expect(mocks.auth.login).toHaveBeenCalledWith({ email: "noor@example.com", password: "Str0ng!Pass1" });
    expect(mocks.seller.applyToSell).toHaveBeenCalledWith({ shop_name: "Noor Shop", phone: "" });
    const order = [mocks.auth.register, mocks.auth.login, mocks.seller.applyToSell].map((m) => m.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("never sends shop fields to the account endpoint", async () => {
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm({ "Shop name": "Secret Shop" });
    submit();
    await screen.findByRole("heading", { name: /under review/i });
    expect(mocks.auth.register.mock.calls[0][0]).not.toHaveProperty("shop_name");
  });

  it("shows a server-side error on the field and stops (no login, no application)", async () => {
    mocks.auth.register.mockRejectedValue(apiError(400, { email: ["user with this email already exists."] }));
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm();
    submit();
    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
    expect(mocks.auth.login).not.toHaveBeenCalled();
    expect(mocks.seller.applyToSell).not.toHaveBeenCalled();
  });

  it("if the shop name is taken after the account was created, continues on the apply page instead of starting over", async () => {
    mocks.seller.applyToSell.mockRejectedValue(apiError(400, { shop_name: ["seller profile with this shop name already exists."] }));
    mocks.auth.me = ME(null); // account exists, no shop
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm({ "Shop name": "Taken Shop" });
    submit();
    expect(await screen.findByRole("heading", { name: "Become a seller" })).toBeInTheDocument();
    expect(await screen.findByText(/your account was created, but the shop wasn't/i)).toBeInTheDocument();
  });

  it("explains a failed sign-in after registering and does not apply", async () => {
    mocks.auth.login.mockRejectedValue(apiError(500, "<html>boom</html>"));
    renderApp("/register");
    await screen.findByRole("heading", { name: "Register your shop" });
    fillForm();
    submit();
    expect(await screen.findByText(/server had a problem/i)).toBeInTheDocument();
    expect(mocks.seller.applyToSell).not.toHaveBeenCalled();
  });
});
