# Membership acceptance

The supplied secondary account was verified in the configured Clerk directory. No active ARCE row was linked and no contact collision was found. This is an expected authorization denial. Public registration creates no local membership.

Use Access as the existing administrator. Confirm the intended Clerk identity, enter the user ID, keep New read-only member selected, then Grant access. Select REVIEWER on the new row. The person can select Retry in the denial view. Never use first-admin bootstrap for ordinary members.

The existing UI already supported admission, explicit legacy linking, role updates, disabling and activation. The new history lists the latest 50 changes from the same append-only chain used by review events. Actor and member references are internal UUIDs. Changes are transactional. Repeating the same state adds no event. Unlinked legacy contact changes are not reconstructed retroactively. CLI bootstrap is separate from HTTP administration.

The isolated Chrome test uses real development Clerk tickets and two browser contexts. A fresh verified synthetic user was denied, admitted read-only, denied duplicate registration, promoted to Reviewer, disabled and reinstated. Reload verified that the workspace and audit history persisted. Developer-created verification is not a manual mailbox test. A second fresh identity was used after the first test encountered an ambiguous Retry text selector. The test now selects the button by role.

To repeat, use a disposable server on localhost:5173 with a separate database, an existing test administrator and a fresh Clerk test account. Provide FRESH_ID and FRESH_EMAIL in ignored .local/fresh31.env and run node tests/admission.mjs from frontend. Do not supply personal sign-in material to this test.
