# Clerk setup and operations

## Configure a development instance

Create a development application in the [Clerk dashboard](https://dashboard.clerk.com/). Enable email with verification and a sign-in method. Allow sign-up or restrict it to invitees in Clerk. Redirects use /sign-in and /sign-up on the web origin. Optional social login must supply a verified primary email.

Keep existing .env and database credentials. For a new installation copy .env.example to .env, then run `python setup_demo.py` to generate the missing database password. Configure these root .env settings from the **same** application.

| Setting | Value |
| --- | --- |
| VITE_CLERK_PUBLISHABLE_KEY | Public key for the [React SDK](https://clerk.com/docs/react/getting-started/quickstart). The web build derives the Clerk frontend host for Nginx CSP from this key. |
| CLERK_SECRET_KEY | Backend API secret, also used by the operator CLI. Never use a VITE prefix. |
| CLERK_ISSUER | Exact HTTPS issuer origin from Clerk, typically https://your-instance.clerk.accounts.dev in development. No path or trailing slash. |
| CLERK_JWT_KEY | PEM public verification key including BEGIN PUBLIC KEY and END PUBLIC KEY lines. Use one line with literal `\n` between PEM lines, without double quotes. Never supply a private key. |
| CLERK_AUTHORIZED_PARTIES | Comma-separated exact web origins including scheme and port. For Compose use http://localhost:8131. Add http://localhost:5173 only for Vite development. |

Back up existing data and [rehearse the upgrade](clerk-migration-plan.md) before starting. Run `docker compose up -d --build --wait`. A database readiness check alone cannot validate Clerk settings. Open [sign-in](http://localhost:8131/sign-in). The SPA requests a fresh session token through Clerk's getToken for each API call. The account menu handles sign-out. ARCE stores no tokens in browser storage.

If using an [accountless development instance](https://clerk.com/blog/accountless-setup-clerk-init-nextjs), claim it through the originating Clerk setup before relying on it. Keep local claim files private. Changing instances changes the identity namespace. Plan an explicit identity migration before switching any populated workspace.

## First administrator

1. Register or sign in as the intended human administrator. Complete email verification. A workspace denial is expected until admission. Copy the displayed user ID and verify ownership and primary email in Clerk.
2. As the deployment operator, inspect the existing internal administrator records.

```sh
docker compose exec db psql -U arce -d arce -c "SELECT id,email,is_active,clerk_user_id FROM users WHERE role='ADMIN'"
```

3. Choose **one** command. Replace the example subject and UUID. Prefer the first for an existing account. The second creates a new administrator on a fresh deployment.

```sh
docker compose exec api python -m app.bootstrap --clerk-user-id user_REPLACE --internal-id EXISTING_UUID
docker compose exec api python -m app.bootstrap --clerk-user-id user_REPLACE --create-admin
```

4. Select **Retry**. Verify the chain from **Access** and follow [membership management](identity-and-role-mapping.md). Bootstrap serializes on the users table and refuses a second linked administrator, even if disabled. Recovery from loss of all administrators requires operator intervention. Startup and ordinary registration never grant privileges.

## Troubleshooting and deployment

- **401**. Sign out and back in. Check time synchronization, issuer, public key, authorized party and active Clerk session. Never paste a bearer token into logs.
- **403**. Check the browser origin, verified primary email, exact subject, local active flag and role. A matching email alone cannot restore access.
- **409**. Check the target and existing links. Do not reuse an old UUID for a different person.
- **429 or 503**. Check rate limits, database readiness, server configuration and outbound access to Clerk. The [Python SDK](https://github.com/clerk/clerk-sdk-python) checks live state on every protected request. There is no offline fallback.
- **Blank Clerk component**. Verify the publishable key, browser network restrictions and [CSP requirements](https://clerk.com/docs/guides/secure/best-practices/csp-headers). Rebuild web after changing the public key.
- **Production preparation**. Use a claimed production application, its own domain and keys, HTTPS-only authorized parties, a secret manager and restricted access to backups. Remove test settings. Configure MFA and registration policy in Clerk. Replace pinned verification keys during rotation and recreate the API. Rebuild and restart both services for instance changes. Validate sign-in, admission, revocation and role denial before opening access. The supplied Compose stack targets loopback and fictional data.
