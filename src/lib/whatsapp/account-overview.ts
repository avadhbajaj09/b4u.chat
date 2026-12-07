import type { MetaPhoneInfo } from './meta-api';

const META_API_BASE = 'https://graph.facebook.com/v21.0';

export interface WhatsAppAccountOverview {
  business_id: string | null;
  business_name: string | null;
  waba_id: string | null;
  waba_name: string | null;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  messaging_limit_tier: string | null;
  messaging_limit_label: string;
  account_status: 'Connected' | 'Limited' | 'Restricted' | 'Flagged' | 'Pending';
  account_review_status: string | null;
  business_verification_status: string | null;
  quality_rating: string;
  quality_label: 'High' | 'Medium' | 'Low' | 'Unknown';
  is_registered: boolean;
  insights_url: string;
  billing_url: string;
  business_verification_url: string;
  profile_url: string;
}

interface ExtendedPhoneResponse extends MetaPhoneInfo {
  messaging_limit_tier?: string;
  status?: string;
  code_verification_status?: string;
  name_status?: string;
}

interface WabaMetadataResponse {
  id?: string;
  name?: string;
  account_review_status?: string;
  business_verification_status?: string;
  owner_business_info?: {
    id?: string;
    name?: string;
  };
  on_behalf_of_business_info?: {
    id?: string;
    name?: string;
    status?: string;
  };
}

export function formatMessagingLimitTier(tier?: string | null): string {
  switch (tier?.toUpperCase()) {
    case 'TIER_50':
      return '50';
    case 'TIER_250':
    case 'TIER_NOT_SET':
      return '250';
    case 'TIER_1K':
      return '1,000';
    case 'TIER_10K':
      return '10,000';
    case 'TIER_100K':
      return '100,000';
    case 'TIER_UNLIMITED':
      return 'Unlimited';
    default:
      return tier ? tier.replace(/^TIER_/, '') : '250';
  }
}

export function formatQualityRating(
  rating?: string | null,
): 'High' | 'Medium' | 'Low' | 'Unknown' {
  switch (rating?.toUpperCase()) {
    case 'GREEN':
      return 'High';
    case 'YELLOW':
      return 'Medium';
    case 'RED':
      return 'Low';
    default:
      return 'Unknown';
  }
}

export function resolveAccountStatus(params: {
  phoneStatus?: string | null;
  accountReviewStatus?: string | null;
  codeVerificationStatus?: string | null;
  messagingLimitTier?: string | null;
  businessVerificationStatus?: string | null;
}): WhatsAppAccountOverview['account_status'] {
  const phoneStatus = params.phoneStatus?.toUpperCase() ?? '';
  const reviewStatus = params.accountReviewStatus?.toUpperCase() ?? '';
  const codeStatus = params.codeVerificationStatus?.toUpperCase() ?? '';
  const tier = params.messagingLimitTier?.toUpperCase() ?? '';
  const bizVerif = params.businessVerificationStatus?.toLowerCase() ?? '';

  if (
    phoneStatus === 'RESTRICTED' ||
    reviewStatus === 'REJECTED' ||
    reviewStatus === 'DISABLED'
  ) {
    return 'Restricted';
  }
  if (phoneStatus === 'FLAGGED') {
    return 'Flagged';
  }
  if (
    reviewStatus === 'LIMITED' ||
    ((tier === 'TIER_250' || tier === 'TIER_50' || tier === 'TIER_NOT_SET') &&
      bizVerif !== 'verified')
  ) {
    return 'Limited';
  }
  if (phoneStatus === 'PENDING' || codeStatus === 'NOT_VERIFIED') {
    return 'Pending';
  }
  return 'Connected';
}

export function buildMetaBusinessUrls(params: {
  businessId?: string | null;
  wabaId?: string | null;
}) {
  const biz = params.businessId?.trim() || null;
  const waba = params.wabaId?.trim() || null;

  const insights_url =
    biz && waba
      ? `https://business.facebook.com/latest/whatsapp_manager/insights?business_id=${encodeURIComponent(biz)}&asset_id=${encodeURIComponent(waba)}`
      : waba
        ? `https://business.facebook.com/latest/whatsapp_manager/overview/?asset_id=${encodeURIComponent(waba)}`
        : 'https://business.facebook.com/latest/whatsapp_manager';

  const billing_url = waba
    ? `https://business.facebook.com/billing_hub/accounts/details/?asset_id=${encodeURIComponent(waba)}`
    : 'https://business.facebook.com/billing_hub';

  const business_verification_url = biz
    ? `https://business.facebook.com/latest/settings/security_center?business_id=${encodeURIComponent(biz)}`
    : 'https://business.facebook.com/settings/security';

  const profile_url =
    biz && waba
      ? `https://business.facebook.com/latest/whatsapp_manager/phone_numbers?business_id=${encodeURIComponent(biz)}&asset_id=${encodeURIComponent(waba)}`
      : 'https://business.facebook.com/latest/whatsapp_manager/phone_numbers';

  return {
    insights_url,
    billing_url,
    business_verification_url,
    profile_url,
  };
}

export async function fetchWhatsAppAccountOverview(args: {
  phoneNumberId: string;
  wabaId?: string | null;
  accessToken: string;
  fallbackPhoneInfo: MetaPhoneInfo;
  fallbackBusinessName?: string | null;
  isRegistered: boolean;
}): Promise<WhatsAppAccountOverview> {
  const {
    phoneNumberId,
    wabaId,
    accessToken,
    fallbackPhoneInfo,
    fallbackBusinessName,
    isRegistered,
  } = args;

  const phonePromise = fetch(
    `${META_API_BASE}/${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,status,code_verification_status,name_status`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  ).then(async (res) => (res.ok ? ((await res.json()) as ExtendedPhoneResponse) : null));

  const wabaPromise = wabaId
    ? fetch(
        `${META_API_BASE}/${encodeURIComponent(wabaId)}?fields=id,name,account_review_status,business_verification_status,owner_business_info,on_behalf_of_business_info`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      ).then(async (res) => (res.ok ? ((await res.json()) as WabaMetadataResponse) : null))
    : Promise.resolve(null);

  const [phoneResult, wabaResult] = await Promise.allSettled([phonePromise, wabaPromise]);

  const phone = phoneResult.status === 'fulfilled' && phoneResult.value ? phoneResult.value : null;
  const waba = wabaResult.status === 'fulfilled' && wabaResult.value ? wabaResult.value : null;

  const businessId =
    waba?.owner_business_info?.id ?? waba?.on_behalf_of_business_info?.id ?? null;
  const businessName =
    waba?.owner_business_info?.name ??
    waba?.on_behalf_of_business_info?.name ??
    phone?.verified_name ??
    fallbackPhoneInfo.verified_name ??
    waba?.name ??
    fallbackBusinessName ??
    null;

  const qualityRating = (phone?.quality_rating ?? fallbackPhoneInfo.quality_rating ?? 'UNKNOWN').toUpperCase();
  const messagingLimitTier = phone?.messaging_limit_tier ?? null;
  const businessVerificationStatus = waba?.business_verification_status ?? null;
  const accountReviewStatus = waba?.account_review_status ?? null;

  const urls = buildMetaBusinessUrls({ businessId, wabaId });

  return {
    business_id: businessId,
    business_name: businessName,
    waba_id: wabaId ?? null,
    waba_name: waba?.name ?? null,
    phone_number_id: phoneNumberId,
    display_phone_number:
      phone?.display_phone_number ?? fallbackPhoneInfo.display_phone_number ?? null,
    verified_name: phone?.verified_name ?? fallbackPhoneInfo.verified_name ?? null,
    messaging_limit_tier: messagingLimitTier,
    messaging_limit_label: formatMessagingLimitTier(messagingLimitTier),
    account_status: resolveAccountStatus({
      phoneStatus: phone?.status,
      accountReviewStatus,
      codeVerificationStatus: phone?.code_verification_status,
      messagingLimitTier,
      businessVerificationStatus,
    }),
    account_review_status: accountReviewStatus,
    business_verification_status: businessVerificationStatus,
    quality_rating: qualityRating,
    quality_label: formatQualityRating(qualityRating),
    is_registered: isRegistered,
    ...urls,
  };
}
