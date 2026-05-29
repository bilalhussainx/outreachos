# Spec: Multi-Account Management + Email Infrastructure

> The legitimate version of "don't tie outreach to my personal accounts."
> Users run outreach from **dedicated real accounts they own**, on separate
> sending infrastructure, with safe rotation — never fabricated/bulk-created
> accounts (that's the ban path and the opposite of our core promise).

Status: **spec** (build after Phase 3–4 core, or pull forward on demand).

---

## 1. Goals

- Let a user connect and run from **many** dedicated accounts, not one personal
  account.
- Protect deliverability and account health: per-account limits, send rotation,
  warmup, and domain authentication checks.
- Keep the no-ban promise: only real, user-owned, legitimately-connected
  accounts (via Unipile hosted auth / official APIs).

### Explicit non-goals (won't build)
- Automated/bulk creation of LinkedIn/Gmail/Facebook/Instagram/TikTok/X accounts.
- Any phone-verification farm, CAPTCHA-solver, antidetect-browser, or
  registration-proxy integration. These violate platform ToS and destroy the
  product's anti-ban positioning.

---

## 2. Email infrastructure (the high-value, fully-legitimate part)

How professional cold email actually scales:

1. **Secondary sending domains** — user registers domains *other than* their
   primary brand domain (e.g. `getoutreachos.com`, `outreachos-mail.com`) so a
   spam flag never touches the main domain.
2. **Real mailboxes** — 1–3 mailboxes per domain on **Google Workspace** or
   **Microsoft 365** (or a mailbox provider). Real, owned, paid accounts.
3. **Authentication** — SPF, DKIM, DMARC set on each domain.
4. **Warmup** — gradually ramp send volume per mailbox over ~2–4 weeks.
5. **Rotation** — distribute a campaign's sends across mailboxes under
   per-mailbox daily caps.

### What OutreachOS builds for this
| Feature | Detail |
|---|---|
| Connect mailboxes | Unipile hosted auth (GOOGLE / OUTLOOK / MAIL/IMAP). Already wired. |
| Domain auth checks | Verify SPF/DKIM/DMARC via DNS lookups; show pass/fail per domain. |
| Warmup scheduler | Per-mailbox daily ramp schedule (Inngest cron); cap sends accordingly. |
| Send rotation | When a campaign email step fires, pick the next healthy mailbox under its daily cap (round-robin / least-used). |
| Health signals | Track bounces/spam complaints per mailbox; auto-pause an unhealthy one. |

---

## 3. Multi-account management (all channels)

Generalizes the `connected_accounts` model we already have.

- **Account pool per user** — many `connected_accounts` rows per platform.
- **Per-account daily limits** — already in schema (`daily_*_used/limit`),
  reset by the existing `reset-daily-limits` cron.
- **Rotation policy** on a campaign: `single_account` | `round_robin` |
  `least_used`. Campaign `settings.account_pool` lists eligible account ids.
- **Health-aware selection** — skip accounts that are `expired`/`disconnected`
  or over daily cap; surface a re-auth prompt (Unipile reconnect link).

### Schema additions (future migration)
```sql
-- Sending domains for email infra
create table public.sending_domains (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  domain text not null,
  spf_ok boolean, dkim_ok boolean, dmarc_ok boolean,
  last_checked_at timestamptz,
  created_at timestamptz default now(),
  unique(user_id, domain)
);

-- Warmup + health per connected email account
alter table public.connected_accounts
  add column warmup_stage int default 0,
  add column warmup_target int,
  add column bounces_7d int default 0,
  add column complaints_7d int default 0,
  add column sending_domain_id uuid references public.sending_domains;
```

---

## 4. LinkedIn / social: the honest constraints

- **LinkedIn:** one real account per person. Agencies connect each team
  member's / client's **own** account (the hosted-auth flow we built). We help
  manage the pool and enforce conservative limits — we do not fabricate
  identities.
- **X/Twitter:** official paid API; user connects their own.
- **Facebook/Instagram/TikTok:** real user-owned accounts only, via Unipile/
  official APIs where supported (limited). Deferred until there's demand.

---

## 5. Rollout

1. Multi-account rotation for the channels we already support (LinkedIn + email)
   — small change: campaign account-selection in the execution engine.
2. Email infra: `sending_domains` + SPF/DKIM/DMARC checks + warmup scheduler.
3. Mailbox rotation in the email step of the campaign engine.

This is a real differentiator (see `docs/COMPETITOR_REVIEW_RESEARCH.md`: multi-
account + deliverability are recurring pains) — achieved entirely with
legitimate, owned accounts.
