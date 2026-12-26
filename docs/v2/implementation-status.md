# ARCE 2.1 delivery record

The Clerk upgrade branches from b0be9f1. See the [migration plan](clerk-migration-plan.md) for rollback and [setup](clerk-authentication.md) for operator access. No test identities were linked to the original deployment.

| Check | Observed result |
| --- | --- |
| Backend | 63 pytest cases passed. Ruff passed. SDK verification used generated local keys with simulated directory and session lookups. |
| Frontend | 14 Vitest cases passed. TypeScript and Vite production build succeeded. npm audit reported zero vulnerabilities. |
| Real Clerk development instance | On a restored database, Chrome authenticated an administrator, reviewer and reader through Clerk test tickets. Admin admitted members and changed a role. The reviewer uploaded, analyzed, overrode, reloaded, compared versions and inspected history. Audit verification succeeded and a prior token returned 401 after logout. |
| Repeat run | One account switch returned an unexpected 401. After allowing the SDK's five-second issuance tolerance with strict expiry and a regression test, the full rerun passed. The original cause was not independently established. |
| PostgreSQL concurrency | Three successful writes, one duplicate conflict. Verified the rehearsal chain from 27 to 32 events. |
| Original deployment | Both migrations reached v21_retire. Alembic reported no pending model changes. Nine table digests matched, excluding the retired password and new subject fields. Preserved 3 users, 6 contracts, 7 versions, 7 documents, 52 clauses, 6 policies, 11 findings, 10 events and one audit head. Chain verification passed. |
| Live access boundary | Sign-in and sign-up rendered. An unlinked Clerk user received 403 and saw their own subject. Anonymous membership, agreements, users and schema calls returned 401. Legacy login and logout returned 404. Health and readiness returned 200. |

Tests excluded production credentials, manual email delivery, social providers and sustained load. Live session and account checks add network latency and require Clerk availability. This remains a single shared workspace. Historical credential backups need private storage.

## Historical ARCE 2.0 delivery record

| Phase | Files and checks |
| --- | --- |
| 0 | engineering-audit.md and ADR 002. Baseline 25 pytest, 5 Vitest, Ruff, build and migration check passed |
| 1 | auth.py, v2_identity, Session.tsx, setup_demo.py, API and lock updates. 29 pytest and 5 Vitest passed |
| 2 | db.py, ingestion.py, rules.py, v2_versions and snapshot routes. 30 pytest passed |
| 3 | services/audit.py, services/audit_verification.py, v2_chain and corruption tests. 37 pytest passed. Verified all five imported events |
| 2 comparison follow-up | comparison.py and lifecycle checks. 38 pytest passed. Ambiguous matches remain unmatched |
| 4 | search.py, retrieval.py, evaluate.py and fixtures.tsv. 39 pytest passed. See evaluation-report.md for the 36-query sweep and 11 simulated outputs |
| 5 | boundary.py, pdf_worker.py, serve.py, Docker and Nginx. 42 pytest passed. Dependency scans reported zero known package advisories at verification |
| 6 | Versions.tsx, Workspace.tsx, Session.tsx, shared UI and API schemas. Strict build, 7 Vitest cases and authenticated Chrome workflow passed |
| 7 | tests/postgres.py, security, retrieval and integration tests. 46 pytest passed. Ruff passed. PostgreSQL race returned three successes and one conflict. Verified 22 rehearsal events |
| 8 | README and v2 documentation. Fresh and existing PostgreSQL migrations, idempotent seed, Docker startup and live chain verification passed |

Existing volume before and immediately after migration contained four agreements, eight findings, 28 clauses and five events. Four version records were created. Browser runs subsequently added two synthetic agreements, including one with a replacement version. The latest HTTP verification checked ten events. One browser run stopped after writing its decision due to a duplicate label selector. A scoped selector fixed it and the complete rerun passed.

Warnings include Starlette's deprecation of HTTPX TestClient support, Node 26 module registration and ignored Zod purity annotations during bundling. No live model test, independent legal corpus, load or penetration testing was performed. Remaining engineering priorities are unique non-demo credentials and stronger identity controls, independent audit anchoring, parser confinement and evaluation on held-out documents.
