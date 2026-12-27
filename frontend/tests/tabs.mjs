import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.loadEnvFile("../.env");
const root = "http://localhost:5173";
assert(process.env.CLERK_SECRET_KEY.startsWith("sk_test_"));
process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ dotenv: false });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  for (const page of [first, second]) await setupClerkTestingToken({ page });
  await first.goto(root + "/agreements");
  await first.waitForURL(/sign-in/);
  await clerk.loaded({ page: first });
  await clerk.signIn({
    page: first,
    emailAddress: process.env.CLERK_TEST_READER_EMAIL,
  });
  await first.goto(root + "/agreements");
  await first.locator("td a").first().waitFor();
  await second.goto(root + "/findings");
  await second.locator("td a").first().waitFor();
  await first.bringToFront();
  await clerk.signOut({ page: first });
  await second.bringToFront();
  await second.waitForURL(/sign-in/, { timeout: 30000 });
  assert.equal(await second.locator("td a").count(), 0);
  await second.reload();
  await second.locator(".cl-signIn-root").waitFor();
  console.log("Multi-tab sign-out and protected deep link passed");
} finally {
  await browser.close();
}
