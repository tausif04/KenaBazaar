import { zodResolver } from "@hookform/resolvers/zod";
import { Store } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button, Card, CardBody, CardHeader, ImagePicker, Input, StatusBadge, Textarea } from "../ui";
import { useUpdateProfile } from "../../features/seller/hooks";
import { profileSchema } from "../../features/seller/schemas";
import { applyServerErrors, getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

const FIELDS = ["shop_name", "phone", "description", "logo"];
const NO_LOGO_CHANGE = { file: null, remove: false };

const toDefaults = (p) => ({ shop_name: p.shop_name, phone: p.phone, description: p.description ?? "" });

/** Edits the shop. Reports its unsaved values upward so the preview card can mirror them live. */
export function ShopDetailsCard({ profile, onDraftChange }) {
  const update = useUpdateProfile();
  const [logo, setLogo] = useState(NO_LOGO_CHANGE);
  const [resetKey, setResetKey] = useState(0);
  const {
    register, handleSubmit, setError, reset, watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toDefaults(profile) });

  useEffect(() => {
    reset(toDefaults(profile));
  }, [profile.shop_name, profile.phone, profile.description, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const values = watch();
  useEffect(() => {
    onDraftChange({ shop_name: values.shop_name, description: values.description, logo });
  }, [values.shop_name, values.description, logo]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (v) => {
    // Multipart, because the logo is a file. Only send the logo if it changed, so an
    // unrelated edit can never wipe it.
    const body = new FormData();
    body.append("shop_name", v.shop_name);
    body.append("phone", v.phone);
    body.append("description", v.description);
    if (logo.file) body.append("logo", logo.file);
    else if (logo.remove) body.append("remove_logo", "true");
    try {
      await update.mutateAsync(body);
      setLogo(NO_LOGO_CHANGE);
      setResetKey((k) => k + 1);
      toast.success("Shop profile saved");
    } catch (e) {
      if (!applyServerErrors(e, setError, FIELDS)) toast.error(getErrorMessage(e));
    }
  };

  const dirty = isDirty || logo.file || logo.remove;
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <CardHeader title="Shop details" actions={<StatusBadge status={profile.status} />} />
        <CardBody className="space-y-4">
          <ImagePicker
            label="Shop logo"
            currentUrl={profile.logo}
            resetKey={resetKey}
            onChange={setLogo}
            fallback={<Store className="size-8" aria-hidden />}
          />
          <Input label="Shop name" error={errors.shop_name?.message} {...register("shop_name")} />
          <Input label="Phone" type="tel" error={errors.phone?.message} {...register("phone")} />
          <Textarea
            label="Shop description"
            rows={4}
            maxLength={500}
            hint={`${values.description?.length ?? 0}/500. Shown to shoppers on your shop page.`}
            error={errors.description?.message}
            {...register("description")}
          />
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Shop URL name</dt><dd className="mt-0.5 font-mono text-slate-800">{profile.slug}</dd></div>
            <div><dt className="text-slate-500">Seller since</dt><dd className="mt-0.5 text-slate-800">{formatDate(profile.created_at)}</dd></div>
          </dl>
        </CardBody>
        <div className="flex justify-end border-t border-slate-100 px-5 py-4">
          <Button type="submit" loading={isSubmitting} disabled={!dirty}>Save changes</Button>
        </div>
      </Card>
    </form>
  );
}
