import { z } from "zod";
import { Prisma, Status } from "@/generated/prisma/client";
import { db } from "./db";
import { HttpError } from "./http";
import { notify } from "./services";
import { alertSavedSearches } from "./saved-searches";

export const phone = z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number");
const amount = z.coerce.number().min(0).max(1e12);
const area = z.coerce.number().min(0).max(9_999_999_999);
const count = z.coerce.number().int().min(0).max(500);
const id = z.string().min(1).max(100);
export const fields = z.object({
  purpose: z.enum(["BUY","RENT"]), categoryId: id, localityId: id, furnishingId: id.nullable(), facingId: id.nullable(), areaUnitId: id,
  listedBy: z.enum(["OWNER","BROKER","BUILDER"]), title: z.string().trim().max(120),
  project: z.string().trim().max(120).nullable(), address: z.string().trim().max(300), pin: z.string().max(6),
  latitude: z.coerce.number().min(-90).max(90).nullable(), longitude: z.coerce.number().min(-180).max(180).nullable(),
  bhk: count.nullable(), bedrooms: count.nullable(), bathrooms: count.nullable(), balconies: count.nullable(), floor: count.nullable(), totalFloors: count.nullable(), parking: count.nullable(), age: count.nullable(),
  construction: z.enum(["READY","UNDER_CONSTRUCTION"]), area, builtUpArea: area.nullable(), price: amount, deposit: amount.nullable(), maintenance: amount.nullable(),
  negotiable: z.boolean(), availableAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s).nullable(),
  description: z.string().trim().max(6000), contactName: z.string().trim().max(100),
  phone: z.string().trim().max(16), whatsapp: phone.nullable(), contactEmail: z.email().max(254).nullable(),
  imageUrls: z.array(z.union([z.url(), z.string().regex(/^\/(photos|api\/v1\/media)\/(?!.*\.\.)[A-Za-z0-9._\/-]+$/, "Use photos uploaded to your account")])).max(12).refine(v => new Set(v).size === v.length, "Use each photo once"),
  amenityIds: z.array(id).max(50),
}).partial().strict();
const required = ["purpose","categoryId","localityId","areaUnitId","listedBy","title","address","pin","area","price","construction","description","contactName","phone"] as const;
const publishText = z.object({
  title: z.string().min(8,"Title must have at least eight characters"),
  address: z.string().min(5,"Enter a street address"),
  pin: z.string().regex(/^\d{6}$/,"Enter a six-digit PIN code"),
  description: z.string().min(20,"Description must have at least 20 characters"),
  contactName: z.string().min(2,"Enter the contact name"),
  phone,
});
export const listingBody = fields.extend({ submit: z.boolean().default(false) });
export const ownerInclude = {
  images: { orderBy: { position: "asc" } }, amenities: true, category: true,
  locality: { include: { city: true } },
  // Listing statistics for the owner (viewCount is a column): saves, enquiries and contact views.
  _count: { select: { enquiries: true, favourites: true, contacts: true } },
} satisfies Prisma.PropertyInclude;

export async function saveListing(actor: {id: string; role: string}, input: z.infer<typeof listingBody>, listingId?: string) {
  const { submit, imageUrls, amenityIds, availableAt, ...changes } = input;
  return db.$transaction(async tx => {
    const existing = listingId ? await tx.property.findFirst({ where: { id: listingId, deletedAt: null }, include: { images: true } }) : null;
    if (listingId && (!existing || (actor.role !== "ADMIN" && existing.ownerId !== actor.id))) throw new HttpError(404,"Listing unavailable");
    const merged = { ...existing, ...changes };
    const category = merged.categoryId ? await tx.propertyCategory.findUniqueOrThrow({ where: { id: merged.categoryId } }) : null;
    const unit = merged.areaUnitId ? await tx.areaUnit.findUniqueOrThrow({ where: { id: merged.areaUnitId } }) : null;
    const photos = imageUrls ?? existing?.images.map(i => i.url) ?? [];
    if (imageUrls) {
      const retained = new Set(existing?.images.map(i => i.url));
      const added = imageUrls.filter(url => !retained.has(url));
      if (added.length && await tx.upload.count({ where: { url: { in: added }, userId: actor.id } }) !== added.length) throw new HttpError(422,"Use photos uploaded to your account");
    }
    const status: Status = submit || ["APPROVED","PENDING","UNPUBLISHED"].includes(existing?.status ?? "") ? "PENDING" : existing?.status ?? "DRAFT";
    if (status === "PENDING") {
      const missing = required.filter(key => merged[key] == null);
      if (missing.length) throw new HttpError(422,"Complete the required fields: " + missing.join(", "));
      publishText.parse(merged);
      if (!Number(merged.price) || !Number(merged.area) || !photos.length) throw new HttpError(422,"Enter a positive area and price, and add a photo");
      if (category?.hasRooms && (merged.bedrooms == null || merged.bathrooms == null)) throw new HttpError(422,"Enter the bedroom and bathroom counts");
      if (merged.floor != null && merged.totalFloors != null && merged.floor > merged.totalFloors) throw new HttpError(422,"Floor cannot exceed total floors");
    }
    const data = {
      ...changes, status, availableAt: availableAt ? new Date(availableAt) : availableAt,
      squareFeet: unit && merged.area != null ? unit.sqftFactor.mul(merged.area) : null,
      ...(merged.purpose === "BUY" ? { deposit: null } : {}),
      ...(status === "PENDING" ? { featured: false, publishedAt: null, rejectionReason: null } : {}),
      ...(category && !category.hasRooms ? { bhk: null, bedrooms: null, bathrooms: null, balconies: null } : {}),
      ...(imageUrls ? { images: { ...(existing ? { deleteMany: {} } : {}), create: photos.map((url, position) => ({ url, position })) } } : {}),
      ...(amenityIds ? { amenities: { ...(existing ? { deleteMany: {} } : {}), create: [...new Set(amenityIds)].map(amenityId => ({ amenityId })) } } : {}),
    };
    const slug = (changes.title || "property").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "property";
    const improvedSlug = existing?.status === "DRAFT" && changes.title && /^property-[0-9a-f-]{12}$/.test(existing.slug)
      ? slug + "-" + existing.slug.slice(-12) : undefined;
    const listing = existing
      ? await tx.property.update({ where: { id: existing.id, updatedAt: existing.updatedAt }, data: { ...data, slug: improvedSlug }, include: ownerInclude })
      : await tx.property.create({ data: { ...data, ownerId: actor.id, slug: slug + "-" + crypto.randomUUID().replaceAll("-","").slice(0,12) }, include: ownerInclude });
    if (status === "PENDING") await tx.propertyApprovalHistory.create({ data: { propertyId: listing.id, status, actorId: actor.id } });
    if (actor.role === "ADMIN") await tx.auditLog.create({ data: { actorId: actor.id, action: "listing.edit", subject: listing.id } });
    return listing;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export const transitionInput = z.object({
  status: z.enum(["APPROVED","REJECTED","UNPUBLISHED","SOLD","RENTED"]).optional(),
  reason: z.string().trim().min(3).max(1000).optional(), featured: z.boolean().optional(),
}).refine(p => p.status || p.featured !== undefined,"Choose a listing change");

export async function changeListing(actor: { id: string; role: string }, id: string, input: z.infer<typeof transitionInput>) {
  const admin = actor.role === "ADMIN";
  let firstPublication = false;
  const saved = await db.$transaction(async tx => {
    const existing = await tx.property.findFirst({ where: { id, deletedAt: null } });
    if (!existing || (!admin && existing.ownerId !== actor.id)) throw new HttpError(404,"Listing unavailable");
    const next = input.status ?? existing.status;
    firstPublication = next === "APPROVED" && existing.status !== "APPROVED" && !existing.publishedAt;
    if (input.featured !== undefined && (!admin || next !== "APPROVED")) throw new HttpError(403,"Only administrators can feature approved listings");
    if (input.status) {
      const allowed: Partial<Record<Status, Status[]>> = {
        APPROVED: ["UNPUBLISHED", existing.purpose === "BUY" ? "SOLD" : "RENTED"],
        UNPUBLISHED: ["APPROVED"],
        ...(admin ? { PENDING: ["APPROVED","REJECTED"] } : {}),
      };
      if (!allowed[existing.status]?.includes(next)) throw new HttpError(409,"This status transition is unavailable");
      if (next === "APPROVED" && existing.moderationHold && !admin) throw new HttpError(403,"This listing requires administrator approval");
      if (next === "REJECTED" && !input.reason) throw new HttpError(422,"Enter a rejection reason");
      await tx.propertyApprovalHistory.create({ data: { propertyId: id, status: next, reason: input.reason, actorId: actor.id } });
    }
    if (admin) await tx.auditLog.create({ data: { actorId: actor.id, action: "listing." + (input.status || "feature"), subject: id } });
    if (admin && input.status) await tx.notification.create({ data: { userId: existing.ownerId, title: "Listing " + next.toLowerCase(), body: existing.title ?? "Your property" } });
    return tx.property.update({ where: { id, updatedAt: existing.updatedAt }, data: {
      status: next, featured: next === "APPROVED" ? input.featured : false, publishedAt: next === "APPROVED" ? existing.publishedAt || new Date() : undefined,
      moderationHold: next === "APPROVED" ? false : next === "UNPUBLISHED" && admin ? true : undefined,
      rejectionReason: next === "REJECTED" ? input.reason : null,
    }, select: { id: true, ownerId: true, title: true, status: true, featured: true } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (admin && input.status) await notify(saved.ownerId, "Listing " + saved.status.toLowerCase(), saved.title ?? "Your property");
  // Tell people whose saved searches match, the first time a listing goes live.
  if (firstPublication) await alertSavedSearches(saved.id).catch(() => console.error("Saved-search alerts failed"));
  return saved;
}
