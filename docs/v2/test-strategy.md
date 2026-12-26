# Verification guide

Run the host checks in README. TestClient uses a separate SQLite database with foreign keys, synthetic Argon2 users and no live provider. Test cases cover auth, CSRF, roles, replay conflicts, version provenance, malformed inputs, policy impact, exact source validation, session expiry, readiness failure, audit rollback and corruption. SQLite permits controlled corruption that PostgreSQL history triggers would reject.

The browser smoke test uses local Chrome, one generated demo password and default policy thresholds. From frontend run `node tests/browser.mjs`. The script creates one uniquely named fictional contract, records a decision and uploads a revision. It logs out and checks both read-only and administrator sessions. The records persist and screenshots stay in .local. Set BROWSER_CHANNEL=msedge to use Edge.

## PostgreSQL rehearsal

Run against a separate test database in the local Compose instance. Create arce_rehearsal once. To check migration from v1, restore a v1 dump there before the test. Never target an existing operational database. From the repository root run

```sh
docker compose build api
docker compose exec -T db createdb -U arce arce_rehearsal
docker compose run --rm --no-deps -v "./backend/tests:/checks:ro" api sh /checks/rehearse.sh
```

For later runs omit createdb. The shell script redirects the connection to arce_rehearsal, applies migrations and seeds it. The integration script verifies the initial chain, creates TXT and PDF agreements and races four reviews using independent connections, including a duplicate. One conflict and three successes are expected. Two analyses plus three accepted reviews must extend the verified history by five. The rehearsal runs as migration owner. The separate browser workflow uses the restricted HTTP runtime.

A pre-upgrade snapshot can be made with `docker compose exec -T db pg_dump -U arce -Fc -f /tmp/pre-v2.dump arce` and `docker compose cp db:/tmp/pre-v2.dump .local/pre-v2.dump` after creating .local. Keep dumps private. To rehearse, copy a trusted dump into the database container and run pg_restore with -d arce_rehearsal in the newly created empty database. Do not restore over live data.
