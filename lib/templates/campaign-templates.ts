import type { CampaignPlatform, StepType } from '@/types/database';

// Prefilled, goal-based outreach sequences. These are the "automation" users
// start from — value-first, no price in copy, soft CTA to a booking link.
// Shipped as built-in templates available to every user. {{tokens}} interpolate
// per lead: first_name, last_name, company_name, job_title, city, country.

export interface TemplateStep {
  step_type: StepType;
  delay_days: number;
  only_if_no_reply: boolean;
  message_template: string;
  subject_template?: string;
}

export interface CampaignTemplate {
  id: string;
  name: string;
  goal: string;
  platform: CampaignPlatform;
  description: string;
  // Where to swap your own booking link / product URLs.
  placeholders: string[];
  steps: TemplateStep[];
}

const CALENDLY = 'https://calendly.com/bilalhussain-v1/30min';

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    id: 'client-call-valuefirst',
    name: 'Client call — value first (bilalhussain.dev)',
    goal: 'Book discovery calls for an AI/automation consultancy without pitching price.',
    platform: 'linkedin',
    description:
      'Connect → lead with a concrete value offer → soft CTA to book. No price mentioned. Stops on reply.',
    placeholders: [CALENDLY],
    steps: [
      {
        step_type: 'connection_request',
        delay_days: 0,
        only_if_no_reply: false,
        message_template:
          "Hi {{first_name}}, I build AI automations and web apps for teams like {{company_name}}. Came across your work and would love to connect.",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 2,
        only_if_no_reply: true,
        message_template:
          "Thanks for connecting, {{first_name}}! I help {{job_title}}s ship AI automations that quietly save hours every week. Happy to put together a few free ideas specific to {{company_name}} — no pitch, just useful. Worth a look?",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 3,
        only_if_no_reply: true,
        message_template:
          "{{first_name}}, I'm doing a handful of free AI-automation teardowns this month. If it'd help, grab 15 min here: " +
          CALENDLY +
          " — or just reply and I'll send the notes over.",
      },
    ],
  },
  {
    id: 'warm-engage-connect-message',
    name: 'Warm LinkedIn: engage → connect → message → follow-up',
    goal: 'Maximize accept + reply rate by warming the prospect before connecting.',
    platform: 'linkedin',
    description:
      'Visit their profile first (a soft touch), then a personalized connection request the next day, a value message after they accept, and one follow-up. Stops on reply.',
    placeholders: [CALENDLY],
    steps: [
      {
        step_type: 'engage_profile',
        delay_days: 0,
        only_if_no_reply: false,
        message_template: '',
      },
      {
        step_type: 'connection_request',
        delay_days: 1,
        only_if_no_reply: false,
        message_template:
          "Hi {{first_name}}, I came across your work at {{company_name}} and really liked what you're building. Would love to connect.",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 1,
        only_if_no_reply: true,
        message_template:
          "Thanks for connecting, {{first_name}}! I help {{job_title}}s at companies like {{company_name}} ship AI automations that save real hours. Happy to share a couple of ideas specific to your setup — no pitch. Worth a look?",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 3,
        only_if_no_reply: true,
        message_template:
          "{{first_name}}, no worries if now's not the time. If it ever is, here's my calendar for a quick 15 min: " +
          CALENDLY,
      },
    ],
  },
  {
    id: 'kairoslearn-counselor',
    name: 'KairosLearn — counselor outreach',
    goal: 'Get school/college counselors to try KairosLearn and set up student profiles.',
    platform: 'linkedin',
    description:
      'Connect → invite to a free counselor account → soft CTA to a quick walkthrough. Built for counselors, not students.',
    placeholders: [CALENDLY, 'https://kairoslearn.com'],
    steps: [
      {
        step_type: 'connection_request',
        delay_days: 0,
        only_if_no_reply: false,
        message_template:
          "Hi {{first_name}}, I built a free AI college counselor for students applying abroad — the kind of guidance families pay $8k for. I'd value your perspective as a counselor. Mind connecting?",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 2,
        only_if_no_reply: true,
        message_template:
          "Thanks {{first_name}}! KairosLearn (kairoslearn.com) gives your students 24/7 AI help on universities, essays and deadlines — free. I'd love to set you up with a counselor account so you can create student profiles and try it. Open to a quick look?",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 3,
        only_if_no_reply: true,
        message_template:
          "{{first_name}}, happy to give your students early access and get your honest feedback. 15 min this week? " +
          CALENDLY,
      },
    ],
  },
  {
    id: 'newsletter-invite-ai',
    name: 'Newsletter invite — AI & automations',
    goal: 'Grow a newsletter audience among people interested in Claude / AI agents / automations.',
    platform: 'linkedin',
    description:
      'Connect → invite to the newsletter with a clear value hook. Low-pressure, no ask beyond a subscribe.',
    placeholders: ['https://your-newsletter-link'],
    steps: [
      {
        step_type: 'connection_request',
        delay_days: 0,
        only_if_no_reply: false,
        message_template:
          "Hi {{first_name}}, I write about Claude, AI agents and real-world automations for builders. Thought we should connect.",
      },
      {
        step_type: 'linkedin_message',
        delay_days: 2,
        only_if_no_reply: true,
        message_template:
          "Thanks for connecting, {{first_name}}! I send a short weekly breakdown of AI automations and agent workflows that actually ship — no fluff. If that's useful, I'll drop the link. Want in?",
      },
    ],
  },
  {
    id: 'email-intro-valuefirst',
    name: 'Email intro — value first',
    goal: 'Cold email that opens with value and a soft CTA, sent from your own inbox.',
    platform: 'email',
    description:
      'Two-step email sequence: a short value-first intro, then a gentle nudge. Stops on reply.',
    placeholders: [CALENDLY],
    steps: [
      {
        step_type: 'email',
        delay_days: 0,
        only_if_no_reply: false,
        subject_template: 'quick idea for {{company_name}}',
        message_template:
          "Hi {{first_name}},\n\nI build AI automations for teams like {{company_name}}. I had a couple of specific ideas for where it could save your team time — happy to send them over, no strings.\n\nWorth a look?\n\nBilal",
      },
      {
        step_type: 'email',
        delay_days: 3,
        only_if_no_reply: true,
        subject_template: 're: quick idea for {{company_name}}',
        message_template:
          "Hi {{first_name}},\n\nFollowing up — if it's easier, here's my calendar for a quick 15 min: " +
          CALENDLY +
          "\n\nEither way, no pressure.\n\nBilal",
      },
    ],
  },
];

export function getTemplate(id: string): CampaignTemplate | undefined {
  return CAMPAIGN_TEMPLATES.find((t) => t.id === id);
}
