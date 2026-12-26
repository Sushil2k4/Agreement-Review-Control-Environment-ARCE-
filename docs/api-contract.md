# HTTP contract
Under /api/v1 return JSON with UUID identifiers and UTC timestamps. Lists take limit (1–100) and offset (>=0) and return items and total. Errors carry detail. Invalid input 422, missing resource 404, duplicate or illegal transition 409, oversized document 413, unsupported format 415.

- GET /health and /overview for readiness and aggregate counts.
- POST /contracts with name, GET collection by q and status, GET /contracts/{id} for details.
- POST /contracts/{id}/documents with multipart file, POST /contracts/{id}/analyze once. GET child collections clauses and audit.
- GET and POST /policies, PUT /policies/{id} with current version.
- GET /findings by contract_id, severity, category and status or GET /findings/{id}. POST /findings/{id}/review with actor, status and optional justification subject to lifecycle rules.

Creation returns 201. Successful reads and transitions return 200. Generated /openapi.json is the field-level contract.
