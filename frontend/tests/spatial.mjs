// Run against the locally built web service. Only the public stage is captured.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.name));
const root = "http://localhost:8131/";
const stage = page.locator(".stage");
const frame = page.locator(".stage canvas");
async function snap(name) {
  await page.waitForTimeout(1250);
  return stage.screenshot({
    path: "../docs/v3.2/" + name + ".jpg",
    quality: 87,
  });
}
try {
  await page.goto(root + "sign-in", { waitUntil: "domcontentloaded" });
  await page.locator(".cl-signIn-root").waitFor();
  await page.waitForSelector(".stage canvas[style*='opacity: 1']");
  const a = await snap("entrance");
  await page.mouse.move(135, 225);
  await page.mouse.move(480, 320, { steps: 8 });
  const b = await snap("spotlight");
  assert(!a.equals(b));
  await page.getByLabel("Switch to light", { exact: true }).click();
  await snap("porcelain");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stage.locator(".replica").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForSelector(".stage canvas[style*='opacity: 1']");
  for (const width of [1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.goto(root + "sign-up");
  await page.locator(".cl-signUp-root").waitFor();
  assert.equal(await frame.count(), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Sign in, lighting, theme, reduced motion, resize and sign up passed",
  );
} finally {
  await browser.close();
}
