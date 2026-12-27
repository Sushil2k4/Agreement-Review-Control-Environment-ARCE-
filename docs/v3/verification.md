# ARCE 3.0 · visual walkthrough and verification

These are actual Chrome screenshots of a production web build. The isolated database contains fictional test records, including repeated Linden agreements created by separate end-to-end runs. Counts and identities differ from the operational workspace. No personal administrator session was used.

| Journey | Screens |
| --- | --- |
| Entry | [Startup](screens/startup.jpg) · [Clerk sign-in](screens/signin.jpg) |
| Review overview | [Dark](screens/overview.jpg) · [Porcelain](screens/overview-light.jpg) · [390 px](screens/overview-mobile.jpg) |
| Investigation | [Agreement register](screens/agreements.jpg) · [Findings](screens/findings.jpg) · [Workspace](screens/workspace.jpg) · [Clause inspector](screens/clauses.jpg) |
| Governance | [Comparison](screens/comparison.jpg) · [Audit](screens/audit.jpg) · [Access](screens/users.jpg) |

Additional captures and a silent 1280 × 800 Chrome screen recording are stored locally in `.local/portfolio`. The recording is `interaction.webm`. The baseline captures are in `.local/before`. These ignored directories are excluded from the repository. Browser automation uses Clerk's development test tickets. It exercises real Clerk sessions without recording credential entry.

## Regression checks

- Before changes, Ruff, 63 backend cases, 14 frontend cases, npm audit, strict TypeScript and Vite production build passed. Rehearsed the pre-change Clerk workflow separately.
- After changes, Ruff, 63 backend and 22 frontend cases passed. TypeScript, Vite and the Docker web image built successfully. npm audit reported zero known vulnerabilities. No dedicated ESLint script exists.
- Browser workflow passed on the isolated stack. Checked administrator access, reviewer upload, analysis, override confirmation, persistence after reload, historical decisions, side-by-side comparison, reader restrictions, final chain verification and rejection of revoked tokens. Independent browser checks confirmed a 3D plate navigates to severity results, canceling disable leaves membership active and changing a synthetic reviewer's role to read-only and back persists. Test subjects were already linked in the restored database. A new admission through the redesigned form still needs a fresh test identity.
- The primary deployment replaced only the web container. The existing API and PostgreSQL processes remained running. Confirmed one active linked administrator, six agreements, seven versions, ten verified events and HTTP 401 for an anonymous contracts request.
- Chrome covered startup, sign-in, sign-up, dashboard, new draft, access, policies, findings, agreements, workspace, source selection, comparison, history, palette and drawer. Desktop and light-theme captures were reviewed alongside mobile layouts. Sign-in, overview, new draft, access, policies, findings, repository, workspace and comparison had no document-level horizontal overflow at 1920, 1440, 1280, 1024, 768, 390 and 340 CSS pixels. The test switches theme and checks persistence across reload. Ctrl+K, arrow navigation, Escape and focus restoration were exercised. A reduced-motion pass and forced WebGL context loss rendered the static seal.
- Eight axe-core scans using WCAG tags through 2.2 AA reported zero violations. They covered overview, findings and document workspace in both themes plus access and agreements in dark mode. This is a sample. Screen reader testing, complete keyboard-only task coverage, cross-browser QA, social login and manual email verification remain outstanding.
- **Strict browser diagnostics did not pass.** The final visual run completed screenshot, interaction and accessibility checks, then failed its zero-error assertion. It reported 22 entries consisting of Clerk Protect DNS failures and corresponding browser console errors. The development environment could not resolve a dynamic subdomain of protect.clerk.com. The integration still authenticated and enforced revocation. Do not disable Clerk protections. Verify DNS and egress on the intended deployment network, then rerun `node tests/visual.mjs`. The earlier embedded-font CSP error was resolved with a font-only source directive.

## Measurements

Chrome headless on Windows, 1440 × 960, local Nginx serving the production build, live external development Clerk services, no network throttling. Data comes from PerformanceObserver entries before viewport resizing. The host was also running other tests. These are single-run observations without field percentiles.

| View | Observed LCP | CLS | Longest observed interaction event |
| --- | ---: | ---: | ---: |
| Sign-in | 3016 ms | 0 | No input sampled |
| Review overview | 2812 ms | 0.00036 | 104 ms |

Both observed LCP values exceed the 2500 ms target. Browser event duration is not a field INP measurement. Sustained GPU frame rate, physical mobile performance and real-user INP remain unmeasured. Prioritize a cold-load network trace with reliable Clerk connectivity before changing authentication checks.

| Production asset | Raw kB | Gzip kB |
| --- | ---: | ---: |
| 2.1 entry JS | 501.04 | 150.92 |
| 3.0 entry JS | 504.70 | 153.01 |
| 2.1 entry CSS | 10.17 | 3.35 |
| 3.0 entry CSS | 26.60 | 9.37 |
| 3.0 deferred studio JS | 565.94 | 143.40 |

The entry grows by 2.09 kB compressed JavaScript and 6.02 kB compressed CSS. The separate Three.js chunk adds cost to eligible views and Vite flags both large JS chunks. Workspace, version and access modules are split from the entry. The Latin Manrope subset is 23.59 kB WOFF2. These asset measurements exclude external Clerk downloads. No claim of production certification is made.
