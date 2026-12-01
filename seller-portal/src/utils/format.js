const CURRENCY = import.meta.env.VITE_CURRENCY || "BDT";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: CURRENCY });
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});

/** Prices arrive from the API as decimal strings; format only for display. */
export const formatMoney = (value) => (value == null || value === "" ? "—" : money.format(Number(value)));
export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : "—");
export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : "—");
export const humanize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ") : "");
