import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { z } from 'zod';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { createServiceClient } from '@/lib/supabase/server';
import { verifyApiKey } from '@/lib/api-keys';
import {
  listCampaigns,
  createCampaign,
  launchCampaign,
  pauseCampaign,
} from '@/lib/services/campaigns';
import { upsertLeads, normalizeLead } from '@/lib/services/leads';
import { listConnectedAccounts } from '@/lib/services/accounts';
import { getConversations } from '@/lib/services/inbox';
import { generateReplyDraft } from '@/lib/ai/draft-reply';

const INSTRUCTIONS = `You are operating OutreachOS for a specific user. Behave like a careful SDR:
- Respect daily limits; never try to exceed them (the server enforces hard caps).
- Never re-message someone who already replied.
- Keep LinkedIn connection notes <= 300 chars.
- Personalize with {{first_name}}, {{company_name}}, {{job_title}} tokens.
- Lead with value, never with price. Prefer booking a call over hard selling.
- Launching a campaign sends real messages from the user's account — confirm intent.`;

const userId = (extra: { authInfo?: AuthInfo }) =>
  (extra.authInfo?.extra?.userId as string) || (extra.authInfo?.clientId as string);

const ok = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
});

const handler = createMcpHandler(
  (server) => {
    server.tool(
      'list_connected_accounts',
      'List the user\'s connected sending accounts (LinkedIn, Gmail) and remaining daily limits.',
      {},
      async (_args, extra) => {
        const svc = createServiceClient();
        return ok(await listConnectedAccounts(svc, userId(extra)));
      }
    );

    server.tool(
      'import_leads',
      'Add leads. Each lead may include first_name, last_name, full_name, email, linkedin_url, company_name, job_title.',
      {
        leads: z
          .array(
            z.object({
              first_name: z.string().optional(),
              last_name: z.string().optional(),
              full_name: z.string().optional(),
              email: z.string().optional(),
              linkedin_url: z.string().optional(),
              company_name: z.string().optional(),
              job_title: z.string().optional(),
            })
          )
          .min(1),
      },
      async (args, extra) => {
        const svc = createServiceClient();
        const leads = args.leads.map((l) => normalizeLead(l as Record<string, string>));
        return ok(await upsertLeads(svc, userId(extra), leads, 'mcp'));
      }
    );

    server.tool(
      'list_campaigns',
      'List the user\'s campaigns with status and stats.',
      {},
      async (_args, extra) => {
        const svc = createServiceClient();
        return ok(await listCampaigns(svc, userId(extra)));
      }
    );

    server.tool(
      'create_campaign',
      'Create a campaign with an ordered step sequence. Steps run top to bottom with delay_days between them.',
      {
        name: z.string().min(1),
        platform: z.enum(['linkedin', 'email', 'multi']),
        connected_account_id: z.string().uuid().optional(),
        leadIds: z.array(z.string().uuid()).optional(),
        steps: z
          .array(
            z.object({
              step_type: z.enum([
                'connection_request',
                'linkedin_message',
                'email',
                'wait',
                'engage_profile',
              ]),
              delay_days: z.number().int().min(0).max(60).optional(),
              only_if_no_reply: z.boolean().optional(),
              message_template: z.string().max(5000).optional(),
              subject_template: z.string().max(500).optional(),
            })
          )
          .min(1),
      },
      async (args, extra) => {
        const svc = createServiceClient();
        return ok(
          await createCampaign(svc, userId(extra), {
            name: args.name,
            platform: args.platform,
            connected_account_id: args.connected_account_id ?? null,
            steps: args.steps,
            leadIds: args.leadIds,
          })
        );
      }
    );

    server.tool(
      'launch_campaign',
      'Launch a campaign — sends the first step to every pending lead. Real messages go out from the user\'s account.',
      { campaignId: z.string().uuid() },
      async (args, extra) => {
        const svc = createServiceClient();
        return ok(await launchCampaign(svc, userId(extra), args.campaignId));
      }
    );

    server.tool(
      'pause_campaign',
      'Pause a running campaign.',
      { campaignId: z.string().uuid() },
      async (args, extra) => {
        const svc = createServiceClient();
        return ok(await pauseCampaign(svc, userId(extra), args.campaignId));
      }
    );

    server.tool(
      'list_conversations',
      'List recent LinkedIn conversations from the unified inbox.',
      {},
      async (_args, extra) => {
        const svc = createServiceClient();
        return ok(await getConversations(svc, userId(extra)));
      }
    );

    server.tool(
      'draft_reply',
      'Generate an AI reply draft for an incoming message (does not send).',
      {
        incomingMessage: z.string().min(1),
        senderName: z.string().min(1),
        goal: z.string().optional(),
      },
      async (args) => {
        const draft = await generateReplyDraft(args.incomingMessage, {
          senderName: args.senderName,
          goal: args.goal,
        });
        return ok({ draft });
      }
    );
  },
  { instructions: INSTRUCTIONS },
  { basePath: '/api' }
);

const authHandler = withMcpAuth(
  handler,
  async (_req, bearer): Promise<AuthInfo | undefined> => {
    const svc = createServiceClient();
    const resolved = await verifyApiKey(svc, bearer);
    if (!resolved) return undefined;
    return {
      token: bearer as string,
      clientId: resolved.userId,
      scopes: resolved.scopes,
      extra: { userId: resolved.userId },
    };
  },
  { required: true }
);

export { authHandler as GET, authHandler as POST, authHandler as DELETE };
