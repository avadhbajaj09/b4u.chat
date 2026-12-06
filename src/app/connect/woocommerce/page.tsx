import { CheckCircle2, MessageSquare, ShoppingBag } from 'lucide-react'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { getCurrentAccount, UnauthorizedError } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { currentSettings, templateAccessGranted, wordpressAccessGranted, wordpressDeliveryAccess, wordpressReport } from '@/lib/woocommerce/cloud'
import { automationTypes, presets } from '@/lib/woocommerce/events'
import { catalogPage, catalogSearch, catalogStatus, getTemplateCatalog, templateStatusLabel } from '@/lib/woocommerce/template-catalog'
import { extractTemplatePlaceholders } from '@/lib/whatsapp/template-validators'
import { ConnectionActions } from './connection-actions'
import { TemplateLibrary } from './template-library'

export const metadata = { title: 'WooCommerce', robots: { index: false, follow: false }, referrer: 'same-origin' as const }

export default async function WooCommerceConnections({ searchParams }: {
  searchParams: Promise<{ pair?: string; search?: string; status?: string; page?: string }>
}) {
  const params = await searchParams
  const pair = z.uuid().safeParse(params.pair).data
  const ctx = await getCurrentAccount().catch(error => {
    if (!(error instanceof UnauthorizedError)) throw error
    const next = '/connect/woocommerce' + (pair ? '?pair=' + pair : '')
    redirect('/login?next=' + encodeURIComponent(next))
  })
  if (!['owner', 'admin'].includes(ctx.role)) return <p className="p-8">A workspace administrator can connect WooCommerce.</p>

  const filters = {
    search: catalogSearch.safeParse(params.search).data,
    status: catalogStatus.safeParse(params.status).data,
    page: catalogPage.safeParse(Number(params.page)).data ?? 1,
  }
  const db = supabaseAdmin()
  const [pending, stores, whatsapp, starterTemplates, catalog, report] = await Promise.all([
    pair ? db.from('woocommerce_connections').select('id,site').eq('id', pair)
      .is('account_id', null).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle() : null,
    db.from('woocommerce_connections').select('id,site,enabled,settings').eq('account_id', ctx.accountId).is('revoked_at', null).order('created_at'),
    db.from('whatsapp_config').select('phone_number_id').eq('account_id', ctx.accountId).limit(1),
    db.from('message_templates').select('name,category,status').eq('account_id', ctx.accountId)
      .eq('language', 'en_US').in('name', Object.values(presets).map(preset => preset.name)),
    getTemplateCatalog(db, ctx.accountId, filters, true).catch(() => null),
    wordpressReport(db, ctx.accountId).catch(() => null),
  ])
  if (pending?.error || stores.error || whatsapp.error) {
    return <p className="p-8">WooCommerce setup is temporarily unavailable.</p>
  }
  const hasWhatsApp = Boolean(whatsapp.data.length)
  const starterRows = starterTemplates.data ?? []
  const starterApproved = Object.values(presets).filter(preset => starterRows.some(template =>
    template.name === preset.name && template.category === preset.category && template.status === 'APPROVED',
  )).length
  const configuredTemplateIds = [...new Set(stores.data.flatMap(store =>
    Object.values(currentSettings(store.settings)).flatMap(rule => rule?.enabled && rule.template_id ? [rule.template_id] : []),
  ))]
  const [configuredTemplates, events] = await Promise.all([
    configuredTemplateIds.length ? db.from('message_templates').select('id,category,body_text').eq('account_id', ctx.accountId)
      .eq('status', 'APPROVED').in('id', configuredTemplateIds) : null,
    stores.data.length ? db.from('woocommerce_events').select('event_key,connection_id,event_type,status,delivery_status,created_at')
      .in('connection_id', stores.data.map(store => store.id)).order('created_at', { ascending: false }).limit(20) : null,
  ])

  return (
    <main className="min-h-screen bg-card-2">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-8 sm:py-9">
        <header className="rounded-2xl bg-gradient-to-br from-violet-950 to-violet-800 px-5 py-6 text-white sm:px-8 sm:py-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex items-start gap-4">
              <ShoppingBag aria-hidden="true" className="size-11 shrink-0 rounded-xl bg-white/15 p-2.5" />
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">WooCommerce</h1>
                <p className="mt-1 break-words text-sm text-violet-100">{ctx.account.name}</p>
              </div>
            </div>
            <a href="#templates" className="rounded-lg border border-white/35 px-3 py-2 text-sm font-medium hover:bg-white/10">Browse templates</a>
          </div>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/20 bg-white/10 p-3"><dt className="text-xs text-violet-100">Connected stores</dt><dd className="mt-1 text-lg font-semibold">{stores.data.length}</dd></div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-3"><dt className="text-xs text-violet-100">WhatsApp</dt><dd className="mt-1 text-lg font-semibold">{hasWhatsApp ? 'Connected' : 'Setup required'}</dd></div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-3"><dt className="text-xs text-violet-100">Approved starter templates</dt><dd className="mt-1 text-lg font-semibold">{starterTemplates.error ? 'Unavailable' : `${starterApproved} / ${automationTypes.length}`}</dd></div>
          </dl>
        </header>

        {pending?.data && (
          <section className="rounded-xl border border-primary/30 bg-card p-5">
            <h2 className="break-words text-lg font-semibold">Connect {pending.data.site}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Approve the store to start in test mode.</p>
            <ConnectionActions id={pending.data.id} pending />
          </section>
        )}
        {pair && !pending?.data && <p className="text-sm text-muted-foreground">Start a new connection from WordPress if this request expired.</p>}

        <section className="space-y-4" aria-labelledby="stores-title">
          <h2 id="stores-title" className="text-xl font-semibold tracking-tight">Stores</h2>
          {!stores.data.length && !pending?.data && <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Open B4U Connect in WordPress to connect a store.</p>}
          {!hasWhatsApp && <a href="/settings" className={buttonVariants({ variant: 'outline' })}>Connect a WhatsApp number</a>}
          {stores.data.map(store => {
            const rules = currentSettings(store.settings)
            const hasCustomTemplate = automationTypes.some(event => {
              const rule = rules[event]
              const preset = presets[event]
              const template = configuredTemplates?.data?.find(row => row.id === rule?.template_id && row.category === preset.category)
              if (!rule?.enabled || !template) return false
              const slots = extractTemplatePlaceholders(template.body_text)
              const variables = rule.variables ?? preset.values
              return slots.length === variables.length && variables.every((_, index) => slots.includes(String(index + 1)))
            })
            return (
              <article key={store.id} id={'store-' + store.id} className="scroll-mt-6 rounded-xl border bg-card p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">{store.site.replace(/^https:\/\//, '').replace(/\/$/, '')}</h3>
                  <Badge variant={store.enabled ? 'secondary' : 'outline'}>{store.enabled && <CheckCircle2 aria-hidden="true" />}{store.enabled ? 'Live sending' : 'Test mode'}</Badge>
                </div>
                <ConnectionActions id={store.id} enabled={store.enabled} canSend={hasWhatsApp && (starterApproved > 0 || hasCustomTemplate)}
                  templateAccess={templateAccessGranted(store.settings)} storeControlsAccess={wordpressAccessGranted(store.settings, wordpressDeliveryAccess)}
                  offerTemplates={hasWhatsApp && !starterTemplates.error && new Set(starterRows.map(row => row.name)).size < automationTypes.length} />
              </article>
            )
          })}
        </section>

        <TemplateLibrary catalog={catalog} filters={filters} pair={pair} />

        {report && (
          <section aria-labelledby="report-title">
            <h2 id="report-title" className="mb-4 text-xl font-semibold tracking-tight">Last 30 days</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-card p-5">
                <h3 className="font-semibold">Recovered checkout revenue</h3>
                {report.paid_recovery_last_30_days.length ? report.paid_recovery_last_30_days.map(row => (
                  <p className="mt-2 text-sm" key={row.currency}>{row.currency} {row.gross_total} · {row.orders} paid orders</p>
                )) : <p className="mt-2 text-sm text-muted-foreground">No paid recovered orders yet.</p>}
              </div>
              <div className="rounded-xl border bg-card p-5">
                <h3 className="font-semibold">Message activity</h3>
                {report.events_last_30_days.length ? report.events_last_30_days.map(row => (
                  <p key={row.event_type + ':' + row.status} className="mt-2 text-sm">
                    {templateStatusLabel(row.event_type)} · {templateStatusLabel(row.status)} · {row.count}
                  </p>
                )) : <p className="mt-2 text-sm text-muted-foreground">No messages recorded.</p>}
              </div>
            </div>
          </section>
        )}
        {events && (
          <section aria-labelledby="events-title" className="rounded-xl border bg-card p-5">
            <h2 id="events-title" className="flex items-center gap-2 text-lg font-semibold"><MessageSquare aria-hidden="true" className="size-4" /> Recent events</h2>
            {events.error ? <p className="mt-3 text-sm text-muted-foreground">Events are temporarily unavailable.</p> : !events.data.length ? (
              <p className="mt-3 text-sm text-muted-foreground">No events yet.</p>
            ) : (
              <ul className="mt-3 divide-y text-sm">
                {events.data.map(event => (
                  <li key={event.connection_id + ':' + event.event_key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{templateStatusLabel(event.event_type)}</span>
                    <div className="flex flex-wrap items-center gap-3">
                      <time dateTime={event.created_at} className="text-xs text-muted-foreground">{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(event.created_at))} UTC</time>
                      <Badge variant="outline">{event.status === 'sent' && !event.delivery_status ? 'Accepted by WhatsApp' : templateStatusLabel(event.delivery_status ?? event.status)}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
