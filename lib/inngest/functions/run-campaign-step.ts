import { inngest } from '../client';
import { createServiceClient } from '@/lib/supabase/server';
import {
  sendConnectionRequest,
  sendLinkedInMessageByUrl,
  sendEmail,
  engageProfile,
} from '@/lib/unipile/linkedin';
import { interpolate, leadVars } from '@/lib/utils/templates';
import { enrichLeadIfNeeded } from '@/lib/services/enrichment';
import {
  isWithinActiveHours,
  nextActiveTime,
  warmupDailyCap,
  type ActiveHours,
} from '@/lib/utils/scheduling';
import { HARD_LIMITS, DELAY_JITTER } from '@/lib/constants';
import type { Lead } from '@/types/database';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Core sequence executor. One event = run one step for one campaign lead.
 * Enforces hard safety limits, pauses on reply/campaign-pause, and schedules
 * the next step. Throttled per connected account to honor min action spacing.
 */
export const runCampaignStep = inngest.createFunction(
  {
    id: 'run-campaign-step',
    retries: 3,
    // Min spacing between actions on the same account (anti-ban).
    throttle: {
      key: 'event.data.accountId',
      limit: 1,
      period: `${Math.ceil(HARD_LIMITS.min_delay_between_actions_ms / 1000)}s`,
    },
    triggers: [{ event: 'campaign/step.run' }],
  },
  async ({ event, step }) => {
    const { campaignLeadId, stepId } = event.data;
    const attempt = event.data.attempt ?? 0;
    const supabase = createServiceClient();

    // Embedded joins are cast through unknown: the FKs exist in the DB, but the
    // hand-written Database type carries no Relationships for PostgREST to infer.
    type AccountJoin = {
      id: string;
      account_id: string;
      platform: string;
      connected_at: string | null;
      daily_connections_used: number;
      daily_messages_used: number;
      daily_connections_limit: number;
      daily_messages_limit: number;
    } | null;
    type CampaignLeadJoined = {
      id: string;
      status: string;
      replied_at: string | null;
      lead: Lead;
      campaign: {
        id: string;
        user_id: string;
        status: string;
        settings: { active_hours?: ActiveHours } | null;
        connected_account: AccountJoin;
      } | null;
    };

    const { data: clRaw } = await supabase
      .from('campaign_leads')
      .select(
        `*, lead:leads(*), campaign:campaigns(*, connected_account:connected_accounts(*))`
      )
      .eq('id', campaignLeadId)
      .single();

    const cl = clRaw as unknown as CampaignLeadJoined | null;
    if (!cl) return { skipped: 'lead not found' };
    // Stop conditions: replied, stopped, or campaign no longer active.
    if (cl.status === 'replied' || cl.status === 'stopped') {
      return { skipped: `status ${cl.status}` };
    }

    const campaign = cl.campaign;
    if (!campaign || campaign.status !== 'active') {
      return { skipped: `campaign ${campaign?.status}` };
    }

    const { data: campaignStep } = await supabase
      .from('campaign_steps')
      .select('*')
      .eq('id', stepId)
      .single();
    if (!campaignStep) return { skipped: 'step not found' };

    // Respect "only if no reply".
    if (campaignStep.only_if_no_reply && cl.replied_at) {
      return { skipped: 'lead replied' };
    }

    const account = campaign.connected_account;
    const lead = cl.lead;
    const vars = leadVars(lead);
    const message = interpolate(campaignStep.message_template, vars);

    const isConnection = campaignStep.step_type === 'connection_request';
    const isMessage =
      campaignStep.step_type === 'linkedin_message' ||
      campaignStep.step_type === 'email';
    const isEngage = campaignStep.step_type === 'engage_profile';
    const isAction = isConnection || isMessage || isEngage;

    // --- Active-hours / weekend gate (human-like timing, not detection evasion) ---
    const activeHours = campaign.settings?.active_hours ?? null;
    if (isAction && !isWithinActiveHours(new Date(), activeHours)) {
      const ts = nextActiveTime(new Date(), activeHours);
      await inngest.send({
        name: 'campaign/step.run',
        data: { campaignLeadId, stepId, accountId: account?.account_id },
        ts,
      });
      await supabase
        .from('campaign_leads')
        .update({ next_step_at: new Date(ts).toISOString() })
        .eq('id', campaignLeadId);
      return { rescheduled: 'outside active hours' };
    }

    // --- Rate limiting (per-account daily + hard ceilings + warmup ramp) ---
    // engage_profile is paced into the connection budget so launching a big
    // list doesn't fire a burst of profile views (itself a LinkedIn flag).
    if (account && (isConnection || isMessage || isEngage)) {
      const connCap = Math.min(
        account.daily_connections_limit,
        HARD_LIMITS.daily_connections_per_account,
        warmupDailyCap(account.connected_at, account.daily_connections_limit)
      );
      const msgCap = Math.min(
        account.daily_messages_limit,
        HARD_LIMITS.daily_messages_per_account,
        warmupDailyCap(account.connected_at, account.daily_messages_limit)
      );
      const connOver =
        (isConnection || isEngage) && account.daily_connections_used >= connCap;
      const msgOver = isMessage && account.daily_messages_used >= msgCap;

      if (connOver || msgOver) {
        // Reschedule ~24h later (limits reset at midnight via cron).
        await inngest.send({
          name: 'campaign/step.run',
          data: { campaignLeadId, stepId, accountId: account.account_id },
          ts: Date.now() + DAY_MS,
        });
        return { rescheduled: 'daily limit reached' };
      }
    }

    // --- Just-in-time enrichment (cache-first; spends a credit only on miss) ---
    let linkedinUrl = lead.linkedin_url;
    let email = lead.email;
    {
      const needs =
        campaignStep.step_type === 'email'
          ? { email: true }
          : isConnection || campaignStep.step_type === 'linkedin_message' || isEngage
            ? { linkedin: true }
            : null;
      if (needs) {
        const enr = await step.run('enrich-lead', () =>
          enrichLeadIfNeeded(supabase, campaign.user_id, lead, needs)
        );
        linkedinUrl = enr.linkedin_url;
        email = enr.email;
      }
    }

    try {
      if (campaignStep.step_type === 'connection_request') {
        if (!account) throw new Error('No connected account');
        if (!linkedinUrl) throw new Error('Lead has no LinkedIn URL (enrichment failed)');
        await step.run('send-connection', () =>
          sendConnectionRequest(account.account_id, linkedinUrl!, message)
        );
        await supabase
          .from('connected_accounts')
          .update({ daily_connections_used: account.daily_connections_used + 1 })
          .eq('id', account.id);
        await supabase
          .from('campaign_leads')
          .update({ status: 'connection_sent' })
          .eq('id', campaignLeadId);
      } else if (campaignStep.step_type === 'linkedin_message') {
        if (!account) throw new Error('No connected account');
        if (!linkedinUrl) throw new Error('Lead has no LinkedIn URL (enrichment failed)');
        // You can't message someone until they accept the connection. If the
        // send fails (likely "not connected yet"), wait a day and retry — up to
        // a week — instead of failing the lead. This is the poll-based
        // acceptance gate (works without webhooks).
        let chatId: string | null = null;
        try {
          chatId = await step.run('send-linkedin-message', () =>
            sendLinkedInMessageByUrl(account.account_id, linkedinUrl!, message)
          );
        } catch (sendErr) {
          if (attempt < 6) {
            await inngest.send({
              name: 'campaign/step.run',
              data: { campaignLeadId, stepId, accountId: account.account_id, attempt: attempt + 1 },
              ts: Date.now() + DAY_MS,
            });
            return { rescheduled: 'awaiting connection acceptance', attempt: attempt + 1 };
          }
          throw sendErr; // give up after ~6 days
        }
        await supabase
          .from('connected_accounts')
          .update({ daily_messages_used: account.daily_messages_used + 1 })
          .eq('id', account.id);
        if (chatId) {
          await supabase
            .from('campaign_leads')
            .update({ unipile_chat_id: chatId, status: 'connected' })
            .eq('id', campaignLeadId);
        }
      } else if (campaignStep.step_type === 'email') {
        if (!account) throw new Error('No connected email account');
        if (!email) throw new Error('Lead has no email (enrichment failed)');
        const subject = interpolate(campaignStep.subject_template, vars) || '(no subject)';
        await step.run('send-email', () =>
          sendEmail({ accountId: account.account_id, to: email!, subject, body: message })
        );
        await supabase
          .from('connected_accounts')
          .update({ daily_messages_used: account.daily_messages_used + 1 })
          .eq('id', account.id);
      } else if (campaignStep.step_type === 'engage_profile') {
        // Soft touch: visit the profile (registers as "viewed your profile").
        // No connection/message quota consumed.
        if (!account) throw new Error('No connected account');
        if (!linkedinUrl) throw new Error('Lead has no LinkedIn URL (enrichment failed)');
        await step.run('engage-profile', () =>
          engageProfile(account.account_id, linkedinUrl!)
        );
        // Count the profile view against the daily connection budget so the
        // funnel enters at the safe warmup rate, not in a burst.
        await supabase
          .from('connected_accounts')
          .update({ daily_connections_used: account.daily_connections_used + 1 })
          .eq('id', account.id);
      }
      // 'wait' falls through (no send); delay handled below.

      await supabase.from('step_executions').insert({
        campaign_lead_id: campaignLeadId,
        step_id: stepId,
        status: 'sent',
      });
    } catch (err) {
      await supabase.from('step_executions').insert({
        campaign_lead_id: campaignLeadId,
        step_id: stepId,
        status: 'failed',
        error_message: (err as Error).message,
      });
      throw err; // let Inngest retry
    }

    // --- Schedule next step ---
    const { data: nextStep } = await supabase
      .from('campaign_steps')
      .select('*')
      .eq('campaign_id', campaign.id)
      .eq('step_order', campaignStep.step_order + 1)
      .maybeSingle();

    if (nextStep) {
      const baseDelay = (nextStep.delay_days ?? 0) * DAY_MS;
      const jitter = baseDelay * DELAY_JITTER * (Math.random() - 0.5);
      const runAt = Date.now() + baseDelay + jitter;
      await inngest.send({
        name: 'campaign/step.run',
        data: {
          campaignLeadId,
          stepId: nextStep.id,
          accountId: account?.account_id,
        },
        ts: runAt,
      });
      await supabase
        .from('campaign_leads')
        .update({
          current_step: nextStep.step_order,
          next_step_at: new Date(runAt).toISOString(),
        })
        .eq('id', campaignLeadId);
    } else {
      await supabase
        .from('campaign_leads')
        .update({ status: 'completed' })
        .eq('id', campaignLeadId);
    }

    return { ok: true, stepType: campaignStep.step_type };
  }
);
