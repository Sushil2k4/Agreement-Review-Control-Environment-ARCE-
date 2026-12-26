# Tamper-evident analysis and review history

The original event UUID is the event ID. During migration, order existing events by UTC timestamp and UUID. Keep self-declared labels, leave missing identities null and associate legacy events with v1. This commits to legacy contents as received. It cannot establish what happened before migration.

The writer locks audit_head row 1 FOR UPDATE after acquiring the agreement lock. The head stores the last sequence and digest. Genesis uses sequence 0 and 64 zero characters. Allocate the next integer, assign the UUID and timestamp, copy the prior digest, hash the event and flush the new row and head in the business transaction. A failed flush or later commit rolls everything back. No MAX query or nontransactional sequence is used.

## Canonical payload

Include exactly id, sequence, actor_id, actor, contract_id, version_id, finding_id, action, previous, current, justification, created_at and previous_hash. Encode UUIDs as lower-case hyphenated strings, null as JSON null, sequence as a JSON integer and timestamps as UTC ISO 8601 with six fractional digits and +00:00. Preserve original strings without Unicode normalization. Sort JSON keys lexicographically. Use comma and colon separators without whitespace, unescaped Unicode and UTF-8 bytes. Store lowercase SHA-256 hex in event_hash. The digest itself is excluded.

GET /api/v1/audit/verify is administrator-only. The verifier locks the head for shared reading and streams events in sequence. It checks continuity, prior digest, recomputed digest and terminal head. The result gives valid, checked, first_invalid and reason. Verification shares the canonical encoding with the writer but has independent traversal and no mutation path. The migration uses its own encoding. Verification takes linear time and can delay review writes.

The chain covers analysis and review actions. It does not cover every administrative edit, login or draft mutation. Input bytes have separate digests. Application endpoints expose no history updates or deletes. PostgreSQL triggers and runtime privileges add defense in depth. A privileged operator can replace both records and head. External anchoring and independent retention would be needed for stronger guarantees. On failure freeze writes operationally, preserve a backup and compare against trusted records before any repair.
