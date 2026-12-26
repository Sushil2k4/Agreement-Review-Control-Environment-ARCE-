# Delivery plan
0. Specifications complete. Empty workspace and empty origin verified. Python 3.12.2, Node 26 and Docker 29 available. No executable tests yet.
1. Next implement and test storage, ingestion and seed inputs.
2. Verify rules and evidence.
3. Verify optional analysis and fixed evaluation.
4. Build and verify connected screens.
5. Complete review, audit and Compose verification.

Limitations include heuristic parsing and trusted local use.

Phase 1 complete. backend/app, migrations, tests, lock and sample_data added. 8 tests passed with one upstream deprecation warning. SQLite upgrade and Alembic check passed. Searchable PDF only. Next implement rules and seed loading.

Phase 2 complete. Added rules.py, seed.py, test_rules.py and policy and finding routes and schemas. 16 tests passed with one dependency warning. Samples produced 0, 3 and 4 findings. Presence and threshold checks are lexical. Next verify optional retrieval.

Phase 3 complete. retrieval.py, evaluate.py, rules.py and test_ai.py. 18 tests passed with one warning. Retrieval or abstention 4/4, simulated schema 4/5 including deliberate malformed input, retained spans 1/1, deterministic precision and recall each 3/3. No live provider tested. Next connect frontend.

Phase 4 complete. frontend/src and build configuration, backend overview route and test. Strict build passed, 19 backend tests passed with one warning. Node entry points work around ampersands in Windows paths. Next implement review, history, UI tests and deployment.

Phase 5 review checkpoint. Backend and frontend review and audit workflows, tests and API validation. 24 pytest cases and 5 Vitest cases passed. TypeScript and Vite passed. Remaining delivery checks cover Docker PostgreSQL, browser and setup guide.
