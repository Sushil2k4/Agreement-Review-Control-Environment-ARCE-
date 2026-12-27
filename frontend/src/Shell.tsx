import { DemoBar } from "./DemoBar";
import { demoMode } from "./api";
import { useState, useEffect, type ReactNode } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Files,
  BookOpen,
  ScanSearch,
  UsersRound,
  Plus,
  PanelLeft,
  Search,
  Menu,
  ChevronRight,
  Command,
  ShieldCheck,
  ArrowUpRight,
  FileText,
  SunMoon,
} from "lucide-react";
import { useMember, Account } from "./Session";
import { Brand, Modal } from "./ui";
import { ThemeButton, usePreference, useTheme, applyTheme } from "./theme";
import { agreement, useList } from "./api";
import "./shell.css";
const destinations = [
  ["Overview", "/", LayoutDashboard],
  ["Agreements", "/agreements", Files],
  ["Findings", "/findings", ScanSearch],
  ["Playbook", "/policies", BookOpen],
  ["Access", "/users", UsersRound],
] as const;
function useLinks() {
  const member = useMember();
  return destinations.filter(
    ([, , icon]) => icon !== UsersRound || member?.role === "ADMIN",
  );
}
function Rail({ close }: { close?: () => void }) {
  const links = useLinks();
  return (
    <>
      <Link to="/" className="logo" aria-label="ARCE home" onClick={close}>
        <Brand />
      </Link>
      <nav aria-label="Workspace">
        {links.map(([name, path, Icon], i) => (
          <div key={path}>
            {(i === 0 || i === 3) && (
              <small>{i === 0 ? "Workspace" : "Governance"}</small>
            )}
            <NavLink to={path} onClick={close} aria-label={name} title={name}>
              <Icon size={18} />
              <span>{name}</span>
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="identity">
        <ShieldCheck size={19} />
        <div>
          <strong>ARCE workspace</strong>
          <small>Agreement review</small>
        </div>
      </div>
    </>
  );
}
function Palette({ close }: { close: () => void }) {
  const [text, type] = useState(""),
    [q, search] = useState("");
  const navigate = useNavigate(),
    links = useLinks(),
    theme = useTheme(),
    member = useMember();
  useEffect(() => {
    const t = setTimeout(() => search(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);
  const result = useList("contracts", agreement, 0, { q });
  const actions = [
    ...links.map(([name, path, Icon]) => ({
      name,
      Icon,
      run: () => navigate(path),
    })),
    ...(demoMode || member?.role === "READ_ONLY"
      ? []
      : [{ name: "New agreement", Icon: Plus, run: () => navigate("/new") }]),
    {
      name: "Switch theme",
      Icon: SunMoon,
      run: () => applyTheme(theme === "light" ? "dark" : "light"),
    },
    {
      name: "Use system theme",
      Icon: SunMoon,
      run: () => applyTheme("system"),
    },
  ].filter((a) => a.name.toLowerCase().includes(text.trim().toLowerCase()));
  const rows = text.trim() === q ? result.data?.items.slice(0, 6) || [] : [];
  return (
    <Modal title="Quick search" close={close} kind="commands">
      <div
        className="palette"
        onKeyDown={(e) => {
          const options = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>("input, button"),
          );
          const i = options.indexOf(e.target as HTMLElement);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            options[
              (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
                options.length
            ].focus();
          }
          if (i === 0 && e.key === "Enter") options[1]?.click();
        }}
      >
        <input
          data-first
          autoComplete="off"
          aria-label="Search commands and agreements"
          value={text}
          onChange={(e) => type(e.target.value)}
          placeholder="Search commands and agreements"
        />
        {actions.map(({ name, Icon, run }) => (
          <button
            key={name}
            onClick={() => {
              close();
              run();
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
        <small>Agreements</small>
        {rows.map((a) => (
          <button
            key={a.id}
            onClick={() => {
              close();
              navigate("/agreements/" + a.id);
            }}
          >
            <FileText size={16} />
            {a.name}
            <ArrowUpRight size={14} />
          </button>
        ))}
        {!rows.length && (
          <p>
            {result.error
              ? "Search unavailable"
              : result.isPending || text.trim() !== q
                ? "Searching…"
                : "No matching agreements"}
          </p>
        )}
        <small>↑ ↓ Navigate · Enter Select · Esc Close</small>
      </div>
    </Modal>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation(),
    member = useMember();
  const [mode, set] = usePreference("arce-rail", "wide");
  const [popup, open] = useState("");
  const links = useLinks(),
    current =
      links.find(([, path]) => path === pathname)?.[0] ||
      (pathname === "/new" ? "New draft" : "Document");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) open("palette");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (window.scrollY) window.scrollTo(0, 0);
    document.title = current + " · ARCE";
  }, [pathname, current]);
  return (
    <div className={"desk " + mode}>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <aside className="rail">
        <Rail />
      </aside>
      <div className="body">
        <header className="bar">
          <button
            className="icon shrink"
            aria-label="Toggle sidebar"
            aria-expanded={mode === "wide"}
            onClick={() => set(mode === "wide" ? "compact" : "wide")}
          >
            <PanelLeft size={18} />
          </button>
          <button
            className="icon mobile"
            aria-label="Open navigation"
            onClick={() => open("nav")}
          >
            <Menu size={20} />
          </button>
          <div className="crumb">
            <span>
              {pathname.startsWith("/agreements/") ? (
                <Link to="/agreements">Agreements</Link>
              ) : (
                "Workspace"
              )}
            </span>
            <ChevronRight size={14} />
            {current}
          </div>
          <button
            className="finder"
            title="Search workspace"
            aria-keyshortcuts="Control+k Meta+k"
            onClick={() => open("palette")}
          >
            <Search size={16} />
            <span>Search workspace</span>
            <kbd aria-hidden="true">
              <Command size={12} />
              <svg aria-hidden="true" width="9" height="11" viewBox="0 0 9 11">
                <path
                  d="M1 0v11M8 0 1 6M3 4l5 7"
                  fill="none"
                  stroke="currentColor"
                />
              </svg>
            </kbd>
          </button>
          <ThemeButton />
          <Account />
        </header>
        <main id="content" tabIndex={-1} key={pathname}>
          {demoMode && <DemoBar />}
          {!demoMode && member?.role !== "READ_ONLY" && pathname !== "/new" && (
            <Link className="primary create" to="/new">
              <Plus size={16} />
              New agreement
            </Link>
          )}
          {children}
        </main>
      </div>
      {popup === "palette" && <Palette close={() => open("")} />}
      {popup === "nav" && (
        <Modal title="Navigation" kind="drawer" close={() => open("")}>
          <Rail close={() => open("")} />
        </Modal>
      )}
    </div>
  );
}
