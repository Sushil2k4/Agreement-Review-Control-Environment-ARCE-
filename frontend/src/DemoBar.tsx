import { useState } from "react";
import { Link } from "react-router-dom";
import "./demo.css";
const intro = "arce-demo-intro";
export function DemoBar() {
  const [show, toggle] = useState(() => {
    try {
      return !sessionStorage.getItem(intro);
    } catch {
      return true;
    }
  });
  const [confirm, ask] = useState(false);
  return (
    <div className="demoBar">
      <div className="demoTools">
        <strong>Demo Workspace</strong>
        <button
          aria-expanded={show}
          onClick={() => {
            try {
              if (show) sessionStorage.setItem(intro, "done");
              else sessionStorage.removeItem(intro);
            } catch {}
            toggle(!show);
          }}
        >
          {show ? "Dismiss guide" : "Show guide"}
        </button>
        <button onClick={() => ask(true)}>Reset Demo</button>
        <a href="/">Exit demo</a>
      </div>
      {confirm && (
        <div className="demoTools" role="group" aria-label="Reset demo">
          Clear simulated decisions in this tab?
          <button onClick={() => ask(false)}>Cancel</button>
          <button
            onClick={async () => {
              (await import("./demo")).demo().reset();
              try {
                sessionStorage.removeItem(intro);
              } catch {}
              window.location.assign("/demo/");
            }}
          >
            Clear decisions
          </button>
        </div>
      )}
      {show && (
        <p>
          Check fictional agreements against a policy playbook. Open Cedar in{" "}
          <Link to="/agreements">Agreements</Link> and choose{" "}
          <b>Version history</b> to compare v2 with v1. Select a{" "}
          <Link to="/findings?status=OPEN">finding</Link> to inspect evidence
          and simulate a decision. Changes stay in this tab. Use fictional notes
          only.
        </p>
      )}
    </div>
  );
}
