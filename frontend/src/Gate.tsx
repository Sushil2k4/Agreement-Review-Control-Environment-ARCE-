import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Seal } from "./Seal";
import { Brand, Mark } from "./ui";
import { ThemeButton } from "./theme";
import "./gate.css";
export function Boot({ children }: { children: ReactNode }) {
  const [simple, skip] = useState(() => {
    try {
      return !!sessionStorage.getItem("arce-intro");
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("arce-intro", "1");
    } catch {}
  }, []);
  return (
    <main className={"boot" + (simple ? " simple" : "")}>
      <div>
        {!simple && (
          <div className="replica">
            <i />
            <i />
            <i>
              <Mark />
            </i>
          </div>
        )}
        <Brand />
        <div className="track" />
        <div role="status">{children}</div>
        {!simple && (
          <button
            className="icon"
            onClick={() => {
              skip(true);
              try {
                sessionStorage.setItem("arce-intro", "1");
              } catch {}
            }}
          >
            Skip animation
          </button>
        )}
      </div>
    </main>
  );
}
export function Gate({ children }: { children: ReactNode }) {
  return (
    <main className="gate">
      <div className="stage">
        <Brand />
        <Seal />
        <div className="caption">
          <div className="eyebrow">ARCE &nbsp; / &nbsp; 03.2</div>
          <h1>
            Agreement Review
            <br />
            &amp; Control Environment
          </h1>
        </div>
      </div>
      <div className="auth">
        <div className="appearance">
          <ThemeButton />
        </div>
        {children}
        <div className="trust">
          <ShieldCheck size={16} />
          Workspace access requires approval
        </div>
      </div>
    </main>
  );
}
