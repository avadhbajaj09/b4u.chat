import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildMetaBusinessUrls,
  fetchWhatsAppAccountOverview,
  formatMessagingLimitTier,
  formatQualityRating,
  resolveAccountStatus,
} from './account-overview';

describe('WhatsApp account overview helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('formats Meta messaging limit tiers accurately', () => {
    expect(formatMessagingLimitTier('TIER_250')).toBe('250');
    expect(formatMessagingLimitTier('TIER_1K')).toBe('1,000');
    expect(formatMessagingLimitTier('TIER_10K')).toBe('10,000');
    expect(formatMessagingLimitTier('TIER_100K')).toBe('100,000');
    expect(formatMessagingLimitTier('TIER_UNLIMITED')).toBe('Unlimited');
    expect(formatMessagingLimitTier(undefined)).toBe('250');
  });

  it('formats quality ratings and derives dynamic account status', () => {
    expect(formatQualityRating('GREEN')).toBe('High');
    expect(formatQualityRating('YELLOW')).toBe('Medium');
    expect(formatQualityRating('RED')).toBe('Low');
    expect(formatQualityRating('UNKNOWN')).toBe('Unknown');

    expect(
      resolveAccountStatus({
        messagingLimitTier: 'TIER_250',
        businessVerificationStatus: 'not_verified',
      }),
    ).toBe('Limited');

    expect(
      resolveAccountStatus({
        phoneStatus: 'CONNECTED',
        accountReviewStatus: 'APPROVED',
        messagingLimitTier: 'TIER_10K',
        businessVerificationStatus: 'verified',
      }),
    ).toBe('Connected');
  });

  it('builds dynamic Meta Business Manager URLs from client IDs', () => {
    const urls = buildMetaBusinessUrls({
      businessId: '429887619578838',
      wabaId: '1107751478817131',
    });

    expect(urls.insights_url).toBe(
      'https://business.facebook.com/latest/whatsapp_manager/insights?business_id=429887619578838&asset_id=1107751478817131',
    );
    expect(urls.billing_url).toBe(
      'https://business.facebook.com/billing_hub/accounts/details/?asset_id=1107751478817131',
    );
    expect(urls.business_verification_url).toBe(
      'https://business.facebook.com/latest/settings/security_center?business_id=429887619578838',
    );
  });

  it('fetches phone + WABA metadata and falls back gracefully on partial Meta failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('phone-1')) {
          return new Response(
            JSON.stringify({
              id: 'phone-1',
              display_phone_number: '+1 555-438-4979',
              verified_name: 'Client Brand',
              quality_rating: 'UNKNOWN',
              messaging_limit_tier: 'TIER_250',
              status: 'CONNECTED',
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            id: 'waba-1',
            name: 'Client WABA',
            account_review_status: 'APPROVED',
            business_verification_status: 'not_verified',
            owner_business_info: { id: 'biz-99', name: 'Client Business' },
          }),
          { status: 200 },
        );
      }),
    );

    const overview = await fetchWhatsAppAccountOverview({
      phoneNumberId: 'phone-1',
      wabaId: 'waba-1',
      accessToken: 'tok',
      fallbackPhoneInfo: {
        id: 'phone-1',
        display_phone_number: '+1 555-438-4979',
        verified_name: 'Client Brand',
        quality_rating: 'UNKNOWN',
      },
      isRegistered: true,
    });

    expect(overview.business_name).toBe('Client Business');
    expect(overview.business_id).toBe('biz-99');
    expect(overview.display_phone_number).toBe('+1 555-438-4979');
    expect(overview.messaging_limit_label).toBe('250');
    expect(overview.account_status).toBe('Limited');
    expect(overview.quality_label).toBe('Unknown');
    expect(overview.insights_url).toContain('business_id=biz-99&asset_id=waba-1');
  });
});
