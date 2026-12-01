# LuviaPlace OS

LuviaPlace OS combines the public travel website with a B2B travel-agency operations workspace.

## Deployment

The supported deployment target is **Vercel + Supabase**.

- Vercel runs the Express backend as a Node.js Function and serves the generated static site assets.
- Supabase provides PostgreSQL for the POS and application data.
- LiteAPI and DeepSeek remain external API providers configured with server-side environment variables.

See [POS deployment and environment setup](pos/README.md) for the database migration, required Vercel environment variables, and first-agency bootstrap.

## Local development

```bash
npm install
npm run dev
npm test
```


### POS authentication and account recovery

The POS supports agency self-registration and password recovery. Apply the latest `pos/schema.sql` in the Supabase SQL Editor before deploying so the `password_reset_tokens` table exists. The API health check reports an incomplete POS schema if this migration has not been applied.

Configure these Vercel environment variables to enable password-reset emails:

- `SMTP_HOST`
- `SMTP_PORT` (usually `587`)
- `SMTP_SECURE` (`false` for STARTTLS on port 587, `true` for implicit TLS on port 465)
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM` (verified sender address; defaults to `SMTP_USER`)
- `APP_URL` (public base URL of the deployed app, e.g. `https://your-domain.example`)

Password reset links are single-use, expire after one hour, and only a SHA-256 hash of each token is stored. If SMTP is not configured, the recovery endpoint returns a configuration error rather than pretending an email was sent.
