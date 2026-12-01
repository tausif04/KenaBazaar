import { describe, expect, it } from "vitest";
import { registerSchema } from "../features/auth/schemas";
import { fulfillmentSchema, productSchema, shopSchema, stockSchema, toProductPayload, toVariantPayload, variantSchema } from "../features/seller/schemas";

const product = (over = {}) => ({ name: "Black Abaya", description: "", regular_price: "1500", sale_price: "", categories: [1], is_active: true, ...over });

describe("productSchema", () => {
  it("accepts a normal product", () => expect(productSchema.safeParse(product()).success).toBe(true));
  it.each(["0", "-5", "12.345", "abc", "", "1e5"])("rejects regular price %j", (v) =>
    expect(productSchema.safeParse(product({ regular_price: v })).success).toBe(false));
  it("requires sale price < regular price", () => {
    expect(productSchema.safeParse(product({ sale_price: "1500" })).success).toBe(false);
    expect(productSchema.safeParse(product({ sale_price: "1499.50" })).success).toBe(true);
  });
  it("requires a category", () => expect(productSchema.safeParse(product({ categories: [] })).success).toBe(false));
  it("sends an empty sale price as null and keeps money as strings", () => {
    const payload = toProductPayload(product());
    expect(payload.sale_price).toBeNull();
    expect(payload.regular_price).toBe("1500");
  });
});

describe("variantSchema", () => {
  const ok = { size: "M", color: "", sku: "A-1", stock: "5" };
  it("accepts a valid variant and converts to API types", () => {
    expect(variantSchema.safeParse(ok).success).toBe(true);
    expect(toVariantPayload(ok)).toEqual({ size: "M", color: null, sku: "A-1", stock: 5 });
  });
  it("requires a SKU", () => expect(variantSchema.safeParse({ ...ok, sku: " " }).success).toBe(false));
  it.each(["-1", "1.5", "", "abc", "1000001"])("rejects stock %j", (v) => expect(stockSchema.safeParse(v).success).toBe(false));
  it("allows stock 0 and the maximum", () => {
    expect(stockSchema.safeParse("0").success).toBe(true);
    expect(stockSchema.safeParse("1000000").success).toBe(true);
  });
});

describe("other schemas", () => {
  it("requires a courier to ship", () => {
    expect(fulfillmentSchema.safeParse({ courier: "", tracking_number: "" }).success).toBe(false);
    expect(fulfillmentSchema.safeParse({ courier: "Pathao", tracking_number: "" }).success).toBe(true);
  });
  it("validates shop details", () => {
    expect(shopSchema.safeParse({ shop_name: "ab", phone: "" }).success).toBe(false);
    expect(shopSchema.safeParse({ shop_name: "Noor Shop", phone: "+880 1700-000000" }).success).toBe(true);
    expect(shopSchema.safeParse({ shop_name: "Noor Shop", phone: "call me" }).success).toBe(false);
  });
  it("checks the password confirmation", () => {
    const base = { full_name: "Noor", email: "n@x.com", password: "longenough1", password2: "different1" };
    expect(registerSchema.safeParse(base).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password2: base.password }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, password: "short", password2: "short" }).success).toBe(false);
  });
});
