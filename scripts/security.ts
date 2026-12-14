// Security regression checks against a running local demo server.
// Usage: npm run test:security   (requires `npm run demo:dev` or `demo:start` and a seeded demo database)
// Refuses to run against anything except the local demo database.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import "../lib/load-local-env";
import { db } from "../lib/db";
import { isLocalDatabase } from "./env-file.mjs";

const base = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const origin = new URL(base).origin;
const password = process.env.DEMO_ACCOUNT_PASSWORD || "";
// A dedicated documentation-range address keeps these requests in their own auth rate-limit bucket.
const clientIp = "198.51.100." + (10 + Math.floor(Math.random() * 200));
const stamp = Date.now() + "-" + randomBytes(3).toString("hex");
const created: { users: string[]; listings: string[] } = { users: [], listings: [] };
let passed = 0;
const results: string[] = [];

type Res = { status: number; body: any; headers: Headers };
async function call(path: string, init: { method?: string; token?: string; data?: unknown; origin?: string | null; headers?: Record<string, string>; raw?: BodyInit } = {}): Promise<Res> {
  const method = init.method ?? "GET";
  const headers: Record<string, string> = { "X-Forwarded-For": clientIp, ...(init.headers ?? {}) };
  if (init.token) headers.Authorization = "Bearer " + init.token;
  if (init.data !== undefined) headers["Content-Type"] = "application/json";
  const o = init.origin === undefined ? (method !== "GET" ? origin : null) : init.origin;
  if (o) headers.Origin = o;
  const response = await fetch(base + path, { method, headers, body: init.raw ?? (init.data === undefined ? undefined : JSON.stringify(init.data)), redirect: "manual" });
  const type = response.headers.get("content-type") || "";
  const body = type.includes("json") ? await response.json() : await response.text();
  return { status: response.status, body, headers: response.headers };
}
const api = (path: string, init?: Parameters<typeof call>[1]) => call("/api/v1/" + path, init);
async function check(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; results.push("PASS  " + name); }
  catch (error) { results.push("FAIL  " + name + "\n      " + (error instanceof Error ? error.message.split("\n").slice(0, 8).join(" | ") : String(error))); process.exitCode = 1; }
}
async function signIn(email: string, pw = password) {
  const r = await call("/api/auth/sign-in/email", { method: "POST", data: { email, password: pw } });
  assert.equal(r.status, 200, "sign-in " + email + " → " + r.status);
  const token = r.headers.get("set-auth-token");
  assert.ok(token, "bearer token issued");
  return { token, id: r.body.user.id as string };
}

async function main() {
  assert.equal(process.env.NIVARA_ENV, "demo", "Run through `npm run test:security` so the demo environment is loaded");
  assert.ok(isLocalDatabase(process.env.DATABASE_URL), "Security tests only run against the local demo database");
  assert.ok(password, "DEMO_ACCOUNT_PASSWORD missing from .env.demo");

  const customer = await signIn("customer@nivara-demo.test");
  const owner = await signIn("owner@nivara-demo.test");
  const admin = await signIn(process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD);
  const ownerListing = await db.property.findFirstOrThrow({ where: { ownerId: owner.id, status: "APPROVED", deletedAt: null }, select: { id: true, slug: true } });

  await check("Sign-up ignores a client-supplied ADMIN role", async () => {
    const r = await call("/api/auth/sign-up/email", { method: "POST", data: { name: "Escalation " + stamp, email: "escalate-" + stamp + "@example.test", password: "Escalate-" + stamp, role: "ADMIN", suspended: false } });
    assert.ok(r.status === 200 || r.status === 400, "unexpected status " + r.status);
    if (r.status === 200) {
      created.users.push(r.body.user.id);
      const row = await db.user.findUniqueOrThrow({ where: { id: r.body.user.id } });
      assert.equal(row.role, "USER");
      const token = r.headers.get("set-auth-token")!;
      assert.equal((await api("admin/dashboard", { token })).status, 403);
    }
  });

  await check("Profile update cannot change role", async () => {
    const r = await api("profile", { method: "PATCH", token: customer.token, data: { name: "Aditi Verma (Demo customer)", phone: null, accountType: "OWNER", role: "ADMIN" } });
    assert.equal(r.status, 200);
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: customer.id } })).role, "USER");
  });

  await check("Admin API rejects anonymous (401) and non-admin (403) callers", async () => {
    for (const path of ["admin/dashboard", "admin/users", "admin/reports", "enquiries/export"]) {
      assert.equal((await api(path)).status, 401, path + " anonymous");
      const status = (await api(path, { token: customer.token })).status;
      assert.ok(status === 403 || status === 404, path + " customer → " + status);
    }
    assert.equal((await api("admin/dashboard", { token: admin.token })).status, 200);
  });

  await check("Another user cannot edit, delete or change the status of a listing", async () => {
    assert.equal((await api("listings/" + ownerListing.id, { method: "PATCH", token: customer.token, data: { title: "Hijacked title" } })).status, 404);
    assert.equal((await api("listings/" + ownerListing.id, { method: "DELETE", token: customer.token })).status, 404);
    const s = (await api("listings/" + ownerListing.id + "/status", { method: "PATCH", token: customer.token, data: { status: "UNPUBLISHED" } })).status;
    assert.ok(s === 403 || s === 404, "status change returned " + s);
    const row = await db.property.findUniqueOrThrow({ where: { id: ownerListing.id } });
    assert.equal(row.status, "APPROVED"); assert.equal(row.deletedAt, null); assert.notEqual(row.title, "Hijacked title");
  });

  await check("Owners cannot approve their own listings or set protected fields", async () => {
    // Unknown and protected fields are rejected outright by the strict listing schema.
    const forged = await api("listings", { method: "POST", token: owner.token, data: { purpose: "BUY", imageUrls: [], amenityIds: [], status: "APPROVED", featured: true, ownerId: customer.id } });
    assert.equal(forged.status, 422, "forged fields → " + forged.status);
    const draft = await api("listings", { method: "POST", token: owner.token, data: { purpose: "BUY", imageUrls: [], amenityIds: [] } });
    assert.equal(draft.status, 201);
    created.listings.push(draft.body.data.id);
    const row = await db.property.findUniqueOrThrow({ where: { id: draft.body.data.id } });
    assert.equal(row.status, "DRAFT"); assert.equal(row.featured, false); assert.equal(row.ownerId, owner.id);
    assert.equal((await api("listings/" + row.id + "/status", { method: "PATCH", token: owner.token, data: { status: "APPROVED" } })).status, 409);
  });

  await check("Draft, pending, rejected and sold listings are not publicly visible", async () => {
    for (const slug of ["vaishali-penthouse-draft-demo", "shanti-kunj-2bhk-demo", "mansarovar-corner-house-demo", "pratap-nagar-2bhk-sold-demo"]) {
      assert.equal((await api("properties/" + slug)).status, 404, slug + " via API");
      assert.equal((await call("/property/" + slug)).status, 404, slug + " page");
    }
    const search = await api("properties?size=48");
    assert.equal(search.status, 200);
    const hidden = ["vaishali-penthouse-draft-demo", "shanti-kunj-2bhk-demo", "mansarovar-corner-house-demo", "pratap-nagar-2bhk-sold-demo"];
    assert.ok(search.body.data.items.length >= 20, "expected the public demo listings");
    assert.ok(search.body.data.items.every((p: { slug: string }) => !hidden.includes(p.slug)), "private listing in search results");
  });

  await check("Public listing data never includes phone numbers, street address or advertiser email", async () => {
    const detail = await api("properties/" + ownerListing.slug);
    const list = await api("properties?size=48");
    assert.equal(list.status, 200); assert.equal(detail.status, 200);
    assert.ok(!("address" in detail.body.data), "street address exposed by the public detail API");
    for (const text of [JSON.stringify(detail.body), JSON.stringify(list.body)]) {
      assert.ok(!/"(phone|whatsapp|email)"\s*:/.test(text), "contact field leaked");
      assert.ok(!text.includes("owner@nivara-demo.test"));
    }
    const html = (await call("/property/" + ownerListing.slug)).body as string;
    assert.ok(!html.includes("owner@nivara-demo.test"));
  });

  await check("Contact reveal requires sign-in; demo listings never return a number", async () => {
    assert.equal((await api("properties/" + ownerListing.id + "/contact", { method: "POST", data: { channel: "CALL" } })).status, 401);
    const r = await api("properties/" + ownerListing.id + "/contact", { method: "POST", token: customer.token, data: { channel: "CALL" } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.demo, true);
    assert.ok(!r.body.data.href);
  });

  await check("Users cannot read or change another user's notifications or enquiries", async () => {
    const note = await db.notification.findFirst({ where: { userId: owner.id } });
    assert.ok(note, "owner has a seeded notification");
    assert.equal((await api("notifications/" + note.id, { method: "PATCH", token: customer.token })).status, 404);
    const mine = await api("notifications", { token: customer.token });
    assert.ok(mine.body.data.every((n: { id: string }) => n.id !== note.id));
    const lead = await db.enquiry.findFirst({ where: { property: { ownerId: owner.id } } });
    assert.ok(lead);
    assert.equal((await api("enquiries/" + lead.id, { method: "PATCH", token: customer.token, data: { status: "CLOSED" } })).status, 404);
    const received = await api("enquiries", { token: customer.token });
    assert.ok(received.body.data.every((e: { id: string }) => e.id !== lead.id));
  });

  await check("Duplicate favourites are idempotent and duplicate enquiries return 409", async () => {
    const id = ownerListing.id;
    await api("favourites/" + id, { method: "PUT", token: customer.token });
    await api("favourites/" + id, { method: "PUT", token: customer.token });
    assert.equal(await db.favourite.count({ where: { userId: customer.id, propertyId: id } }), 1);
    const payload = { name: "Aditi Verma", phone: "9812345670", message: "Security test enquiry, please ignore." };
    const existing = await db.enquiry.findFirst({ where: { propertyId: id, phone: payload.phone, day: new Date().toISOString().slice(0, 10) } });
    if (!existing) {
      const first = await api("properties/" + id + "/enquiries", { method: "POST", token: customer.token, data: payload });
      assert.equal(first.status, 201, "first enquiry → " + first.status + " " + JSON.stringify(first.body));
    }
    const again = await api("properties/" + id + "/enquiries", { method: "POST", token: customer.token, data: payload });
    assert.equal(again.status, 409);
    assert.match(again.body.error.message, /already sent an enquiry/);
  });

  await check("Cross-site requests with a foreign Origin are rejected", async () => {
    assert.equal((await api("profile", { method: "PATCH", token: customer.token, origin: "https://attacker.example", data: { name: "X", phone: null, accountType: "OWNER" } })).status, 403);
  });

  await check("Uploads: anonymous 401, non-image 422, oversized 413", async () => {
    const form = () => { const f = new FormData(); f.set("image", new Blob(["#!/bin/sh\necho not an image"], { type: "image/jpeg" }), "fake.jpg"); return f; };
    assert.equal((await api("uploads", { method: "POST", raw: form() })).status, 401);
    assert.equal((await api("uploads", { method: "POST", token: customer.token, raw: form() })).status, 422);
    const big = new FormData(); big.set("image", new Blob([new Uint8Array(5_000_000)], { type: "image/jpeg" }), "big.jpg");
    assert.equal((await api("uploads", { method: "POST", token: customer.token, raw: big })).status, 413);
  });

  await check("Listings only accept photos the advertiser uploaded or bundled demo paths", async () => {
    const id = created.listings[0];
    assert.ok(id);
    const r = await api("listings/" + id, { method: "PATCH", token: owner.token, data: { imageUrls: ["https://evil.example/photo.jpg"] } });
    assert.equal(r.status, 422);
    const traversal = await api("listings/" + id, { method: "PATCH", token: owner.token, data: { imageUrls: ["/photos/../.env.demo"] } });
    assert.equal(traversal.status, 422);
  });

  await check("Media route rejects path traversal and unknown files", async () => {
    for (const name of ["..%2F.env.demo", "..%2F..%2Fpackage.json", "not-a-file.webp", "0123456789abcdef0123456789abcdef.webp"]) {
      const s = (await api("media/" + name)).status;
      assert.ok(s === 400 || s === 404, name + " → " + s);
    }
  });

  await check("Private pages redirect anonymous visitors to sign-in", async () => {
    for (const path of ["/dashboard", "/saved", "/post", "/admin"]) {
      const r = await call(path);
      assert.ok([307, 308].includes(r.status), path + " → " + r.status);
      assert.match(r.headers.get("location") || "", /\/login\?next=/);
    }
  });

  await check("Suspended accounts lose API access", async () => {
    const email = "suspend-" + stamp + "@example.test", pw = "Suspend-" + stamp;
    const r = await call("/api/auth/sign-up/email", { method: "POST", data: { name: "Suspend " + stamp, email, password: pw } });
    assert.equal(r.status, 200);
    created.users.push(r.body.user.id);
    const token = r.headers.get("set-auth-token")!;
    assert.equal((await api("admin/users/" + r.body.user.id, { method: "PATCH", token: admin.token, data: { suspended: true } })).status, 200);
    assert.equal((await api("profile", { token })).status, 401);
  });

  await check("Security headers are present and the demo is not indexable", async () => {
    const r = await call("/");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.ok(r.headers.get("referrer-policy"));
    assert.ok(!r.headers.get("x-powered-by"));
    assert.match(r.body as string, /<meta name="robots" content="noindex/);
    assert.match((await call("/robots.txt")).body as string, /Disallow: \/\s*$/m);
    assert.ok(!((await call("/sitemap.xml")).body as string).includes("/property/"));
    assert.match((await call("/dashboard")).headers.get("x-robots-tag") || "", /noindex/);
  });

  await check("Sign-in is rate limited per client", async () => {
    const ip = "203.0.113." + (10 + Math.floor(Math.random() * 200));
    let limited = false;
    for (let i = 0; i < 12 && !limited; i++) {
      const r = await call("/api/auth/sign-in/email", { method: "POST", headers: { "X-Forwarded-For": ip }, data: { email: "nobody-" + stamp + "@example.test", password: "wrong-password-" + i } });
      limited = r.status === 429;
    }
    assert.ok(limited, "no 429 after 12 failed sign-ins");
  });
}

main().catch(error => { results.push("ERROR " + (error instanceof Error ? error.message : String(error))); process.exitCode = 1; })
  .finally(async () => {
    await db.property.deleteMany({ where: { id: { in: created.listings } } }).catch(() => null);
    await db.user.deleteMany({ where: { id: { in: created.users } } }).catch(() => null);
    await db.$disconnect();
    console.log(results.join("\n"));
    console.log(`\n${passed} of ${results.length} security checks passed.`);
  });
