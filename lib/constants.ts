// Server-side hard ceilings (CLAUDE.md §14). Enforced regardless of plan or
// user settings — this is the anti-ban guarantee that is our core differentiator.
export const HARD_LIMITS = {
  daily_connections_per_account: 50,
  daily_messages_per_account: 150,
  min_delay_between_actions_ms: 30_000,
  connection_note_max_chars: 300,
} as const;

// Smart-delay jitter: ±20% applied to inter-step delays to humanize timing.
export const DELAY_JITTER = 0.2;
