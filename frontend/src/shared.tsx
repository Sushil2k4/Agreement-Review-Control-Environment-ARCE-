import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { event } from "./api";
import type { z } from "zod";
export function State<T>({
  query,
  children,
}: {
  query: { data?: T; error: Error | null; refetch?: () => unknown };
  children: (data: T) => ReactNode;
}) {
  if (query.error)
    return (
      <p role="alert">
        {query.error.message}
        {query.refetch && (
          <button onClick={() => query.refetch?.()}>Retry</button>
        )}
      </p>
    );
  if (!query.data)
    return (
      <p className="pending" role="status">
        Loading records…
      </p>
    );
  return children(query.data);
}
export function Badge({ value }: { value: string }) {
  return (
    <span className={"badge " + value}>
      {value.toLowerCase().replaceAll("_", " ")}
    </span>
  );
}
export function Pager({
  page,
  set,
  total,
}: {
  page: number;
  set: (p: number) => void;
  total: number;
}) {
  if (!total) return <p>No matching records.</p>;
  return (
    <footer>
      <span>
        {page * 20 + 1}–{Math.min(page * 20 + 20, total)} of {total}
      </span>
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      <button disabled={(page + 1) * 20 >= total} onClick={() => set(page + 1)}>
        Next
      </button>
    </footer>
  );
}
export function Select({
  name,
  values,
  onChange,
  initial,
}: {
  initial?: string;
  name: string;
  values: string[];
  onChange: (s: string) => void;
}) {
  return (
    <select
      defaultValue={initial}
      aria-label={name}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{name}</option>
      {values.map((v) => (
        <option key={v} value={v}>
          {v.replaceAll("_", " ")}
        </option>
      ))}
    </select>
  );
}
export const stamp = (d: string) =>
  new Date(d).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Timeline({
  items,
  compact = false,
}: {
  items: z.infer<typeof event>[];
  compact?: boolean;
}) {
  return (
    <div className="timeline">
      {!items.length && <p>No matching events.</p>}
      {items.map((e) => (
        <article key={e.id}>
          <Link
            to={
              "/agreements/" +
              e.contract_id +
              (e.finding_id ? "?finding=" + e.finding_id : "")
            }
          >
            {e.action} · {e.contract_id.slice(0, 8)}
          </Link>
          <small>
            {e.actor} · {e.previous && e.previous + " → "}
            {e.current}
          </small>
          <time dateTime={e.created_at}>
            #{e.sequence} · {stamp(e.created_at)}
          </time>
          {!compact && (
            <>
              {e.justification && <p>{e.justification}</p>}
              <details>
                <summary>Event details</summary>
                <small>Event {e.id}</small>
                <small>
                  {e.actor_id
                    ? "Authenticated · " + e.actor_id
                    : "System or legacy"}
                </small>
                <small>
                  {e.event_hash
                    ? "SHA-256 · " + e.event_hash
                    : "Simulated event · this tab only"}
                </small>
              </details>
            </>
          )}
        </article>
      ))}
    </div>
  );
}
