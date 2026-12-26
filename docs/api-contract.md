# HTTP contract
Under /api/v1 return JSON with UUID identifiers and UTC timestamps. Lists take limit (1–100) and offset (>=0) and return items and total. Errors carry detail. Invalid input 422, missing resource 404, duplicate or illegal transition 409, oversized document 413, unsupported format 415.

- GET /health and /overview for readiness and aggregate counts.
- POST /contracts with name, GET collection by q and status, GET /contracts/{id} for details.
- POST /contracts/{id}/documents with multipart file, POST /contracts/{id}/analyze once. GET child collections clauses and audit.
- GET and POST /policies, PUT /policies/{id} with current version.
- GET /findings by contract_id, severity, category and status or GET /findings/{id}. POST /findings/{id}/review with actor, status and optional justification subject to lifecycle rules.

Creation returns 201. Successful reads and transitions return 200. Generated /openapi.json is the field-level contract.

The findings filter accepts status=OPEN for PENDING and IN_REVIEW combined. GET /overview returns agreements, awaiting, open, high, recent and activity. High counts only open high-severity findings. Attachment size limits apply to file bytes. The web proxy also limits the entire multipart request to 6 MiB.

Policy kinds are presence, notice, cap and dates. Notice and cap require positive integer thresholds. Revision conflicts and attempts to change policy codes return 409. GET /contracts/{id}/audit returns oldest first. Analysis creates a system event, and each successful review transition adds a separate event.
