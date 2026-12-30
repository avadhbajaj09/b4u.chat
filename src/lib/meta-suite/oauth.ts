import { cookies } from 'next/headers';
import { decrypt } from '@/lib/whatsapp/encryption';
import { MetaRequestError } from './context';

export const OAUTH_STATE = 'b4u_meta_suite_state';
export const OAUTH_GRANT = 'b4u_meta_suite_grant';
export const grantCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 600,
};

export type MetaOAuthGrant = {
  userId: string;
  accountId: string;
  token: string;
  includeAds: boolean;
  expiresAt: number;
};

export function getMetaApp() {
  return {
    id: (process.env.META_SOCIAL_APP_ID || process.env.META_APP_ID || process.env.NEXT_PUBLIC_META_APP_ID || '').trim(),
    secret: (process.env.META_SOCIAL_APP_SECRET || process.env.META_APP_SECRET || '').split(',')[0].trim(),
  };
}

const productionSocialAppId = '1543169234022851';
const productionSocialConfigurationId = '1865016551443750';

export function getMetaLoginConfiguration(appId: string, includeAds: boolean) {
  const configured = includeAds
    ? process.env.META_SOCIAL_ADS_LOGIN_CONFIG_ID
    : process.env.META_SOCIAL_LOGIN_CONFIG_ID;
  if (configured?.trim()) return configured.trim();

  return appId === productionSocialAppId && !includeAds
    ? productionSocialConfigurationId
    : undefined;
}

export async function readMetaGrant(accountId: string, userId: string): Promise<MetaOAuthGrant | null> {
  const value = (await cookies()).get(OAUTH_GRANT)?.value;
  if (!value) return null;
  try {
    const grant = JSON.parse(decrypt(value)) as MetaOAuthGrant;
    if (
      grant.userId === userId && grant.accountId === accountId &&
      typeof grant.token === 'string' && grant.token && grant.expiresAt > Date.now()
    ) return grant;
  } catch {
    // A restarted, tampered, or expired login cannot authorize an asset.
  }
  throw new MetaRequestError('Meta sign-in expired. Start the connection again.', 409);
}
