# Security model

One shared workspace. All active accounts may read all agreements, versions, findings, controls and related history. Use separate deployments for separate trust domains. ADMIN creates users, changes role and active status, revokes sessions, edits controls and verifies the chain. ADMIN and REVIEWER may upload, analyze and review. READ_ONLY has no mutation rights beyond session management.

Argon2id password hashes use argon2-cffi defaults. Login issues a fresh 32-byte random secret in an HttpOnly SameSite=Strict cookie. Only a keyed HMAC-SHA256 fingerprint is persisted. SESSION_KEY must be at least 32 bytes. Sessions expire after 30 minutes. Logout deletes the row. Access changes delete all affected sessions. Every protected request checks activity, expiration and current role. A request already authorized can finish during revocation. Rotate SESSION_KEY and restart to invalidate old cookies.

The same-origin UI supplies X-ARCE: 1 on writes including login. The header is public. A cross-origin script would need CORS permission for it. No CORS allowlist is enabled. Cross-site Fetch Metadata is rejected. The HTTP loopback demo explicitly sets COOKIE_SECURE=0. A TLS deployment needs COOKIE_SECURE=1, which also enables the __Host- cookie prefix. Avoid other untrusted applications on the same cookie host.

Development users share a locally generated demo password for convenience. They cannot establish real individual attribution. Never reuse demo accounts for sensitive data. User creation accepts passwords of 14–256 characters. No password reset, MFA or account recovery is supplied.

Runtime access uses arce_runtime, with no audit update or delete privileges. The compose owner runs migrations. Review records and extracted documents have update/delete rejection triggers. The runtime role can still insert events and update the head. Owner access and a compromised application remain sensitive. Operator access to one-time configuration or backups can expose data. No encryption-at-rest claim is made.

Design references include the OWASP [CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) and [password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
