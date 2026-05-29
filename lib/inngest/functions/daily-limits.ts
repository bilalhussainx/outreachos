import { inngest } from '../client';
import { createServiceClient } from '@/lib/supabase/server';

// Reset per-account daily counters at midnight UTC.
export const resetDailyLimits = inngest.createFunction(
  { id: 'reset-daily-limits', triggers: [{ cron: '0 0 * * *' }] },
  async () => {
    const supabase = createServiceClient();
    const { error } = await supabase
      .from('connected_accounts')
      .update({
        daily_connections_used: 0,
        daily_messages_used: 0,
        last_reset_at: new Date().toISOString(),
      })
      .gte('daily_connections_used', 0); // match all rows
    if (error) throw new Error(error.message);
    return { reset: true };
  }
);
