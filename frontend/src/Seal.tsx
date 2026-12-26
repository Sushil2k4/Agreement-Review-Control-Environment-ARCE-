import { useEffect, useRef, useState } from "react";
import { Mark } from "./ui";
import "./seal.css";
export function Seal({
  inspect,
  pick,
}: {
  inspect?: (index: number) => void;
  pick?: (index: number) => void;
}) {
  const el = useRef<HTMLCanvasElement>(null);
  const [ready, set] = useState(false),
    [failed, fail] = useState(false);
  const callbacks = useRef({ inspect, pick });
  callbacks.current = { inspect, pick };
  useEffect(() => {
    if (failed || !window.matchMedia) return;
    const media = matchMedia(
      "(prefers-reduced-motion: reduce), (max-width: 660px)",
    );
    let stop: (() => void) | undefined,
      revision = 0;
    const reset = () => {
      revision++;
      stop?.();
      stop = undefined;
      set(false);
    };
    function sync() {
      reset();
      if (media.matches) return;
      const current = revision;
      import("./studio")
        .then(({ mount }) => {
          if (current !== revision || !el.current) return;
          stop = mount(
            el.current,
            (i) => callbacks.current.inspect?.(i),
            (i) => callbacks.current.pick?.(i),
            () => fail(true),
          );
          set(true);
        })
        .catch(() => {
          if (current === revision) fail(true);
        });
    }
    sync();
    media.addEventListener("change", sync);
    return () => {
      reset();
      media.removeEventListener("change", sync);
    };
  }, [failed]);
  return (
    <div aria-hidden="true" className={"seal " + (pick ? "interactive" : "")}>
      {!ready && (
        <div className="replica">
          <i />
          <i />
          <i>
            <Mark />
          </i>
        </div>
      )}
      <canvas ref={el} style={{ opacity: ready ? 1 : 0 }} />
    </div>
  );
}
