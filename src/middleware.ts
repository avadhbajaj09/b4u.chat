import { createServerClient } from '@supabase/ssr'
import { connectionLoginDestination } from '@/lib/codex/login-next'
import {
  CANONICAL_PRODUCTION_ORIGIN,
  extractRequestHostname,
  isWwwCanonicalRedirectCandidate,
} from '@/lib/whatsapp/canonical-domain'
import { NextResponse, type NextRequest } from 'next/server'

const protectedPaths = [
  '/ads', '/agents', '/analytics', '/automations', '/bookings', '/broadcasts',
  '/commerce', '/contacts', '/dashboard', '/developer-console', '/flows',
  '/growth-tools', '/inbox', '/integrations', '/leads', '/notifications',
  '/onboarding', '/payments', '/pipelines', '/settings', '/social', '/templates',
]

function isProtectedPath(pathname: string) {
  return protectedPaths.some(path => pathname === path || pathname.startsWith(`${path}/`))
}

export async function middleware(request: NextRequest) {
  // Redirect normal browser navigation from www.b4u.chat to canonical https://b4u.chat.
  // Never redirect /api/* (especially /api/whatsapp/webhook POST/GET) or /.well-known/*
  // so existing webhooks continue executing directly with intact request bodies.
  const requestHostname = extractRequestHostname(request)
  if (
    isWwwCanonicalRedirectCandidate({
      hostname: requestHostname,
      pathname: request.nextUrl.pathname,
      method: request.method,
    })
  ) {
    const canonicalTarget = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      CANONICAL_PRODUCTION_ORIGIN,
    )
    return NextResponse.redirect(canonicalTarget, 308)
  }

  // The MCP and domain verification endpoints are independent of browser sessions.
  if (request.nextUrl.pathname.startsWith('/api/codex/') ||
      (request.nextUrl.pathname === '/api/woocommerce' && request.method !== 'PUT') ||
      request.nextUrl.pathname.startsWith('/.well-known/oauth-') ||
      request.nextUrl.pathname === '/.well-known/openai-apps-challenge') {
    return NextResponse.next()
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseAnonKey) {
    const { pathname } = request.nextUrl
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Workspace is not configured' }, {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      })
    }
    if (isProtectedPath(pathname) || /^\/(?:join|auth)(?:\/|$)/.test(pathname)) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // getUser() transparently refreshes an expired access token, which
  // ROTATES the refresh token and writes the new cookies onto
  // `supabaseResponse` via setAll() above. Any response we return in
  // place of `supabaseResponse` (every redirect / JSON branch below)
  // is a fresh object that does NOT carry those Set-Cookie headers, so
  // the rotated token never reaches the browser. The next request then
  // replays the old, now-consumed refresh token, the refresh fails, and
  // the session wedges — the user gets a broken reload after idling and
  // can only recover by manually clearing cookies (issue #288). Copy the
  // refreshed cookies onto whatever response we hand back to fix that.
  const withRefreshedCookies = <T extends NextResponse>(response: T): T => {
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    return response
  }

  // Auth pages - redirect to dashboard if already logged in.
  // Exception: when an invite token is in the query string we
  // send the already-signed-in user to /join/<token> instead so
  // they can accept the invitation in one click. Without this,
  // a forwarded invite link to someone who's already signed in
  // would silently drop them on /dashboard.
  if (user && (
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/signup' ||
    request.nextUrl.pathname === '/forgot-password'
  )) {
    const url = request.nextUrl.clone()
    const inviteToken = request.nextUrl.searchParams.get('invite')
    if (
      inviteToken &&
      (request.nextUrl.pathname === '/login' ||
        request.nextUrl.pathname === '/signup')
    ) {
      url.pathname = `/join/${encodeURIComponent(inviteToken)}`
      url.search = ''
    } else {
      const connectionNext = request.nextUrl.pathname === '/login'
        ? connectionLoginDestination(request.nextUrl.searchParams.get('next'))
        : null
      if (connectionNext) return withRefreshedCookies(NextResponse.redirect(new URL(connectionNext, url.origin)))
      url.pathname = '/dashboard'
      url.search = ''
    }
    return withRefreshedCookies(NextResponse.redirect(url))
  }

  // Protected pages - redirect to login if not authenticated
  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return withRefreshedCookies(NextResponse.redirect(url))
  }

  // API routes that need auth (not webhooks)
  if (!user && request.nextUrl.pathname.startsWith('/api/whatsapp/') &&
      !request.nextUrl.pathname.includes('/webhook')) {
    return withRefreshedCookies(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    )
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
