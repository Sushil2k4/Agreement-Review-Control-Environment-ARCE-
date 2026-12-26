import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("../.local", { recursive: true });
const root = "http://127.0.0.1:8131";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(root);
  await page.getByText("Review queue").waitFor();
  await page.screenshot({ path: "../.local/dashboard.png" });
  await page.getByRole("link", { name: "New agreement" }).click();
  const name = "Linden Hosting Agreement " + Date.now();
  await page.getByLabel("Agreement name").fill(name);
  await page.getByText("Create draft").click();
  const sample = await readFile("../sample_data/harbor.txt", "utf8");
  const buffer = Buffer.from(
    sample
      .replace("30 calendar", "12 calendar")
      .replace("Harbor Hosting Agreement", name)
      .replaceAll("Harbor Cloud", "Linden Cloud"),
  );
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "linden.txt", mimeType: "text/plain", buffer });
  await page.getByText("Upload document").click();
  await page.getByText("Uploaded linden.txt").waitFor();
  await page.getByText("Run analysis").click();
  await page.getByText("Notice period below minimum").click();
  await page.locator(".highlight").waitFor();
  await page
    .locator("article small")
    .filter({ hasText: "3 · Payment Terms" })
    .waitFor();
  await page.getByLabel("Reviewer ID").fill("Demo reviewer");
  await page.getByRole("combobox").selectOption("OVERRIDDEN");
  await page
    .getByLabel("Justification", { exact: false })
    .fill("Fictional pilot exception for testing only");
  await page.getByRole("button", { name: "Record decision" }).click();
  await page.getByText("Decision recorded", { exact: false }).waitFor();
  await page.reload();
  await page.getByText("Fictional pilot exception for testing only").waitFor();
  await page.getByText("reviewed", { exact: true }).waitFor();
  await page.screenshot({ path: "../.local/workspace.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS upload, analysis, evidence, override, reload, audit and mobile width",
    page.url(),
  );
} finally {
  await browser.close();
}
