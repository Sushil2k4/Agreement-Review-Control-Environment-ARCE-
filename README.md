# ARCE · Agreement Review & Control Environment

An independent portfolio project for evidence-based contract review. The demo uses fictional agreements and illustrative policies. It has no institutional affiliation or endorsement. Use synthetic documents only.

## Run locally

Install Docker Desktop with Linux containers and Compose v2. From the repository root create a local password once. Keep the same password while retaining the PostgreSQL volume.

PowerShell

```powershell
if (!(Test-Path .env)) { "POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Set-Content -Encoding ascii .env }
docker compose up -d --build --wait
docker compose ps
```

Linux or macOS

```sh
test -f .env || (umask 077 && printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)" > .env)
docker compose up -d --build --wait
```

Open [ARCE](http://127.0.0.1:8131), [API docs](http://127.0.0.1:8130/docs) or the [OpenAPI schema](http://127.0.0.1:8130/openapi.json). Initial image and dependency downloads require internet access. Subsequent starts with cached images work without a model or API key. Use `docker compose logs api` to diagnose startup.

The API runs Alembic and seeds an empty playbook at startup. Stop with `docker compose down`. **Reset only a disposable demo** with `docker compose down -v` followed by `docker compose up -d --wait`. The reset deletes every agreement, policy edit and audit event in this project's volume.

## Walk through the demo

1. Open Cedar in the review queue. Compare the highlighted 10-day notice against the 30-day policy, then inspect the cap and dates. Vale has four missing-section flags. Harbor has no detected flags.
2. Select a finding, enter a synthetic reviewer ID and start review or record a final decision. Rejection and override require a reason. Reload to inspect the chronological audit history. Disposing of all findings marks an agreement reviewed. No state grants contract approval.
3. In Playbook edit severity, active status, numeric thresholds or notes. Notes provide context. Rule kind and numeric fields control deterministic logic. Existing results retain their policy version and expected language.
4. For a new analysis, copy Harbor from `sample_data/` and change the notice period to 12 days. Choose **New agreement**, create a draft, upload the changed file and run analysis. Identical bytes are rejected globally. Attach all documents before analysis.

## Architecture

| Location | Responsibility |
| --- | --- |
| backend/app | FastAPI routes and schemas, SQLAlchemy persistence, ingestion, policy rules, BM25 retrieval, evaluation and seeding |
| backend/migrations | Alembic baseline with UUID keys, foreign keys and indexes |
| frontend/src | Strict React and TypeScript, React Router, Query, Hook Form, Zod, Tailwind and Lucide |
| backend/tests and frontend/tests | HTTPX, pytest, Vitest, Testing Library and browser verification |
| sample_data | Three synthetic UTF-8 agreements |
| docs | [Specifications](docs/functional-specification.md), [architecture](docs/architecture.md), [API](docs/api-contract.md), [threat model](docs/threat-model.md) and [delivery record](docs/implementation-status.md) |

A single backend uses PostgreSQL. Nginx serves the static web client and proxies /api. The database stays on the Compose network. API and web ports bind to loopback. The demo trusts the local operator. There is no identity verification, authorization or tamper-proof event store.

### Input and analysis boundaries

Use UTF-8 TXT or selectable PDF, at most 5 MiB, 100 PDF pages, 1 million extracted characters and 2,000 sections per file. Empty or image-only pages cause rejection. No OCR. The system retains extracted text and file metadata. It discards original bytes. Use numbered sections or blank lines and labels such as `Parties:`, `Effective date:`, `Expiration date:` and `Governing law:`. The first matching value wins. Use ISO dates, explicit written notice in days and integer USD caps.

Category and confidence are heuristics. Uncertain sections need manual inspection. Presence checks cannot establish the legal effect of wording or handle all negation. Missing means no matching section was detected. Final decisions and analyzed agreements are closed to edits. Create a new agreement with revised input to repeat analysis.

### Optional model

Leave the three LLM settings blank for offline operation. To opt in, add LLM_URL (full chat-completions endpoint), LLM_MODEL and LLM_API_KEY to the ignored .env file and recreate the API with `docker compose up -d --force-recreate api`. Use an authorized HTTPS endpoint supporting JSON mode. Enabling it sends up to 16 retrieved clause and policy pairs, including up to 1,500 source characters per pair, to that endpoint. This also applies during initial seeding.

The provider can propose exact quotes for inspection. The server checks the retrieved pair, category overlap and verbatim source span. Quotes do not validate legal meaning. Unsupported suggestions are discarded. Provider failure leaves local checks available. Review writes require a separate human action.

## Development and checks

For host-side checks use Python 3.12 with uv and Node 24+ with npm. In a fresh shell run from the project root.

```sh
cd backend
uv sync --frozen
uv run pytest -q
uv run ruff check app tests
cd ../frontend
npm ci
npm test
npm run build
cd ..
docker compose exec api alembic check
docker compose exec api python -m app.evaluate
```

In PowerShell use `npm.cmd` if script execution is restricted. Unit tests use temporary SQLite with foreign keys enabled. To develop against a separate local PostgreSQL database set DATABASE_URL to a `postgresql+psycopg://` connection string. From backend run `uv run alembic upgrade head`, `uv run python -m app.seed` and `uv run uvicorn app.main:app --reload`. In a second terminal run `npm run dev` from frontend. Vite proxies to port 8000.

For the optional Chrome smoke test, start Compose with the default policies, run `node tests/browser.mjs` from frontend and expect one additional fictional agreement with an overridden finding. Screenshots stay under ignored .local. Set BROWSER_CHANNEL to msedge for Edge. Use a disposable database.

The fixed evaluation reports retrieval or abstention, deterministic precision and recall, schema acceptance of simulated outputs and reference validity among retained observations. See [test strategy](docs/test-strategy.md). The corpus is intentionally small and provides regression checks only.
