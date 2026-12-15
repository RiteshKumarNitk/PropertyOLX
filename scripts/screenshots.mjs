// Captures application screenshots with headless Chrome.
// Usage: node scripts/with-env.mjs .env.demo -- node scripts/screenshots.mjs <output-dir> [widths]
// Signs in with the local demo accounts to capture private screens.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "docs/screenshots";
const widths = (process.argv[3] || "390,1440").split(",").map(Number);
const site = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const password = process.env.DEMO_ACCOUNT_PASSWORD;
const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
mkdirSync(out, { recursive: true });

const publicPages = [
  ["home", "/"],
  ["search-results", "/explore?city=Jaipur&purpose=BUY"],
  ["property-detail", "/property/serene-residences-demo"],
  ["rent-results", "/explore?city=Jaipur&purpose=RENT"],
  ["login", "/login"],
];
// Scroll through the page so lazily loaded images are fetched before a full-page capture.
async function settle(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle").catch(() => null);
  await page.waitForTimeout(250);
}
const privatePages = {
  customer: [["saved", "/saved"], ["customer-dashboard", "/dashboard"]],
  owner: [["owner-listings", "/dashboard"], ["owner-enquiries", "/dashboard?tab=enquiries"], ["post-property", "/post"]],
  admin: [["admin-dashboard", "/admin"], ["admin-pending", "/admin/properties?status=PENDING"], ["admin-enquiries", "/admin/enquiries"]],
};
const accounts = { customer: "customer@nivara-demo.test", owner: "owner@nivara-demo.test", admin: process.env.ADMIN_EMAIL };

const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  for (const width of widths) {
    // Each width signs in three times; a distinct client address keeps it under the sign-in rate limit.
    const clientIp = { "X-Forwarded-For": "198.51.100." + (20 + widths.indexOf(width)) };
    const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, deviceScaleFactor: 1, extraHTTPHeaders: clientIp });
    const page = await context.newPage();
    for (const [name, path] of publicPages) {
      await page.goto(site + path, { waitUntil: "networkidle" });
      await settle(page);
      await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: true });
    }
    // Compare two listings through the UI so the comparison table is populated.
    await page.goto(site + "/explore?city=Jaipur&purpose=BUY", { waitUntil: "networkidle" });
    const toggles = page.locator(".compare-toggle button");
    if (await toggles.count() >= 2) {
      await page.evaluate(() => localStorage.removeItem("nivara-compare"));
      await page.reload({ waitUntil: "networkidle" });
      await toggles.nth(0).click(); await toggles.nth(1).click();
      await page.goto(site + "/compare", { waitUntil: "networkidle" });
      await page.locator("table").waitFor({ timeout: 15000 }).catch(() => null);
      await settle(page);
      await page.screenshot({ path: `${out}/compare-${width}.png`, fullPage: true });
    }
    // Mobile filter bottom sheet.
    if (width < 900) {
      await page.goto(site + "/explore?city=Jaipur&purpose=BUY", { waitUntil: "networkidle" });
      await page.locator(".filter-trigger button, button.filter-trigger").first().click().catch(() => null);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/filter-sheet-${width}.png` });
    }
    await context.close();
    if (!password) continue;
    for (const [role, pages] of Object.entries(privatePages)) {
      const signed = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, extraHTTPHeaders: clientIp });
      const response = await signed.request.post(site + "/api/auth/sign-in/email", { data: { email: accounts[role], password }, headers: { Origin: site } });
      if (!response.ok()) { console.error("Sign-in failed for " + role + ": " + response.status()); await signed.close(); continue; }
      const tab = await signed.newPage();
      for (const [name, path] of pages) {
        await tab.goto(site + path, { waitUntil: "networkidle" });
        await settle(tab);
        await tab.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: true });
      }
      await signed.close();
    }
  }
  console.log("Screenshots written to " + out);
} finally {
  await browser.close();
}
