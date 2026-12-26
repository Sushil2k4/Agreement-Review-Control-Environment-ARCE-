import { useState } from "react";
import { issue, request, useWrite, type Issue, useList, event } from "./api";
import { Pager, State, Timeline } from "./shared";
export function History({ id }: { id: string }) {
  const [page, set] = useState(0);
  const query = useList("contracts/" + id + "/audit", event, page);
  return (
    <section>
      <h2>Audit history</h2>
      <State query={query}>
        {(data) => (
          <>
            <Timeline items={data.items} />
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
  const reason = ["REJECTED", "OVERRIDDEN"].includes(status);
  if (!["PENDING", "IN_REVIEW"].includes(f.status))
    return <p role="status">Decision recorded · {f.status}</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const actor = String(data.get("actor")).trim(),
          justification = String(data.get("reason")).trim();
        if (!actor || !status)
          return warn("Enter a reviewer and choose a decision.");
        if (reason && !justification)
          return warn("Enter a justification for this decision.");
        warn("");
        review.mutate({ actor, status, justification: justification || null });
      }}
    >
      <label>
        Reviewer ID
        <input required name="actor" maxLength={80} />
      </label>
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
        Final decisions cannot be changed. Accepting a finding does not approve
        the agreement.
      </small>
      <button disabled={review.isPending} className="primary">
        Record decision
      </button>
      {(error || review.error) && (
        <p role="alert">{error || review.error?.message}</p>
      )}
    </form>
  );
}
