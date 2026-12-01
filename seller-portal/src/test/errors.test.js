import { describe, expect, it, vi } from "vitest";
import { applyServerErrors, getErrorMessage, getFieldErrors } from "../utils/errors";

const err = (status, data) => ({ response: { status, data } });

describe("getErrorMessage", () => {
  it("explains a network failure", () => {
    expect(getErrorMessage({})).toMatch(/can't reach the server/i);
  });
  it("uses the backend's detail text", () => {
    expect(getErrorMessage(err(409, { detail: "This product has order history." }))).toBe("This product has order history.");
  });
  it("labels the first field error", () => {
    expect(getErrorMessage(err(400, { regular_price: ["Must be greater than zero."] }))).toBe(
      "Regular price: Must be greater than zero.",
    );
  });
  it("shows non-field errors without a label", () => {
    expect(getErrorMessage(err(400, { non_field_errors: ["Passwords do not match."] }))).toBe("Passwords do not match.");
  });
  it("never shows a server HTML error page", () => {
    expect(getErrorMessage(err(500, "<html>Traceback...</html>"))).toMatch(/server had a problem/i);
    expect(getErrorMessage(err(404, "<html>Not found</html>"))).toBe("We couldn't find that.");
  });
  it("handles rate limiting", () => {
    expect(getErrorMessage(err(429, { detail: "Request was throttled." }))).toMatch(/too many requests/i);
  });
});

describe("field errors", () => {
  it("flattens DRF validation errors only for HTTP 400", () => {
    expect(getFieldErrors(err(400, { sku: ["Taken."], size: ["a", "b"] }))).toEqual({ sku: "Taken.", size: "a b" });
    expect(getFieldErrors(err(409, { sku: ["Taken."] }))).toEqual({});
  });
  it("applies known fields to the form and reports whether it did", () => {
    const setError = vi.fn();
    expect(applyServerErrors(err(400, { sku: ["Taken."], other: ["x"] }), setError, ["sku"])).toBe(true);
    expect(setError).toHaveBeenCalledWith("sku", { type: "server", message: "Taken." });
    expect(setError).toHaveBeenCalledTimes(1);
    expect(applyServerErrors(err(400, { other: ["x"] }), setError, ["sku"])).toBe(false);
  });
});
