import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button, Card, CardBody, CardHeader, Input } from "../ui";
import { useChangePassword } from "../../features/account/hooks";
import { passwordSchema } from "../../features/seller/schemas";
import { useLocalSignOut } from "../../hooks/useAuth";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";

const FIELDS = ["current_password", "new_password", "new_password2"];

export function PasswordCard() {
  const change = useChangePassword();
  const signOutLocally = useLocalSignOut();
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: "", new_password: "", new_password2: "" },
  });

  const onSubmit = async (values) => {
    try {
      await change.mutateAsync(values);
    } catch (e) {
      if (!applyServerErrors(e, setError, FIELDS)) toast.error(getErrorMessage(e));
      return;
    }
    // The server ended every session (this one included), so go to the sign-in page.
    toast.success("Password changed. Please sign in again.");
    signOutLocally();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <CardHeader title="Change password" />
        <CardBody className="space-y-4">
          <Input label="Current password" type="password" autoComplete="current-password" error={errors.current_password?.message} {...register("current_password")} />
          <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters. Avoid common passwords." error={errors.new_password?.message} {...register("new_password")} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" error={errors.new_password2?.message} {...register("new_password2")} />
          <p className="text-xs text-slate-500">You'll be signed out on every device and need to sign in again.</p>
        </CardBody>
        <div className="flex justify-end border-t border-slate-100 px-5 py-4">
          <Button type="submit" loading={isSubmitting}>Update password</Button>
        </div>
      </Card>
    </form>
  );
}
