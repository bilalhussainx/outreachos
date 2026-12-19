# OutreachOS

An outreach automation app: import or search for leads, build multi-step LinkedIn and email sequences, and handle replies in one inbox, with hard daily send limits enforced on the server.

## Features

- **Campaigns:** sequence builder, launch and pause, active hours, delays with random jitter
- **Safety limits:** ceilings per connected account (50 connection requests and 150 messages a day, at least 30 seconds apart), and sequences stop when a lead replies
- **Leads:** CSV import and prospect search with enrichment (Explorium)
- **Inbox:** conversations synced through Unipile, with AI reply drafts (via OpenRouter)
- **Billing:** plans and credits with Stripe Checkout and webhooks
- **MCP endpoint:** eight tools (list accounts, import leads, list, create, launch and pause campaigns, list conversations, draft a reply), authenticated with per-user API keys. See [docs/MCP_API.md](docs/MCP_API.md)

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, row-level security), Inngest for background jobs, Stripe, Unipile.

## Run it locally

1. `npm install`
2. Create a Supabase project and run the migrations in order ([supabase/README.md](supabase/README.md)).
3. Create `.env.local`:

```
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENROUTER_API_KEY=
UNIPILE_API_URL=
UNIPILE_API_KEY=
EXPLORIUM_API_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER_MONTHLY=
STRIPE_PRICE_STARTER_YEARLY=
STRIPE_PRICE_PRO_MONTHLY=
STRIPE_PRICE_PRO_YEARLY=
```

4. `npm run dev`

More in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Automating LinkedIn can breach LinkedIn's terms and risk account restrictions. The limits reduce that risk but do not remove it.

## Author

Bilal Hussain, full-stack and AI engineer, Toronto. [bilalhussain.dev](https://bilalhussain.dev) | [Upwork](https://www.upwork.com/freelancers/~014bd51899f5fff4db)
