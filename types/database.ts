/**
 * Hand-written to match supabase/migrations. Once the Supabase project exists,
 * regenerate with:
 *   npx supabase gen types typescript --project-id <id> > types/database.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Plan = 'free' | 'starter' | 'pro';
export type Platform = 'linkedin' | 'gmail' | 'twitter';
export type CampaignPlatform = 'linkedin' | 'email' | 'multi';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
export type AccountStatus = 'active' | 'expired' | 'disconnected';
export type StepType =
  | 'connection_request'
  | 'linkedin_message'
  | 'email'
  | 'wait'
  | 'engage_profile';
export type CampaignLeadStatus =
  | 'pending'
  | 'connection_sent'
  | 'connected'
  | 'replied'
  | 'completed'
  | 'stopped'
  | 'failed'
  | 'meeting_booked';
export type ExecutionStatus = 'sent' | 'failed' | 'skipped';
export type InboxPlatform = 'linkedin' | 'email' | 'twitter';

export type CampaignStats = {
  sent: number;
  accepted: number;
  replied: number;
  meetings: number;
}

// --- profiles ---
type ProfilesRow = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: Plan;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
}
type ProfilesInsert = {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  plan?: Plan;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  created_at?: string;
}

// --- connected_accounts ---
type ConnectedAccountsRow = {
  id: string;
  user_id: string;
  platform: Platform;
  account_id: string;
  account_name: string | null;
  account_email: string | null;
  status: AccountStatus;
  daily_connections_used: number;
  daily_messages_used: number;
  daily_connections_limit: number;
  daily_messages_limit: number;
  last_reset_at: string;
  connected_at: string;
}
type ConnectedAccountsInsert = {
  id?: string;
  user_id: string;
  platform: Platform;
  account_id: string;
  account_name?: string | null;
  account_email?: string | null;
  status?: AccountStatus;
  daily_connections_used?: number;
  daily_messages_used?: number;
  daily_connections_limit?: number;
  daily_messages_limit?: number;
  last_reset_at?: string;
  connected_at?: string;
}

// --- leads ---
type LeadsRow = {
  id: string;
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  email: string | null;
  linkedin_url: string | null;
  company_name: string | null;
  job_title: string | null;
  website: string | null;
  city: string | null;
  country: string | null;
  source: string | null;
  tags: string[] | null;
  custom_fields: Json;
  enriched_at: string | null;
  created_at: string;
}
export type LeadsInsert = {
  id?: string;
  user_id: string;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  linkedin_url?: string | null;
  company_name?: string | null;
  job_title?: string | null;
  website?: string | null;
  city?: string | null;
  country?: string | null;
  source?: string | null;
  tags?: string[] | null;
  custom_fields?: Json;
  enriched_at?: string | null;
  created_at?: string;
}

// --- enrichment_cache ---
type EnrichmentCacheRow = {
  id: string;
  user_id: string;
  prospect_id: string;
  linkedin_url: string | null;
  email: string | null;
  phone: string | null;
  raw: Json;
  enriched_at: string;
};
type EnrichmentCacheInsert = {
  id?: string;
  user_id: string;
  prospect_id: string;
  linkedin_url?: string | null;
  email?: string | null;
  phone?: string | null;
  raw?: Json;
  enriched_at?: string;
};

// --- api_keys ---
type ApiKeysRow = {
  id: string;
  user_id: string;
  name: string | null;
  key_hash: string;
  key_prefix: string;
  scopes: string[] | null;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};
type ApiKeysInsert = {
  id?: string;
  user_id: string;
  name?: string | null;
  key_hash: string;
  key_prefix: string;
  scopes?: string[] | null;
  created_at?: string;
  last_used_at?: string | null;
  revoked_at?: string | null;
};

// --- campaigns ---
type CampaignsRow = {
  id: string;
  user_id: string;
  name: string;
  status: CampaignStatus;
  platform: CampaignPlatform;
  connected_account_id: string | null;
  settings: Json;
  stats: CampaignStats;
  created_at: string;
  updated_at: string;
}
type CampaignsInsert = {
  id?: string;
  user_id: string;
  name: string;
  status?: CampaignStatus;
  platform: CampaignPlatform;
  connected_account_id?: string | null;
  settings?: Json;
  stats?: CampaignStats;
  created_at?: string;
  updated_at?: string;
}

// --- campaign_steps ---
type CampaignStepsRow = {
  id: string;
  campaign_id: string;
  step_order: number;
  step_type: StepType;
  delay_days: number;
  only_if_no_reply: boolean;
  message_template: string | null;
  subject_template: string | null;
  created_at: string;
}
type CampaignStepsInsert = {
  id?: string;
  campaign_id: string;
  step_order: number;
  step_type: StepType;
  delay_days?: number;
  only_if_no_reply?: boolean;
  message_template?: string | null;
  subject_template?: string | null;
  created_at?: string;
}

// --- campaign_leads ---
type CampaignLeadsRow = {
  id: string;
  campaign_id: string;
  lead_id: string;
  status: CampaignLeadStatus;
  current_step: number;
  next_step_at: string | null;
  connection_accepted_at: string | null;
  replied_at: string | null;
  unipile_chat_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
type CampaignLeadsInsert = {
  id?: string;
  campaign_id: string;
  lead_id: string;
  status?: CampaignLeadStatus;
  current_step?: number;
  next_step_at?: string | null;
  connection_accepted_at?: string | null;
  replied_at?: string | null;
  unipile_chat_id?: string | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

// --- step_executions ---
type StepExecutionsRow = {
  id: string;
  campaign_lead_id: string;
  step_id: string;
  status: ExecutionStatus | null;
  executed_at: string;
  error_message: string | null;
}
type StepExecutionsInsert = {
  id?: string;
  campaign_lead_id: string;
  step_id: string;
  status?: ExecutionStatus | null;
  executed_at?: string;
  error_message?: string | null;
}

// --- inbox_messages ---
type InboxMessagesRow = {
  id: string;
  user_id: string;
  campaign_lead_id: string | null;
  platform: InboxPlatform | null;
  sender_name: string | null;
  sender_linkedin_url: string | null;
  message_text: string | null;
  received_at: string;
  is_read: boolean;
  ai_draft: string | null;
  unipile_message_id: string | null;
}
type InboxMessagesInsert = {
  id?: string;
  user_id: string;
  campaign_lead_id?: string | null;
  platform?: InboxPlatform | null;
  sender_name?: string | null;
  sender_linkedin_url?: string | null;
  message_text?: string | null;
  received_at?: string;
  is_read?: boolean;
  ai_draft?: string | null;
  unipile_message_id?: string | null;
}

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

// --- Convenience helpers for app code ---
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];

export type Lead = Tables<'leads'>;
export type Campaign = Tables<'campaigns'>;
export type CampaignStep = Tables<'campaign_steps'>;
export type CampaignLead = Tables<'campaign_leads'>;
export type ConnectedAccount = Tables<'connected_accounts'>;
export type InboxMessage = Tables<'inbox_messages'>;
export type Profile = Tables<'profiles'>;

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfilesRow, ProfilesInsert>;
      connected_accounts: Table<ConnectedAccountsRow, ConnectedAccountsInsert>;
      leads: Table<LeadsRow, LeadsInsert>;
      campaigns: Table<CampaignsRow, CampaignsInsert>;
      campaign_steps: Table<CampaignStepsRow, CampaignStepsInsert>;
      campaign_leads: Table<CampaignLeadsRow, CampaignLeadsInsert>;
      step_executions: Table<StepExecutionsRow, StepExecutionsInsert>;
      inbox_messages: Table<InboxMessagesRow, InboxMessagesInsert>;
      enrichment_cache: Table<EnrichmentCacheRow, EnrichmentCacheInsert>;
      api_keys: Table<ApiKeysRow, ApiKeysInsert>;
    };
    Views: { [_ in never]: never };
    Functions: {
      increment_campaign_stat: {
        Args: { p_campaign_id: string; p_stat: string };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
