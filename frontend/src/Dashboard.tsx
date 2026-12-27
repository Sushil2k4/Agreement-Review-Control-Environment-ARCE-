import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  FileText,
  ChevronRight,
  ShieldAlert,
  Clock3,
} from "lucide-react";
import { z } from "zod";
import { agreement, overview, useRead, useList, type Agreement } from "./api";
import { State, stamp, Timeline } from "./shared";
import { Seal } from "./Seal";
import "./dashboard.css";

const levels = ["High", "Medium", "Low"];
const totals = z.object({ total: z.number() });
function useCount(severity: string, status: string, category: string) {
  const query = new URLSearchParams({ severity, limit: "1" });
  if (status) query.set("status", status);
  if (category) query.set("category", category);
  return useRead("findings?" + query, totals);
}
export function Risk({
  status = "",
  category = "",
  selected = "",
  onSelect,
  inspect = -1,
  onHover,
}: {
  status?: string;
  category?: string;
  selected?: string;
  onSelect: (s: string) => void;
  inspect?: number;
  onHover?: (v: number) => void;
}) {
  const [hover, set] = useState(-1);
  const counts = [
    useCount("High", status, category),
    useCount("Medium", status, category),
    useCount("Low", status, category),
  ];
  const values = counts.map((q) => q.data?.total ?? 0),
    total = values.reduce((a, b) => a + b);
  const ready = counts.every((q) => q.isSuccess);
  const index =
    hover >= 0 ? hover : inspect >= 0 ? inspect : levels.indexOf(selected);
  const show = (i: number) => {
    set(i);
    onHover?.(i);
  };
  return (
    <section className="risk">
      <h2>
        Risk distribution
        <small>
          {status
            ? status.replaceAll("_", " ").toLowerCase() + " findings"
            : "All statuses"}
        </small>
      </h2>
      {counts.some((q) => q.error) ? (
        <p role="alert">
          Risk totals unavailable{" "}
          <button onClick={() => counts.forEach((q) => q.refetch())}>
            Retry
          </button>
        </p>
      ) : (
        <div className="chart">
          <div className="ring" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="49" stroke="var(--line)" />
              {ready &&
                total > 0 &&
                values.map((n, i) => {
                  const pct = (100 * n) / total,
                    offset =
                      (100 * values.slice(0, i).reduce((a, b) => a + b, 0)) /
                      total;
                  const gap = n === total ? 0 : Math.min(1.6, pct * 0.15);
                  return (
                    n > 0 && (
                      <circle
                        key={i}
                        cx="60"
                        cy="60"
                        r="49"
                        pathLength="100"
                        stroke={"var(--" + levels[i].toLowerCase() + ")"}
                        strokeDasharray={pct - gap + " " + (100 - pct + gap)}
                        strokeDashoffset={-offset}
                        opacity={index < 0 || index === i ? 1 : 0.32}
                        onMouseEnter={() => show(i)}
                        onMouseLeave={() => show(-1)}
                        onClick={() => onSelect(levels[i])}
                      >
                        <title>
                          {levels[i]} · {n}
                        </title>
                      </circle>
                    )
                  );
                })}
            </svg>
            <div>
              <b>{ready ? (index >= 0 ? values[index] : total) : "…"}</b>
              <small>{index >= 0 ? levels[index] : "Findings"}</small>
            </div>
          </div>
          <div className="legend">
            {levels.map((s, i) => (
              <button
                key={s}
                className={index === i ? "lit" : ""}
                aria-pressed={selected === s}
                onClick={() => onSelect(s)}
                onFocus={() => show(i)}
                onBlur={() => show(-1)}
                onMouseEnter={() => show(i)}
                onMouseLeave={() => show(-1)}
              >
                <i style={{ background: "var(--" + s.toLowerCase() + ")" }} />
                {s}
                <b>{ready ? values[i] : "…"}</b>
                <ChevronRight size={13} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function Queue({ rows }: { rows: Agreement[] }) {
  return (
    <>
      {rows.map((a) => (
        <Link key={a.id} to={"/agreements/" + a.id} className="entry">
          <span className="file">
            <FileText size={18} />
          </span>
          <div>
            {a.name}
            <small>
              v{a.revision} · {a.parties || stamp(a.updated)}
            </small>
          </div>
          <span>
            {a.finding_count} {a.finding_count === 1 ? "finding" : "findings"}
          </span>
          <ChevronRight size={16} />
        </Link>
      ))}
    </>
  );
}
export default function Home() {
  const stats = useRead("overview", overview);
  const queue = useList("contracts", agreement, 0, {
    status: "AWAITING_REVIEW",
  });
  const [layer, set] = useState(-1);
  const navigate = useNavigate();
  const risk = (s: string) => navigate("/findings?status=OPEN&severity=" + s);
  return (
    <>
      <h1>Review overview</h1>
      <State query={stats}>
        {(s) => (
          <div className="dashboard">
            <section className="hero">
              <div className="inventory">
                <Link to="/agreements" className="inventoryCount">
                  Total agreements <ArrowUpRight size={16} />
                  <strong>{s.agreements}</strong>
                </Link>
                <div className="numbers">
                  <Link to="/agreements?status=AWAITING_REVIEW">
                    <Clock3 size={15} />
                    Awaiting review<b>{s.awaiting}</b>
                  </Link>
                  <Link to="/findings?status=OPEN">
                    <ShieldAlert size={16} />
                    Open findings<b>{s.open}</b>
                  </Link>
                </div>
              </div>
              <div className="model" data-level={layer}>
                <Seal inspect={set} pick={(i) => risk(levels[i])} />
                {layer >= 0 && (
                  <span>{levels[layer]} severity · Open findings</span>
                )}
              </div>
            </section>
            <Risk status="OPEN" onHover={set} inspect={layer} onSelect={risk} />
            <div>
              <section>
                <h2>
                  Review queue
                  <Link to="/agreements?status=AWAITING_REVIEW">
                    View queue <ArrowUpRight size={15} />
                  </Link>
                </h2>
                <State query={queue}>
                  {(d) =>
                    d.total ? (
                      <Queue rows={d.items.slice(0, 5)} />
                    ) : (
                      <p>No agreements awaiting review.</p>
                    )
                  }
                </State>
              </section>
              <section>
                <h2>
                  Recently reviewed
                  <Link to="/agreements?status=REVIEWED">
                    View reviewed <ArrowUpRight size={15} />
                  </Link>
                </h2>
                {s.recent.length ? (
                  <Queue rows={s.recent} />
                ) : (
                  <p>Completed reviews will appear here.</p>
                )}
              </section>
            </div>
            <section className="feed">
              <h2>Recent activity</h2>
              {s.activity.length ? (
                <Timeline items={s.activity} compact />
              ) : (
                <p>No review decisions recorded.</p>
              )}
            </section>
          </div>
        )}
      </State>
    </>
  );
}
