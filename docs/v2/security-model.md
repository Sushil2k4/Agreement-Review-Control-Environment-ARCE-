# Security model

Clerk handles credentials, email verification, login, logout and session lifecycle. The [permission matrix](identity-and-role-mapping.md) describes the single shared workspace. Internal role and status are queried on every call. API inputs cannot set an actor or grant the caller a role. Previously authorized work can finish during revocation.

## Request checks

1. Require a single bounded Authorization bearer header. Forward only that header to Clerk authenticate_request with a pinned public key, explicit authorized parties and session token type. Check the issuer, azp, session state, subject and session ID. The SDK allows five seconds for clock differences. ARCE independently requires an unexpired integer exp.
2. Check active state, expiry and ownership of the live session and the external account's status and primary verification. This incurs two provider reads per protected request. Outages and limits can block legitimate access. No stale authorization fallback is permitted.
3. Resolve the subject to an active membership and enforce the route dependency. Only health and readiness probes are public API operations. OpenAPI requires Admin. Sign-out removes the protected view and the session's query cache.

## Browser and server trust

The client omits cookies on API requests and rejects redirects. Nginx strips Cookie before forwarding API calls. No cross-origin API access is granted. When present, Origin must match the verified authorized party. The old custom CSRF header is unnecessary because the API requires an explicit bearer and ignores ambient credentials. Keep that boundary if adding routes. Same-origin script compromise can still act as the user.

Only the publishable key is compiled into the UI. Keep backend secrets, local claim files, private backups and test settings outside version control. Never log bearer headers or full URLs. Check the [threat model](threat-model.md) for rate limits and remaining risks.

Runtime access uses arce_runtime, with no audit update or delete privileges. The compose owner runs migrations. Review records and extracted documents have update/delete rejection triggers. The runtime role can still insert events and update the head. Owner access and a compromised application remain sensitive. Operator access to one-time configuration or backups can expose data. No encryption-at-rest claim is made.
