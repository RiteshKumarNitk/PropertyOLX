// Browser end-to-end journeys against the running local demo (npm run demo:dev or demo:start).
// Usage: npm run test:e2e            Set E2E_HEADED=1 to watch, E2E_SHOTS=<dir> to keep failure screenshots.
// Creates one customer account and one listing, and removes both at the end.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { isLocalDatabase } from "./env-file.mjs";

const site = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const password = process.env.DEMO_ACCOUNT_PASSWORD;
const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const shots = process.env.E2E_SHOTS || "test-results/e2e";
const ip = "198.51.100." + (10 + Math.floor(Math.random() * 200));
const stamp = Date.now().toString(36);
const widths = [360, 390, 768, 1024, 1440, 1920];
const results = [];
let failed = 0;
const cleanup = [];

if (process.env.NIVARA_ENV !== "demo" || !isLocalDatabase(process.env.DATABASE_URL)) {
  console.error("Run through `npm run test:e2e`: end-to-end tests only run against the local demo.");
  process.exit(1);
}
if (!password) { console.error("DEMO_ACCOUNT_PASSWORD missing from .env.demo"); process.exit(1); }
mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: !process.env.E2E_HEADED });
// Each context gets its own test address so repeated sign-ins never share one rate-limit bucket.
let contexts = 0;
const newContext = (width = 1440) => browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, extraHTTPHeaders: { "X-Forwarded-For": ip.replace(/\d+$/, n => String((Number(n) + ++contexts) % 250 + 1)) } });

async function step(name, page, fn) {
  const started = Date.now();
  try { await fn(); results.push(`PASS  ${name} (${Date.now() - started} ms)`); }
  catch (error) {
    failed++;
    const file = `${shots}/fail-${results.length + 1}.png`;
    await page?.screenshot({ path: file, fullPage: true }).catch(() => null);
    results.push(`FAIL  ${name}\n      ${String(error?.message || error).split("\n").slice(0, 4).join(" | ")}\n      screenshot: ${file}`);
  }
}
const expect = (condition, message) => { if (!condition) throw new Error(message); };
async function signIn(page, email, pw = password) {
  await page.goto(site + "/login");
  await page.getByRole("tab", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: false }).first().fill(pw);
  await Promise.all([page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30000 }), page.locator("form").getByRole("button", { name: "Sign in" }).click()]);
}
// The control inside the <label> whose text starts with the given words.
const field = (page, label) => page.locator(".wizard label").filter({ hasText: new RegExp("^" + label) }).locator("input, select, textarea").first();
async function overflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width + 1) return null;
    const wide = [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > width + 1 && getComputedStyle(e).position !== "fixed")
      .slice(0, 3).map(e => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(" ").join(".") : ""));
    return `${document.documentElement.scrollWidth}px > ${width}px: ${wide.join(", ")}`;
  });
}

let listingId = "", listingSlug = "", customerEmail = "customer-e2e-" + stamp + "@example.test";
const customerPassword = "E2e-" + stamp + "-Passw0rd";
const enquiryPhone = "98" + String(Date.now()).slice(-8);

try {
  // ---------- Customer ----------
  const customer = await newContext(1440);
  const c = await customer.newPage();

  await step("Customer: home search suggests a locality and opens filtered results", c, async () => {
    await c.goto(site + "/");
    await c.waitForLoadState("networkidle");
    const box = c.getByRole("combobox", { name: /Search locality/ });
    await box.fill("Jagat");
    await c.getByRole("option", { name: /Jagatpura/ }).first().click();
    await c.waitForURL(/locality=Jagatpura/);
    await c.locator(".property-row").first().waitFor();
    expect(await c.locator(".active-filters a", { hasText: "Jagatpura" }).count() === 1, "locality chip missing");
  });

  await step("Customer: filters and sorting update the URL and results", c, async () => {
    await c.goto(site + "/explore?city=Jaipur&purpose=BUY");
    await c.locator(".filters").getByRole("button", { name: "3 BHK" }).click();
    await c.waitForURL(/bhk=3/);
    await c.getByLabel("Sort by").selectOption("priceAsc");
    await c.waitForURL(/sort=priceAsc/);
    const prices = await c.locator(".row-price strong").allTextContents();
    expect(prices.length > 0, "no results for 3 BHK");
    const value = t => { const n = parseFloat(t.replace(/[^\d.]/g, "")); return t.includes("Cr") ? n * 1e7 : t.includes("Lac") ? n * 1e5 : n; };
    const sorted = prices.map(value);
    expect(sorted.every((v, i) => i === 0 || v >= sorted[i - 1]), "results not sorted by price: " + prices.join(", "));
    expect(await c.locator(".active-filters a", { hasText: "3 BHK" }).count() === 1, "3 BHK chip missing");
  });

  await step("Customer: property detail, gallery lightbox and similar listings", c, async () => {
    await c.goto(site + "/property/serene-residences-demo");
    expect((await c.locator("h1").textContent()).includes("Serene Residences"), "wrong title");
    await c.getByRole("button", { name: /View all \d+ photos/ }).click();
    const dialog = c.locator("dialog.lightbox[open]");
    await dialog.waitFor();
    await c.keyboard.press("ArrowRight");
    expect((await dialog.locator(".lightbox-bar span").textContent()).startsWith("2 /"), "arrow key did not advance");
    await c.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" }).catch(() => null);
    expect(await c.locator("dialog.lightbox[open]").count() === 0, "lightbox did not close");
    expect(await c.getByText("Demo listing · fictional").count() > 0, "demo label missing");
    expect(await c.getByRole("heading", { name: "Similar properties" }).count() === 1, "similar section missing");
  });

  await step("Customer: anonymous enquiry is redirected to sign-in", c, async () => {
    await c.waitForLoadState("networkidle");
    await c.getByRole("button", { name: "Sign in to send enquiry" }).click();
    await c.waitForURL(/\/login\?next=/);
  });

  await step("Visitor: sign-in offers guest browsing and password reset", c, async () => {
    await c.goto(site + "/login");
    await c.getByRole("link", { name: "Browse without signing in" }).waitFor();
    await c.getByRole("link", { name: "Forgot password?" }).click();
    await c.waitForURL(/\/forgot-password$/);
    await c.getByLabel("Email").fill("nobody-" + stamp + "@example.test");
    await c.getByRole("button", { name: "Send reset link" }).click();
    await c.getByRole("heading", { name: "Check your email" }).waitFor();
    await c.goto(site + "/reset-password?error=INVALID_TOKEN");
    await c.getByText("This reset link is invalid or has expired").waitFor();
    expect(await c.getByRole("link", { name: "Request a new link" }).isVisible(), "Expired links offer a new one");
  });

  await step("Visitor: help, privacy and terms pages show their sections", c, async () => {
    for (const [path, heading] of [["/contact", "Posting a property"], ["/privacy", "Your rights"], ["/terms", "Listings"], ["/about", "What you can do"]]) {
      await c.goto(site + path);
      await c.getByRole("heading", { level: 2, name: heading }).waitFor();
    }
    expect(await c.locator(".info-nav a[aria-current=page]").innerText() === "About", "The current page is marked in the side navigation");
  });

  await step("Customer: create an account", c, async () => {
    await c.goto(site + "/login?next=/property/palm-court-demo");
    await c.getByRole("tab", { name: "Create account" }).click();
    await c.getByLabel("Full name").fill("E2E Customer " + stamp);
    await c.getByLabel("Email").fill(customerEmail);
    await c.getByLabel("Password", { exact: false }).first().fill(customerPassword);
    await Promise.all([c.waitForURL(/\/property\/palm-court-demo/, { timeout: 30000 }), c.locator("form").getByRole("button", { name: "Create account" }).click()]);
    cleanup.push(async () => {
      const r = await customer.request.delete(site + "/api/v1/profile", { data: { password: customerPassword }, headers: { Origin: site } });
      if (!r.ok()) console.error("Customer cleanup failed: " + r.status());
    });
  });

  await step("Customer: save a property and see it in Saved", c, async () => {
    await c.waitForLoadState("networkidle");
    await c.locator(".listing-tools").getByRole("button", { name: "Save property" }).click();
    await c.locator(".listing-tools").getByRole("button", { name: "Remove from saved" }).waitFor({ timeout: 15000 });
    await c.goto(site + "/saved");
    expect(await c.getByText("Palm Court 3 BHK").count() > 0, "saved property missing");
  });

  await step("Customer: save a search and manage it under Saved", c, async () => {
    await c.goto(site + "/explore?purpose=BUY&locality=Jagatpura&bhk=3");
    await c.getByRole("button", { name: "Save search" }).click();
    await c.getByRole("link", { name: /Search saved/ }).click();
    await c.waitForURL(/\/saved#searches$/);
    const saved = c.locator("#searches .record");
    await saved.first().waitFor();
    expect((await saved.first().innerText()).includes("3 BHK · For sale · Jagatpura"), "The saved search is named after its filters");
    await saved.first().getByRole("button", { name: "Turn off alerts" }).click();
    await c.getByText("Alerts off").waitFor();
  });

  await step("Customer: view phone on a demo listing shows the demo notice", c, async () => {
    await c.goto(site + "/property/palm-court-demo");
    await c.getByRole("button", { name: "View phone" }).click();
    await c.getByText(/Demo listing/).first().waitFor();
  });

  await step("Customer: send an enquiry and find it under Sent enquiries", c, async () => {
    await c.getByLabel("Your name").fill("E2E Customer");
    await c.getByLabel("Mobile number").fill(enquiryPhone);
    await c.getByRole("button", { name: "Send enquiry" }).click();
    await c.getByText("Enquiry sent").first().waitFor({ timeout: 15000 });
    await c.goto(site + "/dashboard?tab=sent");
    expect(await c.getByText("Palm Court 3 BHK").count() > 0, "sent enquiry missing");
  });

  await step("Customer: compare two properties", c, async () => {
    await c.goto(site + "/explore?city=Jaipur&purpose=BUY");
    await c.evaluate(() => localStorage.removeItem("nivara-compare"));
    await c.reload();
    const toggles = c.locator(".compare-toggle button");
    await toggles.nth(0).click(); await toggles.nth(1).click();
    await c.locator(".compare-tray").getByRole("link", { name: /Compare/ }).click();
    await c.waitForURL(/\/compare/);
    await c.locator(".comparison-table").waitFor();
    expect(await c.locator(".comparison-table thead th").count() === 3, "expected two compared columns");
    expect(await c.locator(".compare-tray").count() === 0, "tray should be hidden on the compare page");
  });
  // The customer context stays open until cleanup deletes the account.

  // ---------- Owner ----------
  const owner = await newContext(1440);
  const o = await owner.newPage();
  await step("Owner: sign in and open the post wizard", o, async () => {
    await signIn(o, "owner@nivara-demo.test");
    await o.goto(site + "/post");
    await o.getByRole("heading", { name: "Are you selling or renting out?" }).waitFor();
  });

  await step("Owner: complete all nine wizard steps with a photo upload and submit", o, async () => {
    const next = () => o.getByRole("button", { name: "Continue" }).click();
    await o.getByRole("radio", { name: /Sell/ }).click(); await next();
    await o.getByRole("button", { name: "Flat / Apartment" }).click();
    await field(o, "Listing title").fill("E2E Test 2 BHK " + stamp);
    await next();
    await field(o, "City").selectOption({ label: "Jaipur" });
    await field(o, "Locality").selectOption({ label: "Jagatpura" });
    await field(o, "PIN code").fill("302017");
    await field(o, "Street address").fill("E2E test address, Jagatpura");
    await next();
    await o.getByRole("button", { name: "2 BHK" }).click();
    await field(o, "Bedrooms").fill("2");
    await field(o, "Bathrooms").fill("2");
    await field(o, "Carpet area").fill("1100");
    await next();
    await field(o, "Expected price").fill("5500000");
    await o.getByText("= ₹55,00,000").waitFor();
    await next();
    await field(o, "Description").fill("Automated end-to-end test listing. It is removed when the test run finishes.");
    await o.getByRole("button", { name: "Lift" }).click();
    await next();
    await o.locator("input[type=file]").setInputFiles("public/photos/demo/living-sofa.jpg");
    await o.locator(".editor-photo").first().waitFor({ timeout: 30000 });
    expect(await o.locator(".notice-error").count() === 0, "upload error: " + (await o.locator(".notice-error").textContent().catch(() => "")));
    await o.getByRole("button", { name: "Save draft" }).click();
    await o.getByText(/Draft saved/).first().waitFor();
    listingId = new URL(o.url()).searchParams.get("id") || "";
    expect(listingId, "draft id not in URL");
    cleanup.push(async () => {
      const r = await owner.request.delete(site + "/api/v1/listings/" + listingId, { headers: { Origin: site } });
      if (!r.ok()) console.error("Listing cleanup failed: " + r.status());
    });
    await next();
    await field(o, "Mobile number").fill("9876501234");
    await next();
    await o.getByRole("heading", { name: "Review your listing" }).waitFor();
    expect(await o.getByText("₹55,00,000").count() > 0, "review missing price");
    await Promise.all([o.waitForURL(/submitted=1/, { timeout: 30000 }), o.getByRole("button", { name: "Submit for review" }).click()]);
    await o.getByText("submitted for review").waitFor();
    const record = o.locator(".listing-record", { hasText: "E2E Test 2 BHK " + stamp });
    expect((await record.locator(".pill").first().textContent()).includes("Pending"), "listing not pending");
  });

  await step("Owner: pending listing is not public", o, async () => {
    const r = await owner.request.get(site + "/api/v1/listings/" + listingId);
    const body = await r.json();
    listingSlug = body.data?.slug || "";
    expect(listingSlug, "slug missing");
    const page = await owner.request.get(site + "/property/" + listingSlug, { headers: { Cookie: "" } });
    expect(page.status() === 404, "pending listing page returned " + page.status());
  });

  // ---------- Admin ----------
  const adminCtx = await newContext(1440);
  const a = await adminCtx.newPage();
  await step("Admin: reject with a reason, then approve after resubmission", a, async () => {
    await signIn(a, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    await a.goto(site + "/admin/properties?status=PENDING");
    let row = a.locator("article, tr, .record", { hasText: "E2E Test 2 BHK " + stamp }).first();
    await row.getByRole("button", { name: "Reject" }).click();
    await row.getByRole("textbox").fill("Please add more photographs of the kitchen.");
    await row.locator("form").getByRole("button", { name: /Reject/ }).click();
    await a.waitForTimeout(1000);
    // Owner sees the reason and resubmits.
    await o.goto(site + "/dashboard?tab=listings&status=REJECTED");
    await o.getByText("Please add more photographs of the kitchen.").waitFor();
    const resubmit = await owner.request.patch(site + "/api/v1/listings/" + listingId, { data: { submit: true }, headers: { Origin: site } });
    expect(resubmit.ok(), "resubmit failed " + resubmit.status());
    await a.goto(site + "/admin/properties?status=PENDING");
    row = a.locator("article, tr, .record", { hasText: "E2E Test 2 BHK " + stamp }).first();
    await row.getByRole("button", { name: "Approve" }).click();
    await a.waitForTimeout(1000);
    const anon = await browser.newContext();
    const live = await anon.request.get(site + "/property/" + listingSlug);
    await anon.close();
    expect(live.status() === 200, "approved listing not public: " + live.status());
  });

  const postedTitle = "E2E Test 2 BHK " + stamp;
  const postedEnquiryPhone = "97" + enquiryPhone.slice(2);
  await step("Customer: finds the newly approved listing and sends an enquiry", c, async () => {
    await c.goto(site + "/explore?" + new URLSearchParams({ q: postedTitle }));
    await c.getByRole("link", { name: postedTitle, exact: true }).first().click();
    await c.waitForURL(url => url.pathname === "/property/" + listingSlug);
    await c.getByLabel("Your name").fill("E2E Customer");
    await c.getByLabel("Mobile number").fill(postedEnquiryPhone);
    await c.getByRole("button", { name: "Send enquiry" }).click();
    await c.getByText("Enquiry sent").first().waitFor({ timeout: 15000 });
    await c.goto(site + "/dashboard?tab=sent");
    await c.getByText(postedTitle, { exact: true }).first().waitFor();
  });

  await step("Owner: receives the enquiry for the newly approved listing", o, async () => {
    await o.goto(site + "/dashboard?tab=enquiries");
    const lead = o.locator(".lead-record", { hasText: postedEnquiryPhone }).filter({ hasText: postedTitle });
    await lead.waitFor();
    const saved = o.waitForResponse(response => response.request().method() === "PATCH" && response.url().includes("/api/v1/enquiries/"));
    await lead.getByLabel("Lead status").selectOption("CONTACTED");
    expect((await saved).ok(), "lead status update failed");
    await o.reload();
    expect(await lead.getByLabel("Lead status").inputValue() === "CONTACTED", "status not persisted");
  });

  await step("Admin: dashboard, users, enquiries and CSV export", a, async () => {
    await a.goto(site + "/admin");
    await a.getByRole("heading", { name: "Review queue" }).waitFor();
    expect(await a.locator(".activity li").count() > 0, "activity feed empty");
    await a.goto(site + "/admin/users?q=owner%40nivara-demo.test");
    expect(await a.getByText("owner@nivara-demo.test").count() > 0, "user search failed");
    const csv = await adminCtx.request.get(site + "/api/v1/enquiries/export");
    expect(csv.ok() && (await csv.text()).startsWith("Property,Name,Phone"), "CSV export failed");
  });

  await step("Owner: mark the approved listing sold; it leaves search", o, async () => {
    await o.goto(site + "/dashboard?tab=listings&status=APPROVED");
    const record = o.locator(".listing-record", { hasText: "E2E Test 2 BHK " + stamp });
    o.once("dialog", d => d.accept());
    await record.getByRole("button", { name: "Mark sold" }).click();
    await o.waitForTimeout(1200);
    const anon = await browser.newContext();
    const r = await anon.request.get(site + "/property/" + listingSlug);
    await anon.close();
    expect(r.status() === 404, "sold listing still public: " + r.status());
  });
  await adminCtx.close();

  // ---------- Responsive ----------
  const pages = ["/", "/explore?city=Jaipur&purpose=BUY", "/explore?purpose=RENT", "/property/serene-residences-demo", "/property/ajmer-road-logistics-warehouse-demo", "/login", "/compare", "/privacy", "/contact", "/forgot-password"];
  const privatePages = ["/dashboard", "/dashboard?tab=enquiries", "/post", "/saved"];
  for (const width of widths) {
    const ctx = await newContext(width);
    const p = await ctx.newPage();
    await step(`Layout ${width}px: no horizontal overflow on public pages`, p, async () => {
      const issues = [];
      for (const path of pages) { await p.goto(site + path); const o2 = await overflow(p); if (o2) issues.push(path + " " + o2); }
      expect(!issues.length, issues.join("; "));
    });
    await step(`Layout ${width}px: no horizontal overflow on account pages`, p, async () => {
      await signIn(p, "owner@nivara-demo.test");
      const issues = [];
      for (const path of privatePages) { await p.goto(site + path); const o2 = await overflow(p); if (o2) issues.push(path + " " + o2); }
      expect(!issues.length, issues.join("; "));
    });
    await step(`Layout ${width}px: no horizontal overflow on admin pages`, p, async () => {
      await p.context().clearCookies();
      await signIn(p, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
      const issues = [];
      for (const path of ["/admin", "/admin/properties", "/admin/properties?status=PENDING", "/admin/users", "/admin/enquiries", "/admin/reports", "/admin/masters", "/admin/settings"]) {
        await p.goto(site + path); const o2 = await overflow(p); if (o2) issues.push(path + " " + o2);
      }
      expect(!issues.length, issues.join("; "));
    });
    if (width < 900) await step(`Layout ${width}px: mobile filter sheet applies filters`, p, async () => {
      await p.goto(site + "/explore?city=Jaipur&purpose=BUY");
      expect(await p.locator(".bottom-nav").isVisible() === (width <= 720), "bottom nav visibility");
      await p.locator(".filter-trigger button").click();
      await p.locator(".filters.open").waitFor();
      await p.locator(".filters").getByRole("button", { name: "2 BHK" }).click();
      expect(!/bhk=2/.test(p.url()), "sheet applied before Show results");
      await p.getByRole("button", { name: "Show results" }).click();
      await p.waitForURL(/bhk=2/);
      expect(await p.locator(".filters.open").count() === 0, "sheet stayed open");
    });
    await ctx.close();
  }
} finally {
  for (const task of cleanup.reverse()) await task().catch(error => console.error("Cleanup error", error));
  await browser.close();
  console.log(results.join("\n"));
  console.log(`\n${results.length - failed} of ${results.length} end-to-end checks passed.`);
  if (failed) process.exitCode = 1;
}
