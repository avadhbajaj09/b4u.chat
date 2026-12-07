import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequireRole = vi.fn();
const mockCreateSession = vi.fn();
const mockGetStripe = vi.fn();

vi.mock('@/lib/auth/account', () => ({
  requireRole: mockRequireRole,
  toErrorResponse: (err: unknown) =>
    Response.json({ error: err instanceof Error ? err.message : 'Error' }, { status: 401 }),
}));

vi.mock('@/lib/stripe/stripe', () => ({
  getStripe: mockGetStripe,
  createStripeCheckoutSession: mockCreateSession,
}));

const { POST } = await import('./route');

describe('POST /api/wallet/stripe-checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue({
      accountId: 'acc-1',
      userId: 'user-1',
      supabase: {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { email: 'owner@b4u.chat' } } }),
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects invalid amounts with 400', async () => {
    const req = new Request('https://b4u.chat/api/wallet/stripe-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 10 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 503 when Stripe secret key is not configured', async () => {
    mockGetStripe.mockReturnValue(null);
    const req = new Request('https://b4u.chat/api/wallet/stripe-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 999 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('creates a Stripe Checkout session and returns URL + publishable key', async () => {
    vi.stubEnv('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', 'pk_test_demo123');
    const fakeStripe = { checkout: { sessions: { create: vi.fn() } } };
    mockGetStripe.mockReturnValue(fakeStripe);
    mockCreateSession.mockResolvedValue({
      id: 'cs_test_123',
      url: 'https://checkout.stripe.com/c/pay/cs_test_123',
    });

    const req = new Request('https://b4u.chat/api/wallet/stripe-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'https://b4u.chat',
      },
      body: JSON.stringify({ amount: 999 }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      sessionId: 'cs_test_123',
      url: 'https://checkout.stripe.com/c/pay/cs_test_123',
      publishableKey: 'pk_test_demo123',
    });
    expect(mockCreateSession).toHaveBeenCalledWith(fakeStripe, {
      accountId: 'acc-1',
      userId: 'user-1',
      userEmail: 'owner@b4u.chat',
      amount: 999,
      originUrl: 'https://b4u.chat',
    });
  });
});
