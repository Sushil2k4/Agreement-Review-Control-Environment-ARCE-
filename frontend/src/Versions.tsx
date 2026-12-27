import { Drop } from "./Drop";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useMember } from "./Session";
import { State, Pager, stamp, Badge } from "./shared";
import {
  demoMode,
  issue,
  agreement,
  clause,
  request,
  useWrite,
  useList,
  useRead,
  type Agreement,
  type Issue,
} from "./api";

const trace = z.object({
  clause: z.string(),
  policy: z.string(),
  section: z.string(),
  page: z.number().nullable(),
  score: z.number(),
  lexical: z.number(),
  semantic: z.number(),
});
export const version = z.object({
  id: z.string(),
  number: z.number(),
  status: z.string(),
  created_at: z.string(),
  files: z.array(
    z.object({
      id: z.string(),
      filename: z.string(),
      digest: z.string(),
      created_at: z.string(),
      size: z.number().nullable(),
      uploader: z.string().nullable(),
    }),
  ),
  snapshot: z.object({
    retrieval: z.array(trace).optional(),
    analysis: z.string().optional(),
    title: z.string().nullable().optional(),
  }),
});
const comparison = z.object({
  changes: z.array(
    z.object({
      outcome: z.string(),
      before: clause.nullable(),
      after: clause.nullable(),
      score: z.number().nullable(),
    }),
  ),
  affected: z.array(z.string()),
  new: z.array(issue),
  resolved: z.array(issue),
  previous: z.array(issue),
  current: z.array(issue),
});

function Outcomes({ title, rows }: { title: string; rows: Issue[] }) {
  return (
    <div>
      <h3>
        {title} · {rows.length}
      </h3>
      {rows.map((f) => (
        <Link className="row" key={f.id} to={"?finding=" + f.id}>
          <Badge value={f.status} /> {f.description}
          <small>
            {f.policy_ref} · {f.method}
          </small>
        </Link>
      ))}
    </div>
  );
}
function Compare({ path, n }: { path: string; n: number }) {
  const query = useRead(path + "/" + n + "/compare", comparison);
  const [show, all] = useState(false);
  return (
    <State query={query}>
      {(d) => (
        <section className="comparison">
          <h2>
            Compare v{n - 1} → v{n}
          </h2>
          <article>
            <div className="split">
              <Outcomes title="Resolved since previous" rows={d.resolved} />
              <Outcomes title="New detections" rows={d.new} />
            </div>
            <small>
              Resolved means the exact detection was absent on reanalysis.
              Changes in wording or policy can also produce a new detection.
            </small>
            <details>
              <summary>Review outcomes</summary>
              <div className="split">
                <Outcomes title="Previous" rows={d.previous} />
                <Outcomes title="Current" rows={d.current} />
              </div>
            </details>
            <details>
              <summary>
                Potentially affected policies · {d.affected.length}
              </summary>
              {d.affected.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </details>
            <div className="tools">
              <select
                aria-label="Jump to change"
                value=""
                onChange={(e) => {
                  const node = document.getElementById(e.target.value);
                  node?.focus();
                  node?.scrollIntoView({ block: "start" });
                }}
              >
                <option value="">Jump to change</option>
                {d.changes.map(
                  (x, i) =>
                    x.outcome !== "UNCHANGED" && (
                      <option key={i} value={"change" + i}>
                        {i + 1} · {x.outcome} ·{" "}
                        {x.after?.section || x.before?.section}
                      </option>
                    ),
                )}
              </select>
            </div>
            <label>
              <input
                type="checkbox"
                checked={show}
                onChange={(e) => all(e.target.checked)}
              />{" "}
              Include unchanged clauses
            </label>
            {!show && d.changes.every((x) => x.outcome === "UNCHANGED") && (
              <p>No changes detected.</p>
            )}
          </article>
          {d.changes.map((x, i) =>
            !show && x.outcome === "UNCHANGED" ? null : (
              <article key={i} id={"change" + i} tabIndex={-1}>
                <Badge value={x.outcome} />{" "}
                {x.score !== null && <small>Match score {x.score}</small>}
                <div className="split">
                  {[x.before, x.after].map((row, j) => (
                    <div
                      className={
                        "source " +
                        (x.outcome === "UNCHANGED" ? "" : j ? "plus" : "minus")
                      }
                      key={j}
                    >
                      <small>
                        {j ? "Current" : "Previous"} · {row?.section}{" "}
                        {row?.category}
                      </small>
                      {row?.original || "—"}
                    </div>
                  ))}
                </div>
              </article>
            ),
          )}
        </section>
      )}
    </State>
  );
}

export function Versions({ data }: { data: Agreement }) {
  const [page, set] = useState(0);
  const [compare, choose] = useState(0);
  const member = useMember();
  const path = "contracts/" + data.id + "/versions";
  const versions = useList(path, version, page);
  const navigate = useNavigate();
  const upload = useWrite((file: FormData) =>
    request(path + "?base=" + data.revision, agreement, file),
  );
  return (
    <>
      <section className="versionTools">
        <details>
          <summary>Version history · v{data.revision}</summary>
          <State query={versions}>
            {(d) => (
              <>
                {d.items.map((v) => (
                  <article key={v.id}>
                    <Link to={"?version=" + v.id}>View v{v.number}</Link>{" "}
                    <Badge value={v.status} />{" "}
                    {v.number > 1 && (
                      <button
                        onClick={() =>
                          choose(compare === v.number ? 0 : v.number)
                        }
                      >
                        {compare === v.number
                          ? "Close comparison"
                          : "Compare with v" + (v.number - 1)}
                      </button>
                    )}
                    {v.files.map((file) => (
                      <div key={file.id}>
                        <strong>{file.filename}</strong> ·{" "}
                        {stamp(file.created_at)} ·{" "}
                        {file.uploader || "Legacy upload"} ·{" "}
                        {file.size === null
                          ? "Extracted text only"
                          : file.size + " bytes"}
                        <small>SHA-256 · {file.digest}</small>
                      </div>
                    ))}
                  </article>
                ))}
                <Pager page={page} set={set} total={d.total} />
              </>
            )}
          </State>
        </details>
        {!demoMode && member?.role !== "READ_ONLY" && (
          <details>
            <summary>Upload new version</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                upload.mutate(new FormData(form), {
                  onSuccess: () => {
                    form.reset();
                    navigate("/agreements/" + data.id);
                    choose(data.revision + 1);
                    set(0);
                  },
                });
              }}
            >
              <Drop pending={upload.isPending} replace />
              <small>
                Submitting seals a new snapshot and closes earlier findings to
                further review.
              </small>
              <button disabled={upload.isPending} className="primary">
                {upload.isPending ? "Analyzing…" : "Upload and analyze"}
              </button>
              {upload.error && <p role="alert">{upload.error.message}</p>}
            </form>
          </details>
        )}
      </section>
      {compare > 1 && <Compare n={compare} path={path} />}
    </>
  );
}
export function Trace({ v }: { v: z.infer<typeof version> }) {
  const rows = v.snapshot.retrieval;
  return (
    <section className="trace">
      <details>
        <summary>Retrieval evidence · v{v.number}</summary>
        <p>Candidate passages only. Scores measure retrieval relevance.</p>
        {!rows?.length && (
          <p>
            {rows
              ? "Insufficient evidence"
              : "No retrieval record for this version."}
          </p>
        )}
        {rows?.map((x) => (
          <article key={x.clause + x.policy}>
            {x.policy} · {x.section} {x.page && "· p. " + x.page}
            <small>Clause {x.clause}</small>Hybrid {x.score} · BM25 {x.lexical}{" "}
            · Semantic {x.semantic}
            <Passage id={x.clause} versionId={v.id} />
          </article>
        ))}
      </details>
    </section>
  );
}
function Passage({ id, versionId }: { id: string; versionId: string }) {
  const [open, toggle] = useState(false);
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Inspect passage</summary>
      {open && <Excerpt id={id} versionId={versionId} />}
    </details>
  );
}
function Excerpt({ id, versionId }: { id: string; versionId: string }) {
  const row = useRead("clauses/" + id, clause);
  return (
    <State query={row}>
      {(x) =>
        x.version_id === versionId ? (
          <blockquote>{x.original}</blockquote>
        ) : null
      }
    </State>
  );
}
export function Verify() {
  const status = useRead(
    "audit/verify",
    z.object({
      valid: z.boolean(),
      checked: z.number(),
      first_invalid: z.number().nullable(),
      reason: z.string().nullable(),
    }),
  );
  return (
    <section>
      <h2>
        Audit integrity
        <button disabled={status.isFetching} onClick={() => status.refetch()}>
          {status.isFetching ? "Verifying…" : "Verify again"}
        </button>
      </h2>
      <State query={status}>
        {(v) =>
          v.valid ? (
            <p role="status">Verified {v.checked} events in sequence.</p>
          ) : (
            <p role="alert">
              Sequence {v.first_invalid} · {v.reason}
            </p>
          )
        }
      </State>
    </section>
  );
}
