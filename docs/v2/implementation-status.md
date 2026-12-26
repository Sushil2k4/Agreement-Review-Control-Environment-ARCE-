# Delivery record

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
