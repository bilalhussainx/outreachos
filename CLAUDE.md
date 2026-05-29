# CLAUDE.md — OutreachOS Build Plan
> AI-powered multi-channel outreach automation SaaS
> Owner: Bilal Hussain · bilalhussain.dev
> Read this entire file before writing a single line of code.

---

## 0. What You Are Building

A SaaS platform that lets users connect their LinkedIn, Gmail, and Twitter accounts and run
automated multi-step outreach campaigns — connection requests, follow-up message sequences,
email steps, reply detection, and Calendly booking integration. Think Meet Alfred but
AI-native, built on legitimate APIs.

**The core user loop:**
1. User connects LinkedIn via Unipile, Gmail via Composio
2. User imports leads (CSV upload or manual entry)
3. User builds a campaign sequence (connection request → message 1 → message 2 → email)
4. Platform runs steps automatically with human-like delays
5. When a reply is detected, sequence pauses and user is notified
6. User reviews replies in a unified Smart Inbox and responds manually or via AI draft

**Product name:** OutreachOS
**Domain placeholder:** outreachos.app (swap when Bilal picks a domain)

---

## 1. Tech Stack — No Deviations

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js 14 App Router + TypeScript | SSR, great DX, easy deployment |
| Styling | Tailwind CSS + shadcn/ui | Fast, consistent, accessible |
| Backend API | Next.js Route Handlers (App Router) | Collocated, no separate server needed |
| Database | Supabase (Postgres + Auth + Realtime) | Auth baked in, realtime for inbox updates |
| LinkedIn | Unipile API | Only legitimate LinkedIn messaging API outside Partner Program |
| OAuth (Gmail/Twitter) | Composio | Handles token storage, refresh, scopes |
| Job Queue | Inngest | Serverless-friendly, retry logic, cron support |
| Payments | Stripe | Subscriptions + usage-based billing |
| Deployment | Vercel | Next.js native, zero config |
| Email sending | Gmail via Composio OAuth | User's own Gmail = better deliverability |
| AI drafts | Anthropic claude-sonnet-4-20250514 | Personalized reply suggestions |

**Do not swap any of these for alternatives.** Reasoning is encoded in the architecture.

---

## 2. Environment Variables Required

Create `.env.local` with these. Never commit secrets.

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Unipile (LinkedIn + messaging)
UNIPILE_API_URL=https://api1.unipile.com:13111
UNIPILE_API_KEY=

# Composio (Gmail / Twitter OAuth)
COMPOSIO_API_KEY=

# Anthropic (AI reply drafts)
ANTHROPIC_API_KEY=

# Inngest (job queue)
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 3. Directory Structure

Scaffold this exactly:

```
outreachos/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                  # Sidebar nav
│   │   ├── dashboard/page.tsx          # Overview stats
│   │   ├── campaigns/
│   │   │   ├── page.tsx                # Campaign list
│   │   │   ├── new/page.tsx            # Campaign builder
│   │   │   └── [id]/page.tsx           # Campaign detail + analytics
│   │   ├── leads/
│   │   │   ├── page.tsx                # Lead database
│   │   │   └── import/page.tsx         # CSV upload
│   │   ├── inbox/page.tsx              # Smart inbox (all replies)
│   │   ├── accounts/page.tsx           # Connected accounts
│   │   └── settings/page.tsx           # User settings + billing
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── campaigns/
│       │   ├── route.ts                # GET list, POST create
│       │   └── [id]/
│       │       ├── route.ts            # GET, PATCH, DELETE
│       │       ├── launch/route.ts     # POST launch campaign
│       │       └── pause/route.ts      # POST pause campaign
│       ├── leads/
│       │   ├── route.ts                # GET, POST
│       │   └── import/route.ts         # POST CSV import
│       ├── inbox/route.ts              # GET replies
│       ├── accounts/
│       │   ├── linkedin/route.ts       # POST connect LinkedIn
│       │   └── gmail/route.ts          # POST connect Gmail
│       ├── webhooks/
│       │   ├── unipile/route.ts        # Unipile reply webhooks
│       │   └── stripe/route.ts         # Stripe billing webhooks
│       └── ai/
│           └── draft-reply/route.ts    # POST generate reply draft
├── components/
│   ├── ui/                             # shadcn/ui components
│   ├── campaigns/
│   │   ├── CampaignCard.tsx
│   │   ├── SequenceBuilder.tsx         # Drag-and-drop step builder
│   │   └── StepEditor.tsx
│   ├── leads/
│   │   ├── LeadTable.tsx
│   │   └── ImportModal.tsx
│   ├── inbox/
│   │   ├── ConversationList.tsx
│   │   ├── MessageThread.tsx
│   │   └── AIDraftButton.tsx
│   └── accounts/
│       ├── LinkedInConnectCard.tsx
│       └── GmailConnectCard.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts                   # Browser client
│   │   └── server.ts                   # Server client
│   ├── unipile/
│   │   ├── client.ts                   # Unipile API wrapper
│   │   ├── linkedin.ts                 # Connection requests, messages
│   │   └── webhooks.ts                 # Webhook signature verification
│   ├── composio/
│   │   ├── client.ts                   # Composio SDK wrapper
│   │   └── gmail.ts                    # Send email via user's Gmail
│   ├── inngest/
│   │   ├── client.ts
│   │   └── functions/
│   │       ├── run-campaign-step.ts    # Core sequence execution
│   │       ├── check-replies.ts        # Poll for new replies
│   │       └── daily-limits.ts         # Reset daily counters
│   ├── ai/
│   │   └── draft-reply.ts             # Claude reply generation
│   └── stripe/
│       └── client.ts
├── inngest.ts                          # Inngest serve handler
├── middleware.ts                       # Auth protection
└── types/
    └── database.ts                     # Supabase type exports
```

---

## 4. Database Schema

Run these migrations in Supabase SQL editor in order.

### 4.1 Core tables

```sql
-- Users (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users primary key,
  email text not null,
  full_name text,
  avatar_url text,
  plan text default 'free' check (plan in ('free', 'starter', 'pro')),
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz default now()
);

-- Connected social accounts
create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  platform text not null check (platform in ('linkedin', 'gmail', 'twitter')),
  account_id text not null,          -- Unipile account_id or Composio entity_id
  account_name text,                 -- Display name (e.g. "Bilal Hussain")
  account_email text,
  status text default 'active' check (status in ('active', 'expired', 'disconnected')),
  daily_connections_used int default 0,
  daily_messages_used int default 0,
  daily_connections_limit int default 20,
  daily_messages_limit int default 40,
  last_reset_at timestamptz default now(),
  connected_at timestamptz default now(),
  unique(user_id, platform, account_id)
);

-- Leads
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  first_name text,
  last_name text,
  full_name text,
  email text,
  linkedin_url text,
  company_name text,
  job_title text,
  website text,
  city text,
  country text,
  source text,                        -- 'csv', 'manual', 'linkedin_search'
  tags text[],
  custom_fields jsonb default '{}',
  created_at timestamptz default now()
);

-- Campaigns
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  name text not null,
  status text default 'draft' check (status in ('draft', 'active', 'paused', 'completed')),
  platform text not null check (platform in ('linkedin', 'email', 'multi')),
  connected_account_id uuid references public.connected_accounts,
  settings jsonb default '{}',        -- { daily_limit, smart_delays, active_hours }
  stats jsonb default '{"sent":0,"accepted":0,"replied":0,"meetings":0}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Campaign steps (the sequence)
create table public.campaign_steps (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns on delete cascade not null,
  step_order int not null,
  step_type text not null check (step_type in (
    'connection_request', 'linkedin_message', 'email', 'wait', 'engage_profile'
  )),
  delay_days int default 0,
  only_if_no_reply boolean default true,
  message_template text,              -- Supports {{first_name}}, {{company_name}} etc.
  subject_template text,              -- Email only
  created_at timestamptz default now()
);

-- Campaign leads (junction: which leads are in which campaign)
create table public.campaign_leads (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns on delete cascade not null,
  lead_id uuid references public.leads not null,
  status text default 'pending' check (status in (
    'pending', 'connection_sent', 'connected', 'replied', 'completed', 'stopped', 'failed'
  )),
  current_step int default 0,
  next_step_at timestamptz,
  connection_accepted_at timestamptz,
  replied_at timestamptz,
  unipile_chat_id text,               -- For reply tracking
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(campaign_id, lead_id)
);

-- Step executions log
create table public.step_executions (
  id uuid primary key default gen_random_uuid(),
  campaign_lead_id uuid references public.campaign_leads on delete cascade not null,
  step_id uuid references public.campaign_steps not null,
  status text check (status in ('sent', 'failed', 'skipped')),
  executed_at timestamptz default now(),
  error_message text
);

-- Inbox (all replies from all platforms)
create table public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  campaign_lead_id uuid references public.campaign_leads,
  platform text check (platform in ('linkedin', 'email', 'twitter')),
  sender_name text,
  sender_linkedin_url text,
  message_text text,
  received_at timestamptz default now(),
  is_read boolean default false,
  ai_draft text,                       -- Pre-generated reply suggestion
  unipile_message_id text
);
```

### 4.2 Row Level Security

```sql
-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.leads enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_steps enable row level security;
alter table public.campaign_leads enable row level security;
alter table public.step_executions enable row level security;
alter table public.inbox_messages enable row level security;

-- Users only see their own data
create policy "users_own_data" on public.profiles for all using (auth.uid() = id);
create policy "users_own_data" on public.connected_accounts for all using (auth.uid() = user_id);
create policy "users_own_data" on public.leads for all using (auth.uid() = user_id);
create policy "users_own_data" on public.campaigns for all using (auth.uid() = user_id);
create policy "users_own_data" on public.inbox_messages for all using (auth.uid() = user_id);
create policy "campaign_steps_via_campaign" on public.campaign_steps for all
  using (campaign_id in (select id from public.campaigns where user_id = auth.uid()));
create policy "campaign_leads_via_campaign" on public.campaign_leads for all
  using (campaign_id in (select id from public.campaigns where user_id = auth.uid()));
```

### 4.3 Triggers

```sql
-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Update campaigns.updated_at
create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create trigger campaigns_updated_at before update on public.campaigns
  for each row execute procedure update_updated_at();
create trigger campaign_leads_updated_at before update on public.campaign_leads
  for each row execute procedure update_updated_at();
```

---

## 5. Unipile Integration (LinkedIn)

File: `lib/unipile/client.ts`

```typescript
const BASE = process.env.UNIPILE_API_URL!;
const KEY  = process.env.UNIPILE_API_KEY!;

const headers = {
  'X-API-KEY': KEY,
  'Content-Type': 'application/json',
  'accept': 'application/json',
};

// Connect a user's LinkedIn account
// Returns a hosted auth URL — redirect the user to it
export async function createLinkedInHostedAuth(userId: string) {
  const res = await fetch(`${BASE}/api/v1/hosted/accounts/link`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: 'create',
      providers_filter: ['LINKEDIN'],
      // Webhook: Unipile calls this when account is connected
      success_redirect_url: `${process.env.NEXT_PUBLIC_APP_URL}/accounts?connected=linkedin`,
      failure_redirect_url: `${process.env.NEXT_PUBLIC_APP_URL}/accounts?error=linkedin`,
      notify_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/unipile`,
    }),
  });
  const data = await res.json();
  return data.url; // redirect user here
}

// Send a LinkedIn connection request
export async function sendConnectionRequest(
  accountId: string,
  linkedinUrl: string,
  message: string
) {
  // Step 1: resolve profile
  const profile = await getProfile(accountId, linkedinUrl);
  if (!profile) throw new Error('Profile not found');

  // Step 2: send invite
  const res = await fetch(`${BASE}/api/v1/users/${profile.provider_id}/relations`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      account_id: accountId,
      message: message.slice(0, 300), // LinkedIn hard limit
    }),
  });
  return res.json();
}

// Send a LinkedIn message to an existing connection
export async function sendLinkedInMessage(
  accountId: string,
  chatId: string,
  message: string
) {
  const res = await fetch(`${BASE}/api/v1/chats/${chatId}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text: message }),
  });
  return res.json();
}

// Get or create a chat with a user
export async function getOrCreateChat(accountId: string, attendeeId: string) {
  const res = await fetch(`${BASE}/api/v1/chats`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      account_id: accountId,
      attendees_ids: [attendeeId],
    }),
  });
  return res.json();
}

// Resolve a LinkedIn URL to a Unipile profile object
export async function getProfile(accountId: string, linkedinUrl: string) {
  const res = await fetch(
    `${BASE}/api/v1/users?account_id=${accountId}&linkedin_url=${encodeURIComponent(linkedinUrl)}`,
    { headers }
  );
  const data = await res.json();
  return data.items?.[0] ?? null;
}

// List recent messages for reply detection
export async function getNewMessages(accountId: string, since: string) {
  const res = await fetch(
    `${BASE}/api/v1/messages?account_id=${accountId}&after=${since}`,
    { headers }
  );
  return res.json();
}
```

---

## 6. Composio Integration (Gmail OAuth)

File: `lib/composio/client.ts`

```typescript
import { Composio } from 'composio-core';

export const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY!,
});

// Generate a connection link for the user to authorize Gmail
export async function getGmailConnectUrl(userId: string): Promise<string> {
  const connection = await composio.connectedAccounts.link({
    appName: 'gmail',
    entityId: userId,
    redirectUri: `${process.env.NEXT_PUBLIC_APP_URL}/accounts?connected=gmail`,
  });
  return connection.redirectUrl;
}

// Send an email through the user's connected Gmail
export async function sendEmailViaGmail(
  userId: string,
  to: string,
  subject: string,
  htmlBody: string
) {
  const tools = await composio.getTools({ apps: ['gmail'] }, userId);
  // Use the GMAIL_SEND_EMAIL action
  return composio.actions.execute('GMAIL_SEND_EMAIL', {
    entityId: userId,
    params: { to, subject, body: htmlBody, contentType: 'html' },
  });
}
```

---

## 7. Inngest Job Queue — Campaign Execution Engine

This is the heart of the product. Every campaign step runs as an Inngest function
with automatic retries, delays, and rate limiting.

File: `lib/inngest/functions/run-campaign-step.ts`

```typescript
import { inngest } from '../client';
import { createClient } from '@/lib/supabase/server';
import { sendConnectionRequest, sendLinkedInMessage, getOrCreateChat } from '@/lib/unipile/linkedin';
import { sendEmailViaGmail } from '@/lib/composio/gmail';
import { interpolate } from '@/lib/utils/templates';

export const runCampaignStep = inngest.createFunction(
  { id: 'run-campaign-step', retries: 3 },
  { event: 'campaign/step.run' },
  async ({ event, step }) => {
    const { campaignLeadId, stepId } = event.data;
    const supabase = createClient();

    // 1. Load campaign lead + step + lead data
    const { data: cl } = await supabase
      .from('campaign_leads')
      .select(`
        *,
        lead:leads(*),
        campaign:campaigns(*, connected_account:connected_accounts(*))
      `)
      .eq('id', campaignLeadId)
      .single();

    if (!cl || cl.status === 'replied' || cl.status === 'stopped') return;

    const { data: campaignStep } = await supabase
      .from('campaign_steps')
      .select('*')
      .eq('id', stepId)
      .single();

    if (!campaignStep) return;

    // 2. Check daily limits
    const account = cl.campaign.connected_account;
    if (account.daily_connections_used >= account.daily_connections_limit) {
      // Reschedule for tomorrow
      await inngest.send({
        name: 'campaign/step.run',
        data: { campaignLeadId, stepId },
        ts: Date.now() + 24 * 60 * 60 * 1000,
      });
      return;
    }

    // 3. Interpolate message template
    const message = interpolate(campaignStep.message_template, {
      first_name: cl.lead.first_name || cl.lead.full_name?.split(' ')[0] || 'there',
      last_name: cl.lead.last_name || '',
      company_name: cl.lead.company_name || 'your company',
      job_title: cl.lead.job_title || '',
    });

    // 4. Execute the step
    try {
      if (campaignStep.step_type === 'connection_request') {
        await step.run('send-connection', async () => {
          return sendConnectionRequest(
            account.account_id,
            cl.lead.linkedin_url,
            message
          );
        });
        await supabase.from('connected_accounts').update({
          daily_connections_used: account.daily_connections_used + 1,
        }).eq('id', account.id);
        await supabase.from('campaign_leads').update({
          status: 'connection_sent',
        }).eq('id', campaignLeadId);
      }

      else if (campaignStep.step_type === 'linkedin_message') {
        // Need chat ID — get or create
        const profile = await step.run('get-profile', () =>
          getOrCreateChat(account.account_id, cl.lead.linkedin_url)
        );
        await step.run('send-message', () =>
          sendLinkedInMessage(account.account_id, profile.id, message)
        );
        await supabase.from('connected_accounts').update({
          daily_messages_used: account.daily_messages_used + 1,
        }).eq('id', account.id);
      }

      else if (campaignStep.step_type === 'email') {
        await step.run('send-email', () =>
          sendEmailViaGmail(
            cl.campaign.user_id,
            cl.lead.email,
            interpolate(campaignStep.subject_template, { ...cl.lead }),
            message
          )
        );
      }

      // 5. Log execution
      await supabase.from('step_executions').insert({
        campaign_lead_id: campaignLeadId,
        step_id: stepId,
        status: 'sent',
      });

      // 6. Schedule next step if exists
      const { data: nextStep } = await supabase
        .from('campaign_steps')
        .select('*')
        .eq('campaign_id', cl.campaign_id)
        .eq('step_order', campaignStep.step_order + 1)
        .single();

      if (nextStep) {
        const delayMs = nextStep.delay_days * 24 * 60 * 60 * 1000;
        // Add smart delay: random ±20% to humanise
        const jitter = delayMs * 0.2 * (Math.random() - 0.5);
        await inngest.send({
          name: 'campaign/step.run',
          data: { campaignLeadId, stepId: nextStep.id },
          ts: Date.now() + delayMs + jitter,
        });
        await supabase.from('campaign_leads').update({
          current_step: campaignStep.step_order + 1,
          next_step_at: new Date(Date.now() + delayMs + jitter).toISOString(),
        }).eq('id', campaignLeadId);
      } else {
        await supabase.from('campaign_leads').update({
          status: 'completed',
        }).eq('id', campaignLeadId);
      }

    } catch (err: any) {
      await supabase.from('step_executions').insert({
        campaign_lead_id: campaignLeadId,
        step_id: stepId,
        status: 'failed',
        error_message: err.message,
      });
      throw err; // Inngest will retry
    }
  }
);

// Reset daily limits every midnight
export const resetDailyLimits = inngest.createFunction(
  { id: 'reset-daily-limits' },
  { cron: '0 0 * * *' },
  async () => {
    const supabase = createClient();
    await supabase.from('connected_accounts').update({
      daily_connections_used: 0,
      daily_messages_used: 0,
      last_reset_at: new Date().toISOString(),
    });
  }
);
```

File: `lib/utils/templates.ts`

```typescript
export function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '');
}
```

---

## 8. Webhook Handler (Unipile Replies)

File: `app/api/webhooks/unipile/route.ts`

```typescript
import { createClient } from '@/lib/supabase/server';
import { inngest } from '@/inngest';

export async function POST(req: Request) {
  const body = await req.json();
  const supabase = createClient();

  // Unipile sends events for new messages, connection acceptances etc.
  if (body.type === 'message.new') {
    const { account_id, chat_id, sender, text, message_id } = body.data;

    // Find the campaign lead this chat belongs to
    const { data: cl } = await supabase
      .from('campaign_leads')
      .select('*, campaign:campaigns(*)')
      .eq('unipile_chat_id', chat_id)
      .single();

    if (cl) {
      // Mark as replied — stops further automated steps
      await supabase.from('campaign_leads').update({
        status: 'replied',
        replied_at: new Date().toISOString(),
      }).eq('id', cl.id);

      // Add to inbox
      await supabase.from('inbox_messages').insert({
        user_id: cl.campaign.user_id,
        campaign_lead_id: cl.id,
        platform: 'linkedin',
        sender_name: sender.name,
        message_text: text,
        unipile_message_id: message_id,
      });

      // Trigger AI draft generation in background
      await inngest.send({
        name: 'inbox/reply.received',
        data: { campaignLeadId: cl.id, messageText: text, senderName: sender.name },
      });

      // Update campaign stats
      await supabase.rpc('increment_campaign_stat', {
        p_campaign_id: cl.campaign_id,
        p_stat: 'replied',
      });
    }
  }

  if (body.type === 'relation.accepted') {
    const { account_id, user_id: linkedinUserId } = body.data;

    // Find the campaign lead by LinkedIn provider ID
    const { data: cls } = await supabase
      .from('campaign_leads')
      .select('*, campaign:campaigns(*)')
      .eq('status', 'connection_sent');

    // Match and update (store provider_id on send for proper matching)
    // Then trigger next step immediately
  }

  return Response.json({ ok: true });
}
```

---

## 9. AI Reply Draft Generation

File: `lib/ai/draft-reply.ts`

```typescript
import Anthropic from '@anthropic-ai/sdk';
const client = new Anthropic();

export async function generateReplyDraft(
  incomingMessage: string,
  senderName: string,
  leadContext: {
    jobTitle: string;
    company: string;
    campaignName: string;
  }
): Promise<string> {
  const msg = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 300,
    system: `You are an AI assistant for Bilal Hussain, an AI automation specialist
at bilalhussain.dev. You write short, human LinkedIn reply drafts.
RULES:
- 2–4 sentences max
- Sound like a real person, not a bot
- If they're interested: acknowledge their pain, suggest a quick call
- If they're not interested: gracious reply, leave door open
- Never mention you're AI
- Calendly: https://calendly.com/bilalhussain-v1/30min`,
    messages: [{
      role: 'user',
      content: `${senderName} (${leadContext.jobTitle} at ${leadContext.company}) replied:

"${incomingMessage}"

Write a reply draft.`,
    }],
  });

  return (msg.content[0] as { text: string }).text;
}
```

---

## 10. CSV Import (Leads)

File: `app/api/leads/import/route.ts`

```typescript
import { parse } from 'csv-parse/sync';
import { createClient } from '@/lib/supabase/server';

// Alfred-compatible CSV format + Vibe Prospecting exports
const COLUMN_MAP: Record<string, string> = {
  linkedin_url: 'linkedin_url',
  'linkedin profile url': 'linkedin_url',
  prospect_linkedin: 'linkedin_url',
  first_name: 'first_name',
  prospect_first_name: 'first_name',
  last_name: 'last_name',
  prospect_last_name: 'last_name',
  full_name: 'full_name',
  prospect_full_name: 'full_name',
  email: 'email',
  contact_professions_email: 'email',
  company_name: 'company_name',
  prospect_company_name: 'company_name',
  business_name: 'company_name',
  position: 'job_title',
  job_title: 'job_title',
  prospect_job_title: 'job_title',
};

export async function POST(req: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File;
  const campaignId = formData.get('campaign_id') as string | null;

  const text = await file.text();
  const records = parse(text, { columns: true, skip_empty_lines: true, trim: true });

  const leads = records.map((row: Record<string, string>) => {
    const lead: Record<string, string> = {};
    for (const [rawCol, val] of Object.entries(row)) {
      const normalized = rawCol.toLowerCase().replace(/\s+/g, '_');
      const mapped = COLUMN_MAP[normalized];
      if (mapped && val) lead[mapped] = val;
    }

    // Split full_name if first/last missing
    if (!lead.first_name && lead.full_name) {
      const parts = lead.full_name.replace(/[^\w\s-]/g, '').trim().split(/\s+/);
      lead.first_name = parts[0] ?? '';
      lead.last_name = parts.slice(1).join(' ');
    }

    // Fix LinkedIn URL format
    if (lead.linkedin_url && !lead.linkedin_url.startsWith('http')) {
      lead.linkedin_url = 'https://www.' + lead.linkedin_url;
    }

    return { ...lead, user_id: user.id, source: 'csv' };
  }).filter((l: Record<string, string>) => l.linkedin_url || l.email);

  // Bulk insert leads
  const { data: inserted, error } = await supabase
    .from('leads')
    .upsert(leads, { onConflict: 'user_id,linkedin_url', ignoreDuplicates: false })
    .select('id');

  if (error) return Response.json({ error }, { status: 500 });

  // If campaign_id provided, add leads to campaign
  if (campaignId && inserted) {
    const campaignLeads = inserted.map(l => ({
      campaign_id: campaignId,
      lead_id: l.id,
      status: 'pending',
    }));
    await supabase.from('campaign_leads').upsert(campaignLeads, {
      onConflict: 'campaign_id,lead_id',
      ignoreDuplicates: true,
    });
  }

  return Response.json({ imported: inserted?.length ?? 0 });
}
```

---

## 11. Frontend — Key Pages to Build

### Dashboard `/dashboard`
- Stats cards: Active Campaigns, Connections Sent (7d), Replies (7d), Meetings Booked
- Recent activity feed
- Quick actions: New Campaign, Import Leads

### Campaign Builder `/campaigns/new`
The most complex UI. Build it in this order:

1. **Step 1 — Name + Platform** (LinkedIn / Email / Multi)
2. **Step 2 — Sequence Builder** — drag-and-drop list of steps
   - Each step: type selector, delay input, message textarea with `{{token}}` highlighting
   - "Only if no reply" toggle on every step after step 1
   - Preview panel showing interpolated message with fake lead data
3. **Step 3 — Leads** — CSV upload or select from existing lead lists
4. **Step 4 — Settings** — daily limits, active hours, smart delays toggle
5. **Step 5 — Review + Launch**

### Smart Inbox `/inbox`
- Left panel: conversation list (sorted by newest reply)
- Right panel: full message thread
- "AI Draft Reply" button — calls `/api/ai/draft-reply`, shows editable draft
- Mark as read, archive, tag buttons

### Accounts `/accounts`
- Card per platform: LinkedIn, Gmail, Twitter
- Connected: shows account name, daily usage bar (X/20 connections used today)
- Not connected: "Connect" button → OAuth redirect

---

## 12. Stripe Pricing Plans

```typescript
// Seed these in Stripe dashboard, copy price IDs to env vars

const PLANS = {
  free: {
    campaigns: 1,
    daily_connections: 10,
    daily_messages: 20,
    leads: 100,
    ai_drafts: false,
  },
  starter: {
    price: '$29/mo',
    stripe_price_id: 'price_xxx',
    campaigns: 3,
    daily_connections: 20,
    daily_messages: 50,
    leads: 1000,
    ai_drafts: true,
  },
  pro: {
    price: '$69/mo',
    stripe_price_id: 'price_yyy',
    campaigns: 10,
    daily_connections: 50,
    daily_messages: 150,
    leads: 'unlimited',
    ai_drafts: true,
  },
};
```

---

## 13. Build Order — Follow This Exactly

### Phase 1 — Foundation (Days 1–3)
1. `npx create-next-app@latest outreachos --typescript --tailwind --app`
2. Install deps: `supabase`, `composio-core`, `inngest`, `stripe`, `csv-parse`, `@anthropic-ai/sdk`
3. Run Supabase schema migrations (Section 4)
4. Set up Supabase Auth with email/password + magic link
5. Scaffold directory structure (Section 3)
6. Build auth pages (login, signup) using shadcn/ui Form components
7. Build dashboard layout with sidebar nav
8. Deploy skeleton to Vercel — confirm auth works end-to-end

### Phase 2 — Accounts + Leads (Days 4–5)
1. Build Unipile `lib/unipile/client.ts`
2. Build `/accounts` page with LinkedIn connect (Unipile hosted auth flow)
3. Build Composio Gmail connect
4. Build `/leads` page: table view + CSV import (Section 10)
5. Test: import a CSV, confirm leads appear in DB

### Phase 3 — Campaign Builder (Days 6–8)
1. Build `SequenceBuilder` component (drag-drop steps)
2. Build `/campaigns/new` wizard (5 steps, Section 11)
3. Build campaign launch API route — creates Inngest events for all pending leads
4. Build Inngest `run-campaign-step` function (Section 7)
5. Test with a single lead: verify connection request fires via Unipile

### Phase 4 — Inbox + Replies (Days 9–10)
1. Build Unipile webhook handler (Section 8)
2. Build Smart Inbox UI (Section 11)
3. Build AI draft endpoint (Section 9)
4. Wire Inngest function to generate AI draft on reply received

### Phase 5 — Billing + Polish (Days 11–14)
1. Set up Stripe products + prices
2. Build Stripe checkout flow + webhook handler
3. Enforce plan limits in API routes
4. Build analytics on `/campaigns/[id]`: funnel chart (sent → connected → replied → meeting)
5. Add Calendly webhook support: POST to `/api/webhooks/calendly` → update `campaign_leads.status = 'meeting_booked'`

---

## 14. Safety Limits — Enforce These Server-Side

Never let users exceed these regardless of plan:

```typescript
const HARD_LIMITS = {
  daily_connections_per_account: 50,   // Unipile's safe ceiling
  daily_messages_per_account: 150,
  min_delay_between_actions_ms: 30_000, // 30 seconds minimum between any two actions
  connection_note_max_chars: 300,       // LinkedIn hard limit
};
```

---

## 15. Key Packages to Install

```bash
npm install \
  @supabase/supabase-js \
  @supabase/ssr \
  composio-core \
  inngest \
  stripe \
  @stripe/stripe-js \
  csv-parse \
  @anthropic-ai/sdk \
  @hello-pangea/dnd \     # drag-and-drop for sequence builder
  date-fns \
  zod \
  react-hook-form \
  @hookform/resolvers

npx shadcn@latest init
npx shadcn@latest add button card input label form table badge dialog sheet tabs
```

---

## 16. Things NOT to Build Yet (Phase 2+)

- Twitter/X integration (needs $100/mo API, add after first revenue)
- Team/agency multi-seat accounts
- LinkedIn Sales Navigator import (nice-to-have, not MVP)
- Mobile app
- White-label / custom domains

---

## 17. Testing Checklist Before Launch

- [ ] Create account → profile created in DB
- [ ] Connect LinkedIn via Unipile hosted auth → connected_account row created
- [ ] Import CSV with 10 leads → all appear in leads table with correct names
- [ ] Create campaign with 3-step sequence → steps saved correctly
- [ ] Launch campaign → Inngest events fire → connection request sent via Unipile
- [ ] Reply to test message → webhook fires → inbox_message created → campaign_lead status = replied → no further steps sent
- [ ] AI draft button → returns sensible 3-sentence reply
- [ ] Upgrade to Starter via Stripe → plan updated in profiles table
- [ ] Daily limit reached → next step rescheduled to tomorrow

---

*Last updated: May 2026 · Bilal Hussain · bilalhussain.dev*
