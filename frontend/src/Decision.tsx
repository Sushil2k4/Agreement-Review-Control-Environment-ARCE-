import { demoMode } from "./api";
import { Modal } from "./ui";
import { useState } from "react";
import { issue, request, useWrite, type Issue, useList, event } from "./api";
import { Pager, State, Timeline } from "./shared";
export function History({ id }: { id: string }) {
  const [page, set] = useState(0);
  const [q, search] = useState("");
  const query = useList("contracts/" + id + "/audit", event, page);
  return (
    <section id="history">
      <h2>Audit history</h2>
      <div className="tools">
        <input
          type="search"
          placeholder="Search events on this page"
          aria-label="Search events on this page"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <State query={query}>
        {(data) => (
          <>
            <Timeline
              items={data.items.filter((e) =>
                [e.action, e.actor, e.current, e.justification, e.sequence]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )}
            />
            <Pager page={page} set={set} total={data.total} />
          </>
        )}
      </State>
    </section>
  );
}
export function Decision({ f }: { f: Issue }) {
  const [status, set] = useState(""),
    [error, warn] = useState("");
  const review = useWrite((body: unknown) =>
    request("findings/" + f.id + "/review", issue, body),
  );
  const [confirm, ask] = useState<string | null>(null);
  const reason = ["REJECTED", "OVERRIDDEN"].includes(status);
  if (!["PENDING", "IN_REVIEW"].includes(f.status))
    return <p role="status">Decision recorded · {f.status}</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const justification = String(data.get("reason")).trim();
        if (!status) return warn("Choose a decision.");
        if (reason && !justification)
          return warn("Enter a justification for this decision.");
        warn("");
        ask(justification);
      }}
    >
      <label>
        Decision
        <select required value={status} onChange={(e) => set(e.target.value)}>
          <option value="">Choose a decision</option>
          {f.status === "PENDING" && (
            <option value="IN_REVIEW">Start review</option>
          )}
          <option value="ACCEPTED">Accept finding</option>
          <option value="REJECTED">Reject finding</option>
          <option value="OVERRIDDEN">Override finding</option>
        </select>
      </label>
      <label>
        Justification{reason ? " (required)" : ""}
        <textarea name="reason" required={reason} maxLength={2000} />
      </label>
      <small>
        {demoMode
          ? "Simulated in this tab. Reset Demo clears decisions."
          : "Final decisions cannot be changed."}{" "}
        Accepting a finding does not approve the agreement.
      </small>
      <button disabled={review.isPending} className="primary">
        Record decision
      </button>
      {confirm !== null && (
        <Modal title="Confirm decision" close={() => ask(null)}>
          <article>
            <h3>{f.description}</h3>
            <p>
              {status.replaceAll("_", " ")} ·{" "}
              {status === "IN_REVIEW"
                ? "This starts the review."
                : demoMode
                  ? "This decision is simulated."
                  : "This is a permanent decision."}
            </p>
            {confirm && <blockquote>{confirm}</blockquote>}
            <div className="tools">
              <button type="button" data-first onClick={() => ask(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={reason ? "caution" : "primary"}
                onClick={() => {
                  review.mutate({ status, justification: confirm || null });
                  ask(null);
                }}
              >
                Confirm decision
              </button>
            </div>
          </article>
        </Modal>
      )}
      {(error || review.error) && (
        <p role="alert">{error || review.error?.message}</p>
      )}
    </form>
  );
}
