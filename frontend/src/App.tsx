import Home, { Risk } from "./Dashboard";
import { useState } from "react";
import {
  Routes,
  Route,
  useSearchParams,
  Link,
  useNavigate,
} from "react-router-dom";
import { NotebookPen, ShieldCheck } from "lucide-react";
import "./register.css";
import {
  demoMode,
  agreement,
  issue,
  policy,
  useWrite,
  useList,
  request,
  type Agreement,
} from "./api";
import { Badge, State, Pager, Select, stamp } from "./shared";
import { useAppearance } from "./theme";
import { Shell } from "./Shell";
import { lazy, Suspense } from "react";
const Users = lazy(() => import("./Users"));
const Workspace = lazy(() => import("./Workspace"));
import { useForm } from "react-hook-form";

function Register({ rows }: { rows: Agreement[] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Agreement</th>

            <>
              <th>Counterparties</th>
              <th>Effective</th>
            </>
            <th>Review status</th>
            <th>Findings</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link to={"/agreements/" + r.id}>{r.name}</Link>
                <small>
                  v{r.revision} · {r.id.slice(0, 8).toUpperCase()}
                </small>
              </td>

              <>
                <td>{r.parties || "—"}</td>
                <td data-label="Effective">{r.effective || "—"}</td>
              </>
              <td>
                <Badge value={r.status} />
              </td>
              <td data-label="Findings">{r.finding_count}</td>
              <td data-label="Updated">{stamp(r.updated)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function New() {
  const navigate = useNavigate();
  const { register, handleSubmit } = useForm<{ name: string }>();
  const create = useWrite((body: { name: string }) =>
    request("contracts", agreement, body),
  );
  return (
    <>
      <h1>New agreement</h1>
      <section className="createForm">
        <div className="formIntro">
          <NotebookPen />
          <h2>Draft details</h2>
          <p>
            Give the agreement a recognizable name. You can attach up to eight
            source files before analysis.
          </p>
        </div>
        <form
          onSubmit={handleSubmit((body) =>
            create.mutate(body, {
              onSuccess: (c) => navigate("/agreements/" + c.id),
            }),
          )}
        >
          <label>
            Agreement name
            <input required maxLength={180} {...register("name")} />
          </label>
          <p>Create a draft, then attach one or more PDF or TXT documents.</p>
          <button disabled={create.isPending} className="primary">
            Create draft
          </button>
          {create.error && <p role="alert">{create.error.message}</p>}
        </form>
      </section>
    </>
  );
}
function Agreements() {
  const [sort, sortBy] = useState("updated");
  const [q, search] = useState(""),
    [status, filter] = useState(
      new URLSearchParams(location.search).get("status") || "",
    ),
    [page, set] = useState(0);
  const data = useList("contracts", agreement, page, { q, status });
  return (
    <>
      <h1>Agreement register</h1>
      <section>
        <div className="tools">
          <input
            type="search"
            placeholder="Search name or party"
            aria-label="Search"
            onChange={(e) => {
              search(e.target.value);
              set(0);
            }}
          />
          <Select
            initial={status}
            name="All statuses"
            values={["DRAFT", "AWAITING_REVIEW", "REVIEWED", "NO_FLAGS"]}
            onChange={(s) => {
              filter(s);
              set(0);
            }}
          />
          <select
            aria-label="Sort this page"
            onChange={(e) => sortBy(e.target.value)}
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name · this page</option>
            <option value="findings">Most findings · this page</option>
          </select>
          <small>{data.data?.total ?? "…"} agreements</small>
        </div>
        <State query={data}>
          {(d) => (
            <>
              <Register
                rows={[...d.items].sort((a, b) =>
                  sort === "name"
                    ? a.name.localeCompare(b.name)
                    : sort === "findings"
                      ? b.finding_count - a.finding_count
                      : 0,
                )}
              />
              <Pager page={page} set={set} total={d.total} />
            </>
          )}
        </State>
      </section>
    </>
  );
}
function Findings() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(
    ["severity", "category", "status"].map((k) => [k, params.get(k) || ""]),
  );
  const [page, set] = useState(0);
  const filter = (obj: Record<string, string>) => {
    setParams(Object.fromEntries(Object.entries(obj).filter(([, v]) => v)));
    set(0);
  };
  const data = useList("findings", issue, page, filters);
  const options = {
    severity: ["High", "Medium", "Low"],
    category: [
      "Termination",
      "Confidentiality",
      "Liability",
      "Indemnification",
      "Data Protection",
      "Governing Law",
      "Dispute Resolution",
      "Audit Rights",
      "Payment Terms",
      "Renewal",
      "Other",
    ],
    status: [
      "OPEN",
      "PENDING",
      "IN_REVIEW",
      "ACCEPTED",
      "REJECTED",
      "OVERRIDDEN",
    ],
  };
  return (
    <>
      <h1>Findings register</h1>
      <div className="riskFilters">
        <Risk
          status={filters.status}
          category={filters.category}
          selected={filters.severity}
          onSelect={(severity) =>
            filter({
              ...filters,
              severity: filters.severity === severity ? "" : severity,
            })
          }
        />
        <section>
          <h2>
            Inspect findings
            <button onClick={() => filter({})}>Reset filters</button>
          </h2>
          <p>
            Compare severities across the selected category and status. Choose a
            severity to narrow the results.
          </p>
          <div className="tools">
            {Object.entries(options).map(([key, list]) => (
              <Select
                initial={filters[key]}
                key={key + filters[key]}
                name={"Any " + key}
                values={list}
                onChange={(v) => {
                  filter({ ...filters, [key]: v });
                  set(0);
                }}
              />
            ))}
          </div>
        </section>
      </div>
      <section>
        <h2>
          Matching findings <small>{data.data?.total ?? "…"} records</small>
        </h2>
        <State query={data}>
          {(d) => (
            <>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Finding</th>
                      <th>Agreement</th>
                      <th>Category</th>
                      <th>Severity</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((f) => (
                      <tr key={f.id}>
                        <td>
                          <Link
                            to={
                              "/agreements/" +
                              f.contract_id +
                              "?finding=" +
                              f.id
                            }
                          >
                            {f.description}
                          </Link>
                          <small>{f.policy_ref}</small>
                        </td>
                        <td>
                          <Link to={"/agreements/" + f.contract_id}>
                            {f.contract_id.slice(0, 8)}
                          </Link>
                        </td>
                        <td data-label="Category">{f.category}</td>
                        <td>
                          <Badge value={f.severity} />
                        </td>
                        <td>
                          <Badge value={f.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={page} set={set} total={d.total} />
            </>
          )}
        </State>
      </section>
    </>
  );
}
function Policies() {
  const member = useMember();
  const [page, set] = useState(0);
  const data = useList("policies", policy, page);
  const edit = useWrite(({ id, body }: { id: string; body: unknown }) =>
    request("policies/" + id, policy, body, "PUT"),
  );
  return (
    <>
      <h1>Policy playbook</h1>
      <p>Illustrative controls only. Edits apply to future analyses.</p>
      {edit.error && <p role="alert">{edit.error.message}</p>}
      {edit.isSuccess && <p role="status">Policy saved.</p>}
      <section>
        <State query={data}>
          {(d) => (
            <>
              {d.items.map(({ id, ...p }) => (
                <details className="policy" key={id + p.version}>
                  <summary>
                    <ShieldCheck size={17} /> {p.name}{" "}
                    <span>
                      {p.code} · v{p.version}
                    </span>{" "}
                    <Badge value={p.active ? p.severity : "Inactive"} />
                  </summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      edit.mutate({
                        id,
                        body: {
                          ...p,
                          requirement: form.get("requirement"),
                          active: form.has("active"),
                          threshold: p.threshold
                            ? Number(form.get("threshold"))
                            : null,
                          severity: form.get("severity"),
                        },
                      });
                    }}
                  >
                    <fieldset disabled={member?.role !== "ADMIN"}>
                      <label>
                        Requirement notes
                        <input
                          required
                          name="requirement"
                          defaultValue={p.requirement}
                        />
                      </label>
                      {p.threshold && (
                        <label>
                          Minimum {p.kind === "cap" ? "USD" : "days"}
                          <input
                            name="threshold"
                            type="number"
                            min="1"
                            required
                            defaultValue={p.threshold}
                          />
                        </label>
                      )}
                      <label>
                        Severity
                        <select name="severity" defaultValue={p.severity}>
                          {["Low", "Medium", "High"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          name="active"
                          defaultChecked={p.active}
                        />{" "}
                        Active
                      </label>
                      <button disabled={edit.isPending}>Save revision</button>
                    </fieldset>
                  </form>
                </details>
              ))}
              <Pager page={page} set={set} total={d.total} />
            </>
          )}
        </State>
      </section>
    </>
  );
}
import { Session, useMember } from "./Session";
export default function App() {
  useAppearance();
  return (
    <Session>
      <RoutesView />
    </Session>
  );
}
export function RoutesView() {
  const member = useMember();
  return (
    <Shell>
      <Suspense fallback={<p role="status">Opening document…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          {member?.role === "ADMIN" && (
            <Route path="/users" element={<Users />} />
          )}
          {!demoMode && member?.role !== "READ_ONLY" && (
            <Route path="/new" element={<New />} />
          )}
          <Route path="/agreements" element={<Agreements />} />
          <Route path="/agreements/:id" element={<Workspace />} />
          <Route path="/findings" element={<Findings />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="*" element={<p>Page unavailable.</p>} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
