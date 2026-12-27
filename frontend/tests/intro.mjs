import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 760 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push("shader");
  });
  // Exercise slow session discovery while still loading the real app bundle.
  const release = Promise.withResolvers();
  await page.route(/clerk.*\.js/, async (r) => {
    await release.promise;
    await r.continue();
  });
  await page.goto("http://localhost:8131/sign-in", { waitUntil: "commit" });
  await page.waitForSelector(".boot canvas[style*='opacity: 1']");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "../docs/v3.2/opening.jpg", quality: 90 });
  await page.getByRole("button", { name: "Skip animation" }).click();
  assert.equal(await page.locator(".boot canvas").count(), 0);
  release.resolve();
  await page.locator(".cl-signIn-root").waitFor();
  await page.reload({ waitUntil: "commit" });
  await page.locator(".cl-signIn-root").waitFor();
  assert.deepEqual(errors, []);
  console.log("Opening, skip, Clerk and repeat entry passed");
} finally {
  await browser.close();
}
