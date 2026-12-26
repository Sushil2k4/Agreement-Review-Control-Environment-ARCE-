# ARCE 2.0 access and version changes

Use /api/v1. POST /auth/login with email and password. Store the returned session cookie in a cookie jar. Supply the X-ARCE header with value 1 on every write including login and logout. GET /auth/me for the active profile. POST /auth/logout revokes the session. Unauthenticated protected calls return 401. Unauthorized roles or missing write protection return 403. Exceeded rate limits return 429.

Review requests now accept only status and justification. Actor identity comes from the current session. Administrators have GET and POST /users, PUT /users/{id} with role and is_active, and GET /audit/verify. Every access update revokes the target's sessions.

Use GET /contracts/{id}/versions and POST /contracts/{id}/versions?base=N for a complete replacement. GET /contracts/{id}/versions/{number}/compare compares to the preceding revision. GET /clauses/{id} reads a source span. Optional version_id filters on clauses, findings and version lists select historical evidence. GET /ready probes storage and GET /health is liveness. The generated /openapi.json describes wire fields.

# HTTP contract
Under /api/v1 return JSON with UUID identifiers and UTC timestamps. Paginated lists take limit (1–100) and offset (>=0) and return items and total. Errors carry detail. Invalid input 422, missing resource 404, duplicate or illegal transition 409, oversized document 413, unsupported format 415.

- GET /health and /overview for liveness and aggregate counts.
- POST /contracts with name, GET collection by q and status, GET /contracts/{id} for details.
- POST /contracts/{id}/documents with multipart file, POST /contracts/{id}/analyze once. GET child collections clauses and audit.
- GET and POST /policies, PUT /policies/{id} with current version.
- GET /findings by contract_id, severity, category and status or GET /findings/{id}. POST /findings/{id}/review with status and optional justification subject to lifecycle rules.

Creation returns 201. Successful reads and transitions return 200. Generated /openapi.json is the field-level contract.

The findings filter accepts status=OPEN for PENDING and IN_REVIEW combined. GET /overview returns agreements, awaiting, open, high, recent and activity. High counts only open high-severity findings. Attachment size limits apply to file bytes. The web proxy also limits the entire multipart request to 6 MiB.

Policy kinds are presence, notice, cap and dates. Notice and cap require positive integer thresholds. Revision conflicts and attempts to change policy codes return 409. GET /contracts/{id}/audit returns oldest first. Analysis records the authenticated reviewer or the system seed identity, and each successful review transition adds a separate event.
