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
import { ApiError, connectSession, request, useRead, useWrite } from "./api";
import { Verify } from "./Versions";

const profile = z.object({
  id: z.string(),
  clerk_user_id: z.string().nullable(),
  full_name: z.string(),
  role: z.enum(["ADMIN", "REVIEWER", "READ_ONLY"]),
  email: z.string(),
  is_active: z.boolean(),
});
type Profile = z.infer<typeof profile>;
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
  if (!isLoaded) return <main role="status">Checking session…</main>;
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
      <main className="grid justify-center mt-16">
        <h1>ARCE · Agreement review</h1>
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
      </main>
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
      <main role="alert">
        Session unavailable. Sign out and sign in again. <UserButton />
      </main>
    );
  if (!ready) return <main role="status">Loading workspace…</main>;
  return (
    <QueryClientProvider client={cache}>
      <Membership>{children}</Membership>
    </QueryClientProvider>
  );
}
function Membership({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const me = useRead("auth/me", profile);
  if (me.isPending) return <main role="status">Checking access…</main>;
  if (me.error)
    return (
      <main>
        <section>
          <h2>
            Workspace access <UserButton />
          </h2>
          <p role="alert">{me.error.message}</p>
          {me.error instanceof ApiError && me.error.status === 403 && (
            <article>
              Signed in to Clerk. Share this user ID with your workspace
              administrator to request access.<small>{userId}</small>
            </article>
          )}
          <button onClick={() => me.refetch()}>Retry</button>
        </section>
      </main>
    );
  return <Context.Provider value={me.data}>{children}</Context.Provider>;
}
export function Account() {
  const user = useMember();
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
function Roles() {
  return (
    <>
      <option>READ_ONLY</option>
      <option>REVIEWER</option>
      <option>ADMIN</option>
    </>
  );
}
export function Users() {
  const me = useMember();
  const users = useRead("users", profile.array());
  const create = useWrite((data: unknown) => request("users", profile, data));
  const update = useWrite(({ id, role, is_active }: Profile) =>
    request("users/" + id, profile, { role, is_active }, "PUT"),
  );
  return (
    <>
      <h1>Workspace access</h1>
      <Verify />
      <section>
        <h2>Admit an existing Clerk user</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = e.currentTarget;
            const body = Object.fromEntries(new FormData(target));
            if (!body.internal_id) delete body.internal_id;
            create.mutate(body, { onSuccess: () => target.reset() });
          }}
        >
          <label>
            Verified Clerk user ID
            <input name="clerk_user_id" required pattern="user_[A-Za-z0-9]+" />
          </label>
          <label>
            Membership
            <select name="internal_id">
              <option value="">New read-only member</option>
              {users.data
                ?.filter(
                  (u) => !u.clerk_user_id && u.is_active && u.role !== "ADMIN",
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    Link {u.email} · {u.role}
                  </option>
                ))}
            </select>
          </label>
          <small>
            Confirm the subject in Clerk before linking. Existing roles are
            preserved. Administrator linking requires the operator command.
          </small>
          <button disabled={create.isPending}>Grant access</button>
          {create.isSuccess && <p role="status">Identity linked.</p>}
        </form>
      </section>
      <section>
        <h2>Members</h2>
        {users.isPending && <p>Loading…</p>}
        {[users.error, create.error, update.error].map(
          (e, i) =>
            e && (
              <p key={i} role="alert">
                {e.message}
              </p>
            ),
        )}
        {users.data?.map((u) => (
          <article key={u.id}>
            {u.email} · {u.role} · {u.is_active ? "Active" : "Disabled"}{" "}
            <small>
              {u.clerk_user_id || "Unlinked"} · {u.id}
            </small>
            {me?.id !== u.id && (
              <div className="tools">
                <button
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate({ ...u, is_active: !u.is_active })
                  }
                >
                  {u.is_active ? "Disable" : "Activate"}
                </button>
                <select
                  disabled={!u.clerk_user_id || update.isPending}
                  aria-label={"Role for " + u.email}
                  value={u.role}
                  onChange={(e) =>
                    update.mutate({
                      ...u,
                      role: profile.shape.role.parse(e.target.value),
                    })
                  }
                >
                  <Roles />
                </select>
              </div>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
