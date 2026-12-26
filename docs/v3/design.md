# ARCE Obsidian · frontend design record

## Starting point

Clerk branch 3371d3d matched origin. The original stack had one linked administrator, a valid ten-event chain and no Alembic drift. Browser checks use an independent Compose database restored from the synthetic Clerk rehearsal with its own runtime role. Before changing UI code we captured eleven views in the ignored .local/before directory. Baseline checks passed for 63 backend cases, Ruff, 14 frontend cases, npm audit and production build (501.04 kB JS, 150.92 gzip, 10.17 kB CSS). No separate ESLint script exists.

| Route | Data and restrictions |
| --- | --- |
| /sign-in/* and /sign-up/* | Clerk widgets, local return path. Membership denial, expiry and loading wrap all routes. |
| / | Authorized overview totals, latest activity, awaiting agreements and recent reviews |
| /agreements | All members search party/name and status with server pagination |
| /new | Admin and Reviewer create a named draft |
| /agreements/:id | Metadata, files, current or historical snapshot, evidence, clauses, finding, replacement comparison and chronological audit. Query keys version and finding select server records. Writers alone upload, analyze and decide current findings. |
| /findings | Current findings, filters and links to evidence for all members |
| /policies | All members inspect controls. Admin edits revisions. |
| /users | Admin admission, role and status updates, chain verification. Clerk manages the account menu for everyone. |

There is no reviewer assignment API, cross-workspace tenant switch, historical metric series or granular processing progress. Preserve the server's shared workspace and avoid implying these capabilities.

## Design direction

The first reference informs the navigation hierarchy, smoked perimeter and small edge reflections. The second informs the directional amber studio light and contrast between objects and their surroundings. Replace the legacy horizontal strip, repeated white tiles and scattered disclosures with a graphite rail, contextual toolbar, asymmetric overview and readable document surfaces. Pair self-hosted Manrope with tabular figures and restrained system monospace identifiers.

Use a folded A cut from layered metal as both the mark and the top engraving of a stack of sealed agreement plates. Direct Three.js gives control over geometry, rendering and disposal with one lazy scene. React Three Fiber and Drei would add orchestration for a single bounded object. CSS and requestAnimationFrame cover transitions without a second motion runtime. Keep the data available through conventional controls.

Use native dialogs and disclosures, keyboard navigation and semantic text. Collapse the rail on tablets, use modal navigation on phones, stack document inspectors, limit sideways scrolling to tables and keep artwork secondary on small screens. Honor reduced motion and provide a static fallback. Keep UI preferences separate from authentication.
