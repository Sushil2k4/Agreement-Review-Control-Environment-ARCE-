> Historical MVP specification. See [ARCE 2.0](v2/implementation-status.md) for the current design and verification.

# Persistence
UUID keys and UTC creation times throughout. Contracts own documents (unique SHA-256, display filename and extracted pages) and clauses (document provenance, ordinal, original and normalized language, category and heuristic confidence). JSONB holds ordered page strings because document boundaries vary. Do not retain raw uploads.

Policy rules use a stable code and revision. Findings link a contract, optional clause and rule, snapshot expected and observed text and separate method from disposition. Review events reference contract and optionally finding and retain actor, time, reason and both states. Application append only. Index parent lookups and filter columns.
