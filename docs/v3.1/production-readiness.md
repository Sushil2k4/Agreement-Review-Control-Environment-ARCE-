# Release decision

Local demonstration only. Hold controlled beta and production approval until operational secondary access is verified, Clerk Protect connectivity is understood, repeatable LCP budgets are met and the missing matrix cases are closed.

Use a claimed, configured production Clerk application with verified origins, managed secrets, rotation procedures and MFA. Validate HTTPS, trusted proxy behavior, production hostnames and account recovery before cutover. Exercise rollback, private backup restore, monitoring, incident response, provider outage behavior, rate limits and sustained multi-user database capacity. The single API process has process-local rate limits and a dedicated runtime database login. The shared agreement model needs explicit suitability review before any confidential data is introduced.

Keep the 2.1 identity procedure for first bootstrap only. Use the Access UI for ordinary members. See [lifecycle](membership-lifecycle.md), [matrix](test-matrix.md), [defects](defect-register.md), [security](security-assessment.md), [measurements](performance-report.md) and [verification](verification-evidence.md).
