import { Drop } from "./Drop";
import "./document.css";
import { useMember } from "./Session";
import { Decision, History } from "./Decision";
import { useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { z } from "zod";
import {
  useRead,
  useWrite,
  request,
  agreement,
  issue,
  clause,
  useList,
  type Agreement,
  type Issue,
} from "./api";
import { State, Badge, Pager } from "./shared";

function Draft({ data }: { data: Agreement }) {
  const path = "contracts/" + data.id;
  const upload = useWrite((file: FormData) =>
    request(path + "/documents", z.object({ filename: z.string() }), file),
  );
  const analyze = useWrite(() => request(path + "/analyze", agreement, {}));
  const busy = upload.isPending || analyze.isPending;
  return (
    <section>
      <h2>Source documents</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          upload.mutate(new FormData(form), { onSuccess: () => form.reset() });
        }}
      >
        <Drop pending={busy} />
        <div className="tools">
          <button disabled={busy}>
            {upload.isPending ? "Uploading…" : "Upload document"}
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || !data.documents?.length}
            onClick={() => analyze.mutate(undefined)}
          >
            {analyze.isPending ? "Analyzing…" : "Run analysis"}
          </button>
        </div>
        <small>
          Running analysis freezes this agreement and its documents.
        </small>
        {upload.isSuccess && (
          <p role="status">Uploaded {upload.data.filename}</p>
        )}
        {(upload.error || analyze.error) && (
          <p role="alert">{(upload.error || analyze.error)?.message}</p>
        )}
      </form>
    </section>
  );
}
function Evidence({
  data,
  selected,
  versionId,
}: {
  data: Agreement;
  selected?: Issue;
  versionId?: string;
}) {
  const [page, set] = useState(0);
  const [search, type] = useState("");
  const [category, choose] = useState("");
  const [active, focus] = useState("");
  const rows = useList(
    "contracts/" + data.id + "/clauses",
    clause,
    page,
    versionId ? { version_id: versionId } : {},
  );
  return (
    <section>
      <h2>Document text</h2>
      <State query={rows}>
        {(d) => (
          <>
            <div className="tools">
              <input
                type="search"
                aria-label="Search clauses on this page"
                placeholder="Find text on this page"
                value={search}
                onChange={(e) => type(e.target.value)}
              />
              <select
                aria-label="Clause category on this page"
                value={category}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All categories</option>
                {Array.from(new Set(d.items.map((x) => x.category))).map(
                  (c) => (
                    <option key={c}>{c}</option>
                  ),
                )}
              </select>
            </div>
            {selected?.clause_id &&
              !d.items.some(
                (x) =>
                  x.id === selected.clause_id && matches(x, search, category),
              ) && <LinkedClause id={selected.clause_id} version={versionId} />}
            {!d.items.some((x) => matches(x, search, category)) && (
              <p>No clauses match on this page.</p>
            )}
            {d.items
              .filter((x) => matches(x, search, category))
              .map((x) => (
                <article
                  key={x.id}
                  className={
                    (selected?.clause_id === x.id ? "highlight" : "") +
                    (active === x.id ? " activeClause" : "")
                  }
                >
                  <small>
                    {
                      data.documents?.find((doc) => doc.id === x.document_id)
                        ?.filename
                    }{" "}
                    · {x.section} {x.page && "· p. " + x.page} · {x.category}{" "}
                    {x.uncertain && "· Check classification"}
                  </small>
                  <div className="source">{x.original}</div>
                  <button
                    className="clauseButton"
                    aria-expanded={active === x.id}
                    onClick={() => focus(active === x.id ? "" : x.id)}
                  >
                    Inspect clause
                  </button>
                  {active === x.id && (
                    <Related
                      contract={data.id}
                      version={x.version_id}
                      id={x.id}
                    />
                  )}
                </article>
              ))}
            <Pager
              page={page}
              set={(n) => {
                choose("");
                type("");
                set(n);
              }}
              total={d.total}
            />
          </>
        )}
      </State>
    </section>
  );
}
function Panel({ f, historical }: { f: Issue; historical: boolean }) {
  const member = useMember();
  return (
    <article>
      <div className="flex gap-2">
        <Badge value={f.severity} />
        <Badge value={f.status} />
      </div>
      <h3>{f.description}</h3>
      <small>Observed language</small>
      <blockquote>
        {f.observed || "No matching text found. Check the complete source."}
      </blockquote>
      <small>
        {f.evidence} ·{" "}
        {f.method === "RULE" ? "Deterministic rule" : "AI suggestion"} · Version{" "}
        {f.version_id}
      </small>
      <h3>{f.policy_ref}</h3>
      <p>{f.expected}</p>
      {historical ? (
        <p>Historical outcome · {f.status}</p>
      ) : (
        member?.role !== "READ_ONLY" && <Decision key={f.id} f={f} />
      )}
    </article>
  );
}
import { Versions, Trace, version } from "./Versions";
function Review({ data, selected }: { data: Agreement; selected?: Issue }) {
  const [params] = useSearchParams();
  const id = selected?.version_id || params.get("version");
  const rows = useList(
    "contracts/" + data.id + "/versions",
    version,
    0,
    id ? { version_id: id } : {},
  );
  return (
    <State query={rows}>
      {(d) =>
        d.items.length ? (
          <Snapshot
            key={d.items[0].id}
            data={data}
            v={d.items[0]}
            selected={selected}
          />
        ) : (
          <p role="alert">Version unavailable.</p>
        )
      }
    </State>
  );
}
function Snapshot({
  data,
  selected,
  v,
}: {
  data: Agreement;
  selected?: Issue;
  v: z.infer<typeof version>;
}) {
  const [reading, toggle] = useState(false);
  const historical = v.number !== data.revision;
  const [page, set] = useState(0);
  const findings = useList("findings", issue, page, {
    contract_id: data.id,
    version_id: v.id,
  });
  return (
    <>
      <section className="snapshot">
        <h2>
          {historical ? "Historical snapshot" : "Current snapshot"} · v
          {v.number} <Badge value={v.status} />{" "}
          {historical && (
            <Link to={"/agreements/" + data.id}>Return to current</Link>
          )}
        </h2>
        <small>
          {v.snapshot.title} · {v.snapshot.analysis}
        </small>
        <div className="tools docActions">
          <button aria-pressed={reading} onClick={() => toggle(!reading)}>
            {reading ? "Show findings" : "Reading mode"}
          </button>
          <a href="#history">Audit history</a>
        </div>
      </section>
      <Trace v={v} />
      <div className={reading ? "reading" : "split inspection"}>
        <Evidence
          data={{ ...data, documents: v.files }}
          selected={selected}
          versionId={v.id}
        />
        <div hidden={reading}>
          <section>
            <h2>Findings · {findings.data?.total ?? "…"}</h2>
            {selected?.clause_id && (
              <button
                className="jump"
                onClick={() =>
                  document
                    .querySelector(".highlight")
                    ?.scrollIntoView({ block: "center" })
                }
              >
                Locate evidence
              </button>
            )}
            {selected && <Panel f={selected} historical={historical} />}
            <State query={findings}>
              {(d) => (
                <>
                  {d.items.map((f) => (
                    <Link
                      key={f.id}
                      className={
                        "row " + (f.id === selected?.id ? "selected" : "")
                      }
                      to={"?finding=" + f.id}
                    >
                      <Badge value={f.severity} /> <Badge value={f.status} />{" "}
                      {f.description}
                    </Link>
                  ))}
                  <Pager page={page} set={set} total={d.total} />
                </>
              )}
            </State>
          </section>
        </div>
      </div>
    </>
  );
}
function Focus({ data, id }: { data: Agreement; id: string }) {
  const query = useRead("findings/" + id, issue);
  return (
    <State query={query}>
      {(f) =>
        f.contract_id === data.id ? (
          <Review selected={f} data={data} />
        ) : (
          <p role="alert">Finding belongs to another agreement.</p>
        )
      }
    </State>
  );
}
export default function Workspace() {
  const member = useMember();
  const { id } = useParams();
  const [params] = useSearchParams();
  const selected = params.get("finding");
  const query = useRead("contracts/" + id, agreement);
  return (
    <State query={query}>
      {(data) => (
        <>
          <h1>{data.name}</h1>
          <small>Latest agreement details · v{data.revision}</small>
          <section className="meta">
            <div>
              <Badge value={data.status} /> {data.analysis}
            </div>
            {Object.entries({
              "Source title": data.title,
              Counterparties: data.parties,
              Effective: data.effective,
              Expiration: data.expiration,
              "Governing law": data.law,
              Documents: data.documents?.map((d) => d.filename).join(", "),
            }).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                {v || "—"}
              </div>
            ))}
          </section>
          {data.status !== "DRAFT" && <Versions data={data} />}
          {data.status === "DRAFT" ? (
            <>
              {member?.role !== "READ_ONLY" && <Draft data={data} />}
              <Evidence data={data} />
            </>
          ) : selected ? (
            <Focus data={data} id={selected} />
          ) : (
            <Review data={data} />
          )}
          <History id={data.id} />{" "}
        </>
      )}
    </State>
  );
}

function matches(x: z.infer<typeof clause>, q: string, c: string) {
  return (
    (!c || c === x.category) &&
    (x.section + " " + x.original)
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  );
}
function LinkedClause({ id, version }: { id: string; version?: string }) {
  const query = useRead("clauses/" + id, clause);
  return (
    <State query={query}>
      {(c) =>
        c.version_id === version ? (
          <article className="highlight">
            <small>Selected evidence · {c.section}</small>
            <div className="source">{c.original}</div>
          </article>
        ) : null
      }
    </State>
  );
}
function Related({
  contract,
  version,
  id,
}: {
  contract: string;
  version: string;
  id: string;
}) {
  const [page, set] = useState(0);
  const query = useList("findings", issue, page, {
    contract_id: contract,
    version_id: version,
  });
  return (
    <State query={query}>
      {(d) => (
        <div>
          <small>Clause {id}</small>
          {d.items
            .filter((f) => f.clause_id === id)
            .map((f) => (
              <Link key={f.id} className="row" to={"?finding=" + f.id}>
                <Badge value={f.severity} /> {f.description}
              </Link>
            ))}
          {!d.items.some((f) => f.clause_id === id) && (
            <small>No linked findings on this results page.</small>
          )}
          {d.total > 20 && <Pager page={page} set={set} total={d.total} />}
        </div>
      )}
    </State>
  );
}
