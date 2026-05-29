-- 0003_triggers_and_rpc.sql
-- Triggers (CLAUDE.md Section 4.3) + RPCs referenced by app code.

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

-- Update *.updated_at
create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create trigger campaigns_updated_at before update on public.campaigns
  for each row execute procedure update_updated_at();
create trigger campaign_leads_updated_at before update on public.campaign_leads
  for each row execute procedure update_updated_at();

-- Atomically bump a counter inside campaigns.stats jsonb.
-- Called from the Unipile webhook handler (Section 8) and step execution.
create or replace function public.increment_campaign_stat(
  p_campaign_id uuid,
  p_stat text
)
returns void as $$
begin
  update public.campaigns
  set stats = jsonb_set(
    stats,
    array[p_stat],
    to_jsonb(coalesce((stats->>p_stat)::int, 0) + 1)
  )
  where id = p_campaign_id;
end;
$$ language plpgsql security definer;
