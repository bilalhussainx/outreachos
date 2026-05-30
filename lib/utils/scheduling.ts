// Human-like, account-safe scheduling — the LEGITIMATE anti-ban layer.
// Not detection evasion: just sending during believable hours, skipping
// weekends, and ramping new accounts slowly. Works with the Unipile API.

export interface ActiveHours {
  days?: number[]; // 0=Sun..6=Sat; default Mon-Fri
  startHour?: number; // local-to-offset hour, default 9
  endHour?: number; // default 17
  tzOffsetMinutes?: number; // minutes from UTC, default 0
}

const DEFAULT_AH: Required<ActiveHours> = {
  days: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  tzOffsetMinutes: 0,
};

function inOffset(now: Date, tzOffsetMinutes: number): Date {
  return new Date(now.getTime() + tzOffsetMinutes * 60_000);
}

export function isWithinActiveHours(now: Date, ah?: ActiveHours | null): boolean {
  const c = { ...DEFAULT_AH, ...(ah ?? {}) };
  const local = inOffset(now, c.tzOffsetMinutes);
  const day = local.getUTCDay();
  const hour = local.getUTCHours();
  return c.days.includes(day) && hour >= c.startHour && hour < c.endHour;
}

/** Next timestamp (ms) inside the active window, with a little jitter. */
export function nextActiveTime(now: Date, ah?: ActiveHours | null): number {
  const c = { ...DEFAULT_AH, ...(ah ?? {}) };
  // step forward in 30-min increments until we land in a window (max ~8 days)
  const STEP = 30 * 60_000;
  let t = now.getTime() + STEP;
  for (let i = 0; i < 8 * 48; i++) {
    if (isWithinActiveHours(new Date(t), c)) break;
    t += STEP;
  }
  // jitter ±15 min so sends don't cluster on the half hour
  return t + Math.floor((Math.random() - 0.5) * 30 * 60_000);
}

/**
 * Warm up new accounts: cap daily volume by account age so a freshly-connected
 * account doesn't immediately blast its full limit (classic ban trigger).
 */
export function warmupDailyCap(connectedAtIso: string | null, baseCap: number): number {
  if (!connectedAtIso) return baseCap;
  const ageDays = (Date.now() - new Date(connectedAtIso).getTime()) / 86_400_000;
  if (ageDays < 1) return Math.min(baseCap, 5);
  if (ageDays < 3) return Math.min(baseCap, 10);
  if (ageDays < 7) return Math.min(baseCap, Math.ceil(baseCap * 0.5));
  if (ageDays < 14) return Math.min(baseCap, Math.ceil(baseCap * 0.75));
  return baseCap;
}
