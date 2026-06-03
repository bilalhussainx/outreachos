import { Inngest } from 'inngest';

// Event payload types for type-safe inngest.send / function triggers.
type Events = {
  'campaign/step.run': {
    data: { campaignLeadId: string; stepId: string; accountId?: string; attempt?: number };
  };
  'campaign/launch': {
    data: { campaignId: string };
  };
  'inbox/reply.received': {
    data: { campaignLeadId: string; messageText: string; senderName: string };
  };
};

export const inngest = new Inngest({
  id: 'outreachos',
  schemas: undefined,
});

export type { Events };
