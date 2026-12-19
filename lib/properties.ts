import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export const publicWhere = { status: "APPROVED", deletedAt: null } as const;
export const cardSelect = {
  id: true, slug: true, title: true, price: true, purpose: true, featured: true, demo: true,
  project: true, area: true, areaUnit: { select: { name: true } }, bhk: true, listedBy: true,
  category: { select: { name: true, segment: true } }, furnishing: { select: { name: true } },
  locality: { select: { name: true, city: { select: { name: true } } } },
  images: { select: { url: true }, orderBy: { position: "asc" } }, publishedAt: true,
  squareFeet: true, construction: true,
} satisfies Prisma.PropertySelect;
export type CardProperty = Prisma.PropertyGetPayload<{ select: typeof cardSelect }> & { excerpt?: string | null };
const listSelect = { ...cardSelect, description: true } satisfies Prisma.PropertySelect;

/** A one or two line summary for result lists; the demo disclaimer paragraph is dropped. */
export function excerpt(description: string | null | undefined, length = 160) {
  const first = (description ?? "").split(/\n\s*\n/)[0].trim();
  return first.length > length ? first.slice(0, length).replace(/\s+\S*$/, "") + "…" : first;
}

const numeric = z.coerce.number().min(0).max(1e12);
const discrete = z.coerce.number().int().min(0).max(500);
export const searchInput = z.object({
  q: z.string().trim().max(120).optional(), city: z.string().max(100).optional(),
  locality: z.string().max(100).optional(), purpose: z.enum(["BUY", "RENT"]).optional(),
  segment: z.enum(["RESIDENTIAL", "COMMERCIAL"]).optional(), category: z.string().optional(),
  minPrice: numeric.optional(), maxPrice: numeric.optional(), minArea: numeric.optional(), maxArea: numeric.optional(),
  bhk: discrete.optional(), furnishing: z.string().optional(), listedBy: z.enum(["OWNER", "BROKER", "BUILDER"]).optional(),
  construction: z.enum(["READY", "UNDER_CONSTRUCTION"]).optional(), age: discrete.optional(),
  availability: z.enum(["NOW", "FUTURE"]).optional(), featured: z.enum(["true"]).optional(),
  sort: z.enum(["latest","priceAsc","priceDesc","areaAsc","areaDesc"]).default("latest"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  size: z.coerce.number().int().min(1).max(48).default(12),
}).refine(v => (v.minPrice ?? 0) <= (v.maxPrice ?? Infinity) && (v.minArea ?? 0) <= (v.maxArea ?? Infinity), "Minimum cannot exceed maximum");

/** The database filter for a set of search parameters; shared by search results and saved-search alerts. */
export function searchWhere(params: Record<string, string | string[] | undefined>) {
  const p = searchInput.parse(Object.fromEntries(Object.entries(params).filter(([,v]) => typeof v === "string" && v !== "")));
  const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });
  const where: Prisma.PropertyWhereInput = {
    ...publicWhere, purpose: p.purpose, category: { is: { id: p.category, segment: p.segment } },
    locality: { is: { name: p.locality ? contains(p.locality) : undefined, city: p.city ? { name: contains(p.city) } : undefined } },
    price: { gte: p.minPrice, lte: p.maxPrice }, squareFeet: { gte: p.minArea, lte: p.maxArea },
    bhk: p.bhk, furnishingId: p.furnishing, listedBy: p.listedBy, construction: p.construction,
    age: p.age === undefined ? undefined : { lte: p.age }, featured: p.featured ? true : undefined,
    AND: [
      ...(p.q ? [{ OR: [{ title: contains(p.q) }, { project: contains(p.q) }, { locality: { OR: [{ name: contains(p.q) }, { city: { name: contains(p.q) } }] } }, { category: { name: contains(p.q) } }] }] : []),
      ...(p.availability === "NOW" ? [{ OR: [{ availableAt: null }, { availableAt: { lte: new Date() } }] }] : []),
      ...(p.availability === "FUTURE" ? [{ availableAt: { gt: new Date() } }] : []),
    ],
  };
  return { p, where };
}

export async function search(params: Record<string, string | string[] | undefined>) {
  const { p, where } = searchWhere(params);
  const sorts: Record<typeof p.sort, Prisma.PropertyOrderByWithRelationInput> = {
    latest: { publishedAt: "desc" }, priceAsc: { price: "asc" }, priceDesc: { price: "desc" },
    areaAsc: { squareFeet: "asc" }, areaDesc: { squareFeet: "desc" },
  };
  const [rows, total] = await Promise.all([
    db.property.findMany({ where, select: listSelect, orderBy: [sorts[p.sort], { id: "desc" }], skip: (p.page - 1) * p.size, take: p.size }),
    db.property.count({ where }),
  ]);
  return { items: rows.map(({ description, ...item }) => ({ ...item, excerpt: excerpt(description) })), total, page: p.page, size: p.size };
}

export function publicDetail(slug: string) {
  return db.property.findFirst({ where: { ...publicWhere, OR: [{ slug }, { id: slug }] }, select: {
    // The street address is private: the public page shows only locality and PIN.
    ...cardSelect, pin: true, builtUpArea: true, bedrooms: true, bathrooms: true,
    balconies: true, floor: true, totalFloors: true, facing: { select: { name: true } },
    parking: true, construction: true, age: true, maintenance: true, deposit: true,
    negotiable: true, availableAt: true, description: true, contactName: true,
    amenities: { select: { amenity: { select: { name: true } } } },
  } });
}
