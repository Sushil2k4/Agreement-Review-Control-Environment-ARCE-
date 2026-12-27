# ARCE 3.1 · Agreement Review & Control Environment

**[Explore Interactive Demo](https://arce-review-demo.vercel.app/demo/)** · [Portfolio entry](https://arce-review-demo.vercel.app/) · No login required

Open **Agreements → Cedar → Version history → Compare with v1** to see the changed notice period. Select a finding, inspect its source clause and try a decision. Check the audit timeline, then choose **Reset Demo** to start over.

The public build uses fictional snapshots generated with ARCE’s rules and comparison engine. Review actions stay in the current tab’s session storage, with an in-memory fallback. Use fictional notes only. The public site has no API, Clerk session, database, uploads or administrator access. Members sign in separately on their private installation.

An independent portfolio project for structured contract analysis, version comparison and attributed human review. All bundled agreements and controls are fictional. There is no institutional affiliation or endorsement. Use synthetic data only.

![ARCE review overview with the interactive agreement seal, risk distribution and review queue](docs/v3/screens/overview.jpg)

## Explore ARCE

Open the [interface guide](docs/v3/interface.md) for keyboard commands, document inspection and role permissions. See the [visual walkthrough and verification notes](docs/v3/verification.md) for measured results and limitations.

| Sign in | Compare revisions |
| --- | --- |
| ![Clerk sign in beside the ARCE seal](docs/v3/screens/signin.jpg) | ![Paired source clauses with changed notice period](docs/v3/screens/comparison.jpg) |

Use **Ctrl+K** or **Command+K** to navigate and search. The overview connects live severity counts to both the 3D seal and an accessible legend. Choose **Reading mode** for uninterrupted document text. Switch between graphite and porcelain using the toolbar.

## Public demo build

From `frontend`, run `npm ci`, `npm run build:demo` and `node tests/demo.mjs` (Edge, or set `BROWSER_CHANNEL` to an installed Chrome channel). Portfolio mode excludes the workspace environment. Vercel builds from the repository root using `vercel.json`. Publish only `frontend/dist/public-demo`. The homepage and `/demo` routes serve the public app. Private workspace routes have no public backend. Rerun the browser check with the deployed HTTPS URL as its argument.

## Start or upgrade the private workspace locally

Read the [3.1 acceptance and release decision](docs/v3.1/production-readiness.md). This branch adds scoped membership history and requires an API migration. Back up your existing 2.1 or 3.0 deployment first. Keep the same project, volume and environment, then run `docker compose up -d --build --wait` and `docker compose exec api alembic check`. Existing linked administrators should sign in normally. Use **Access** for [new members](docs/v3.1/membership-lifecycle.md).

### First installation or older database

Install Docker Desktop with Linux containers, Compose v2 and Python 3.12+. Use a Clerk development application with verified primary email. Only the publishable key belongs in the web build.

1. For an upgrade from 2.0, retain your .env, project name and PostgreSQL volume. Take a private backup and follow the [migration plan](docs/v2/clerk-migration-plan.md). Startup removes legacy password and session data.
2. For a fresh installation copy .env.example to .env. Run `python setup_demo.py` to fill a missing database password. Complete the [Clerk configuration](docs/v2/clerk-authentication.md) before building.
3. Start the stack from the repository root.

```sh
docker compose up -d --build --wait
docker compose ps
docker compose exec api alembic check
```

4. [Sign up](http://localhost:8131/sign-up) or [sign in](http://localhost:8131/sign-in). Verify your email. Follow the [one-time administrator procedure](docs/v2/clerk-authentication.md#first-administrator) to link your verified subject to an existing Admin UUID or create the first administrator. Choose **Retry** after linking.
5. Use **Access** to [admit other members](docs/v2/identity-and-role-mapping.md). Signing up grants no agreement access.

The API migrates and seeds the database, then switches to a restricted database role. Check [readiness](http://localhost:8130/api/v1/ready) for storage and use the [API contract](docs/api-contract.md) for authenticated routes. Use `docker compose down` to stop without deleting the volume.

### Try the workflow

1. Open Cedar in the queue. Inspect its notice period, liability and date flags. Vale lacks four sections. Harbor has no detected flags under the initial playbook.
2. Select a finding and compare the exact observed text and policy. Reject or override requires a reason. Final decisions close the finding permanently. Reviewed means the review queue is complete. ARCE never approves contracts.
3. Copy sample_data/harbor.txt and change the 30-day notice to 12 days. Create a draft, attach the changed file and run analysis. Duplicate content is refused globally by SHA-256. Use numbered sections, blank lines, explicit USD amounts and labeled ISO dates.
4. Change 12 days to 18 in the copy. In the agreement select **Upload new version** to supply a complete replacement. Inspect the side-by-side comparison and earlier outcomes in version history. Changed terms require a new review when flagged.
5. Sign in as an administrator and open **Access** to verify the event chain, add members or disable access. Adjust policy thresholds in **Playbook**. Changes apply to future analyses.

## Architecture

```mermaid
flowchart TD
  Browser[React and TypeScript] --> Web[Nginx loopback proxy]
  Web --> API[FastAPI modular monolith]
  Browser --> Clerk[Clerk sign-in and session management]
  API --> Auth[Verified subject and internal role]
  Auth --> Clerk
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
| frontend/src | Vite, React Router, TanStack Query, React Hook Form, Zod, Obsidian CSS, Lucide and Three.js |
| backend/app | FastAPI, Pydantic, SQLAlchemy, authentication, versions, comparison, rules, retrieval and logging |
| backend/app/services | Audit append and independent traversal |
| backend/migrations | Original baseline through v31_members |
| backend/tests and frontend/tests | pytest, HTTPX, PostgreSQL rehearsal, Testing Library, Vitest and Playwright |
| sample_data and docs/v2 | Synthetic samples, specifications, measured results and limitations |

One contract owns numbered versions. Each version groups source documents, extracted clauses and policy findings. A finding links to its policy and to a clause when evidence exists. Human events link the version and finding to a user. A locked singleton serializes SHA-256 chain writes in the same transaction. The chain detects inconsistencies against the stored head. A privileged database owner could rewrite it. Original uploads and verified actors missing from v1 cannot be recovered.

Clerk issues session tokens. FastAPI verifies each bearer, checks live session and account state, then authorizes the linked internal UUID. Members share one workspace. The deployment requires internet access for authentication.

Text processing accepts UTF-8 TXT and searchable PDF up to 5 MiB per file, with 100 pages, one million extracted characters and 2,000 sections per file. PDF isolation is process-level. There is no OCR. The first matching metadata label wins. Ambiguous language, unusual dates and negation still need manual inspection.

## Optional analysis and evaluation

BM25 and local NumPy latent semantic embeddings rank policy and clause pairs. Inspect recorded source IDs and scores in **Retrieval evidence** for newly analyzed versions. Leave LLM_URL, LLM_MODEL and LLM_API_KEY empty to keep analysis local. To opt in, set all three for an authorized HTTPS chat-completions endpoint supporting JSON mode and run `docker compose up -d --force-recreate api web`. This discloses up to sixteen source prefixes of 1,500 characters plus policy and location data per analysis, including initial sample analysis. An unavailable provider leaves deterministic checks operational. Only a human may submit a decision.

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
```

Vite proxies /api to port 8130. For live Clerk testing use a **disposable database**. Follow the [browser test setup](docs/v3/interface.md#running-checks). The [verification guide](docs/v2/test-strategy.md) covers browser setup, role changes and PostgreSQL concurrency tests.

## Engineering notes

- [Engineering audit](docs/v2/engineering-audit.md) and [architecture](docs/v2/architecture.md)
- [Security model](docs/v2/security-model.md) and [threat model](docs/v2/threat-model.md)
- [Versioning](docs/v2/document-versioning.md) and [audit integrity](docs/v2/audit-integrity.md)
- [Retrieval design](docs/v2/retrieval-evaluation.md) and [delivery status](docs/v2/implementation-status.md)

This is a bounded, local demonstration. A real deployment needs stronger identity and tenant boundaries, secret and backup management, independent audit retention, parser sandboxing and broader evaluation.
