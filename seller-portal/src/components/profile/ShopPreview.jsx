import { Store } from "lucide-react";
import { Card, CardBody, CardHeader } from "../ui";
import { useObjectUrl } from "../../hooks/useObjectUrl";

/** What shoppers will see at the top of the shop page. Mirrors the unsaved form live. */
export function ShopPreview({ profile, draft }) {
  const picked = useObjectUrl(draft?.logo?.file ?? null);
  const logo = picked ?? (draft?.logo?.remove ? null : profile.logo);
  const name = (draft?.shop_name ?? profile.shop_name)?.trim() || "Your shop name";
  const description = draft ? draft.description : profile.description;
  const since = new Date(profile.created_at).getFullYear();

  return (
    <Card>
      <CardHeader title="Public shop preview" />
      <CardBody>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="h-16 bg-gradient-to-r from-orange-500 to-red-500" aria-hidden />
          <div className="-mt-8 px-4 pb-4">
            <div className="grid size-16 place-items-center overflow-hidden rounded-full border-4 border-white bg-slate-100 text-slate-400">
              {logo ? <img src={logo} alt="" className="size-full object-cover" /> : <Store className="size-6" aria-hidden />}
            </div>
            <h3 className="mt-2 text-lg font-bold text-slate-900" data-testid="preview-name">{name}</h3>
            <p className="text-xs text-slate-500">Seller on KenaBazaar since {since}</p>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-700" data-testid="preview-description">
              {description?.trim() || <span className="text-slate-400">Add a short description so shoppers know what you sell.</span>}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">Changes appear here as you type, and go live for shoppers when you save.</p>
      </CardBody>
    </Card>
  );
}
