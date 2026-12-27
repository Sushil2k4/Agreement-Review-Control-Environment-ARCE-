import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import axe from "axe-core";
process.loadEnvFile("../.env");
assert(process.env.CLERK_SECRET_KEY?.startsWith("sk_test_"));
process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ dotenv: false });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
page.setDefaultTimeout(45000);
const root = "http://localhost:5173";
const errors = [];
let dnsCheck;
const requests = new Map();

page.on("pageerror", (e) => errors.push(e.name));
page.on("response", (r) => {
  if (r.url().startsWith(root + "/api/")) {
    const label =
      r.request().method() +
      " " +
      new URL(r.url()).pathname.replace(/[0-9a-f-]{36}/gi, "{id}") +
      " " +
      r.status();
    requests.set(label, (requests.get(label) || 0) + 1);
  }
  if (r.status() >= 400)
    errors.push(
      "HTTP " +
        r.status() +
        " " +
        (r.url().startsWith(root) ? "app" : "external"),
    );
});
page.on("requestfailed", (r) => {
  const hostname = new URL(r.url()).hostname;
  if (
    !dnsCheck &&
    hostname.endsWith(".protect.clerk.com") &&
    r.failure()?.errorText === "net::ERR_NAME_NOT_RESOLVED"
  ) {
    dnsCheck = import("node:dns/promises").then(({ lookup }) =>
      lookup(hostname).then(
        () => console.log("OS lookup succeeded"),
        (e) => console.log("OS lookup", e.code),
      ),
    );
  }
  if (r.failure()?.errorText !== "net::ERR_ABORTED")
    errors.push(
      (new URL(r.url()).hostname.endsWith(".protect.clerk.com")
        ? "Clerk Protect"
        : r.url().startsWith(root)
          ? "app"
          : "external") +
        " " +
        r.resourceType() +
        " " +
        r.failure()?.errorText,
    );
});
page.on("console", (m) => {
  if (m.type() === "error")
    errors.push(
      "console " +
        m
          .text()
          .split(" ")
          .slice(0, 3)
          .join(" ")
          .replace(/https?:\S+/g, "external"),
    );
});
const folder = "../.local/portfolio/";
const snap = async (name, target = page) => {
  await page.waitForTimeout(550);
  await target.screenshot({
    path: folder + name + ".jpg",
    quality: 90,
    animations: "disabled",
  });
  console.log(name);
};
const widths = [1920, 1280, 1024, 768, 390, 340, 1440];
async function inspect(name) {
  await snap(name);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    if (overflow > 1)
      errors.push(name + " overflow " + width + " +" + overflow);
    if (width === 390) await snap(name + "-mobile");
  }
  await page.getByLabel("Switch to light", { exact: true }).click();
  if (name === "comparison")
    await page.locator(".comparison").evaluate((e) => e.scrollIntoView());
  await snap(name + "-light");
  if (["overview", "workspace", "findings"].includes(name))
    await scan(name + "-light");
  await page.getByLabel("Switch to dark", { exact: true }).click();
}
async function scan(name) {
  await page.waitForTimeout(500);
  // Execute the diagnostic library in the automated browser without altering the deployed CSP.
  await page.evaluate(axe.source);
  const violations = await page.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      })
    ).violations.map((v) => [v.id, v.nodes.length, v.nodes[0].target[0]]),
  );
  if (violations.length) errors.push(name + " axe violations");
  console.log("axe", name, JSON.stringify(violations));
}
try {
  await setupClerkTestingToken({ page });
  await page.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0, maxEvent: 0 };
    new PerformanceObserver((l) =>
      l
        .getEntries()
        .forEach((e) => (window.metrics.lcp = Math.round(e.startTime))),
    ).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        if (!e.hadRecentInput) window.metrics.cls += e.value;
      }),
    ).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        if (e.interactionId)
          window.metrics.maxEvent = Math.max(
            window.metrics.maxEvent,
            e.duration,
          );
      }),
    ).observe({ type: "event", buffered: true, durationThreshold: 16 });
  });
  await page.goto(root + "/sign-in", { waitUntil: "domcontentloaded" });
  if (await page.locator(".boot").count())
    await page.screenshot({
      path: folder + "startup.jpg",
      animations: "disabled",
      quality: 92,
    });
  await page.locator(".cl-signIn-root").waitFor();
  await page.waitForTimeout(1800);
  console.log("signin metrics", await page.evaluate(() => window.metrics));
  await inspect("signin");
  await page.goto(root + "/sign-up");
  await page.locator(".cl-signUp-root").waitFor();
  await snap("signup");
  await clerk.signIn({
    page,
    emailAddress: process.env.CLERK_TEST_ADMIN_EMAIL,
  });
  await page.goto(root);
  await page.locator(".entry").first().waitFor();
  await page.waitForTimeout(2200);
  await page.locator(".model canvas").hover();
  if (
    await page.locator(".model canvas").evaluate((c) => c.style.opacity === "1")
  )
    await page.locator(".model span").waitFor();
  await page.mouse.move(30, 30);
  await page.locator(".finder").focus();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").waitFor();
  assert(
    await page
      .getByLabel("Search commands and agreements")
      .evaluate((x) => document.activeElement === x),
  );
  await page.keyboard.press("ArrowDown");
  await snap("palette");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert(
    await page
      .locator(".finder")
      .evaluate((el) => el === document.activeElement),
  );
  console.log("overview metrics", await page.evaluate(() => window.metrics));
  await inspect("overview");
  await scan("overview");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Open navigation").click();
  await snap("drawer");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByLabel("Switch to light").click();
  await page.reload();
  await page.getByLabel("Switch to dark").click();
  for (const [path, wait] of Object.entries({
    new: "form",
    users: "article",
    policies: "summary",
    findings: "td",
    agreements: "td",
  })) {
    await page
      .locator('a[href="/' + path + '"]')
      .first()
      .click();
    await page.locator(wait).first().waitFor();
    if (path === "agreements") {
      await page.getByText("Agreement register").waitFor();
      await page.locator("td a").first().waitFor();
    }
    if (path === "policies") await page.locator("summary").first().click();
    if (path === "users") await page.getByText(/Verified \d+ events/).waitFor();
    if (path === "findings") {
      await page.locator(".legend button").first().click();
      await page.waitForURL(/severity=High/);
      await page.locator("td").first().waitFor();
    }
    await inspect(path);
    if (["users", "findings", "agreements"].includes(path)) await scan(path);
  }
  await page.getByLabel("Search", { exact: true }).fill("Linden");
  await page.locator("td a").first().waitFor();
  await page
    .locator("tr")
    .filter({ hasText: "v2 ·" })
    .locator("td a")
    .first()
    .click();
  await page.locator(".source").first().waitFor();
  await inspect("workspace");
  await page.locator(".inspection .row").first().click();
  await page.locator(".highlight").first().waitFor();
  await page.locator(".inspection").evaluate((el) => el.scrollIntoView());
  await snap("clauses");
  await scan("workspace");
  await page.getByText(/Version history/).click();
  await page
    .getByText(/Compare with/)
    .first()
    .click();
  await page.locator(".minus").first().waitFor();
  await page.locator(".comparison").evaluate((e) => e.scrollIntoView());
  await inspect("comparison");
  await page.locator("#history").evaluate((e) => e.scrollIntoView());
  await snap("audit");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator('a[href="/"]').first().click();
  await page.locator(".replica").waitFor();
  await page.locator(".entry").first().waitFor();
  await snap("fallback");
  await clerk.signOut({ page });
} finally {
  await dnsCheck;
  console.log("Local API status counts", Object.fromEntries(requests));
  console.log("diagnostics", JSON.stringify([...new Set(errors)]));
  await browser.close();
}
assert.equal(errors.length, 0);
