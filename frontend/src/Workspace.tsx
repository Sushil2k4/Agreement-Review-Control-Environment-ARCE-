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
        <label>
          Searchable PDF or UTF-8 TXT · up to 5 MiB
          <input required name="file" type="file" accept=".pdf,.txt" />
        </label>
        <div className="tools">
          <button disabled={busy}>Upload document</button>
          <button
            type="button"
            className="primary"
            disabled={busy || !data.documents?.length}
            onClick={() => analyze.mutate(undefined)}
          >
            Run analysis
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
function Evidence({ data, selected }: { data: Agreement; selected?: Issue }) {
  const [page, set] = useState(0);
  const rows = useList("contracts/" + data.id + "/clauses", clause, page);
  return (
    <section>
      <h2>Document text</h2>
      <State query={rows}>
        {(d) => (
          <>
            {d.items.map((x) => (
              <article
                key={x.id}
                className={selected?.clause_id === x.id ? "highlight" : ""}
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
              </article>
            ))}
            <Pager page={page} set={set} total={d.total} />
          </>
        )}
      </State>
    </section>
  );
}
function Panel({ f }: { f: Issue }) {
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
        {f.evidence} · {f.method}
      </small>
      <h3>{f.policy_ref}</h3>
      <p>{f.expected}</p>
      {member?.role !== "READ_ONLY" && <Decision key={f.id} f={f} />}
    </article>
  );
}
function Review({ data, selected }: { data: Agreement; selected?: Issue }) {
  const [page, set] = useState(0);
  const findings = useList("findings", issue, page, { contract_id: data.id });
  return (
    <div className="split">
      <Evidence data={data} selected={selected} />
      <div>
        <section>
          <h2>Findings · {data.finding_count}</h2>
          {selected && <Panel f={selected} />}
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
                    <Badge value={f.status} /> {f.description}
                  </Link>
                ))}
                <Pager page={page} set={set} total={d.total} />
              </>
            )}
          </State>
        </section>
      </div>
    </div>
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
