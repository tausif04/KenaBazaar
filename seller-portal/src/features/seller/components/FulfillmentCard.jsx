import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, PackageCheck, Truck } from "lucide-react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button, Card, CardBody, CardHeader, Input } from "../../../components/ui";
import { applyServerErrors, getErrorMessage } from "../../../utils/errors";
import { useFulfillOrder } from "../hooks";
import { fulfillmentSchema } from "../schemas";

/**
 * Which action is offered depends on the status the server reports; the server still
 * validates every transition, so a stale screen can only ever get a clear 409 back.
 */
export function FulfillmentCard({ order }) {
  const fulfill = useFulfillOrder(order.id);
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(fulfillmentSchema), defaultValues: { courier: "", tracking_number: "" } });

  const ship = async (values) => {
    try {
      await fulfill.mutateAsync({ status: "shipped", ...values });
      toast.success("Marked as shipped");
    } catch (e) {
      if (!applyServerErrors(e, setError, ["courier", "tracking_number"])) toast.error(getErrorMessage(e));
    }
  };

  const deliver = async () => {
    try {
      await fulfill.mutateAsync({ status: "delivered" });
      toast.success("Marked as delivered");
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const status = order.fulfillment_status;
  return (
    <Card>
      <CardHeader title="Fulfilment" description="Your parcel for this order." />
      <CardBody>
        {status === "processing" && (
          <form onSubmit={handleSubmit(ship)} noValidate className="space-y-4">
            <Input label="Courier" placeholder="Pathao, RedX, Steadfast…" error={errors.courier?.message} {...register("courier")} />
            <Input label="Tracking number (optional)" error={errors.tracking_number?.message} {...register("tracking_number")} />
            <Button type="submit" className="w-full" loading={isSubmitting}><Truck className="size-4" aria-hidden /> Mark as shipped</Button>
          </form>
        )}
        {status === "shipped" && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Your items are on their way. Mark them delivered once the customer has received them.</p>
            <Button className="w-full" onClick={deliver} loading={fulfill.isPending}><PackageCheck className="size-4" aria-hidden /> Mark as delivered</Button>
          </div>
        )}
        {status === "delivered" && (
          <p className="flex items-center gap-2 text-sm font-medium text-green-700"><CheckCircle2 className="size-5" aria-hidden /> Delivered. Nothing left to do.</p>
        )}
      </CardBody>
    </Card>
  );
}
