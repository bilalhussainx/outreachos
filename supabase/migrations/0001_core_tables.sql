-- 0001_core_tables.sql
-- OutreachOS core schema (CLAUDE.md Section 4.1)
-- Run in Supabase SQL editor in order.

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
    'pending', 'connection_sent', 'connected', 'replied', 'completed', 'stopped', 'failed', 'meeting_booked'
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

-- Helpful indexes for the access patterns the app relies on
create index leads_user_id_idx on public.leads (user_id);
-- Plain (non-partial) unique index so CSV import can upsert with
-- ON CONFLICT (user_id, linkedin_url). It must be non-partial because PostgREST's
-- onConflict cannot express a partial index's WHERE predicate. Email-only leads
-- have linkedin_url = NULL, and Postgres treats NULLs as distinct, so multiple
-- email-only leads for the same user do not collide.
create unique index leads_user_linkedin_unique on public.leads (user_id, linkedin_url);
create index campaigns_user_id_idx on public.campaigns (user_id);
create index campaign_steps_campaign_idx on public.campaign_steps (campaign_id, step_order);
create index campaign_leads_campaign_idx on public.campaign_leads (campaign_id);
create index campaign_leads_chat_idx on public.campaign_leads (unipile_chat_id);
create index campaign_leads_status_idx on public.campaign_leads (status);
create index inbox_user_idx on public.inbox_messages (user_id, received_at desc);
