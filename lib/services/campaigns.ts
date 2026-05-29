import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  CampaignPlatform,
  StepType,
  Json,
} from '@/types/database';
import { inngest } from '@/lib/inngest/client';

type DB = SupabaseClient<Database>;

export interface StepInput {
  step_type: StepType;
  delay_days?: number;
  only_if_no_reply?: boolean;
  message_template?: string | null;
  subject_template?: string | null;
}

export interface CreateCampaignInput {
  name: string;
  platform: CampaignPlatform;
  connected_account_id?: string | null;
  settings?: Record<string, unknown>;
  steps: StepInput[];
  leadIds?: string[];
}

/** Create a campaign with its ordered steps (and optionally attach leads). */
export async function createCampaign(
  supabase: DB,
  userId: string,
  input: CreateCampaignInput
) {
  const { data: campaign, error } = await supabase
    .from('campaigns')
    .insert({
      user_id: userId,
      name: input.name,
      platform: input.platform,
      connected_account_id: input.connected_account_id ?? null,
      settings: (input.settings ?? {}) as Json,
      status: 'draft',
    })
    .select()
    .single();
  if (error) throw new Error(`Create campaign failed: ${error.message}`);

  if (input.steps.length) {
    const rows = input.steps.map((s, i) => ({
      campaign_id: campaign.id,
      step_order: i + 1,
      step_type: s.step_type,
      delay_days: s.delay_days ?? 0,
      only_if_no_reply: s.only_if_no_reply ?? true,
      message_template: s.message_template ?? null,
      subject_template: s.subject_template ?? null,
    }));
    const { error: stepErr } = await supabase.from('campaign_steps').insert(rows);
    if (stepErr) throw new Error(`Create steps failed: ${stepErr.message}`);
  }

  if (input.leadIds?.length) {
    await addLeadsToCampaign(supabase, campaign.id, input.leadIds);
  }

  return campaign;
}

export async function addLeadsToCampaign(
  supabase: DB,
  campaignId: string,
  leadIds: string[]
) {
  const rows = leadIds.map((lead_id) => ({
    campaign_id: campaignId,
    lead_id,
    status: 'pending' as const,
  }));
  const { error } = await supabase
    .from('campaign_leads')
    .upsert(rows, { onConflict: 'campaign_id,lead_id', ignoreDuplicates: true });
  if (error) throw new Error(`Add leads failed: ${error.message}`);
}

/**
 * Launch a campaign: mark active and fire the first step for every pending lead.
 * Uses the campaign's connected account as the throttle key.
 */
export async function launchCampaign(
  supabase: DB,
  userId: string,
  campaignId: string
) {
  const { data: campaign, error } = await supabase
    .from('campaigns')
    .select('*, connected_account:connected_accounts(*)')
    .eq('id', campaignId)
    .eq('user_id', userId)
    .single();
  if (error || !campaign) throw new Error('Campaign not found');

  const { data: steps } = await supabase
    .from('campaign_steps')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('step_order', { ascending: true });
  if (!steps || steps.length === 0) throw new Error('Campaign has no steps');
  const firstStep = steps[0];

  const { data: pendingLeads } = await supabase
    .from('campaign_leads')
    .select('id')
    .eq('campaign_id', campaignId)
    .eq('status', 'pending');
  if (!pendingLeads || pendingLeads.length === 0) {
    throw new Error('Campaign has no pending leads to launch');
  }

  const accountId = (
    campaign as unknown as { connected_account?: { account_id?: string } }
  ).connected_account?.account_id;

  await supabase.from('campaigns').update({ status: 'active' }).eq('id', campaignId);

  // Mark leads as scheduled for step 1 now.
  await supabase
    .from('campaign_leads')
    .update({ current_step: 1, next_step_at: new Date().toISOString() })
    .eq('campaign_id', campaignId)
    .eq('status', 'pending');

  // Fan out one event per lead for the first step.
  await inngest.send(
    pendingLeads.map((cl) => ({
      name: 'campaign/step.run' as const,
      data: { campaignLeadId: cl.id, stepId: firstStep.id, accountId },
    }))
  );

  return { launched: pendingLeads.length };
}

export async function pauseCampaign(
  supabase: DB,
  userId: string,
  campaignId: string
) {
  const { error } = await supabase
    .from('campaigns')
    .update({ status: 'paused' })
    .eq('id', campaignId)
    .eq('user_id', userId);
  if (error) throw new Error(`Pause failed: ${error.message}`);
  // In-flight Inngest steps check campaign status before sending (see engine).
  return { paused: true };
}

export async function listCampaigns(supabase: DB, userId: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`List campaigns failed: ${error.message}`);
  return data ?? [];
}

export async function getCampaign(supabase: DB, userId: string, campaignId: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, steps:campaign_steps(*)')
    .eq('id', campaignId)
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(`Get campaign failed: ${error.message}`);
  return data;
}
