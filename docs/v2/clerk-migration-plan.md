# Clerk migration plan · 2.1

Audited clean feature/arce-v2-engineering-hardening at b0be9f188df56de2fabfffd6475ca67031b252b8 against origin before branching. PostgreSQL at v2_chain matched Alembic metadata. Baseline counts were 3 users, 6 contracts, 7 versions, 52 clauses, 11 findings and 10 events.

## Existing coupling

- backend/app/auth.py authenticates POST /auth/login with Argon2, stores a keyed fingerprint in login_sessions, accepts a cookie on /auth/me and deletes it on POST /auth/logout. X-ARCE and Fetch Metadata protect writes. POST /users accepts a password. PUT /users/{id} changes access and deletes local sessions. GET /users is administrative.
- db.py and v2_identity require users.password_hash and store local expiry and activity. seed.py, serve.py, setup_demo.py, environment and Compose bootstrap synthetic passwords and grant session table access. boundary.py throttles login. No permissive CORS was found. Nginx has a self-only CSP that blocks Clerk.
- main.py attaches current to the domain router. Read access covers overview, contract collection and detail, clauses, versions, comparison, finding collection and detail, policies and contract audit. Writer protects creation, upload, replacement, analysis and review. Admin protects control edits and audit verification. Health and readiness are operational probes. User UUIDs remain upload and audit foreign keys. Never recompute historical actors or hashes.
- frontend/src/main.tsx mounts Router and Query. Session.tsx owns the password form, profile, logout and user management. App.tsx gates navigation and playbook edits. Workspace.tsx and Versions.tsx gate writes. Decision.tsx submits only dispositions. api.ts is the sole fetch path, sending the custom header and reloading after 401. shared.tsx displays event identities. Replace session UI and token transport. Keep domain components and server-enforced permissions.
- Replace password fixtures in conftest, test_auth, test_integrity, test_security, postgres.py, browser.mjs and review.test.tsx. Retain ingestion, retrieval, audit and workflow regression coverage.

## Target and cutover

Use Clerk React and the official Python SDK. Accept only a bearer session validated against a pinned public key, issuer, explicit authorized parties and live Clerk session and user state. Separate unauthenticated 401 from denied 403 and provider 503. Fail closed on missing configuration. No identity from a cookie, email, frontend role or unverified claim. Use a single shared workspace as in 2.0.

Keep UUID, contact, role, active flag and every foreign key. Add nullable unique indexed clerk_user_id and relax the legacy hash column. No email auto-link. Administrators admit verified subjects explicitly. Bootstrap an administrator through an operator-only command. Use fresh Clerk checks instead of asynchronous webhooks. No ordinary sign-up creates workspace membership.

Take a private dump before upgrading. Rehearse against existing data and compare counts, roles, UUIDs and event digests. Retire local endpoints in the new binary. Keep legacy credential data inaccessible and defer destructive cleanup until a successful live Clerk sign-in, admin verification and rollback backup. Roll back by stopping the new API and restoring the previous deployment with its original private configuration and pre-cutover backup in an isolated database. Do not discard subsequent writes or synthesize hashes for new users. Reconcile any post-cutover changes explicitly before switching. No reset, dual authentication or automatic demotion.

Key risks include identity collisions, issuer confusion, stale permission caches, provider outages, secrets in Vite builds, and signing-key rotation. Test with isolated keys and simulated provider state, then run a separate real-development browser check before declaring cutover complete.

## Implemented migration and rollback

Stop web and API writes. Take a [private backup](test-strategy.md#postgresql-rehearsal) and preserve the original deployment settings. Restore to a separate database. To pause before retirement, point an isolated API service at that restore and override its startup command with `alembic upgrade v21_clerk`. This revision copies hashes to a restricted schema, moves login_sessions there and drops the original hash column. Its downgrade checks for converted or new memberships and invalidates sessions.

The standard startup runs through **v21_retire** automatically. This removes only the two archived credential tables and their empty schema. Rehearse the full upgrade, compare UUIDs, roles and domain records, run alembic check, verify the chain and perform a live sign-in on the copy before upgrading the original. Never admit test subjects into an operational database.

After retirement there is no in-place credential downgrade. Stop writes, preserve the current database and restore the private pre-upgrade backup separately with the matching 2.0 code and configuration. Invalidate restored sessions. Reconcile later writes and verify chain integrity before switching traffic. Restrict and expire old backups under the operator's retention policy.
