# Identity and role mapping

A successful sign-in supplies a Clerk subject. Only a unique, active users row with that clerk_user_id gives access. A null subject preserves an unlinked historical UUID. An email match never triggers an automatic link. Review and upload records continue to reference the internal UUID.

| Operation | READ_ONLY | REVIEWER | ADMIN |
| --- | --- | --- | --- |
| View agreements, findings, policies, versions, evidence and history | Yes | Yes | Yes |
| Upload, analyze, replace versions and review | No | Yes | Yes |
| Edit policy, manage other members, verify audit chain and read API schema | No | No | Yes |

All members share this deployment's agreements. There is no per-contract ACL or tenant selection. Separate trust domains need separate deployments.

## Admission and removal

1. Have the person register through Clerk or send an invitation through the Clerk dashboard where enabled. ARCE has no invitation or password endpoint. The person must accept and verify their primary email.
2. Confirm the person and subject in the correct Clerk instance through a trusted channel. The denied workspace screen displays the signed-in subject. The [first administrator](clerk-authentication.md) needs an operator.
3. In **Access**, enter the verified subject. Choose a new read-only membership or explicitly select the intended active, unlinked non-admin UUID. Linking updates contact details and retains the role. A new member can be promoted only through a separate administrator action. An administrator cannot change their own access.
4. For a duplicate subject or contact (409), check the existing UUID and Clerk account before retrying. Never resolve a collision by deleting a user or copying role metadata. Additional unlinked legacy administrators require manual operator review after first bootstrap. No general rebind endpoint exists.
5. Disable local access to remove a member. Clerk sessions may remain valid for other applications. Revoke sessions in Clerk for a compromised account. Disabled membership takes effect on the next protected call. Historical actors remain intact.

Every protected call checks the live session, external account and verified primary email. Deleted, banned or locked accounts lose access. ARCE keeps contact details from linking as a snapshot. Later email edits do not move membership. This design avoids webhook ordering, retry and signature management. No webhook receiver is deployed.
