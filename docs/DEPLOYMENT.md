# Deploying OutreachOS

OutreachOS is a Next.js 16 app. The whole thing (UI + API routes + Inngest
serve endpoint + webhooks) deploys as one unit. You can host it on **Vercel**
(recommended — Next-native) or **Render** (good if you prefer a single bill or
a long-running Node service). Supabase is the database in both cases.

---

## Prerequisites (both platforms)

You need these values ready (from each provider's dashboard):

| Var | Where to get it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys (secret) |
| `UNIPILE_API_URL`, `UNIPILE_API_KEY` | https://www.unipile.com dashboard |
| `COMPOSIO_API_KEY` | https://app.composio.dev |
| `ANTHROPIC_API_KEY` | https://console.anthropic.com |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | https://app.inngest.com |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | https://dashboard.stripe.com |
| `NEXT_PUBLIC_APP_URL` | your deployed URL (e.g. `https://outreachos.vercel.app`) |

Full list lives in `.env.local.example`.

---

## Option A — Vercel (recommended)

Docs: https://vercel.com/docs/frameworks/nextjs

1. Push your repo to GitHub (done: `github.com/bilalhussainx/outreachos`).
2. Go to https://vercel.com/new and **Import** the `outreachos` repo.
   Vercel auto-detects Next.js — no build config needed.
3. In the import screen, expand **Environment Variables** and paste every var
   from the table above. (Or add later under Project → Settings →
   Environment Variables: https://vercel.com/docs/projects/environment-variables)
4. Click **Deploy**. You get a URL like `https://outreachos.vercel.app`.
5. Set `NEXT_PUBLIC_APP_URL` to that URL and redeploy.
6. Point external webhooks at the deployment:
   - Unipile notify URL → `https://<your-domain>/api/webhooks/unipile`
   - Stripe webhook → `https://<your-domain>/api/webhooks/stripe`
     (Stripe dashboard → Developers → Webhooks → Add endpoint)
   - Inngest → connect your app at https://app.inngest.com (serve URL
     `https://<your-domain>/api/inngest`, added in Phase 3)
7. Custom domain (when you pick one): Project → Settings → Domains.
   https://vercel.com/docs/projects/domains

**Why Vercel here:** zero-config Next.js, preview deploys per PR, and the
Inngest cron/queue model is designed around serverless functions.

---

## Option B — Render

Docs: https://render.com/docs/deploy-nextjs-app

Render runs Next.js as a **Web Service** (long-running Node process).

1. Go to https://dashboard.render.com → **New** → **Web Service**.
2. Connect GitHub and pick the `outreachos` repo.
3. Settings:
   - **Runtime:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start`
   - **Instance type:** Starter ($7/mo) is fine to begin; the Free tier
     **spins down on idle**, which breaks scheduled jobs and webhooks — avoid
     it for production.
4. Add all environment variables (Environment tab):
   https://render.com/docs/configure-environment-variables
5. Deploy. You get `https://outreachos.onrender.com`.
6. Set `NEXT_PUBLIC_APP_URL` to that URL; point the same webhooks as above at it.

Optional: commit a `render.yaml` (Blueprint) to make the service reproducible:
https://render.com/docs/blueprint-spec

> **Inngest note on Render:** Inngest works on Render via the same
> `/api/inngest` serve endpoint, but Render must stay always-on (paid instance)
> so cron functions like `reset-daily-limits` actually fire. On the free tier
> they won't.

---

## Which should you pick?

- **Vercel** if you want the least friction and best Next.js DX. Free Hobby
  tier covers early development; Pro ($20/mo) when you need more.
- **Render** if you'd rather have a predictable always-on container and keep
  more services under one roof. ~$7/mo for a Starter web service.

Either way Supabase, Unipile, Composio, Inngest, Stripe, and Anthropic stay as
external services. See `docs/COMPETITIVE_STRATEGY.md` for the full cost stack.
