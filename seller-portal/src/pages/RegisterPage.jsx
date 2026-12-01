import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { login, register as registerAccount } from "../api/auth";
import { applyToSell } from "../api/seller";
import { Button, Input } from "../components/ui";
import { shopRegisterSchema } from "../features/auth/schemas";
import { signedIn } from "../store/authSlice";
import { applyServerErrors, getErrorMessage } from "../utils/errors";

const ACCOUNT_FIELDS = ["full_name", "email", "password", "password2"];
const SHOP_FIELDS = ["shop_name", "phone"];

/** Seller portal sign-up: creates the account, signs in, and submits the shop application in one go. */
export default function RegisterPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(shopRegisterSchema),
    defaultValues: { full_name: "", email: "", password: "", password2: "", shop_name: "", phone: "" },
  });

  const onSubmit = async (values) => {
    // 1. the account
    try {
      await registerAccount({ full_name: values.full_name, email: values.email, password: values.password, password2: values.password2 });
    } catch (error) {
      if (!applyServerErrors(error, setError, ACCOUNT_FIELDS)) toast.error(getErrorMessage(error));
      return;
    }
    // 2. sign in (the token is held in memory, so step 3 can use it before the UI flips to "signed in")
    try {
      await login({ email: values.email, password: values.password });
    } catch (error) {
      toast.error(getErrorMessage(error, "Account created. Please sign in to finish your shop application."));
      return;
    }
    // 3. the shop application (always starts as "pending review")
    try {
      await applyToSell({ shop_name: values.shop_name, phone: values.phone });
      toast.success("Application sent! We'll review it shortly.");
    } catch (error) {
      // The account exists now, so don't make them start over: continue on the apply page.
      toast.error(`Your account was created, but the shop wasn't: ${getErrorMessage(error)}`);
    }
    queryClient.clear();
    dispatch(signedIn()); // RedirectIfAuth + SellerGate pick the right screen (pending review, or apply again)
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Register your shop</h1>
        <p className="mt-1 text-sm text-slate-500">Create your seller account. We review every shop before it goes live.</p>
      </div>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Your account</legend>
        <Input label="Full name" autoComplete="name" error={errors.full_name?.message} {...register("full_name")} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Input label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." error={errors.password?.message} {...register("password")} />
        <Input label="Confirm password" type="password" autoComplete="new-password" error={errors.password2?.message} {...register("password2")} />
      </fieldset>

      <fieldset className="space-y-4 border-t border-slate-100 pt-4">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Your shop</legend>
        <Input label="Shop name" error={errors.shop_name?.message} {...register("shop_name")} />
        <Input label="Phone (optional)" type="tel" autoComplete="tel" error={errors.phone?.message} {...register("phone")} />
      </fieldset>

      <Button type="submit" className="w-full" loading={isSubmitting}>Submit application</Button>
      <p className="text-center text-sm text-slate-600">
        Already a seller? <Link to="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>
      </p>
    </form>
  );
}
