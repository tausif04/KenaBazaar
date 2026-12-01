import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Navigate, useNavigate } from "react-router-dom";
import { Brand } from "../../components/Brand";
import { Button, FullPageSpinner, Input } from "../../components/ui";
import { shopSchema } from "../../features/seller/schemas";
import { useApplyToSell } from "../../features/seller/hooks";
import { useAuth, useLogout } from "../../hooks/useAuth";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";

export default function ApplyPage() {
  const { seller, isLoadingMe } = useAuth();
  const apply = useApplyToSell();
  const navigate = useNavigate();
  const logout = useLogout();
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(shopSchema), defaultValues: { shop_name: "", phone: "" } });

  if (isLoadingMe) return <FullPageSpinner />;
  if (seller) return <Navigate to="/seller" replace />; // already applied: the gate shows their status

  const onSubmit = async (values) => {
    try {
      await apply.mutateAsync(values); // resolves after /auth/me/ has been refreshed
      toast.success("Application sent!");
      navigate("/seller", { replace: true });
    } catch (error) {
      if (!applyServerErrors(error, setError, ["shop_name", "phone"])) toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center"><Brand /></div>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Become a seller</h1>
            <p className="mt-1 text-sm text-slate-500">You're signed in without a shop. Tell us about yours and we'll review it before it goes live.</p>
          </div>
          <Input label="Shop name" error={errors.shop_name?.message} {...register("shop_name")} />
          <Input label="Phone (optional)" type="tel" autoComplete="tel" error={errors.phone?.message} {...register("phone")} />
          <Button type="submit" className="w-full" loading={isSubmitting}>Submit application</Button>
          <p className="text-center text-sm text-slate-500">
            Not now? <button type="button" onClick={logout} className="font-medium text-brand-600 hover:underline">Sign out</button>
          </p>
        </form>
      </div>
    </div>
  );
}
