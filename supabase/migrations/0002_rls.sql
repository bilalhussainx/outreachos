-- 0002_rls.sql
-- Row Level Security (CLAUDE.md Section 4.2)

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

-- step_executions belongs to a campaign_lead -> campaign -> user
create policy "step_executions_via_campaign" on public.step_executions for all
  using (campaign_lead_id in (
    select cl.id from public.campaign_leads cl
    join public.campaigns c on c.id = cl.campaign_id
    where c.user_id = auth.uid()
  ));
