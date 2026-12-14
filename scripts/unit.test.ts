// Unit tests for pure formatting and validation helpers. No database or server is needed.
// Usage: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaLabel, perSqft, rupees, shortDate, statusLabel, timeAgo } from "../lib/presentation";
import { excerpt, searchInput } from "../lib/properties";
import { fields, phone } from "../lib/listing";
import { csvCell } from "../lib/http";

test("rupees uses Indian units and grouping", () => {
  assert.equal(rupees(7250000), "₹72.5 Lac");
  assert.equal(rupees(16500000), "₹1.65 Cr");
  assert.equal(rupees(100000000), "₹10 Cr");
  assert.equal(rupees(28500), "₹28,500");
  assert.equal(rupees(99999), "₹99,999");
  assert.equal(rupees("4200000"), "₹42 Lac");
  assert.equal(rupees(null), "Price on request");
  assert.equal(rupees(""), "Price on request");
  assert.equal(rupees("abc"), "Price on request");
});

test("perSqft and areaLabel", () => {
  assert.equal(perSqft(7250000, 1420), "₹5,106 / sq ft");
  assert.equal(perSqft(0, 1420), null);
  assert.equal(perSqft(7250000, null), null);
  assert.equal(areaLabel(1420), "1,420 sq ft");
  assert.equal(areaLabel(123456), "1,23,456 sq ft");
  assert.equal(areaLabel(200, "sq yd"), "200 sq yd");
  assert.equal(areaLabel(null), null);
});

test("dates are shown in Indian time", () => {
  assert.equal(shortDate(new Date("2026-12-13T20:00:00Z")), "14 Dec 2026");
  assert.equal(shortDate("not a date"), "");
  const now = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(timeAgo(new Date(now - 3_600_000), now), "Today");
  assert.equal(timeAgo(new Date(now - 86_400_000), now), "Yesterday");
  assert.equal(timeAgo(new Date(now - 3 * 86_400_000), now), "3 days ago");
  assert.equal(timeAgo(new Date(now - 8 * 86_400_000), now), "1 week ago");
  assert.equal(timeAgo(new Date(now - 20 * 86_400_000), now), "2 weeks ago");
  assert.match(timeAgo(new Date(now - 60 * 86_400_000), now), /Oct 2026/);
});

test("status labels", () => {
  assert.equal(statusLabel("APPROVED"), "Live");
  assert.equal(statusLabel("UNDER_REVIEW"), "Under review");
});

test("excerpt drops the demo disclaimer paragraph and truncates on a word", () => {
  assert.equal(excerpt("A bright flat.\n\nDemo listing: fictional."), "A bright flat.");
  const long = "word ".repeat(60).trim();
  const result = excerpt(long, 30);
  assert.ok(result.endsWith("…"));
  assert.ok(result.length <= 31);
  assert.ok(!result.slice(0, -1).endsWith(" "));
  assert.equal(excerpt(null), "");
});

test("CSV cells are quoted and formula injection is neutralised", () => {
  assert.equal(csvCell('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvCell("=HYPERLINK(\"http://x\")"), "\"'=HYPERLINK(\"\"http://x\"\")\"");
  assert.equal(csvCell("+91 98765"), "\"'+91 98765\"");
  assert.equal(csvCell("@SUM(A1)"), "\"'@SUM(A1)\"");
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell("Plain text"), '"Plain text"');
});

test("search input validation", () => {
  const parsed = searchInput.parse({ purpose: "RENT", minPrice: "10000", maxPrice: "50000", page: "2" });
  assert.equal(parsed.minPrice, 10000);
  assert.equal(parsed.sort, "latest");
  assert.equal(parsed.size, 12);
  assert.equal(searchInput.safeParse({ minPrice: "500", maxPrice: "100" }).success, false);
  assert.equal(searchInput.safeParse({ size: "1000" }).success, false);
  assert.equal(searchInput.safeParse({ purpose: "LEASE" }).success, false);
  assert.equal(searchInput.safeParse({ q: "x".repeat(121) }).success, false);
});

test("listing fields reject unknown keys, foreign photo paths and invalid phones", () => {
  assert.equal(fields.safeParse({ status: "APPROVED" }).success, false);
  assert.equal(fields.safeParse({ featured: true }).success, false);
  assert.equal(fields.safeParse({ imageUrls: ["/photos/demo/living-sofa.jpg", "/api/v1/media/0123456789abcdef0123456789abcdef.webp"] }).success, true);
  assert.equal(fields.safeParse({ imageUrls: ["/photos/../.env"] }).success, false);
  assert.equal(fields.safeParse({ imageUrls: ["/etc/passwd"] }).success, false);
  assert.equal(fields.safeParse({ imageUrls: ["/photos/a.jpg", "/photos/a.jpg"] }).success, false);
  assert.equal(fields.safeParse({ availableAt: "2026-02-30" }).success, false);
  assert.equal(phone.safeParse("9876543210").success, true);
  assert.equal(phone.safeParse("+919876543210").success, true);
  assert.equal(phone.safeParse("98765").success, false);
  assert.equal(phone.safeParse("98765abcde").success, false);
});
