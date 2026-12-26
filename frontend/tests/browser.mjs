import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("../.local", { recursive: true });
const root = process.env.ARCE_CHECK_ORIGIN || "http://localhost:8131";
assert(["http://localhost:5173", "http://localhost:8131"].includes(root));
process.loadEnvFile("../.env");
assert(process.env.CLERK_SECRET_KEY?.startsWith("sk_test_"));
process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ dotenv: false });

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(35000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("response", (r) => {
    if (r.url().startsWith(root + "/api/") && r.status() >= 400)
      console.log("API", r.status(), new URL(r.url()).pathname);
  });
  await setupClerkTestingToken({ page });
  async function login(role) {
    await page.goto(root + "/sign-in");
    await clerk.loaded({ page });
    const emailAddress =
      process.env["CLERK_TEST_" + role.toUpperCase() + "_EMAIL"];
    assert(emailAddress, "Set the three CLERK_TEST_*_EMAIL values");
    await clerk.signIn({ page, emailAddress });
    await page.goto(root);
    await page.getByText("Review queue").waitFor();
    console.log("Authenticated", role);
  }
  async function logout() {
    const prior = await page.evaluate(() => window.Clerk.session.getToken());
    await clerk.signOut({ page });
    const revoked = await page.request.get(root + "/api/v1/auth/me", {
      headers: { Authorization: "Bearer " + prior },
    });
    assert.equal(
      revoked.status(),
      401,
      "Clerk sign-out must revoke outstanding credentials",
    );
    await page.goto(root);
    await page.waitForURL(/\/sign-in/);
  }
  await login("admin");
  await page.getByRole("link", { name: "Access", exact: true }).click();
  await page.getByText(/Verified \d+ events/).waitFor();
  await page.getByText("Members", { exact: true }).waitFor();
  await page.locator("article").first().waitFor();
  for (const role of ["REVIEWER", "READER"]) {
    const id = process.env["CLERK_TEST_" + role + "_ID"];
    assert(id, "Set test subject IDs");
    const row = page.locator("article").filter({ hasText: id });
    if (!(await row.count())) {
      await page.getByLabel("Verified Clerk user ID").fill(id);
      await page.getByRole("button", { name: "Grant access" }).click();
      await row.waitFor();
    }
    if (
      role === "REVIEWER" &&
      (await row.getByRole("combobox").inputValue()) === "READ_ONLY"
    ) {
      await Promise.all([
        page.waitForResponse(
          (r) => r.request().method() === "PUT" && r.status() === 200,
        ),
        row.getByRole("combobox").selectOption("REVIEWER"),
      ]);
    }
  }
  await logout();
  await login("reviewer");
  assert.equal(
    await page.getByRole("link", { name: "Access", exact: true }).count(),
    0,
  );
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

  await page
    .getByRole("combobox", { name: "Decision", exact: true })
    .selectOption("OVERRIDDEN");
  await page
    .getByLabel("Justification", { exact: false })
    .fill("Fictional pilot exception for testing only");
  await page.getByRole("button", { name: "Record decision" }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByText("Decision recorded", { exact: false }).waitFor();
  await page.reload();
  await page.getByText("Fictional pilot exception for testing only").waitFor();
  await page.locator(".meta").getByText("reviewed", { exact: true }).waitFor();
  await page.screenshot({ path: "../.local/workspace.png", fullPage: true });
  const original = page.url();
  await page.getByText("Upload new version").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "revised.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      buffer.toString().replace("12 calendar", "18 calendar"),
    ),
  });
  await page.getByRole("button", { name: "Upload and analyze" }).click();
  await page.getByText("Compare v1 → v2").waitFor();
  await page.getByText("modified", { exact: true }).waitFor();
  await page
    .getByText("Current snapshot · v2", { exact: false })
    .first()
    .waitFor();
  await page.screenshot({ path: "../.local/diff.png", fullPage: true });
  await page.goto(original);
  await page.getByText("Historical outcome · OVERRIDDEN").waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Record decision" }).count(),
    0,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await logout();
  await login("reader");
  assert.equal(await page.getByText("New agreement").count(), 0);
  await logout();
  await login("admin");
  await page.getByRole("link", { name: "Access", exact: true }).click();
  await page.getByText(/Verified \d+ events/).waitFor();
  await logout();

  assert.deepEqual(errors, []);
  console.log(
    "PASS upload, analysis, evidence, override, reload, audit and mobile width",
    page.url(),
  );
} finally {
  await browser.close();
}
