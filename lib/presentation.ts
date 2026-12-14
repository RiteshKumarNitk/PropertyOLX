export function rupees(value: unknown) {
  const amount = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(amount)) return "Price on request";
  const fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  if (amount >= 1e7) return "₹" + fmt.format(Math.round(amount / 1e5) / 100) + " Cr";
  if (amount >= 1e5) return "₹" + fmt.format(Math.round(amount / 1e3) / 100) + " Lac";
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);
}
export const human = (value: string) => value.toLowerCase().replaceAll("_"," ").replace(/^./, s => s.toUpperCase());

/** Price per square foot for sale listings, e.g. "₹5,106 / sq ft". */
export function perSqft(price: unknown, squareFeet: unknown) {
  const p = Number(price), a = Number(squareFeet);
  if (!Number.isFinite(p) || !Number.isFinite(a) || p <= 0 || a <= 0) return null;
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(p / a) + " / sq ft";
}

/** Area with Indian digit grouping: "1,420 sq ft". */
export function areaLabel(area: unknown, unit?: string | null) {
  const value = Number(area);
  if (area == null || !Number.isFinite(value)) return null;
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value) + " " + (unit ?? "sq ft");
}

export function shortDate(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(date);
}

export function timeAgo(value: Date | string | null | undefined, now = Date.now()) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  const days = Math.floor((now - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return days + " days ago";
  if (days < 31) return Math.floor(days / 7) + (days < 14 ? " week ago" : " weeks ago");
  return shortDate(date);
}

export const statusTone: Record<string, string> = {
  DRAFT: "neutral", PENDING: "warning", APPROVED: "success", REJECTED: "danger",
  UNPUBLISHED: "neutral", SOLD: "info", RENTED: "info",
  NEW: "warning", CONTACTED: "info", INTERESTED: "success", CLOSED: "neutral",
};
export const statusLabel = (status: string) => status === "APPROVED" ? "Live" : human(status);
