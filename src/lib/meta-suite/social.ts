import { META_SUITE_GRAPH_VERSION } from './version';

/**
 * Pure helpers for B4U.chat's Meta Omnichannel Social (FB/IG) & Ads suite.
 * No DB/network I/O — fully unit-testable.
 */

export type MetaSocialPlatform = 'instagram' | 'messenger' | 'facebook_page';
export type MetaSocialTriggerType = 'comment' | 'dm' | 'story_reply';
export type MetaRuleMatchType = 'contains' | 'exact' | 'any';

/** Scopes covering all 6 Meta Dashboard use cases (Messenger, IG, Page, Ads, Insights, Leads). */
export const META_SUITE_SOCIAL_SCOPES = [
  'public_profile',
  'pages_show_list',
  'pages_read_engagement',
  'pages_read_user_content',
  'read_insights',
  'pages_manage_metadata',
  'pages_manage_engagement',
  'pages_messaging',
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_messages',
  'instagram_manage_comments',
] as const;

export const META_SUITE_ADS_SCOPES = [
  'ads_read',
  'ads_management',
  'leads_retrieval',
  'pages_manage_ads',
] as const;

export const META_SUITE_ALL_SCOPES = [
  ...META_SUITE_SOCIAL_SCOPES,
  ...META_SUITE_ADS_SCOPES,
] as const;

export function buildMetaSuiteOAuthUrl(args: {
  appId: string;
  redirectUri: string;
  state: string;
  includeAds?: boolean;
  configurationId?: string;
  graphVersion?: string;
}): string {
  const version = args.graphVersion || META_SUITE_GRAPH_VERSION;
  const scopes = args.includeAds === false
    ? META_SUITE_SOCIAL_SCOPES
    : META_SUITE_ALL_SCOPES;

  const params = new URLSearchParams({
    client_id: args.appId,
    redirect_uri: args.redirectUri,
    state: args.state,
    response_type: 'code',
    ...(args.configurationId
      ? { config_id: args.configurationId, override_default_response_type: 'true' }
      : { scope: scopes.join(',') }),
  });

  return `https://www.facebook.com/${version}/dialog/oauth?${params.toString()}`;
}

export interface MetaCommentRuleLike {
  id: string;
  name: string;
  platform: MetaSocialPlatform;
  trigger_type: MetaSocialTriggerType;
  keywords: string[];
  match_type: MetaRuleMatchType;
  public_reply_text?: string | null;
  dm_reply_text: string;
  whatsapp_cta_url?: string | null;
  is_active: boolean;
}

/**
 * Matches an incoming comment, DM, or story reply against active tenant rules.
 * Prefers `exact` and `contains` matches before wildcard `any` rules.
 */
export function matchSocialRule<T extends MetaCommentRuleLike>(
  rules: T[],
  event: {
    platform: MetaSocialPlatform;
    triggerType: MetaSocialTriggerType;
    text?: string | null;
  },
): T | null {
  const text = String(event.text ?? '').trim().toLowerCase();
  const candidates = rules.filter(
    (r) =>
      r.is_active &&
      r.platform === event.platform &&
      r.trigger_type === event.triggerType,
  );

  for (const rule of candidates) {
    if (rule.match_type === 'exact' && text) {
      if (
        rule.keywords.some((kw) => kw.trim().toLowerCase() === text)
      ) {
        return rule;
      }
    }
  }

  for (const rule of candidates) {
    if (rule.match_type === 'contains' && text) {
      if (
        rule.keywords.some((kw) => {
          const needle = kw.trim().toLowerCase();
          return needle.length > 0 && text.includes(needle);
        })
      ) {
        return rule;
      }
    }
  }

  for (const rule of candidates) {
    if (rule.match_type === 'any') {
      return rule;
    }
  }

  return null;
}

export function composeDmReplyText(rule: Pick<MetaCommentRuleLike, 'dm_reply_text' | 'whatsapp_cta_url'>): string {
  const base = rule.dm_reply_text.trim();
  const cta = rule.whatsapp_cta_url?.trim();
  if (!cta) return base;
  return `${base}\n\nWhatsApp: ${cta}`;
}

export interface ParsedLeadFields {
  fullName: string | null;
  email: string | null;
  phone: string | null;
}

export function extractLeadFields(
  fieldData?: Array<{ name?: string; values?: string[] }> | null,
): ParsedLeadFields {
  let fullName: string | null = null;
  let firstName: string | null = null;
  let lastName: string | null = null;
  let email: string | null = null;
  let phone: string | null = null;

  for (const field of fieldData ?? []) {
    const key = String(field.name ?? '').toLowerCase();
    const val = Array.isArray(field.values) && field.values[0]
      ? String(field.values[0]).trim()
      : '';
    if (!val) continue;
    if (key === 'full_name' || key === 'name') fullName = val;
    else if (key === 'first_name') firstName = val;
    else if (key === 'last_name') lastName = val;
    else if (key.includes('email')) email = val;
    else if (['phone_number', 'phone', 'mobile_number', 'mobile', 'whatsapp_number', 'whatsapp_phone_number'].includes(key)) {
      phone = val;
    }
  }

  if (!fullName && (firstName || lastName)) {
    fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || null;
  }

  return { fullName, email, phone };
}

export interface NormalizedMetaSocialEvent {
  eventKey: string;
  channel: MetaSocialPlatform;
  eventType: MetaSocialTriggerType;
  targetAccountId: string; // page_id or ig_account_id
  senderId: string | null;
  senderName: string | null;
  objectId: string | null; // comment_id or mid
  text: string;
}

export interface NormalizedLeadgenEvent {
  leadgenId: string;
  formId: string | null;
  pageId: string;
}

/**
 * Parses Facebook Page / Instagram webhook payloads into normalized
 * automation events (`dm`, `story_reply`, `comment`) and `leadgen` events.
 * Skips echo/self-sent events to prevent infinite reply loops.
 */
export function extractMetaWebhookEvents(payload: unknown): {
  socialEvents: NormalizedMetaSocialEvent[];
  leadEvents: NormalizedLeadgenEvent[];
} {
  const socialEvents: NormalizedMetaSocialEvent[] = [];
  const leadEvents: NormalizedLeadgenEvent[] = [];

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { socialEvents, leadEvents };
  }

  const root = payload as {
    object?: string;
    entry?: Array<{
      id?: string;
      messaging?: Array<{
        sender?: { id?: string };
        recipient?: { id?: string };
        timestamp?: number;
        message?: {
          mid?: string;
          text?: string;
          is_echo?: boolean;
          is_self?: boolean;
          attachments?: unknown[];
          reply_to?: { story?: unknown };
        };
      }>;
      changes?: Array<{
        field?: string;
        value?: Record<string, unknown>;
      }>;
    }>;
  };

  const isInstagramObject = root.object === 'instagram';
  if (!isInstagramObject && root.object !== 'page') return { socialEvents, leadEvents };

  for (const entry of Array.isArray(root.entry) ? root.entry : []) {
    if (!entry || typeof entry !== 'object') continue;
    const entryId = String(entry.id ?? '').trim();
    if (!entryId) continue;

    // 1. Direct Messages & Story Replies (Messenger + Instagram)
    for (const msgEvent of Array.isArray(entry.messaging) ? entry.messaging : []) {
      const msg = msgEvent?.message;
      if (!msg || msg.is_echo || msg.is_self) continue;
      const senderId = msgEvent.sender?.id ? String(msgEvent.sender.id) : null;
      if (!senderId || senderId === entryId) continue;
      const text = typeof msg.text === 'string' ? msg.text.trim() : '';
      if ((!text && !msg.attachments?.length) || !msg.mid) continue;

      const mid = String(msg.mid);
      const isStoryReply = Boolean(msg.reply_to?.story);
      socialEvents.push({
        eventKey: `${isInstagramObject ? 'ig' : 'msgr'}:msg:${mid}`,
        channel: isInstagramObject ? 'instagram' : 'messenger',
        eventType: isStoryReply ? 'story_reply' : 'dm',
        targetAccountId: entryId,
        senderId,
        senderName: null,
        objectId: mid,
        text,
      });
    }

    // 2. Comments & Lead Ads
    for (const change of Array.isArray(entry.changes) ? entry.changes : []) {
      const field = String(change?.field ?? '').toLowerCase();
      const value = change?.value ?? {};

      // Instagram comment (`field === 'comments'`)
      if (isInstagramObject && field === 'comments') {
        const commentId = value.id ? String(value.id) : '';
        const text = typeof value.text === 'string' ? value.text.trim() : '';
        const from = (value.from ?? {}) as { id?: string; username?: string };
        const senderId = from.id ? String(from.id) : null;
        if (senderId && senderId === entryId) continue; // Skip our own replies
        if (!commentId || !text) continue;

        socialEvents.push({
          eventKey: `ig:comment:${commentId}`,
          channel: 'instagram',
          eventType: 'comment',
          targetAccountId: entryId,
          senderId,
          senderName: from.username ? String(from.username) : null,
          objectId: commentId,
          text,
        });
        continue;
      }

      // Facebook Page comment (`field === 'feed'`, `item === 'comment'`, `verb === 'add'`)
      if (!isInstagramObject && field === 'feed') {
        if (value.item !== 'comment' || value.verb !== 'add') continue;
        const commentId = value.comment_id ? String(value.comment_id) : '';
        const text = typeof value.message === 'string' ? value.message.trim() : '';
        const from = (value.from ?? {}) as { id?: string; name?: string };
        const senderId = from.id ? String(from.id) : null;
        if (senderId && senderId === entryId) continue;
        if (!commentId || !text) continue;

        socialEvents.push({
          eventKey: `fb:comment:${commentId}`,
          channel: 'facebook_page',
          eventType: 'comment',
          targetAccountId: entryId,
          senderId,
          senderName: from.name ? String(from.name) : null,
          objectId: commentId,
          text,
        });
        continue;
      }

      // Instant Lead Ads (`field === 'leadgen'`)
      if (!isInstagramObject && field === 'leadgen') {
        const leadgenId = value.leadgen_id ? String(value.leadgen_id) : '';
        const formId = value.form_id ? String(value.form_id) : null;
        const pageId = value.page_id ? String(value.page_id) : entryId;
        if (!/^\d{1,32}$/.test(leadgenId) || pageId !== entryId) continue;

        leadEvents.push({
          leadgenId,
          formId,
          pageId,
        });
      }
    }
  }

  return { socialEvents, leadEvents };
}

export interface CampaignInsightRow {
  id: string;
  name: string;
  status: string;
  objective?: string | null;
  dailyBudgetMinor?: number | null; // minor currency units (e.g. paise/cents)
  lifetimeBudgetMinor?: number | null;
  roas?: number | null;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
}

export function calculateAdMetricsSummary(campaigns: CampaignInsightRow[]): {
  totalSpend: number;
  totalImpressions: number;
  totalClicks: number;
  totalLeads: number;
  avgCtrPercent: number;
  avgCpl: number | null;
  activeCount: number;
} {
  let totalSpend = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalLeads = 0;
  let activeCount = 0;

  for (const c of campaigns) {
    totalSpend += Number.isFinite(c.spend) ? c.spend : 0;
    totalImpressions += Number.isFinite(c.impressions) ? c.impressions : 0;
    totalClicks += Number.isFinite(c.clicks) ? c.clicks : 0;
    totalLeads += Number.isFinite(c.leads) ? c.leads : 0;
    if (String(c.status).toUpperCase() === 'ACTIVE') activeCount += 1;
  }

  return {
    totalSpend: Math.round(totalSpend * 100) / 100,
    totalImpressions,
    totalClicks,
    totalLeads,
    avgCtrPercent:
      totalImpressions > 0
        ? Math.round((totalClicks / totalImpressions) * 10_000) / 100
        : 0,
    avgCpl: totalLeads > 0 ? Math.round((totalSpend / totalLeads) * 100) / 100 : null,
    activeCount,
  };
}
