import { zodResolver } from "@hookform/resolvers/zod";
import { User } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button, Card, CardBody, CardHeader, ErrorState, ImagePicker, Input, Skeleton } from "../ui";
import { useAccountProfile, useUpdateAccountProfile } from "../../features/account/hooks";
import { ownerSchema } from "../../features/seller/schemas";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";

const NO_CHANGE = { file: null, remove: false };

function OwnerForm({ account }) {
  const update = useUpdateAccountProfile();
  const [avatar, setAvatar] = useState(NO_CHANGE);
  const [resetKey, setResetKey] = useState(0);
  const {
    register, handleSubmit, setError, reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(ownerSchema), defaultValues: { full_name: account.full_name } });

  useEffect(() => {
    reset({ full_name: account.full_name });
  }, [account.full_name, reset]);

  const onSubmit = async (v) => {
    const body = new FormData();
    body.append("full_name", v.full_name);
    if (avatar.file) body.append("avatar", avatar.file);
    else if (avatar.remove) body.append("remove_avatar", "true");
    try {
      await update.mutateAsync(body);
      setAvatar(NO_CHANGE);
      setResetKey((k) => k + 1);
      toast.success("Owner details saved");
    } catch (e) {
      if (!applyServerErrors(e, setError, ["full_name", "avatar"])) toast.error(getErrorMessage(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <CardBody className="space-y-4">
        <ImagePicker
          label="Your photo"
          shape="round"
          currentUrl={account.avatar}
          resetKey={resetKey}
          onChange={setAvatar}
          fallback={<User className="size-8" aria-hidden />}
        />
        <Input label="Your name" autoComplete="name" error={errors.full_name?.message} {...register("full_name")} />
        <Input label="Email" value={account.email} disabled readOnly hint="This is your sign-in email and can't be changed here." />
      </CardBody>
      <div className="flex justify-end border-t border-slate-100 px-5 py-4">
        <Button type="submit" loading={isSubmitting} disabled={!(isDirty || avatar.file || avatar.remove)}>Save owner details</Button>
      </div>
    </form>
  );
}

export function OwnerCard() {
  const { data, isPending, isError, error, refetch } = useAccountProfile();
  return (
    <Card>
      <CardHeader title="Owner details" />
      {isPending && <CardBody><Skeleton className="h-40" /></CardBody>}
      {isError && <ErrorState error={error} onRetry={refetch} />}
      {data && <OwnerForm account={data} />}
    </Card>
  );
}
