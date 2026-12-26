import { readFileSync, writeFileSync } from "node:fs";
const key = process.env.VITE_CLERK_PUBLISHABLE_KEY || "";
let origin = "";
if (key) {
  const host = Buffer.from(key.replace(/^pk_(test|live)_/, ""), "base64url")
    .toString()
    .replace(/\$$/, "");
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host))
    throw Error("Invalid Clerk publishable key");
  origin = "https://" + host;
}
writeFileSync(
  "nginx.conf",
  readFileSync("nginx.conf", "utf8").replaceAll("__CLERK__", origin),
);
