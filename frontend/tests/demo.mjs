import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const local =
  !process.argv[2] &&
  (await preview({
    configFile: false,
    build: { outDir: "dist/public-demo" },
    preview: { host: "127.0.0.1", port: 4188 },
  }));
const base = local
  ? local.resolvedUrls.local[0]
  : new URL(process.argv[2]).origin + "/";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const errors = [];
async function visitor(width) {
  const p = await browser.newPage({ viewport: { width, height: 960 } });
  p.setDefaultTimeout(24000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol === "https:" || u.protocol === "http:") {
      if (
        u.origin !== new URL(base).origin ||
        u.pathname.startsWith("/api/") ||
        r.method() !== "GET"
      )
        errors.push(u.pathname);
    }
  });
  await p.goto(base);
  await p.getByText("Explore Interactive Demo").click();
  await p.getByText("Demo Workspace", { exact: true }).waitFor();
  await p.locator(".entry").first().waitFor();
  return p;
}
const fits = async (p) =>
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
try {
  const p = await visitor(1440);
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("Dismiss guide").click();
  await p.locator('.model canvas[style*="opacity: 1"]').waitFor();
  await p.locator(".model canvas").hover();
  await p.locator(".model span").waitFor();
  await p.locator(".model canvas").click();
  await p.waitForURL(/findings.*severity=/);
  await p.locator("td").first().waitFor();
  await p.getByLabel("Switch to light", { exact: true }).click();
  await p.getByLabel("Switch to dark", { exact: true }).click();
  console.log("Anonymous entry, WebGL severity navigation and themes passed");
  await p.goto(base + "demo/policies");
  await p.locator(".policy summary").first().click();
  assert(await p.locator(".policy fieldset input").first().isDisabled());
  await p.goto(base + "demo/agreements");
  await p
    .getByText("Cedar Processing Agreement", { exact: false })
    .first()
    .click();
  await p.locator(".clauseButton").first().click();
  await p.locator(".clauseButton[aria-expanded=true]").waitFor();
  await p
    .getByText(/Version history/)
    .first()
    .click();
  await button("Compare with v1").click();
  await p.locator(".comparison .minus").first().waitFor();
  console.log("Playbook, reader, clause inspection and comparison passed");
  await p.locator(".inspection .row").first().click();
  await button("Locate evidence").click();
  const url = p.url();
  await p.locator(".inspection select").last().selectOption("ACCEPTED");
  await button("Record decision").click();
  await button("Confirm decision").click();
  await p.getByText(/Decision recorded/).waitFor();
  await p.reload();
  await p.getByText(/Decision recorded/).waitFor();
  await p
    .locator("#history")
    .getByText(/Simulated review/)
    .first()
    .waitFor();
  const mobile = await visitor(390);
  await fits(mobile);
  await mobile.getByLabel("Open navigation").click();
  await mobile.keyboard.press("Escape");
  await mobile.goto(url);
  await mobile.getByRole("button", { name: "Record decision" }).waitFor();
  await fits(mobile);
  await mobile.close();
  console.log(
    "Demo review, timeline, reload, isolated mobile visitor and navigation passed",
  );
  await button("Reset Demo").click();
  await button("Clear decisions").click();
  await p.waitForURL(base + "demo/");
  await p.goto(url);
  await button("Record decision").waitFor();
  assert.equal(
    await p
      .locator("#history")
      .getByText(/Simulated review/)
      .count(),
    0,
  );
  for (const path of ["users", "new"]) {
    await p.goto(base + "demo/" + path);
    await p.getByText("Page unavailable.").waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Reset, denied admin/upload routes and no API or external requests passed",
  );
} finally {
  await browser.close();
  if (local) await local.close();
}
