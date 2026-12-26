# ARCE 2.1 HTTP contract

Use /api/v1 with `Authorization: Bearer <Clerk session token>`. Health and readiness are public. GET /auth/me resolves the active profile. Sign-in and sign-out happen in Clerk. Invalid authentication returns 401, denied access 403, rate limiting 429 and provider outages 503.

Administrators may GET /users, POST /users with clerk_user_id and optional internal_id, PUT /users/{id} with role and is_active, GET /audit/verify and GET /openapi.json. Local access changes apply on the next call. The actor comes from the resolved membership.

Use GET /contracts/{id}/versions and POST /contracts/{id}/versions?base=N for a complete replacement. GET /contracts/{id}/versions/{number}/compare compares to the preceding revision. GET /clauses/{id} reads a source span. Optional version_id filters on clauses, findings and version lists select historical evidence. GET /ready probes storage and GET /health is liveness. The generated /openapi.json describes wire fields.

## Domain endpoints
Under /api/v1 return JSON with UUID identifiers and UTC timestamps. Paginated lists take limit (1–100) and offset (>=0) and return items and total. Errors carry detail. Invalid input 422, missing resource 404, duplicate or illegal transition 409, oversized document 413, unsupported format 415.

- GET /health and /overview for liveness and aggregate counts.
- POST /contracts with name, GET collection by q and status, GET /contracts/{id} for details.
- POST /contracts/{id}/documents with multipart file, POST /contracts/{id}/analyze once. GET child collections clauses and audit.
- GET and POST /policies, PUT /policies/{id} with current version.
- GET /findings by contract_id, severity, category and status or GET /findings/{id}. POST /findings/{id}/review with status and optional justification subject to lifecycle rules.

Creation returns 201. Successful reads and transitions return 200.

The findings filter accepts status=OPEN for PENDING and IN_REVIEW combined. GET /overview returns agreements, awaiting, open, high, recent and activity. High counts only open high-severity findings. Attachment size limits apply to file bytes. The web proxy also limits the entire multipart request to 6 MiB.

Policy kinds are presence, notice, cap and dates. Notice and cap require positive integer thresholds. Revision conflicts and attempts to change policy codes return 409. GET /contracts/{id}/audit returns oldest first. Analysis records the authenticated reviewer or the system seed identity, and each successful review transition adds a separate event.
