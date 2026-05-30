// AI reply drafts via OpenRouter (OpenAI-compatible). Defaults to a Claude model;
// override with OPENROUTER_MODEL. Falls back to Anthropic direct if configured.
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
// Haiku 4.5: cheap + fast, ample for short human-reviewed drafts. Override with
// OPENROUTER_MODEL (e.g. anthropic/claude-sonnet-4.6) for more polish.
const MODEL = process.env.OPENROUTER_MODEL || 'anthropic/claude-haiku-4.5';

export interface DraftContext {
  senderName: string;
  jobTitle?: string | null;
  company?: string | null;
  goal?: string | null; // e.g. "book a call for bilalhussain.dev" / "KairosLearn counselor"
  thread?: { from: 'me' | 'them'; text: string }[];
}

const SYSTEM = `You write short, human LinkedIn reply drafts for Bilal Hussain.
RULES:
- 2-4 sentences, max. Sound like a real person, not a bot or a brochure.
- Never mention you are an AI. No emojis unless the thread uses them.
- Match the thread's tone. Be specific to what they actually said.
- If they show interest: acknowledge their point, suggest a short call.
- Do not invent facts, prices, or commitments. If proposing a call, offer
  Calendly only if a goal/link is provided; otherwise suggest finding a time.
- No hard sell. Lead with value, not price.`;

export async function generateReplyDraft(
  incomingMessage: string,
  ctx: DraftContext
): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY not set');

  const threadText = (ctx.thread ?? [])
    .map((m) => `${m.from === 'me' ? 'Bilal' : ctx.senderName}: ${m.text}`)
    .join('\n');

  const user = `${ctx.senderName}${ctx.jobTitle ? ` (${ctx.jobTitle}${ctx.company ? ` at ${ctx.company}` : ''})` : ''} is in a LinkedIn conversation with Bilal.
${ctx.goal ? `Goal of this outreach: ${ctx.goal}.` : ''}
${threadText ? `Recent thread:\n${threadText}\n` : ''}
Their latest message:
"${incomingMessage}"

Write Bilal's reply draft only — no preamble, no quotes.`;

  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      'X-Title': 'OutreachOS',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 300,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: user },
      ],
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      (data as { error?: { message?: string } })?.error?.message ||
        `OpenRouter ${res.status}`
    );
  }
  const text = (data as { choices?: { message?: { content?: string } }[] })
    ?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('No draft returned');
  return text;
}
