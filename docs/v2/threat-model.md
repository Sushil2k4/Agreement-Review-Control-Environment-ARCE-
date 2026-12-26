# Threat boundaries

| Threat | Existing control | Residual risk |
| --- | --- | --- |
| Untrusted or compromised reviewer | Server-side role checks, revocation, terminal decisions, actor UUID | All members share the workspace. No per-contract access list and MFA depends on Clerk configuration |
| Cross-site request or malicious text | Explicit bearer only, origin checks, no cross-origin API grants, CSP, escaped React strings | Same-origin script compromise still acts with the user's rights |
| Malicious file or oversized upload | Extension and MIME agreement, byte checks, generated storage ID, UTF-8 checks, isolated PDF process | Native parser bugs, unrecognized actions and decompression pressure. The child is not a network or OS sandbox |
| Data leakage | Loopback bindings, route-template logs, private PostgreSQL storage, no raw file serving | Local administrators, backups and opt-in external provider see sensitive data |
| Bad AI suggestions | No model tools, strict schema, identifier and span validation, human-only review | Irrelevant exact quotes and deceptive text remain possible |
| Conflicting writes | PostgreSQL row locks, unique content and revision constraints, global audit head | Lock contention, deliberate availability attacks and slow provider calls |
| Malicious database changes | Restricted runtime role, history triggers, hash-chain verification | Owner can bypass protections and rewrite history |
| Dependency risk | Locked dependencies, npm audit and pip-audit checks | Scans cover known package advisories only. Container OS and future disclosures require separate monitoring |

The API limits writes to 120 per minute per connecting peer and membership writes to 12 per minute in a separate bucket. Nginx clients share one backend peer. State is process-local and clears on restart. Request limits are 64 KiB for ordinary writes and 6 MiB for upload envelopes. File bytes are capped at 5 MiB. At most eight draft files are accepted.

PDF parsing gets a temporary working directory, a small environment allowlist, a ten-second parent timeout and, on Linux, 5 CPU seconds and 512 MiB address space. Encrypted, repaired, embedded-file and empty-page PDFs are rejected. Only text extraction is invoked. No attachment, link or script is executed. Input may still consume resources before extraction. Keep this deployment local and synthetic.
