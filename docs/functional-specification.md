> Historical MVP specification. See [ARCE 2.0](v2/implementation-status.md) for the current design and verification.

# Review lifecycle
Create a draft with a name, attach one or more unique documents and explicitly run analysis. Reject malformed, duplicate, oversized and empty input atomically. Freeze documents and findings after analysis to preserve evidence. For revisions create a new agreement with changed source. Unknown classifications require inspection.

Check presence, ISO date order, notice days and USD caps. Absence means no match within extracted text. Ambiguous language warrants inspection. Zero findings means no flags, never approval. Otherwise await review until all findings receive terminal decisions.

A pending finding can enter review or go directly to accepted, rejected or overridden. In review permits the same three outcomes. Reject and override require a nonblank reason. Terminal decisions are final. Acceptance acknowledges the finding. Capture actor and transition in the same transaction. Policy edits affect future analyses only.
