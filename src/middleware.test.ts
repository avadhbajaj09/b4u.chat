import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// --- Scenario knobs the mock reads -----------------------------------------
// `mockUser`         — what getUser() resolves to (a refreshed session ⇒ user,
//                      or null for the logged-out path).
// `refreshedCookies` — cookies Supabase writes via setAll() during getUser(),
//                      i.e. the freshly *rotated* auth token. The whole point
//                      of the test is that these must survive onto whatever
//                      response the middleware returns — including redirects.
let mockUser: { id: string } | null = null;
let refreshedCookies: Array<{
  name: string;
  value: string;
  options: Record<string, unknown>;
}> = [];

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    opts: {
      cookies: { setAll: (c: typeof refreshedCookies) => void };
    },
  ) => ({
    auth: {
      // Mirrors real auth-js: an expired access token is transparently
      // refreshed inside getUser(), which rotates the refresh token and
      // pushes the new cookies through setAll() before resolving.
      getUser: async () => {
        if (refreshedCookies.length) opts.cookies.setAll(refreshedCookies);
        return { data: { user: mockUser } };
      },
    },
  }),
}));

// Imported after the mock is registered.
const { middleware } = await import("./middleware");

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  mockUser = null;
  refreshedCookies = [];
});

afterEach(() => vi.clearAllMocks());

const ROTATED = {
  name: "sb-test-auth-token",
  value: "rotated-refresh-token",
  options: { path: "/", httpOnly: true },
};

describe("middleware — refreshed auth cookies survive redirects", () => {
  it("carries the rotated token when redirecting a signed-in user off /login", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/login"),
    );

    // Redirect to /dashboard…
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/dashboard");
    // …and the rotated cookie MUST ride along, otherwise the browser keeps
    // replaying the now-consumed refresh token and the session wedges until
    // the user manually clears cookies.
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });

  it("carries the rotated token when redirecting an unauth user to /login", async () => {
    mockUser = null;
    // Even on the logged-out path getUser() may emit cookie writes (e.g.
    // clearing a dead session); those must not be dropped on the redirect.
    refreshedCookies = [{ ...ROTATED, value: "cleared" }];

    const res = await middleware(
      new NextRequest("https://app.test/dashboard"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
    expect(res.cookies.get(ROTATED.name)?.value).toBe("cleared");
  });

  it("redirects a signed-in user with an invite token to /join/<token>", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/login?invite=abc123"),
    );

    expect(res.headers.get("location")).toContain("/join/abc123");
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });

  it.each([
    "/agents",
    "/flows/example/runs",
    "/integrations",
    "/leads",
    "/notifications",
    "/onboarding",
    "/templates",
  ])("redirects signed-out requests for %s to login", async (path) => {
    const res = await middleware(new NextRequest(`https://app.test${path}`));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://app.test/login");
  });

  it("passes through (no redirect) for a signed-in user on a protected page", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/dashboard"),
    );

    // No redirect — the normal NextResponse.next() already carries cookies.
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });
});

describe("before Supabase is configured", () => {
  it("serves the landing and account setup notice, and blocks app access", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    try {
      for (const path of ["/", "/forgot-password"]) {
        const response = await middleware(new NextRequest(`https://b4u.chat${path}`));
        expect(response.status).toBe(200);
      }
      for (const path of ["/dashboard", "/flows/example", "/join/example", "/auth/callback"]) {
        const response = await middleware(new NextRequest(`https://b4u.chat${path}`));
        expect(response.headers.get("location")).toBe("https://b4u.chat/login");
      }
      const api = await middleware(new NextRequest("https://b4u.chat/api/whatsapp/webhook"));
      expect(api.status).toBe(503);
      expect(api.headers.get("cache-control")).toBe("no-store");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("canonical www.b4u.chat -> b4u.chat redirect", () => {
  it("redirects GET browser traffic from www.b4u.chat to canonical https://b4u.chat", async () => {
    const res = await middleware(
      new NextRequest("https://www.b4u.chat/settings?tab=whatsapp"),
    );

    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://b4u.chat/settings?tab=whatsapp");
  });

  it("uses x-forwarded-host without leaking internal reverse-proxy port or http scheme", async () => {
    const req = new NextRequest("http://0.0.0.0:3000/dashboard", {
      headers: { "x-forwarded-host": "www.b4u.chat" },
    });
    const res = await middleware(req);

    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://b4u.chat/dashboard");
  });

  it("does NOT redirect webhook POST or GET requests on www.b4u.chat so payloads stay intact", async () => {
    const postWebhook = await middleware(
      new NextRequest("https://www.b4u.chat/api/whatsapp/webhook", {
        method: "POST",
        body: '{"object":"whatsapp_business_account"}',
      }),
    );
    expect(postWebhook.status).toBe(200);
    expect(postWebhook.headers.get("location")).toBeNull();

    const getWebhook = await middleware(
      new NextRequest("https://www.b4u.chat/api/whatsapp/webhook?hub.mode=subscribe&hub.challenge=123"),
    );
    expect(getWebhook.status).toBe(200);
    expect(getWebhook.headers.get("location")).toBeNull();
  });
});
