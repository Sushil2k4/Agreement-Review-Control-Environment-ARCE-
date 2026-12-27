# Acceptance matrix

The host tests use disposable SQLite records and injected identities unless a row specifies Chrome or PostgreSQL. Clerk ticket tests use the real development instance on an isolated Compose copy. See the linked test files for individual assertions.

| ID | Preconditions, role and inputs | Steps and expected result | Observed result and evidence | Status |
| --- | --- | --- | --- | --- |
| M01 | Fresh verified synthetic subject and test Admin | Open workspace, expect denial. Admit, retry, expect no create action. Repeat admission, expect conflict. | Denial, read-only visibility and 409 in [admission](../../frontend/tests/admission.mjs) | Pass |
| M02 | M01 and open member session | Promote, disable and reinstate. Reload after each, expect create, denied and create. Verify chain. | All transitions and admission history observed, D1 | Pass |
| M03 | Real secondary identity | Check directory and current mapping before admission. Expect verified subject without local access. | Verified directory and absent membership. User reported denial. No personal session inspected | Partial |
| M04 | Admin and injected audit failure | Admit and expect 500 with no account or event | One initial user and zero new events, test_membership_rollback | Pass |
| A01–06 | Anonymous, unknown, disabled, reader, reviewer and admin | Read seeded agreement, clauses, versions, audit and findings. Try creation, review and admin reads. Enforce server matrix. | Six parametrized cases passed in [test_acceptance](../../backend/tests/test_acceptance.py). Not exhaustive on every mutation | Pass for covered calls |
| A07 | Invalid claims, unverified, revoked, disabled and spoofed role | Call protected endpoints and expect rejection | [SDK and identity tests](../../backend/tests/test_auth.py) passed using local keys and simulated directory | Pass |
| I01–05 | Five fictional contracts in MANIFEST | Upload, analyze and compare clause body, expected notice detection, observed source and clause link | 10, 7 and 14 day cases flagged. 30 and 60 days unflagged. Five assertion groups passed | Pass |
| F01–05 | Draft and invalid file | Upload empty, malformed PDF, unsupported, null and oversized files. Expect rejection without orphan documents or versions. | Five test_no_orphans cases passed | Pass |
| C01 | Isolated PostgreSQL, fixture admin | Race duplicate and independent decisions. Expect 3 successes, 1 conflict and chain growth by 5 including analyses | 409/200/200/200, 42 to 47 verified in [rehearsal](../../backend/tests/postgres.py) | Pass |
| C02 | Two Admin demotions | Ensure concurrent changes cannot clear all active Admins | D2 direct handler race in independent PostgreSQL sessions, one 200, one 403, one active admin, one verified event. See [admin_race](../../backend/tests/admin_race.py) | Pass |
| L01 | Same rehearsal, synthetic auth | Increase read workers and require 200 and returned connections | 600 successes, pool returned to zero. See performance report | Pass |
| P01 | Primary data and private backup | Upgrade, compare nine table digests and verify original chain again after restart | Matched, ten original events verified | Pass |
| V01 | Chrome, synthetic accounts | Inspect startup, themes, keyboard commands, responsive routes, comparison and browser diagnostics | Baseline captured all eight axe samples without violations. Strict diagnostics failed, D3 | Fail |
| R01 | Active rules and three numbered clauses | Reject identical and empty replacements, add, remove, reorder and change a notice, then retry stale base | One remaining version before valid upload, two after, 409 on stale base. Four expected outcomes in test_revision_recovery | Pass |
| F06 | Draft, Unicode filename with spaces | Reject overlong name and near-limit TXT over extraction cap. Upload different bytes under same name and identical bytes under another | 422, 422, 201, 201, 409. Two files persisted in test_file_boundaries | Pass |
| B01 | Chrome, synthetic test Admin, Reviewer and reader | Create, upload, analyze, inspect, override, reload, replace and verify | [End-to-end script](../../frontend/tests/browser.mjs) passed including old outcome, read-only controls and revoked bearer | Pass |
| B02 | Chrome, test reader | Deep link while signed out, authenticate, open two protected tabs, sign out from first, check second redirects and clears data on reload | [Two-tab test](../../frontend/tests/tabs.mjs) passed | Pass |
| T01 | Synthetic database outage | Stop staging DB, check health and readiness, restart and verify | 200/503 then 200 and 41 verified events | Pass |
| U01 | Human sign-up and email delivery, Firefox, WebKit, physical devices, assistive technology | Complete external sign-up and cross-platform acceptance | No qualifying run | Unverified |

The manifest is a targeted notice-rule regression. It does not establish general accuracy. Major revisions, whitespace-only changes, all filename combinations, interruption during submission, stale concurrent version updates and exhaustive session lifecycle checks remain outside verified coverage.
