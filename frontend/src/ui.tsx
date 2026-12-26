import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      width="36"
      height="34"
      viewBox="0 0 44 40"
      fill="currentColor"
    >
      <path d="M1 36 19 3h7L8 36Z" />
      <path d="m27 6 16 30h-9L23 14zM12 36l10-18 4 8-5 10Z" />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="word">
      <Mark />
      ARCE
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  kind = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  kind?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={kind}
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <h2>
          {title}
          <button
            className="icon"
            type="button"
            aria-label="Close"
            onClick={close}
          >
            <X size={18} />
          </button>
        </h2>
        {children}
      </div>
    </dialog>
  );
}
