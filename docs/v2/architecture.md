# Architecture

React Router renders a single workspace. Query keys include version filters. Zod checks API data, and the identity context selects available controls. Nginx serves the static build and forwards /api on the same origin. The React ClerkProvider and Session gate maintain a separate query cache per session. api.ts obtains a bearer from Clerk. FastAPI verifies it locally, checks live identity in Clerk and resolves membership by subject. A request-scoped SQLAlchemy session performs the business transaction. PDFs pass through a bounded child process. PostgreSQL holds the source bytes, extracted pages, clauses, review history and internal memberships.

## Relationships

- users.clerk_user_id is a unique optional link to Clerk. Internal UUIDs identify uploads and new human audit events.
- contracts → document_versions → contract_documents and clauses. The current pointer is the contract revision number. Clauses reference a specific attached file.
- findings reference a contract, version and policy and, when present, a clause. Missing-section flags have no source quote. Version snapshots store metadata, policy expectations and candidate scores in JSON. Extracted page arrays use JSONB on PostgreSQL.
- review_events reference contracts, versions and optionally findings and users. audit_head serializes inserts. A static migration snapshot protects imported IDs.
- Source metadata and policy expectations are copied at analysis. A change to an editable policy takes effect on later analyses. Detection and human status occupy separate fields.

## Operations

Deploy only one API instance against the dedicated Compose database. The launcher rotates the dedicated runtime role password on each start, then replaces itself with Uvicorn. Concurrent replicas would invalidate each other's credentials. Database credentials reside in the deployment environment. Host and Docker administrators are trusted.

Liveness at /api/v1/health is independent of storage. Readiness at /api/v1/ready checks connectivity. SQL failures return 503 and conflicts return 409. A lost commit acknowledgment can leave a successful operation visible after a client error. Reload before retrying. Duplicate hashes, revision preconditions and terminal states constrain replay. Creation of an empty draft has no idempotency key.

The request log carries a generated correlation ID, route template, status, elapsed milliseconds and error class. Match it to X-Request-ID. Uvicorn and Nginx access logs are disabled to avoid logging user queries. If a worker times out, input is rejected. If a provider is unavailable, inspect the snapshot analysis status. A migration or seed failure stops startup. Restore to a separate instance and investigate before changing the original volume.
