import { z } from "zod";
import { db } from "./db";
import { HttpError } from "./http";
import { rupees } from "./presentation";
import { searchInput, searchWhere } from "./properties";
import { notify } from "./services";

export const savedSearchLimit = 20;
const alertBatch = 1000;
const filterKeys = ["q","city","locality","purpose","segment","category","minPrice","maxPrice","minArea","maxArea","bhk","furnishing","listedBy","construction","age","availability","featured"] as const;

/** Keeps only valid search filters (no paging or sorting) in a stable order, or rejects the query. */
export function normaliseQuery(query: string) {
  const raw = Object.fromEntries(new URLSearchParams(query.replace(/^\?/, "")));
  const parsed = searchInput.safeParse(Object.fromEntries(Object.entries(raw).filter(([k, v]) => (filterKeys as readonly string[]).includes(k) && v !== "")));
  if (!parsed.success) throw new HttpError(422, "These search filters can’t be saved");
  const out = new URLSearchParams();
  for (const key of filterKeys) { const v = parsed.data[key]; if (v !== undefined && v !== "") out.set(key, String(v)); }
  return out.toString();
}

/** A readable default name, for example "3 BHK · For sale · Jagatpura · up to ₹80 Lac". */
export async function describeQuery(query: string) {
  const p = new URLSearchParams(query);
  const category = p.get("category") ? (await db.propertyCategory.findUnique({ where: { id: p.get("category")! }, select: { name: true } }))?.name : null;
  const min = p.get("minPrice"), max = p.get("maxPrice");
  const parts = [
    p.get("bhk") ? p.get("bhk") + " BHK" : null, category,
    p.get("purpose") === "BUY" ? "For sale" : p.get("purpose") === "RENT" ? "For rent" : null,
    p.get("segment") === "COMMERCIAL" ? "Commercial" : null,
    p.get("locality") || p.get("city"), p.get("q") ? `“${p.get("q")}”` : null,
    min && max ? `${rupees(min)}–${rupees(max)}` : max ? "up to " + rupees(max) : min ? "from " + rupees(min) : null,
  ].filter(Boolean);
  return (parts.join(" · ") || "All properties").slice(0, 120);
}

export const savedSearchBody = z.object({ query: z.string().max(1000), name: z.string().trim().min(1).max(120).optional() }).strict();
export const savedSearchPatch = z.object({ alerts: z.boolean().optional(), name: z.string().trim().min(1).max(120).optional() }).strict();

/** Notifies users whose saved searches match a newly published listing (never its owner). */
export async function alertSavedSearches(propertyId: string) {
  const property = await db.property.findUnique({ where: { id: propertyId }, select: { id: true, ownerId: true, title: true, demo: true } });
  if (!property || property.demo) return 0;
  const searches = await db.savedSearch.findMany({ where: { alerts: true, userId: { not: property.ownerId }, user: { suspended: false } }, select: { id: true, userId: true, name: true, query: true }, orderBy: { createdAt: "asc" }, take: alertBatch });
  const matched = new Map<string, { id: string; name: string }>();
  for (const s of searches) {
    if (matched.has(s.userId)) continue; // one alert per person per listing
    try {
      const { where } = searchWhere(Object.fromEntries(new URLSearchParams(s.query)));
      if (await db.property.count({ where: { AND: [where, { id: propertyId }] } })) matched.set(s.userId, s);
    } catch { /* a search saved under older rules no longer parses; skip it */ }
  }
  if (!matched.size) return 0;
  const title = "New match for your saved search";
  await db.$transaction(async tx => {
    await tx.notification.createMany({ data: [...matched].map(([userId, s]) => ({ userId, title, body: `${property.title ?? "A new property"} matches “${s.name}”.` })) });
    await tx.savedSearch.updateMany({ where: { id: { in: [...matched.values()].map(s => s.id) } }, data: { lastAlertAt: new Date() } });
  });
  for (const [userId, s] of matched) await notify(userId, title, `${property.title ?? "A new property"} matches “${s.name}”.`);
  return matched.size;
}
