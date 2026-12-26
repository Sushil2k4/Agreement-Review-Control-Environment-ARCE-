# Independent acceptance baseline

Starting point f227cb6 matched origin with a clean tree. Docker web, API and PostgreSQL running. Private pre31.dump taken before schema work. One active linked administrator, secondary subject verified by the configured directory with no membership or matching contact. Synthetic browser runs use the separate obsidian Compose project on 5173. Never run write fixtures on the primary database.

Routes and capabilities follow [3.0 inventory](../v3/design.md). FastAPI public probes are health and ready. Protected reads include auth/me, overview, contracts and detail, clauses and detail, findings and detail, versions and comparison, policy list and contract audit. Writers create contracts, attach documents, analyze, replace versions and submit reviews. Administrators additionally manage users and policies, verify audit and access OpenAPI. PostgreSQL holds users, contracts, document_versions, contract_documents, clauses, policy_rules, findings, review_events and audit_head.

Run host checks and real Clerk development journeys separately. Compare original UUIDs and event hashes before and after migration. Use an isolated PostgreSQL rehearsal for races. Require fresh admission, scoped denial, reversible status updates and attributed events before recommending release. Treat external DNS errors as failures even when functional checks finish.
