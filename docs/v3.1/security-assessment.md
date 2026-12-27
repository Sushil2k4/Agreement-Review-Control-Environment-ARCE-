# Defensive review

| Operation | Admin | Reviewer | Read-only | Unadmitted or disabled | No session |
| --- | --- | --- | --- | --- | --- |
| Shared agreements, findings, clauses, versions, history and controls | Read | Read | Read | 403 | 401 |
| Draft, file, analysis, version and review writes | Allow | Allow | 403 | 403 | 401 |
| Membership writes and history, control edits, verification, schema | Allow | 403 | 403 | 403 | 401 |

This is policy. The test matrix identifies exercised calls. All admitted members can read every agreement. No separate tenant or per-agreement isolation is implied. Sign-in does not create membership. Server dependencies resolve UUID, active status and role. Input schemas reject additional membership role fields, linked subjects are unique and self-edit is prohibited.

Reviewed explicit bearer transport, origin checks, disabled API cookie forwarding, lack of permissive CORS, parameterized ORM usage, escaped text rendering, bounded upload handling and route-template logs. The browser CSP permits Clerk and embedded fonts. Compression is enabled at Nginx for static assets. The API supplies no-store responses. Do not enable compression for dynamic private responses without a separate review. npm audit reported zero known vulnerabilities. These checks do not replace an independent penetration test, container review or full dependency scan.

v31_members permits a null contract reference only for a membership event. A database constraint requires one scope and the target UUID enters the hash for new member events. Historical contract encoding is unchanged. Dashboard activity excludes membership events. Only administrators can read the new history endpoint. The audit chain still trusts the database owner. Downgrade refuses to restore a non-null contract constraint while member events exist. Preserve backups and reconcile any post-migration writes before rollback.
