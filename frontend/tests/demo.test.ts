import { it, expect } from "vitest";
import { sandbox } from "../src/demo";
import { collection, issue, overview } from "../src/api";

it("keeps decisions tab-local, recalculates counts and resets", () => {
  sessionStorage.clear();
  const { read, reset } = sandbox(sessionStorage);
  const stats = () => overview.parse(read("overview"));
  const before = stats();
  const f = collection(issue).parse(read("findings?severity=Low&status=OPEN"))
    .items[0];
  const path = "findings/" + f.id + "/review";
  expect(() =>
    read(path, { status: "REJECTED", justification: " " }),
  ).toThrow();
  read(path, { status: "ACCEPTED", justification: null });
  expect(() =>
    read(path, { status: "IN_REVIEW", justification: null }),
  ).toThrow();
  expect(stats().open).toBe(before.open - 1);
  expect(stats().awaiting).toBe(before.awaiting - 1);
  expect(stats().activity[0].finding_id).toBe(f.id);
  expect(overview.parse(sandbox(sessionStorage).read("overview"))).toEqual(stats());
  expect(overview.parse(sandbox().read("overview"))).toEqual(before);
  reset();
  expect(overview.parse(sandbox(sessionStorage).read("overview"))).toEqual(before);
});

it("denies administration, historical decisions and arbitrary writes", () => {
  const { read } = sandbox();
  for (const path of ["users", "auth/me", "audit/verify", "users/history"])
    expect(() => read(path)).toThrow();
  for (const path of [
    "contracts",
    "users",
    "policies",
    "contracts/x/documents",
  ])
    expect(() => read(path, {})).toThrow();
  const c = overview.parse(read("overview")).activity[0].contract_id;
  const report = read("contracts/" + c + "/versions/2/compare") as {
    previous: { id: string }[];
  };
  for (const old of report.previous)
    expect(() =>
      read("findings/" + old.id + "/review", {
        status: "ACCEPTED",
        justification: null,
      }),
    ).toThrow();
});
