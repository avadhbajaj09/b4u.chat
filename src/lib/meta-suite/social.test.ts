import { describe, it, expect } from 'vitest';
import {
  buildMetaSuiteOAuthUrl,
  calculateAdMetricsSummary,
  composeDmReplyText,
  extractLeadFields,
  extractMetaWebhookEvents,
  matchSocialRule,
  type MetaCommentRuleLike,
} from './social';

describe('buildMetaSuiteOAuthUrl', () => {
  it('includes all social + ads scopes by default', () => {
    const url = new URL(
      buildMetaSuiteOAuthUrl({
        appId: 'app-1',
        redirectUri: 'https://b4u.chat/api/meta/oauth/callback',
        state: 'csrf-1',
      }),
    );
    expect(url.searchParams.get('client_id')).toBe('app-1');
    const scopes = (url.searchParams.get('scope') ?? '').split(',');
    expect(scopes).toContain('instagram_manage_messages');
    expect(scopes).toContain('instagram_manage_comments');
    expect(scopes).toContain('pages_messaging');
    expect(scopes).toContain('ads_management');
    expect(scopes).toContain('leads_retrieval');
  });

  it('uses the saved Business Login configuration without a scope list', () => {
    const url = new URL(buildMetaSuiteOAuthUrl({
      appId: 'app-1',
      redirectUri: 'https://b4u.chat/api/meta/oauth/callback',
      state: 'csrf-1',
      configurationId: '1865016551443750',
    }));
    expect(url.searchParams.get('config_id')).toBe('1865016551443750');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('override_default_response_type')).toBe('true');
    expect(url.searchParams.has('scope')).toBe(false);
  });

  it('omits ads scopes when includeAds=false', () => {
    const url = new URL(
      buildMetaSuiteOAuthUrl({
        appId: 'app-1',
        redirectUri: 'https://b4u.chat/api/meta/oauth/callback',
        state: 'csrf-2',
        includeAds: false,
      }),
    );
    const scopes = (url.searchParams.get('scope') ?? '').split(',');
    expect(scopes).not.toContain('ads_management');
    expect(scopes).toContain('instagram_basic');
  });
});

describe('matchSocialRule', () => {
  const rules: MetaCommentRuleLike[] = [
    {
      id: 'r-any',
      name: 'Catch-all',
      platform: 'instagram',
      trigger_type: 'comment',
      keywords: [],
      match_type: 'any',
      dm_reply_text: 'Thanks!',
      is_active: true,
    },
    {
      id: 'r-contains',
      name: 'Price Keyword',
      platform: 'instagram',
      trigger_type: 'comment',
      keywords: ['price', 'fees'],
      match_type: 'contains',
      public_reply_text: 'Check your DM!',
      dm_reply_text: 'Here are our fees',
      whatsapp_cta_url: 'https://wa.me/919999999999',
      is_active: true,
    },
    {
      id: 'r-exact',
      name: 'Exact Admission',
      platform: 'instagram',
      trigger_type: 'comment',
      keywords: ['admission'],
      match_type: 'exact',
      dm_reply_text: 'Admission form sent!',
      is_active: true,
    },
    {
      id: 'r-inactive',
      name: 'Disabled',
      platform: 'instagram',
      trigger_type: 'comment',
      keywords: ['fees'],
      match_type: 'exact',
      dm_reply_text: 'Nope',
      is_active: false,
    },
  ];

  it('prefers exact, then contains, then wildcard any', () => {
    expect(
      matchSocialRule(rules, {
        platform: 'instagram',
        triggerType: 'comment',
        text: 'ADMISSION',
      })?.id,
    ).toBe('r-exact');
    expect(
      matchSocialRule(rules, {
        platform: 'instagram',
        triggerType: 'comment',
        text: 'Please share fees details',
      })?.id,
    ).toBe('r-contains');
    expect(
      matchSocialRule(rules, {
        platform: 'instagram',
        triggerType: 'comment',
        text: 'Awesome reel!',
      })?.id,
    ).toBe('r-any');
  });

  it('composes DM reply text with optional WhatsApp CTA', () => {
    expect(composeDmReplyText(rules[1])).toBe(
      'Here are our fees\n\nWhatsApp: https://wa.me/919999999999',
    );
    expect(composeDmReplyText(rules[0])).toBe('Thanks!');
  });
});

describe('extractMetaWebhookEvents', () => {
  it('extracts Instagram DMs, story replies, and comments while skipping echoes', () => {
    const { socialEvents } = extractMetaWebhookEvents({
      object: 'instagram',
      entry: [
        {
          id: 'ig-1',
          messaging: [
            {
              sender: { id: 'user-1' },
              recipient: { id: 'ig-1' },
              timestamp: 1700000001,
              message: { mid: 'm-1', text: 'INFO' },
            },
            {
              sender: { id: 'user-2' },
              recipient: { id: 'ig-1' },
              timestamp: 1700000002,
              message: { mid: 'm-2', text: 'Price?', reply_to: { story: { url: 'x' } } },
            },
            {
              sender: { id: 'ig-1' },
              recipient: { id: 'user-1' },
              timestamp: 1700000003,
              message: { mid: 'm-echo', text: 'echo', is_echo: true },
            },
          ],
          changes: [
            {
              field: 'comments',
              value: {
                id: 'c-1',
                text: 'Send fees',
                from: { id: 'user-3', username: 'rahul' },
              },
            },
            {
              field: 'comments',
              value: {
                id: 'c-self',
                text: 'Sent DM!',
                from: { id: 'ig-1', username: 'ourbiz' },
              },
            },
          ],
        },
      ],
    });

    expect(socialEvents).toHaveLength(3);
    expect(socialEvents[0]).toMatchObject({ channel: 'instagram', eventType: 'dm', text: 'INFO' });
    expect(socialEvents[1]).toMatchObject({
      channel: 'instagram',
      eventType: 'story_reply',
      text: 'Price?',
    });
    expect(socialEvents[2]).toMatchObject({
      channel: 'instagram',
      eventType: 'comment',
      senderName: 'rahul',
    });
  });

  it('extracts Facebook Page comments and leadgen events', () => {
    const { socialEvents, leadEvents } = extractMetaWebhookEvents({
      object: 'page',
      entry: [
        {
          id: '12345',
          changes: [
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'fb-c1',
                message: 'Interested',
                from: { id: 'u-1', name: 'Amit' },
              },
            },
            {
              field: 'leadgen',
              value: {
                leadgen_id: '67891',
                form_id: '45612',
                page_id: '12345',
              },
            },
          ],
        },
      ],
    });

    expect(socialEvents).toHaveLength(1);
    expect(socialEvents[0]).toMatchObject({
      channel: 'facebook_page',
      eventType: 'comment',
      objectId: 'fb-c1',
    });
    expect(leadEvents).toEqual([
      { leadgenId: '67891', formId: '45612', pageId: '12345' },
    ]);
  });
});

describe('extractLeadFields & calculateAdMetricsSummary', () => {
  it('parses Meta lead form fields', () => {
    expect(
      extractLeadFields([
        { name: 'first_name', values: ['Asha'] },
        { name: 'last_name', values: ['Verma'] },
        { name: 'email', values: ['asha@example.com'] },
        { name: 'phone_number', values: ['+919876543210'] },
      ]),
    ).toEqual({
      fullName: 'Asha Verma',
      email: 'asha@example.com',
      phone: '+919876543210',
    });
  });

  it('aggregates spend, CTR, CPL, and active campaign count', () => {
    expect(
      calculateAdMetricsSummary([
        { id: '1', name: 'A', status: 'ACTIVE', spend: 500, impressions: 10000, clicks: 250, leads: 10 },
        { id: '2', name: 'B', status: 'PAUSED', spend: 300, impressions: 10000, clicks: 150, leads: 6 },
      ]),
    ).toEqual({
      totalSpend: 800,
      totalImpressions: 20000,
      totalClicks: 400,
      totalLeads: 16,
      avgCtrPercent: 2,
      avgCpl: 50,
      activeCount: 1,
    });
  });
});
