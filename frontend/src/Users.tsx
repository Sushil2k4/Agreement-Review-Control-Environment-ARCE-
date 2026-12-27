import { z } from "zod";
import { stamp } from "./shared";
import { useState } from "react";
import { profile, type Profile, useMember } from "./Session";
import { request, useRead, useWrite } from "./api";
import { Verify } from "./Versions";
import { Modal } from "./ui";
import { Badge } from "./shared";
import "./users.css";
function Roles() {
  return (
    <>
      <option>READ_ONLY</option>
      <option>REVIEWER</option>
      <option>ADMIN</option>
    </>
  );
}
export default function Users() {
  const me = useMember();
  const [search, type] = useState("");
  const [change, ask] = useState<Profile | null>(null);
  const rows = usersMatching(search);
  function usersMatching(query: string) {
    return (u: Profile) =>
      [u.email, u.full_name, u.role, u.clerk_user_id, u.id]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());
  }
  const history = useRead(
    "users/history",
    z.array(
      z.object({
        sequence: z.number(),
        actor_id: z.string(),
        member_id: z.string(),
        action: z.string(),
        previous: z.string().nullable(),
        current: z.string(),
        created_at: z.string(),
      }),
    ),
  );
  const name = (id: string) =>
    users.data?.find((u) => u.id === id)?.full_name ?? id;
  const users = useRead("users", profile.array());
  const create = useWrite((data: unknown) => request("users", profile, data));
  const update = useWrite(({ id, role, is_active }: Profile) =>
    request("users/" + id, profile, { role, is_active }, "PUT"),
  );
  return (
    <>
      <h1>Workspace access</h1>
      <div className="manage">
        <div>
          <Verify />
          <section>
            <h2>Role permissions</h2>
            <dl>
              <dt>Read-only</dt>
              <dd>View agreements, evidence and audit history.</dd>
              <dt>Reviewer</dt>
              <dd>Also upload, analyze and decide findings.</dd>
              <dt>Admin</dt>
              <dd>
                Also manage access, revise policies and verify the audit chain.
              </dd>
            </dl>
          </section>
        </div>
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
              <input
                name="clerk_user_id"
                required
                pattern="user_[A-Za-z0-9]+"
              />
            </label>
            <label>
              Membership
              <select name="internal_id">
                <option value="">New read-only member</option>
                {users.data
                  ?.filter(
                    (u) =>
                      !u.clerk_user_id && u.is_active && u.role !== "ADMIN",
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
            <button className="primary" disabled={create.isPending}>
              {create.isPending ? "Linking…" : "Grant access"}
            </button>
            {create.error && <p role="alert">{create.error.message}</p>}
            {create.isSuccess && <p role="status">Identity linked.</p>}
          </form>
        </section>
      </div>
      <section className="members">
        <h2>
          Members
          <input
            type="search"
            value={search}
            onChange={(e) => type(e.target.value)}
            placeholder="Search name, role or ID"
            aria-label="Search members"
          />
        </h2>
        {users.data && !users.data.some(rows) && <p>No matching members.</p>}
        {update.isSuccess && <p role="status">Access updated.</p>}
        {users.isPending && <p>Loading…</p>}
        {[users.error, update.error].map(
          (e, i) =>
            e && (
              <p key={i} role="alert">
                {e.message}
              </p>
            ),
        )}
        {users.data?.filter(rows).map((u) => (
          <article key={u.id}>
            <div className="person">
              <span className="initial">
                {u.full_name.charAt(0).toUpperCase()}
              </span>
              <div>
                <strong>{u.full_name}</strong>
                {me?.id === u.id && " · You"}
                <small>{u.email}</small>
                <details>
                  <summary>
                    {u.clerk_user_id ? "Linked identity" : "Unlinked"}
                  </summary>
                  <small>
                    {u.clerk_user_id} · {u.id}
                  </small>
                </details>
              </div>
            </div>
            <div>
              <Badge value={u.is_active ? "Active" : "Disabled"} />
              <small>{u.role.replaceAll("_", " ")}</small>
            </div>
            {me?.id !== u.id && (
              <div className="tools">
                <button
                  disabled={update.isPending}
                  onClick={() => ask({ ...u, is_active: !u.is_active })}
                >
                  {u.is_active ? "Disable" : "Activate"}
                </button>
                <select
                  disabled={!u.clerk_user_id || update.isPending}
                  aria-label={"Role for " + u.email}
                  value={u.role}
                  onChange={(e) =>
                    e.target.value === "ADMIN"
                      ? ask({ ...u, role: "ADMIN" })
                      : update.mutate({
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
      <section>
        <h2>
          Membership history <small>Latest 50 changes</small>
        </h2>
        {history.error && <p role="alert">{history.error.message}</p>}
        {history.data?.length === 0 && (
          <p>No membership changes recorded since the upgrade.</p>
        )}
        {history.data?.map((e) => (
          <article key={e.sequence}>
            <strong>
              #{e.sequence} · {e.action} · {name(e.member_id)}
            </strong>
            <div>
              {e.previous && e.previous + " → "}
              {e.current}
            </div>
            <small>
              {stamp(e.created_at)} · By {name(e.actor_id)}
            </small>
            <details>
              <summary>Identity references</summary>Actor {e.actor_id} · Member{" "}
              {e.member_id}
            </details>
          </article>
        ))}
      </section>
      {change && (
        <Modal title="Confirm access change" close={() => ask(null)}>
          <article>
            <strong>{change.email}</strong>
            <p>
              {change.is_active
                ? "Grant active " + change.role + " access to this workspace?"
                : "Disable access to all agreements for this member?"}
            </p>
            <div className="tools">
              <button data-first onClick={() => ask(null)}>
                Cancel
              </button>
              <button
                className="caution"
                onClick={() => {
                  update.mutate(change);
                  ask(null);
                }}
              >
                Confirm change
              </button>
            </div>
          </article>
        </Modal>
      )}
    </>
  );
}
