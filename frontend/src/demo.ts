import { z } from "zod";
import seed from "./demo.json";

const key = "arce-demo-reviews-v1";
const decision = z
  .object({
    status: z.enum(["IN_REVIEW", "ACCEPTED", "REJECTED", "OVERRIDDEN"]),
    justification: z.string().trim().max(2000).nullable(),
  })
  .strict();
const action = z.object({
  id: z.string(),
  at: z.string().datetime(),
  body: decision,
});
const open = (f: { status: string }) =>
  ["PENDING", "IN_REVIEW"].includes(f.status);
const unsupported = () => {
  throw new Error("Unavailable in the demo workspace.");
};

export function sandbox(storage?: Storage) {
  const data = structuredClone(seed);
  const { contracts, findings, versions, clauses } = data;
  const events: (Omit<(typeof seed.events)[number], "justification"> & {
    justification: string | null;
  })[] = data.events;
  const current = (f: { version_id: string }) =>
    versions.some(
      (v) =>
        v.id === f.version_id &&
        contracts.some(
          (c) => c.id === v.contract_id && c.revision === v.number,
        ),
    );
  const actions: z.infer<typeof action>[] = [];

  function apply(change: z.infer<typeof action>) {
    const {
      id,
      at,
      body: { status, justification },
    } = change;
    const f = findings.find((f) => f.id === id);
    if (!f || !current(f) || !open(f) || f.status === status)
      return unsupported();
    if (["REJECTED", "OVERRIDDEN"].includes(status) && !justification)
      throw new Error("Enter a justification for this decision.");
    const c = contracts.find((c) => c.id === f.contract_id)!;
    events.push({
      id: "demo-" + events.length,
      created_at: at,
      sequence: events.length + 1,
      actor: "Demo reviewer",
      actor_id: "demo",
      action: "Simulated review",
      previous: f.status,
      current: status,
      justification,
      contract_id: c.id,
      version_id: f.version_id,
      finding_id: f.id,
      event_hash: "",
      previous_hash: "",
    });
    f.status = status;
    c.updated = at;
    if (!findings.some((row) => row.version_id === f.version_id && open(row))) {
      c.status = "REVIEWED";
      versions.find((v) => v.id === f.version_id)!.status = "REVIEWED";
    }
    actions.push(change);
    return f;
  }
  try {
    const saved = z
      .array(action)
      .max(2 * findings.length)
      .parse(JSON.parse(storage?.getItem(key) ?? "[]"));
    for (const entry of saved) apply(entry);
  } catch {
    /* Ignore invalid or unavailable browser storage. */
  }

  function read(path: string, body?: unknown, method = "POST"): unknown {
    const [route, query] = path.split("?");
    const params = new URLSearchParams(query);
    const [kind, id, child, n, op, ...rest] = route.split("/");
    const filter = (k: string, v: string) =>
      !params.get(k) || params.get(k) === v;
    const list = (rows: unknown[]) => {
      const start = Number(params.get("offset") || 0);
      return {
        items: rows.slice(start, start + Number(params.get("limit") || 20)),
        total: rows.length,
      };
    };
    if (body !== undefined) {
      if (method !== "POST" || !id || route !== "findings/" + id + "/review")
        return unsupported();
      const result = apply({
        id,
        at: new Date().toISOString(),
        body: decision.parse(body),
      });
      try {
        storage?.setItem(key, JSON.stringify(actions));
      } catch {
        /* In-memory fallback. */
      }
      return result;
    }
    const active = findings.filter(current);
    if (route === "overview") {
      const pending = active.filter(open);
      return {
        agreements: contracts.length,
        awaiting: contracts.filter((c) => c.status === "AWAITING_REVIEW")
          .length,
        open: pending.length,
        high: pending.filter((f) => f.severity === "High").length,
        recent: contracts
          .filter((c) => c.status === "REVIEWED")
          .sort((a, b) => b.updated.localeCompare(a.updated))
          .slice(0, 5),
        activity: events.slice(-6).reverse(),
      };
    }
    if (route === "contracts") {
      const q = params.get("q")?.toLowerCase() || "";
      return list(
        contracts
          .filter(
            (c) =>
              filter("status", c.status) &&
              (c.name + " " + c.parties).toLowerCase().includes(q),
          )
          .sort((a, b) => b.updated.localeCompare(a.updated)),
      );
    }
    if (route === "policies") return list(data.policies);
    if (route === "findings")
      return list(
        (params.get("version_id") ? findings : active).filter(
          (f) =>
            filter("contract_id", f.contract_id) &&
            filter("version_id", f.version_id) &&
            filter("category", f.category) &&
            filter("severity", f.severity) &&
            (params.get("status") === "OPEN"
              ? open(f)
              : filter("status", f.status)),
        ),
      );
    if (kind === "findings" && !child)
      return findings.find((f) => f.id === id) ?? unsupported();
    if (kind === "clauses" && !child)
      return clauses.find((c) => c.id === id) ?? unsupported();
    const contract = contracts.find((c) => c.id === id);
    if (kind !== "contracts" || !contract || rest.length) return unsupported();
    if (!child) return contract;
    if (
      child === "versions" &&
      n === "2" &&
      op === "compare" &&
      contract.revision === 2
    ) {
      const report = Object.values(data.comparisons)[0];
      const refresh = (rows: typeof report.current) =>
        rows.map((row) => findings.find((f) => f.id === row.id) ?? row);
      return {
        ...report,
        current: refresh(report.current),
        new: refresh(report.new),
      };
    }
    if (n) return unsupported();
    if (child === "audit")
      return list(events.filter((e) => e.contract_id === id));
    if (child === "versions")
      return list(
        versions.filter(
          (v) => v.contract_id === id && filter("version_id", v.id),
        ),
      );
    if (child === "clauses")
      return list(
        clauses.filter(
          (c) =>
            c.contract_id === id &&
            (params.get("version_id")
              ? filter("version_id", c.version_id)
              : current(c)),
        ),
      );
    return unsupported();
  }
  return {
    read,
    reset() {
      try {
        storage?.removeItem(key);
      } catch {
        /* Session storage disabled. */
      }
    },
  };
}

let instance: ReturnType<typeof sandbox> | undefined;
export function demo() {
  if (!instance) {
    let storage;
    try {
      storage = window.sessionStorage;
    } catch {
      /* Memory only. */
    }
    instance = sandbox(storage);
  }
  return instance;
}
