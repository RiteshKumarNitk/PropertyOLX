import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json({ data }, { status, headers: { "Cache-Control": "no-store" } });
}
export function fail(error: unknown) {
  if (error instanceof HttpError) return NextResponse.json({ error: { message: error.message } }, { status: error.status });
  if (error instanceof ZodError) return NextResponse.json({ error: { message: error.issues.map(i => i.message).join(". "), issues: error.issues } }, { status: 422 });
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return fail(new HttpError(404, "Record unavailable"));
    if (["P2002", "P2003", "P2034"].includes(error.code)) return fail(new HttpError(409, "This change conflicts with an existing record or update"));
  }
  console.error("Marketplace request failed", error instanceof Error ? error.name : typeof error);
  return fail(new HttpError(500, "The service could not complete your request"));
}
export async function json(request: Request) {
  try { return await request.json(); } catch { throw new HttpError(400, "Expected a valid JSON body"); }
}
export function checkOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  const expected = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  const cookie = request.headers.has("cookie");
  if ((origin && origin !== expected) || (cookie && !origin && request.headers.get("sec-fetch-site") !== "same-origin")) {
    throw new HttpError(403, "Request origin denied");
  }
}

export async function limit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const bucket = "market:" + key + ":" + Math.floor(now / windowMs);
  const row = await db.rateLimit.upsert({
    where: { key: bucket }, create: { id: crypto.randomUUID(), key: bucket, count: 1, lastRequest: now },
    update: { count: { increment: 1 } },
  });
  if (row.count > max) throw new HttpError(429, "Too many requests. Please try again later.");
}

/** Quotes a CSV cell and neutralises spreadsheet formulas (CSV injection). */
export function csvCell(v: unknown) {
  const value = String(v ?? "");
  return '"' + (/^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" : "") + value.replaceAll('"','""') + '"';
}
