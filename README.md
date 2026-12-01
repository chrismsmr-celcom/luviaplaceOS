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
