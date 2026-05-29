# OutreachOS Public API + MCP Server (design)

> Goal: let people **programmatically run outreach** — from their own scripts,
> from Zapier/n8n, or from an AI agent (Claude Code, etc.) that has our
> instructions baked in. "Outreach-as-an-API."

This is a **net-new feature on top of the CLAUDE.md plan**, best built after the
core product works end-to-end (Phases 1–4). Captured here so it's designed, not
bolted on.

---

## 1. Two surfaces, one core

```
                 ┌─────────────────────────────┐
   REST/JSON ───▶│                             │
   (scripts,     │   OutreachOS Core Service    │──▶ Supabase
    Zapier)      │  (Next.js route handlers,    │──▶ Inngest (campaign engine)
                 │   shared service layer)      │──▶ Unipile / Composio / Claude
   MCP tools ───▶│                             │
   (AI agents)   └─────────────────────────────┘
```

Both surfaces call the **same internal service functions** (`lib/services/*`)
that the dashboard UI already uses. We never duplicate business logic — the API
and MCP are thin adapters over the service layer. This also means hard safety
limits (§14 of CLAUDE.md) are enforced once, for everyone.

---

## 2. Public REST API (`/api/v1/*`)

Versioned, key-authenticated, rate-limited.

**Auth:** per-user **API keys** (table `api_keys`: id, user_id, hashed_key,
name, scopes, last_used_at, created_at, revoked_at). Send as
`Authorization: Bearer sk_live_…`. Keys map to a user_id so all existing RLS and
plan limits apply.

**Core endpoints (v1):**
| Method | Path | Does |
|---|---|---|
| POST | `/api/v1/leads` | Create/upsert leads (same mapping as CSV import) |
| GET | `/api/v1/leads` | List/search leads |
| POST | `/api/v1/campaigns` | Create campaign + steps |
| POST | `/api/v1/campaigns/{id}/leads` | Add leads to a campaign |
| POST | `/api/v1/campaigns/{id}/launch` | Launch (fires Inngest events) |
| POST | `/api/v1/campaigns/{id}/pause` | Pause |
| GET | `/api/v1/campaigns/{id}` | Status + stats funnel |
| GET | `/api/v1/inbox` | List replies (filter unread/campaign) |
| POST | `/api/v1/inbox/{id}/draft` | Generate an AI reply draft |
| POST | `/api/v1/inbox/{id}/reply` | Send a reply |

Conventions: JSON, idempotency keys on POST, cursor pagination, `429` with
`Retry-After` on rate limit, webhooks for async events (reply received,
connection accepted, meeting booked).

---

## 3. MCP Server (`/api/mcp` — Streamable HTTP)

An MCP server so any MCP-capable agent can operate OutreachOS, **with our
instructions** so it behaves like a careful SDR, not a spam cannon.

- **Transport:** Streamable HTTP at `https://<app>/api/mcp` (same pattern as the
  Supabase MCP server you just added). Use the `@modelcontextprotocol/sdk` +
  a thin Next.js route handler, or `mcp-handler`.
- **Auth:** OAuth (preferred) or the same `Bearer sk_live_…` API key, resolved
  to a user_id.
- **Server instructions** (returned in the MCP `initialize` result) encode the
  rules: respect daily limits, never message someone who already replied, keep
  connection notes ≤300 chars, personalize with `{{tokens}}`, pause on reply,
  prefer Calendly for closes. This is the "Claude has the instructions" part.

**Tools exposed (map 1:1 to service layer):**
| Tool | Purpose |
|---|---|
| `import_leads` | Add leads (array or CSV text) |
| `create_campaign` | Name, platform, sequence steps |
| `add_leads_to_campaign` | Attach leads |
| `launch_campaign` / `pause_campaign` | Control runs |
| `get_campaign_stats` | Funnel: sent → connected → replied → meetings |
| `list_replies` | Pull Smart Inbox |
| `draft_reply` | Claude draft for a reply |
| `send_reply` | Send (LinkedIn/email) |
| `list_connected_accounts` | What's connected + daily usage left |

**Resources:** `campaign://{id}` (live state), `inbox://unread` (pending replies)
so an agent can read context without tool round-trips.

---

## 4. Safety (this is the product's reputation)

Because we're handing automation to scripts/agents, the guardrails from
CLAUDE.md §14 move **into the service layer** and apply to every surface:
- Server-side hard ceilings (50 conn / 150 msg per account per day), regardless
  of what the caller requests.
- 30s minimum spacing; reject bursts.
- Reply-detection auto-pause cannot be disabled via API.
- API keys are scoped (read-only vs send) and revocable.
- Every API/MCP action writes to `step_executions` / an `api_audit_log`.

---

## 5. Build phasing (proposed)

1. **Refactor to a service layer** (`lib/services/{leads,campaigns,inbox}.ts`)
   the UI + API + MCP all share. (Do this as we build Phases 2–4 so it's free.)
2. **API keys** table + middleware + `/api/v1` for leads & campaigns.
3. Remaining `/api/v1` endpoints + outbound webhooks + docs (OpenAPI).
4. **MCP server** at `/api/mcp` wrapping the same services, with server
   instructions + a published skill so Claude Code users get one-command setup
   (mirroring `npx skills add supabase/agent-skills`).

This becomes a real differentiator: see `docs/COMPETITIVE_STRATEGY.md` §3 —
no tool in Meet Alfred's tier ships a clean public API + MCP server.
