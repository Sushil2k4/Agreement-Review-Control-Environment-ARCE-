# Verification guide

Run the host checks in README. TestClient uses isolated SQLite with foreign keys. Workflow tests inject synthetic identities. Verification tests sign ephemeral fixtures and invoke Clerk's actual SDK with mocked remote services. Coverage includes invalid signatures and claims, revocation, verified email, inactive membership, escalation, bootstrap, role enforcement, agreement access, actor attribution, audit corruption, migrations through PostgreSQL rehearsal, document handling and version comparison. Vitest mocks Clerk UI state and exercises routing, bearer transport, authorization errors and role controls.

## Live Clerk check

Use **only an isolated Compose deployment with disposable data**. The browser test admits members, promotes a reviewer and writes persistent contracts and decisions. Use the default sample policies and localhost:8131. Install Chrome or set BROWSER_CHANNEL=msedge.

1. Configure a development instance and three distinct verified test identities. Use the [operator CLI](clerk-authentication.md) to link the test administrator in that database. Leave the other two unlinked for the first run.
2. In the private root .env set CLERK_TEST_ADMIN_EMAIL, CLERK_TEST_REVIEWER_EMAIL, CLERK_TEST_READER_EMAIL, CLERK_TEST_REVIEWER_ID and CLERK_TEST_READER_ID. Match the subjects exactly. Only the Node test harness needs these and the development secret.
3. From frontend run `node tests/browser.mjs`. The [Clerk Playwright helpers](https://clerk.com/docs/guides/development/testing/playwright/overview) use real sessions through test sign-in tickets. They do not exercise password entry, social login or email delivery. The test checks admission, role changes, upload, analysis, evidence, override persistence, replacement comparison, historical outcomes, narrow screens, read-only navigation and audit verification. Each logout replays the prior bearer in memory and expects 401. Screenshots remain private under .local.

## PostgreSQL rehearsal

Run against a separate test database in the local Compose instance. Create arce_rehearsal once. To check migration from v1, restore a v1 dump there before the test. Never target an existing operational database. From the repository root run

```sh
docker compose build api
docker compose exec -T db createdb -U arce arce_rehearsal
docker compose run --rm --no-deps -v "./backend/tests:/checks:ro" api sh /checks/rehearse.sh
```

For later runs omit createdb. The shell script redirects the connection to arce_rehearsal, applies migrations and seeds it. The integration script verifies the initial chain, creates TXT and PDF agreements and races four reviews using independent connections, including a duplicate. One conflict and three successes are expected. Two analyses plus three accepted reviews must extend the verified history by five. The rehearsal runs as migration owner. The separate browser workflow uses the restricted HTTP runtime.

A pre-upgrade snapshot can be made with `docker compose exec -T db pg_dump -U arce -Fc -f /tmp/pre-v2.dump arce` and `docker compose cp db:/tmp/pre-v2.dump .local/pre-v2.dump` after creating .local. Keep dumps private. To rehearse, copy a trusted dump into the database container and run pg_restore with -d arce_rehearsal in the newly created empty database. Do not restore over live data.
