import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';
import { runCampaignStep } from '@/lib/inngest/functions/run-campaign-step';
import { resetDailyLimits } from '@/lib/inngest/functions/daily-limits';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [runCampaignStep, resetDailyLimits],
});
