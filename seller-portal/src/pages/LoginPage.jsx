import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { login } from "../api/auth";
import { Button, Input } from "../components/ui";
import { loginSchema } from "../features/auth/schemas";
import { signedIn } from "../store/authSlice";
import { getErrorMessage } from "../utils/errors";

export default function LoginPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (values) => {
    try {
      await login(values);
      queryClient.clear();
      dispatch(signedIn()); // RedirectIfAuth takes it from here
    } catch (error) {
      if (error.response?.status === 401) setError("root", { message: "Incorrect email or password." });
      else toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Seller sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your shop on KenaBazaar.</p>
      </div>
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.root.message}</p>
      )}
      <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Input label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
      <Button type="submit" className="w-full" loading={isSubmitting}>Sign in</Button>
      <p className="text-center text-sm text-slate-600">
        New seller? <Link to="/register" className="font-medium text-brand-600 hover:underline">Register your shop</Link>
      </p>
    </form>
  );
}
