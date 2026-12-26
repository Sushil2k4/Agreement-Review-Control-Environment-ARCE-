# ARCE 2.0 · Agreement Review & Control Environment

An independent portfolio project for structured contract analysis, version comparison and attributed human review. All bundled agreements and controls are fictional. There is no institutional affiliation or endorsement. Use synthetic data only.

## Start or upgrade locally

Install Docker Desktop with Linux containers, Docker Compose v2 and Python 3.12+. For an existing installation keep its .env, Compose project name and PostgreSQL volume. Take a private [backup](docs/v2/test-strategy.md) first. From the repository root run

```sh
python setup_demo.py
docker compose up -d --build --wait
docker compose ps
docker compose exec api alembic check
```

The helper adds missing local settings. It preserves existing credentials. The API applies Alembic migrations, seeds empty tables and switches to a restricted database role before accepting traffic. The first build requires internet access. No model key is required. To stop without removing records use `docker compose down`. Avoid volume removal. The v2 migrations deliberately refuse destructive downgrades.

Open [ARCE](http://127.0.0.1:8131). [OpenAPI](http://127.0.0.1:8130/openapi.json), [interactive docs](http://127.0.0.1:8130/docs) and [readiness](http://127.0.0.1:8130/api/v1/ready) are available locally. Use the web client for authenticated operations. Swagger does not supply the required write header automatically.

### Demo credentials

| Email | Access |
| --- | --- |
| admin@arce.test | Manage users and sessions, edit policies, review and verify audit integrity |
| reviewer@arce.test | Create, upload, compare and review |
| reader@arce.test | View the shared workspace, evidence and history |

All three **fictional local accounts** use the generated DEMO_PASSWORD in the ignored .env file. In PowerShell copy it to the clipboard without displaying it with

```powershell
((Get-Content .env | Where-Object { $_ -like 'DEMO_PASSWORD=*' }) -split '=', 2)[1] | Set-Clipboard
```

Clear the clipboard after use. On other systems open .env locally and copy that value. The development seed command is `docker compose exec api python -m app.seed`. It leaves existing accounts intact. Changing DEMO_PASSWORD after seeding does not reset accounts. Do not share .env or use these shared credentials for real identity assurance.

### Try the workflow

1. Open Cedar in the queue. Inspect its notice period, liability and date flags. Vale lacks four sections. Harbor has no detected flags under the initial playbook.
2. Select a finding and compare the exact observed text and policy. Reject or override requires a reason. Final decisions close the finding permanently. Reviewed means the review queue is complete. ARCE never approves contracts.
3. Copy sample_data/harbor.txt and change the 30-day notice to 12 days. Create a draft, attach the changed file and run analysis. Duplicate content is refused globally by SHA-256. Use numbered sections, blank lines, explicit USD amounts and labeled ISO dates.
4. Change 12 days to 18 in the copy. In the agreement select **Upload new version** to supply a complete replacement. Inspect the side-by-side comparison and earlier outcomes in version history. Changed terms require a new review when flagged.
5. Sign in as an administrator and open **Access** to verify the event chain, add members or revoke sessions. Adjust policy thresholds in **Playbook**. Changes apply to future analyses.

## Architecture

```mermaid
flowchart TD
  Browser[React and TypeScript] --> Web[Nginx loopback proxy]
  Web --> API[FastAPI modular monolith]
  API --> Auth[Argon2 and revocable sessions]
  API --> Analysis[Rules and hybrid retrieval]
  Analysis --> Worker[Bounded PDF child process]
  Analysis -. optional evidence only .-> Model[JSON chat endpoint]
  API --> Review[Review and audit transaction]
  Auth --> DB[(PostgreSQL)]
  Analysis --> DB
  Review --> DB
```

| Location | Responsibilities |
| --- | --- |
| frontend/src | Vite, React Router, TanStack Query, React Hook Form, Zod, Tailwind and Lucide |
| backend/app | FastAPI, Pydantic, SQLAlchemy, authentication, versions, comparison, rules, retrieval and logging |
| backend/app/services | Audit append and independent traversal |
| backend/migrations | Original baseline plus three forward migrations |
| backend/tests and frontend/tests | pytest, HTTPX, PostgreSQL rehearsal, Testing Library, Vitest and Playwright |
| sample_data and docs/v2 | Synthetic samples, specifications, measured results and limitations |

One contract owns numbered versions. Each version groups source documents, extracted clauses and policy findings. A finding links to its policy and to a clause when evidence exists. Human events link the version and finding to a user. A locked singleton serializes SHA-256 chain writes in the same transaction. The chain detects inconsistencies against the stored head. A privileged database owner could rewrite it. Original uploads and verified actors missing from v1 cannot be recovered.

Sessions use Argon2id password verification, short-lived HttpOnly SameSite cookies and a keyed server-side fingerprint. State-changing requests require X-ARCE: 1. COOKIE_SECURE=0 is strictly for loopback HTTP. An HTTPS deployment requires COOKIE_SECURE=1. All members share one workspace. Additional deployment controls are needed before handling sensitive documents.

Text processing accepts UTF-8 TXT and searchable PDF up to 5 MiB per file, with 100 pages, one million extracted characters and 2,000 sections per file. PDF isolation is process-level. There is no OCR. The first matching metadata label wins. Ambiguous language, unusual dates and negation still need manual inspection.

## Optional analysis and evaluation

BM25 and local NumPy latent semantic embeddings rank policy and clause pairs. Inspect recorded source IDs and scores in **Retrieval evidence** for newly analyzed versions. Leave LLM_URL, LLM_MODEL and LLM_API_KEY empty to stay offline. To opt in, set all three for an authorized HTTPS chat-completions endpoint supporting JSON mode and run `docker compose up -d --force-recreate api web`. This discloses up to sixteen source prefixes of 1,500 characters plus policy and location data per analysis, including initial sample analysis. An unavailable provider leaves deterministic checks operational. Only a human may submit a decision.

```sh
docker compose exec api python -m app.evaluate
```

The [evaluation report](docs/v2/evaluation-report.md) compares retrieval ranking, extraction, policy flags and synthetic citation validation. The small calibration dataset cannot establish legal accuracy. No live LLM performance is claimed.

## Development and regression checks

Install uv and Node 24+ with npm. Run these commands from the repository root. In PowerShell use npm.cmd if script execution is restricted.

```sh
cd backend
uv sync --frozen
uv run pytest -q
uv run ruff check app tests
uv run ruff format --check app tests migrations
cd ../frontend
npm ci
npm test
npm run build
node tests/browser.mjs
```

The last command requires running Compose, installed Chrome and the default demo policy thresholds. It writes one synthetic agreement, its decision and a replacement version. Screenshots stay under .local. For development against an existing host API, Vite proxies /api to port 8000. See [verification and rehearsal](docs/v2/test-strategy.md) for isolated PostgreSQL concurrency tests.

## Engineering notes

- [Engineering audit](docs/v2/engineering-audit.md) and [architecture](docs/v2/architecture.md)
- [Security model](docs/v2/security-model.md) and [threat model](docs/v2/threat-model.md)
- [Versioning](docs/v2/document-versioning.md) and [audit integrity](docs/v2/audit-integrity.md)
- [Retrieval design](docs/v2/retrieval-evaluation.md) and [delivery status](docs/v2/implementation-status.md)

This is a bounded, local demonstration. A real deployment needs stronger identity and tenant boundaries, secret and backup management, independent audit retention, parser sandboxing and broader evaluation.
