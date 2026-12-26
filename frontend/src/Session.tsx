import { createContext, useContext, type ReactNode } from "react";
import { z } from "zod";
import { request, useRead, useWrite } from "./api";
const profile = z.object({
  id: z.string(),
  full_name: z.string(),
  role: z.enum(["ADMIN", "REVIEWER", "READ_ONLY"]),
  email: z.string(),
  is_active: z.boolean(),
});
type Profile = z.infer<typeof profile>;
const Context = createContext<Profile | null>(null);
export const useMember = () => useContext(Context);
export function Session({ children }: { children: ReactNode }) {
  const me = useRead("auth/me", profile);
  const login = useWrite((body: unknown) =>
    request("auth/login", profile, body),
  );
  if (me.isPending) return <main role="status">Checking session…</main>;
  if (me.data)
    return <Context.Provider value={me.data}>{children}</Context.Provider>;
  return (
    <main className="max-w-lg mt-20">
      <section>
        <h2>ARCE · Sign in</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <label>
            Email
            <input required type="email" name="email" autoComplete="username" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <button disabled={login.isPending} className="primary">
            Sign in
          </button>
          {login.error && <p role="alert">{login.error.message}</p>}
          {me.error && me.error.message !== "Sign in required" && (
            <p role="status">{me.error.message}</p>
          )}
        </form>
      </section>
    </main>
  );
}
export function Account() {
  const user = useMember();
  const logout = useWrite(async () => {
    await request("auth/logout", z.object({ ok: z.boolean() }), {});
    window.location.assign("/");
  });
  return (
    <span>
      {user?.full_name} · {user?.role}
      <button onClick={() => logout.mutate(undefined)}>Sign out</button>
      {logout.error?.message}
    </span>
  );
}
import { Verify } from "./Versions";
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
        <h2>New member</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = e.currentTarget;
            create.mutate(Object.fromEntries(new FormData(target)), {
              onSuccess: () => target.reset(),
            });
          }}
        >
          <label>
            Full name
            <input name="full_name" required />
          </label>
          <label>
            Email
            <input type="email" name="email" required />
          </label>
          <label>
            Initial password
            <input
              type="password"
              minLength={14}
              autoComplete="new-password"
              name="password"
              required
            />
          </label>
          <label>
            Role
            <select name="role">
              <option>READ_ONLY</option>
              <option>REVIEWER</option>
              <option>ADMIN</option>
            </select>
          </label>
          <button>Add member</button>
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
            {me?.id !== u.id && (
              <div className="tools">
                <button
                  onClick={() =>
                    update.mutate({ ...u, is_active: !u.is_active })
                  }
                >
                  {u.is_active ? "Disable" : "Activate"}
                </button>
                <button onClick={() => update.mutate(u)}>
                  Revoke sessions
                </button>
                <select
                  aria-label={"Role for " + u.email}
                  value={u.role}
                  onChange={(e) =>
                    update.mutate({
                      ...u,
                      role: profile.shape.role.parse(e.target.value),
                    })
                  }
                >
                  <option>READ_ONLY</option>
                  <option>REVIEWER</option>
                  <option>ADMIN</option>
                </select>
              </div>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
