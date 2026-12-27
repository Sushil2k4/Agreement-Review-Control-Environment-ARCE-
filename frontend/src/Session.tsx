import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SignIn, SignUp, UserButton, useAuth } from "@clerk/react";
import { Navigate, useLocation } from "react-router-dom";
import { z } from "zod";
import { useAppearance } from "./theme";
import { demoMode, ApiError, connectSession, useRead } from "./api";
import { Gate, Boot } from "./Gate";

export const profile = z.object({
  id: z.string(),
  clerk_user_id: z.string().nullable(),
  full_name: z.string(),
  role: z.enum(["ADMIN", "REVIEWER", "READ_ONLY"]),
  email: z.string(),
  is_active: z.boolean(),
});
export type Profile = z.infer<typeof profile>;
const Context = createContext<Profile | null>(null);
export const useMember = () => useContext(Context);

function destination(value: string | null) {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !value.startsWith("/sign-")
    ? value
    : "/";
}
export function Session({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const { pathname, search, hash } = useLocation();
  const url = destination(new URLSearchParams(search).get("returnTo"));
  const signUp = /^\/sign-up(\/|$)/.test(pathname);
  const authRoute = signUp || /^\/sign-in(\/|$)/.test(pathname);
  if (!isLoaded) return <Boot>Checking session…</Boot>;
  if (!isSignedIn) {
    if (!authRoute)
      return (
        <Navigate
          replace
          to={
            "/sign-in?returnTo=" + encodeURIComponent(pathname + search + hash)
          }
        />
      );
    return (
      <Gate>
        <a className="primary explore" href="/demo/">
          Explore Interactive Demo
        </a>
        {signUp ? (
          <SignUp
            routing="path"
            path="/sign-up"
            signInUrl={"/sign-in?returnTo=" + encodeURIComponent(url)}
            forceRedirectUrl={url}
          />
        ) : (
          <SignIn
            routing="path"
            path="/sign-in"
            signUpUrl={"/sign-up?returnTo=" + encodeURIComponent(url)}
            forceRedirectUrl={url}
          />
        )}
      </Gate>
    );
  }
  if (authRoute) return <Navigate replace to={url} />;
  return <Authenticated key={sessionId}>{children}</Authenticated>;
}
function Authenticated({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const [cache] = useState(() => new QueryClient());
  const [ready, setReady] = useState(false);
  const [expired, expire] = useState(false);
  useLayoutEffect(() => {
    const disconnect = connectSession(getToken, () => expire(true));
    setReady(true);
    return () => {
      disconnect();
      cache.clear();
    };
  }, [cache, getToken]);
  if (expired)
    return (
      <Gate>
        <section>
          <p role="alert">Session unavailable. Sign out and sign in again.</p>{" "}
          <UserButton />
        </section>
      </Gate>
    );
  if (!ready) return <Boot>Loading workspace…</Boot>;
  return (
    <QueryClientProvider client={cache}>
      <Membership>{children}</Membership>
    </QueryClientProvider>
  );
}
function Membership({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const me = useRead("auth/me", profile);
  if (me.isPending) return <Boot>Checking access…</Boot>;
  if (me.error)
    return (
      <Gate>
        <section>
          <h2>
            Workspace access <UserButton />
          </h2>
          <p role="alert">{me.error.message}</p>
          {me.error instanceof ApiError && me.error.status === 403 && (
            <article>
              Signed in to Clerk. Share this user ID with your workspace
              administrator to request access. After admission, select Retry.
              <small>{userId}</small>
            </article>
          )}
          <button onClick={() => me.refetch()}>Retry</button>
        </section>
      </Gate>
    );
  return <Context.Provider value={me.data}>{children}</Context.Provider>;
}
export function DemoSession({ children }: { children: ReactNode }) {
  useAppearance();
  const [cache] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={cache}>
      <Context.Provider
        value={{
          id: "demo",
          full_name: "Demo reviewer",
          email: "visitor@arce.test",
          clerk_user_id: null,
          role: "REVIEWER",
          is_active: true,
        }}
      >
        {children}
      </Context.Provider>
    </QueryClientProvider>
  );
}
export function Account() {
  const user = useMember();
  if (demoMode) return null;
  return (
    <div className="account">
      <UserButton />
      <div>
        {user?.full_name}
        <small>{user?.role.replaceAll("_", " ")}</small>
      </div>
    </div>
  );
}
