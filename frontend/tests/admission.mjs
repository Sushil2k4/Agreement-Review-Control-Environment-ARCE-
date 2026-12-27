import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.loadEnvFile("../.env");
process.loadEnvFile("../.local/fresh31.env");
const {
  FRESH_EMAIL,
  FRESH_ID,
  CLERK_SECRET_KEY,
  VITE_CLERK_PUBLISHABLE_KEY,
  CLERK_TEST_ADMIN_EMAIL,
} = process.env;
assert(
  CLERK_SECRET_KEY.startsWith("sk_test_") &&
    FRESH_EMAIL.endsWith("+clerk_test@example.com"),
);
process.env.CLERK_PUBLISHABLE_KEY = VITE_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ dotenv: false });
const root = "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome" });
async function login(emailAddress) {
  const p = await browser.newPage();
  await setupClerkTestingToken({ page: p });
  await p.goto(root + "/sign-in");
  await clerk.loaded({ page: p });
  await clerk.signIn({ page: p, emailAddress });
  await p.goto(root);
  return p;
}
try {
  const guest = await login(FRESH_EMAIL);
  const denied = () => guest.getByText(/ARCE access denied/).waitFor();
  await denied();
  assert.equal(await guest.locator("article small").textContent(), FRESH_ID);
  console.log("Initial denial confirmed");
  const admin = await login(CLERK_TEST_ADMIN_EMAIL);
  await admin.getByRole("link", { name: "Access" }).click();
  await admin.getByText(/Verified \d+ events/).waitFor();
  const admit = async (status) => {
    await admin.getByLabel("Verified Clerk user ID").fill(FRESH_ID);
    const pending = admin.waitForResponse(
      (r) => r.url().endsWith("/users") && r.request().method() === "POST",
    );
    await admin.getByText("Grant access").click();
    assert.equal((await pending).status(), status);
  };
  await admit(201);
  const row = admin.locator(".members article").filter({ hasText: FRESH_ID });
  await row.waitFor();
  assert.equal(await row.getByRole("combobox").inputValue(), "READ_ONLY");
  await guest.getByRole("button", { name: "Retry" }).click();
  await guest.getByText("Review queue").waitFor();
  assert.equal(await guest.getByText("New agreement").count(), 0);
  await admit(409);
  console.log("Read-only default and duplicate refusal confirmed");
  await row.getByRole("combobox").selectOption("REVIEWER");
  await row.locator("small").filter({ hasText: "REVIEWER" }).waitFor();
  await guest.reload();
  await guest.getByText("New agreement").waitFor();
  for (const action of ["Disable", "Activate"]) {
    await row.getByText(action, { exact: true }).click();
    const pending = admin.waitForResponse(
      (r) => r.request().method() === "PUT",
    );
    await admin.getByText("Confirm change").click();
    assert.equal((await pending).status(), 200);
    await guest.reload();
    if (action === "Disable") await denied();
    else await guest.getByText("New agreement").waitFor();
  }
  await admin.reload();
  await admin.getByText(/Verified \d+ events/).waitFor();
  await admin
    .getByText(/Admit · Acceptance Reviewer/)
    .first()
    .waitFor();
  console.log("Reviewer, disable, reinstate and audit passed");
  await clerk.signOut({ page: guest });
  await clerk.signOut({ page: admin });
} finally {
  await browser.close();
}
