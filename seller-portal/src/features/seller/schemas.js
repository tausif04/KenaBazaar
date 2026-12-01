import { z } from "zod";

// Money stays a STRING end to end (the API uses decimals); never do arithmetic on it in React.
const money = z
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, "Enter an amount like 1500 or 1499.50");

export const MAX_STOCK = 1_000_000;

export const shopSchema = z.object({
  shop_name: z.string().trim().min(3, "Shop name needs at least 3 characters").max(120),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number is too long")
    .regex(/^[+0-9 -]*$/, "Use digits, spaces, + or - only"),
});

// Shop profile form = the apply fields + a short public description.
export const profileSchema = shopSchema.extend({
  description: z.string().max(500, "Keep the description under 500 characters"),
});

export const ownerSchema = z.object({
  full_name: z.string().trim().min(1, "Please enter your name").max(150),
});

export const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "Use at least 8 characters"),
    new_password2: z.string().min(1, "Please confirm the new password"),
  })
  .refine((v) => v.new_password === v.new_password2, { message: "Passwords do not match", path: ["new_password2"] });

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(200),
    description: z.string().max(5000),
    regular_price: money.refine((v) => Number(v) > 0, "Must be greater than zero"),
    sale_price: z.union([z.literal(""), money]),
    categories: z.array(z.number()).min(1, "Choose at least one category"),
    is_active: z.boolean(),
  })
  .refine((v) => v.sale_price === "" || Number(v.sale_price) < Number(v.regular_price), {
    path: ["sale_price"],
    message: "Sale price must be lower than the regular price",
  });

export const toProductPayload = (v) => ({
  name: v.name.trim(),
  description: v.description,
  regular_price: v.regular_price,
  sale_price: v.sale_price === "" ? null : v.sale_price,
  categories: v.categories,
  is_active: v.is_active,
});

const stock = z
  .string()
  .trim()
  .regex(/^\d{1,7}$/, "Whole number, 0 or more")
  .refine((v) => Number(v) <= MAX_STOCK, `At most ${MAX_STOCK.toLocaleString()}`);

export const variantSchema = z.object({
  size: z.string().trim().max(20, "Max 20 characters"),
  color: z.string().trim().max(30, "Max 30 characters"),
  sku: z.string().trim().min(1, "SKU is required").max(50, "Max 50 characters"),
  stock,
});

export const toVariantPayload = (v) => ({
  size: v.size || null,
  color: v.color || null,
  sku: v.sku,
  stock: Number(v.stock),
});

export const stockSchema = stock;

export const fulfillmentSchema = z.object({
  courier: z.string().trim().min(1, "Courier is required").max(50),
  tracking_number: z.string().trim().max(100),
});
