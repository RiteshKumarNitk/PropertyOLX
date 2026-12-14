export function rupees(value: unknown) {
  const amount = Number(value);
  if (value === null || value === undefined || !Number.isFinite(amount)) return "Price on request";
  const fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  if (amount >= 1e7) return "₹" + fmt.format(amount / 1e7) + " Cr";
  if (amount >= 1e5) return "₹" + fmt.format(amount / 1e5) + " Lac";
  return "₹" + fmt.format(amount);
}
export const human = (value: string) => value.toLowerCase().replaceAll("_"," ").replace(/^./, s => s.toUpperCase());
