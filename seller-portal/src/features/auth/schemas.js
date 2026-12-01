import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const accountFields = {
  full_name: z.string().trim().min(2, "Enter your full name").max(150),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
  password2: z.string().min(1, "Confirm your password"),
};
const passwordsMatch = (v) => v.password === v.password2;
const mismatch = { path: ["password2"], message: "Passwords do not match" };

export const registerSchema = z.object(accountFields).refine(passwordsMatch, mismatch);

/** Seller portal sign-up: the account and the shop in one form. */
export const shopRegisterSchema = z
  .object({
    ...accountFields,
    shop_name: z.string().trim().min(3, "Shop name needs at least 3 characters").max(120),
    phone: z.string().trim().max(20, "Phone number is too long").regex(/^[+0-9 -]*$/, "Use digits, spaces, + or - only"),
  })
  .refine(passwordsMatch, mismatch);
