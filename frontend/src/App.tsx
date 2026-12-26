import { useState } from "react";
import { Routes, Route, NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Files,
  BookOpen,
  TriangleAlert,
  Layers,
  Plus,
  ArrowUpRight,
  FileSearch,
  Clock3,
  Flag,
} from "lucide-react";
import {
  agreement,
  overview,
  issue,
  policy,
  useRead,
  useWrite,
  useList,
  request,
  type Agreement,
} from "./api";
import { Badge, State, Pager, Select, Timeline, stamp } from "./shared";
import Workspace from "./Workspace";
import { useForm } from "react-hook-form";

function Register({
  rows,
  compact = false,
}: {
  rows: Agreement[];
  compact?: boolean;
}) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Agreement</th>
            {!compact && (
              <>
                <th>Counterparties</th>
                <th>Effective</th>
              </>
            )}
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
                <small>{r.id.slice(0, 8).toUpperCase()}</small>
              </td>
              {!compact && (
                <>
                  <td>{r.parties || "—"}</td>
                  <td>{r.effective || "—"}</td>
                </>
              )}
              <td>
                <Badge value={r.status} />
              </td>
              <td>{r.finding_count}</td>
              <td>{stamp(r.updated)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Home() {
  const stats = useRead("overview", overview);
  const queue = useList("contracts", agreement, 0, {
    status: "AWAITING_REVIEW",
  });
  return (
    <>
      <h1>Review overview</h1>
      <State query={stats}>
        {(s) => (
          <>
            <div className="metrics">
              {(
                [
                  ["Total agreements", s.agreements, Files, "agreements"],
                  [
                    "Awaiting review",
                    s.awaiting,
                    Clock3,
                    "agreements?status=AWAITING_REVIEW",
                  ],
                  ["Open findings", s.open, Flag, "findings?status=OPEN"],
                  [
                    "High severity · open",
                    s.high,
                    TriangleAlert,
                    "findings?severity=High&status=OPEN",
                  ],
                ] as const
              ).map(([label, n, Icon, path]) => (
                <Link key={label} to={"/" + path}>
                  <Icon size={19} />
                  {label}
                  <strong>{n}</strong>
                </Link>
              ))}
            </div>
            <div className="dashboard">
              <div>
                <section>
                  <h2>
                    Review queue
                    <Link to="/agreements">
                      All agreements <ArrowUpRight size={15} />
                    </Link>
                  </h2>
                  <State query={queue}>
                    {(d) =>
                      d.total ? (
                        <Register rows={d.items.slice(0, 5)} compact />
                      ) : (
                        <p>No agreements awaiting review.</p>
                      )
                    }
                  </State>
                </section>
                <section>
                  <h2>Recently reviewed</h2>
                  {s.recent.length ? (
                    <Register rows={s.recent} compact />
                  ) : (
                    <p>Completed reviews will appear here.</p>
                  )}
                </section>
              </div>
              <section>
                <h2>Recent activity</h2>
                {s.activity.length ? (
                  <Timeline items={s.activity} />
                ) : (
                  <p>No review decisions recorded.</p>
                )}
              </section>
            </div>
          </>
        )}
      </State>
    </>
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
      <section className="max-w-xl">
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
        </div>
        <State query={data}>
          {(d) => (
            <>
              <Register rows={d.items} />
              <Pager page={page} set={set} total={d.total} />
            </>
          )}
        </State>
      </section>
    </>
  );
}
function Findings() {
  const [filters, filter] = useState<Record<string, string>>(
      Object.fromEntries(new URLSearchParams(location.search)),
    ),
    [page, set] = useState(0);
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
      <section>
        <div className="tools">
          {Object.entries(options).map(([key, list]) => (
            <Select
              initial={filters[key]}
              key={key}
              name={"Any " + key}
              values={list}
              onChange={(v) => {
                filter({ ...filters, [key]: v });
                set(0);
              }}
            />
          ))}
        </div>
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
                        <td>{f.contract_id.slice(0, 8)}</td>
                        <td>{f.category}</td>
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
                <details key={id + p.version}>
                  <summary>
                    {p.name} · {p.code} v{p.version}{" "}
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
import { Session, Account, Users, useMember } from "./Session";
export default function App() {
  return (
    <Session>
      <Shell />
    </Session>
  );
}
function Shell() {
  const member = useMember();
  return (
    <>
      <header>
        <nav>
          <Link className="brand" to="/">
            <Layers />
            ARCE
          </Link>
          {(
            [
              ["Overview", "/", LayoutDashboard],
              ["Agreements", "/agreements", Files],
              ["Findings", "/findings", FileSearch],
              ["Playbook", "/policies", BookOpen],
            ] as const
          ).map(([name, path, Icon]) => (
            <NavLink key={path} to={path}>
              <Icon size={16} />
              {name}
            </NavLink>
          ))}
          {member?.role === "ADMIN" && <NavLink to="/users">Access</NavLink>}
          <Account />
        </nav>
      </header>
      <main>
        <div className="top">
          <small>Agreement Review &amp; Control Environment</small>
          {member?.role !== "READ_ONLY" && (
            <Link className="primary" to="/new">
              <Plus size={16} />
              New agreement
            </Link>
          )}
        </div>
        <Routes>
          <Route path="/" element={<Home />} />
          {member?.role === "ADMIN" && (
            <Route path="/users" element={<Users />} />
          )}
          {member?.role !== "READ_ONLY" && (
            <Route path="/new" element={<New />} />
          )}
          <Route path="/agreements" element={<Agreements />} />
          <Route path="/agreements/:id" element={<Workspace />} />
          <Route path="/findings" element={<Findings />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="*" element={<p>Page unavailable.</p>} />
        </Routes>
      </main>
    </>
  );
}
