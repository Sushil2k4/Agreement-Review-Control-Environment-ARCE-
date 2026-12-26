> Historical MVP specification. See [ARCE 2.0](v2/implementation-status.md) for the current design and verification.

# Verification

Run the commands in the [README](../README.md). Tests use HTTPX via FastAPI TestClient and an isolated SQLite store with foreign keys. They exercise validation, provenance, duplicate detection, multiple files, frozen analysis, threshold boundaries, policy updates, provider fallback, rejected transitions, justifications, audit entries and dashboard totals.

Vitest and Testing Library exercise rendering, loading, error propagation, status and rejection or override validation. The Playwright script exercises the default Compose demo via Chrome, including PostgreSQL persistence across browser reload. It creates one agreement. Reset only disposable environments.

## Fixed evaluation

Run `docker compose exec api python -m app.evaluate`. The four retrieval and deterministic cases in backend/app/evaluate.py include a 30-day match, a 5-day deviation, absent text and unrelated payment text. A positive detection includes failure to locate a mandatory termination section. The harness counts a relevant retrieval or correct abstention as a hit.

| Measure | Result | Interpretation |
| --- | --- | --- |
| Retrieval or abstention | 4/4 | Two relevant cases and two abstentions |
| Deterministic precision | 3/3 | True positives among flags |
| Deterministic recall | 3/3 | True positives among expected flags |
| Simulated structured output validity | 4/5 | One deliberately malformed response |
| Evidence validity after filtering | 1/1 | Only the exact, correctly linked quote survived |

The simulated inputs also include a fabricated span, a wrong policy and irrelevant text. This checks the validator. No live model quality or general legal accuracy is measured.
