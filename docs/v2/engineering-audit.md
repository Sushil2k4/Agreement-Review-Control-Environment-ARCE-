# ARCE 2.0 engineering audit

Baseline f7a80d6038343f03174ecd47fcaacabd3687164c on clean main, matching origin. Inventory before changes included four contracts, four extracted documents, 28 clauses, eight findings and five events. A local custom-format pg_dump was inspected and excluded from Git.

1. Architecture. Keep the synchronous FastAPI monolith, storage in PostgreSQL, strict React and Query frontend behind Nginx. Alembic e918cbcfc0e4 matches the live schema. Retain parameterized SQLAlchemy and explicit wire schemas.
2. Security. main.py has no authentication dependency. Decision.tsx supplies actor text. All users can edit controls and access every record. Direct API access bypasses proxy limits. PDF parsing runs in process. npm audit returned seven entries including two critical. Update dependencies and check both locks.
3. Integrity. Existing row locks, mandatory reasons and terminal states are valuable. Timestamps alone cannot prove order or detect deletion. A newly uploaded revision cannot safely share the previous outcome.
4. Model. Multiple attachments form one analysis. Existing document UUIDs identify extracted pages and clauses. Raw files and authenticated historical uploaders are unavailable. Findings without clauses need an explicit version parent.
5. API. Preserve /api/v1. Remove actor from review input. Require a server session, restrict mutations, and scope default aggregates to current versions. Keep historical IDs readable.
6. Retrieval. BM25 ranks within a classifier gate. Paraphrases are lost. Exact quote checks lack version binding. Four retrieval fixtures and simulated output do not measure ranking quality.
7. Coverage. Reproduced 25 pytest and five Vitest passes, Ruff, build and schema check. Missing tests include conflicting PostgreSQL writes, disabled sessions, audit rollback, tampering, extraction isolation and stale reviews. Repeat the browser workflow after authentication.
8. Migration. Backfill one snapshot per existing agreement with attachments. Preserve IDs, timestamps and free-text legacy actors. Start integrity guarantees at migration. Rehearse on restored data before upgrading the live volume. Never recreate the volume.
9. Improvements. Introduce revocable sessions and a single shared role scope, explicit revision snapshots and a serialized chain head. Use local embeddings and measure abstentions. Bound parser resources.
10. Delivery. P0 identity, immutable versions, audit integrity and transaction tests. P1 conservative diff and retrieval evaluation. P2 operational controls and workflow integration. Finish with migration, browser and delivery verification.
