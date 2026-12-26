# ARCE 3.0 · Obsidian interface

Read the [baseline and design rationale](design.md), [identity guide](../v2/clerk-authentication.md) and [server permission matrix](../v2/identity-and-role-mapping.md) before deployment. The UI branch carries forward the Clerk application and PostgreSQL schema at v21_retire. An existing 2.1 installation needs only the web image rebuilt. Keep the same .env and Compose project.

## Workspace controls

- Press Ctrl+K or Command+K to open search. Type a partial agreement or party name. Up and Down move between commands and agreements. Enter runs the selection. Escape closes the native dialog and restores focus. Commands reflect the current role.
- Use the sun or moon for a direct appearance change. Choose **Use system theme** in search for automatic changes. The desktop rail remembers its collapsed state. Browser storage holds appearance, navigation preference and an intro flag. Authentication stays with Clerk.
- **Overview** links totals to filtered registers. Total agreements includes drafts. Awaiting review is the server's AWAITING_REVIEW count. Open combines PENDING and IN_REVIEW findings on current versions. Each ring segment divides the API severity count by the sum of all three severity totals. Each count comes from a filtered one-row query using its total. Independent requests can differ briefly during concurrent writes. There is no trend interpolation.
- The seal's upper, middle and lower plates link to High, Medium and Low open findings. Hover to inspect, click to filter or use the adjacent keyboard controls. The plate sizes are fixed. The ring encodes proportions. On **Findings**, category and status scope the ring. Selecting severity filters the table, keeping the other severity counts visible for comparison.
- **Agreements** supports server-side status and name or party search. Name and finding-count sorting only reorder the loaded page. **New agreement** creates a draft. Drop or choose searchable PDF or UTF-8 TXT up to 5 MiB, then analyze. Processing labels reflect the active request. Server validation remains authoritative.
- In a document, choose a finding for evidence and disposition. **Reading mode** temporarily removes the inspector. Search and filter the loaded clause page, then **Inspect clause** to see matching findings by page. Selected evidence outside the page can be loaded directly. Reviewers and admins confirm decisions in a dialog. Rejections and overrides require a reason. Only starting a review leaves it open.
- **Version history** opens a specific snapshot and compares an analyzed revision to its predecessor. Paired text shares the same scroll surface. **Jump to change** focuses the selected difference. Additions, removals, scores, statuses and affected policies come from the server. **Audit history** searches the loaded chronological page by actor, action, sequence, outcome or reason. Expand an event to inspect identifiers and hash.
- **Playbook** exposes controls to everyone. Administrators alone edit future revisions. **Access** is restricted to administrators. Verify the chain, search members, explicitly admit a verified identity, change roles and disable access. Administrative elevation and activation changes require confirmation. The profile menu opens Clerk's account and sign-out controls.

## Implementation map

| Files under frontend/src | Responsibility |
| --- | --- |
| tokens.css, style.css, theme.tsx | Dark graphite and warm porcelain palettes, typography, control and surface styles, semantic statuses, focus, density, motion and persistence |
| ui.tsx, shared.tsx | Folded A mark, native modal, query states, pagination, selectors, badges and event timeline |
| Shell.tsx, shell.css | Persistent rail, route context, role-aware navigation, keyboard commands, account and mobile drawer |
| Gate.tsx, Session.tsx, main.tsx | Clerk appearance, boot, account access, membership, expiry and cache lifecycle |
| Seal.tsx, studio.ts, seal.css | Lazy WebGL studio and CSS alternative |
| Dashboard.tsx, App.tsx, register.css | Operational totals, queue, activity, severity chart, registers and controls |
| Workspace.tsx, Drop.tsx, Decision.tsx, Versions.tsx, document.css | Files, clauses, linked findings, review, comparison and audit |
| Users.tsx, users.css | Administrative membership and integrity controls |

## Materials and motion

Self-hosted variable Manrope uses Unicode ranges. Only needed subsets load. Legal text uses the local Georgia/serif stack. Fine borders separate fixed graphite layers. Bronze guides actions, while labeled red, ochre, blue and green states communicate severity and outcome. Inputs and reading surfaces remain opaque. Layout changes at 1100, 990, 950, 800 and 660 CSS pixels adapt the rail, dashboard, document, navigation and tables respectively.

The startup mark assembles while Clerk checks session state. Progress is indeterminate. Skip suppresses motion without skipping verification. The intro flag prevents repeating the full sequence in a tab. Interface motion uses CSS timing tokens. Three.js uses a damped response to pointer input. A generated studio panorama, brushed canvas finish, hemisphere illumination, warm directional lights and a projected soft shadow surround three beveled extrusions with a raised ARCE mark. Raycasting identifies the plate. The grounding shadow is a CSS approximation.

Only sign-in, access and overview compositions request the studio chunk. One scene renders at a time with pixel ratio capped at 1.65. Resize and intersection observers control sizing and visibility. Frames stop after settling or when hidden. Unmount disposes resources. Small screens up to 660 px, reduced motion, unavailable WebGL2 and context loss use the static plate illustration. The scene is hidden from assistive technology. All consequential data actions remain available through labeled HTML controls.

## Running checks

Follow the root README for host tests. Use an isolated, **synthetic** Clerk test deployment at http://localhost:5173 with that exact authorized party, Chrome and the [development test identities](../v2/test-strategy.md). Do not point the write test at a working portfolio. From frontend in PowerShell run

```powershell
$env:ARCE_CHECK_ORIGIN = "http://localhost:5173"
node tests/browser.mjs
node tests/visual.mjs
```

The write test leaves a two-version Linden agreement and reviewer decision. The visual test expects that fixture, authenticates a test administrator, checks themes, navigation, keyboard focus, responsive overflow and reduced motion, and prints browser metrics and axe diagnostics. Capture files stay under .local/portfolio. Review all images for sensitive content before publishing any evidence. Never publish real account or agreement data.
