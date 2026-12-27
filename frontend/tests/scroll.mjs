import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { chromium } from "playwright";
import assert from "node:assert/strict";

process.loadEnvFile("../.env");
assert(process.env.CLERK_SECRET_KEY?.startsWith("sk_test_"));
process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ dotenv: false });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 640 } });
page.setDefaultTimeout(45000);
const root = "http://localhost:5173";

try {
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(root))
      console.log("HTTP", r.status());
  });
  await setupClerkTestingToken({ page });
  await page.goto(root + "/sign-in");
  await page.locator(".cl-signIn-root").waitFor();
  await clerk.signIn({
    page,
    emailAddress: process.env.CLERK_TEST_ADMIN_EMAIL,
  });
  await page.goto(root);
  const model = page.locator(".model");
  await page.waitForSelector(".model canvas[style*='opacity: 1']");
  await page.locator(".legend button").first().waitFor();
  await page.waitForTimeout(1500);
  const span = await model.evaluate((m) =>
    Math.min(
      m.querySelector("canvas").clientHeight * 0.84,
      document.documentElement.scrollHeight - innerHeight,
    ),
  );
  assert(span > 10);
  async function scroll(progress) {
    await page.evaluate((y) => window.scrollTo(0, y), span * progress);
    await page.waitForTimeout(950);
    return model.evaluate((m) => Number(m.style.getPropertyValue("--depth")));
  }
  const initial = await scroll(0);
  assert.equal(initial, 0);
  assert((await scroll(0.6)) > 0.95);
  // Crop to the illustration only. No names, counts or document text.
  await model.locator("canvas").screenshot({ path: "../.local/layers32.jpg" });
  await page.evaluate(() => {
    for (const y of [10, 270, 50, 160, 0]) scrollTo(0, y);
  });
  assert.equal(await scroll(0), 0);
  for (const i of [0, 1, 2]) {
    await page.locator(".legend button").nth(i).focus();
    await page.waitForSelector('.model[data-level="' + i + '"]');
  }
  await page.locator(".finder").focus();
  await model.locator("canvas").hover();
  await model.locator("span").waitFor();
  const level = Number(await model.getAttribute("data-level"));
  assert(level >= 0);
  await page.mouse.click(
    ...(await model.evaluate((m) => {
      const r = m.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })),
  );
  await page.waitForURL(/findings.*severity=/);
  assert.equal(new URL(page.url()).searchParams.get("status"), "OPEN");
  await page.goBack();
  await model.waitFor();
  console.log(
    "Native scroll, reversal, keyboard layers, pointer selection and findings return passed",
  );
} finally {
  await browser.close();
}
