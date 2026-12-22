import { NextResponse } from 'next/server'
import { checkCronRequest } from '@/lib/cron/request-auth'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { cleanupExpiredInboundMedia } from '@/lib/whatsapp/mirror-inbound-media'

export async function POST(request: Request) {
  const denied = checkCronRequest(request)
  if (denied) return denied

  try {
    const url = new URL(request.url)
    const daysParam = url.searchParams.get('days')
    const parsedDays = daysParam ? Number(daysParam) : undefined
    const retentionDays =
      parsedDays !== undefined && Number.isFinite(parsedDays) && parsedDays > 0
        ? parsedDays
        : undefined

    const result = await cleanupExpiredInboundMedia({
      storage: supabaseAdmin().storage,
      retentionDays,
    })

    return NextResponse.json(
      { ok: result.errors.length === 0, ...result },
      { status: result.errors.length === 0 ? 200 : 207 },
    )
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Inbound media cleanup failed',
      },
      { status: 500 },
    )
  }
}
