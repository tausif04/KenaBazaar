import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
vi.mock("../api/account", () => mocks.account);

const SHOP = {
  shop_name: "Noor Shop", slug: "noor-shop", phone: "01700000000", description: "Modest fashion.",
  logo: null, status: "approved", review_note: "", created_at: "2025-03-01T00:00:00Z",
  owner: { email: "noor@example.com", full_name: "Noor" },
};
const ACCOUNT = { id: 1, email: "noor@example.com", full_name: "Noor", avatar: null };
const image = (name = "logo.png", type = "image/png", size = 1000) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};
const sentForm = (mock) => mock.mock.calls.at(-1)[0];

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.restore.mockResolvedValue("token");
  mocks.auth.fetchMe = vi.fn().mockResolvedValue(ME(SELLER));
  mocks.seller.getProfile.mockResolvedValue(SHOP);
  mocks.account.getAccountProfile.mockResolvedValue(ACCOUNT);
});

describe("shop details", () => {
  it("shows the saved shop and mirrors unsaved edits in the live preview", async () => {
    renderApp("/seller/profile");
    const name = await screen.findByLabelText("Shop name");
    expect(screen.getByTestId("preview-name")).toHaveTextContent("Noor Shop");

    fireEvent.change(name, { target: { value: "Noor Fashion House" } });
    fireEvent.change(screen.getByLabelText("Shop description"), { target: { value: "New words" } });

    await waitFor(() => expect(screen.getByTestId("preview-name")).toHaveTextContent("Noor Fashion House"));
    expect(screen.getByTestId("preview-description")).toHaveTextContent("New words");
    expect(mocks.seller.updateProfile).not.toHaveBeenCalled(); // preview only, nothing saved yet
  });

  it("saves name, phone and description as multipart without touching the logo", async () => {
    mocks.seller.updateProfile.mockResolvedValue({ ...SHOP, description: "Fresh" });
    renderApp("/seller/profile");
    fireEvent.change(await screen.findByLabelText("Shop description"), { target: { value: "Fresh" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Shop profile saved")).toBeInTheDocument();
    const form = sentForm(mocks.seller.updateProfile);
    expect(form.get("description")).toBe("Fresh");
    expect(form.get("shop_name")).toBe("Noor Shop");
    expect(form.has("logo")).toBe(false);
    expect(form.has("remove_logo")).toBe(false);
  });

  it("keeps Save disabled until something changes", async () => {
    renderApp("/seller/profile");
    await screen.findByLabelText("Shop name");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("rejects a description over 500 characters", async () => {
    renderApp("/seller/profile");
    const box = await screen.findByLabelText("Shop description");
    box.removeAttribute("maxlength"); // the browser would stop typing; test the schema itself
    fireEvent.change(box, { target: { value: "x".repeat(501) } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/under 500 characters/i)).toBeInTheDocument();
    expect(mocks.seller.updateProfile).not.toHaveBeenCalled();
  });

  it("uploads a chosen logo and shows it in the preview", async () => {
    mocks.seller.updateProfile.mockResolvedValue(SHOP);
    renderApp("/seller/profile");
    await screen.findByLabelText("Shop name");
    const input = document.querySelector('input[type="file"]');
    const file = image();
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(document.querySelector('img[src="blob:preview"]')).not.toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mocks.seller.updateProfile).toHaveBeenCalled());
    expect(sentForm(mocks.seller.updateProfile).get("logo")).toBe(file);
  });

  it("refuses a wrong file type or a huge file before uploading", async () => {
    renderApp("/seller/profile");
    await screen.findByLabelText("Shop name");
    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [image("a.gif", "image/gif")] } });
    expect(await screen.findByText("Use a JPEG, PNG or WebP image.")).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [image("big.png", "image/png", 6 * 1024 * 1024)] } });
    expect(await screen.findByText(/5 MB or smaller/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("removes the existing logo", async () => {
    mocks.seller.getProfile.mockResolvedValue({ ...SHOP, logo: "https://img.test/logo.png" });
    mocks.seller.updateProfile.mockResolvedValue({ ...SHOP, logo: null });
    renderApp("/seller/profile");
    fireEvent.click(await screen.findByRole("button", { name: /Remove/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mocks.seller.updateProfile).toHaveBeenCalled());
    expect(sentForm(mocks.seller.updateProfile).get("remove_logo")).toBe("true");
  });

  it("shows a server validation error on the field", async () => {
    mocks.seller.updateProfile.mockRejectedValue(apiError(400, { shop_name: ["seller profile with this shop name already exists."] }));
    renderApp("/seller/profile");
    fireEvent.change(await screen.findByLabelText("Shop name"), { target: { value: "Taken Name" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
  });
});

describe("owner details", () => {
  it("shows the email read-only and saves the name", async () => {
    mocks.account.updateAccountProfile.mockResolvedValue({ ...ACCOUNT, full_name: "Noor Jahan" });
    renderApp("/seller/profile");
    const email = await screen.findByLabelText("Email");
    expect(email).toBeDisabled();
    expect(email).toHaveValue("noor@example.com");

    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Noor Jahan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save owner details" }));
    expect(await screen.findByText("Owner details saved")).toBeInTheDocument();
    expect(sentForm(mocks.account.updateAccountProfile).get("full_name")).toBe("Noor Jahan");
  });

  it("will not save an empty name", async () => {
    renderApp("/seller/profile");
    fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save owner details" }));
    expect(await screen.findByText("Please enter your name")).toBeInTheDocument();
    expect(mocks.account.updateAccountProfile).not.toHaveBeenCalled();
  });
});

describe("change password", () => {
  const fill = async (current, next, confirm) => {
    fireEvent.change(await screen.findByLabelText("Current password"), { target: { value: current } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: next } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
  };

  it("checks the confirmation locally", async () => {
    renderApp("/seller/profile");
    await fill("old-pass-1", "NewPassword#1", "different");
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(mocks.account.changePassword).not.toHaveBeenCalled();
  });

  it("shows the server's message when the current password is wrong", async () => {
    mocks.account.changePassword.mockRejectedValue(apiError(400, { current_password: ["Current password is incorrect."] }));
    renderApp("/seller/profile");
    await fill("wrong-one", "NewPassword#1", "NewPassword#1");
    expect(await screen.findByText("Current password is incorrect.")).toBeInTheDocument();
  });

  it("signs the user out and sends them to the sign-in page after success", async () => {
    mocks.account.changePassword.mockResolvedValue({ detail: "ok" });
    const { store } = renderApp("/seller/profile");
    await fill("old-pass-1", "NewPassword#1", "NewPassword#1");
    await waitFor(() => expect(mocks.account.changePassword).toHaveBeenCalled());
    expect(mocks.account.changePassword.mock.calls[0][0]).toEqual({
      current_password: "old-pass-1", new_password: "NewPassword#1", new_password2: "NewPassword#1",
    });
    await waitFor(() => expect(store.getState().auth.status).toBe("anonymous"));
    expect(await screen.findByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });
});

it("never leaves the profile page blank when the shop fails to load", async () => {
  mocks.seller.getProfile.mockRejectedValue(apiError(500));
  renderApp("/seller/profile");
  expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  expect(within(document.body).queryByLabelText("Shop name")).toBeNull();
});
