import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Seal } from "./Seal";
import { useAppearance } from "./theme";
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
export function Entry() {
  useAppearance();
  return (
    <Gate>
      <section className="entryChoice">
        <div className="eyebrow">ARCE / Portfolio</div>
        <h2>Review an agreement</h2>
        <p>
          Inspect a clause, compare revisions and try a review decision using
          fictional agreements. No account required.
        </p>
        <a className="primary" href="/demo/">
          Explore Interactive Demo
        </a>
        <details>
          <summary>Sign In to Workspace</summary>
          <p>
            Member sign-in is on your organization’s private ARCE installation.
            Open its workspace address and sign in with Clerk. Ask your
            administrator for the address or access approval.
          </p>
        </details>
      </section>
    </Gate>
  );
}
export function Gate({ children }: { children: ReactNode }) {
  return (
    <main className="gate">
      <div className="stage">
        <Brand />
        <Seal />
        <div className="caption">
          <div className="eyebrow">ARCE &nbsp; / &nbsp; 03</div>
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
