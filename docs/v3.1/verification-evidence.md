# Verification evidence

Baseline f227cb6, branch feature/arce-v3.1-production-hardening. Baseline host checks included 63 passing pytest tests, Ruff, frontend tests, build and audit. Both runs of visual.mjs recorded a failed strict browser assertion. The tests intentionally retain this assertion. Do not substitute a successful build for release acceptance.

## Browser

Chrome against isolated localhost:5173, genuine development Clerk ticket sessions. The admission and lifecycle scripts passed. The lifecycle run covered admin access, reviewer creation, upload, analysis, exact source, override confirmation, decision persistence, replacement, comparison, historical outcome, mobile width, reader restrictions, admin verification and post-logout bearer rejection. A different disposable identity exercised admission from no membership through read-only, Reviewer, disabled and enabled states. No personal Clerk session was simulated.

Final visual run checked search focus and Escape restoration, drawer, theme persistence, keyboard movement, reduced-motion alternative, WebGL hover, and 340, 390, 768, 1024, 1280, 1440 and 1920 CSS pixel widths. No document overflow was reported. All eight axe samples had zero violations, including both themes on overview, workspace and findings. This is not complete manual keyboard, screen-reader or WCAG verification. The prior 3.0 forced context-loss check was not repeated. The current scene has visibility, resize and media query cleanup, frame cancellation and explicit geometry, material, texture and renderer disposal. Long-term GPU memory behavior remains unmeasured.

Private evidence is in .local/baseline31.log, .local/post31.log, .local/flow31.log and .local/portfolio. Screenshots use synthetic records. The existing 3.0 video is historical evidence only. No personal traces, authentication headers or private backups are included. Local API counts from the post-run show only 200 responses on the visual journey. Separate denial tests intentionally expect 401, 403 and 409.

The failed diagnostic reported Clerk Protect fetch net::ERR_NAME_NOT_RESOLVED and console resource errors. The OS resolver also returned ENOTFOUND for the same dynamic hostname. This rules out a browser-only failure on that run but does not distinguish local filtering, upstream DNS and provider configuration. Verify on an approved independent network, compare resolver results, confirm the development instance settings and consult Clerk support with sanitized timestamps. Leave Protect enabled. Confirm zero errors with the strict script before release.

## Persistence and recovery

A private pre31.dump was taken before deployment. Migrated the synthetic stack first. The primary nine-table digest comparison matched after excluding the new member column. Alembic reported no pending operations. Restart restored a healthy API, ten verified events and one linked active administrator. The original six agreements, seven versions and prior identities were preserved. No operational documents were used for write or race tests.

See [load and outage results](performance-report.md). For the additional cross-admin race run backend/tests/admin_race.py in the rehearsal container with PYTHONPATH=. and DATABASE_URL pointing only to arce_rehearsal. It creates a new test schema containing two distinct synthetic principals, runs concurrent access changes through the application handler with independent database sessions and checks the final active count and chain. No Clerk requests are made during load or race tests.

## Final checks

Ruff passed. Final pytest ran 83 cases with one TestClient deprecation warning. Vitest ran 22 passing component and transport cases. The production TypeScript and Vite build succeeded. The first revision-recovery test lacked a policy fixture and received 409 during analysis. Adding the normal default rules resolved the fixture problem. The complete backend rerun passed. Chrome multi-tab logout passed separately. The performance and external DNS release criteria remain unmet.

The primary secondary-account check remains pending an authenticated administrator session. At the last database check no membership had been created for it. No private Clerk identity was used for test sign-in or impersonation.
