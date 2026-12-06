import { FileText, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  catalogStatuses, templateStatusLabel, type TemplateCatalogFilters,
  type TemplateCatalogRow,
} from '@/lib/woocommerce/template-catalog'

const statusStyles: Record<string, string> = {
  APPROVED: 'border-emerald-200/70 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  PENDING: 'border-amber-200/70 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200',
  REJECTED: 'border-red-200/70 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200',
}

export function TemplateLibrary({ catalog, filters, pair }: {
  catalog: { templates: TemplateCatalogRow[]; count: number; page_size: number } | null
  filters: TemplateCatalogFilters
  pair?: string
}) {
  const lastPage = Math.max(1, Math.ceil((catalog?.count ?? 0) / (catalog?.page_size ?? 1)))
  const filtered = Boolean(filters.search || filters.status)
  const url = (page: number, keepFilters = true) => {
    const query = new URLSearchParams()
    if (pair) query.set('pair', pair)
    if (keepFilters && filters.search) query.set('search', filters.search)
    if (keepFilters && filters.status) query.set('status', filters.status)
    if (page > 1) query.set('page', String(page))
    const params = query.toString()
    return '/connect/woocommerce' + (params ? '?' + params : '') + '#templates'
  }

  return (
    <section id="templates" aria-labelledby="templates-title" className="scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="templates-title" className="text-xl font-semibold tracking-tight">WhatsApp templates</h2>
          {catalog && <p className="mt-1 text-sm text-muted-foreground">{catalog.count} {filtered ? 'matching' : 'workspace'} templates</p>}
        </div>
        <a href="/templates" className={buttonVariants({ variant: 'outline' })}>Manage templates</a>
      </div>
      <form method="get" action="/connect/woocommerce#templates" className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        {pair && <input type="hidden" name="pair" value={pair} />}
        <label className="grid min-w-0 flex-1 basis-48 gap-1.5 text-sm font-medium">
          Template name
          <span className="relative flex items-center">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
            <input name="search" type="search" defaultValue={filters.search} maxLength={80} pattern="[a-zA-Z0-9_]*"
              placeholder="Search by name" className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 focus-visible:outline-2 focus-visible:outline-ring" />
          </span>
        </label>
        <div className="grid gap-1.5 text-sm font-medium">
          <label htmlFor="template-catalog-status">Status</label>
          <select id="template-catalog-status" name="status" defaultValue={filters.status ?? ''} className="h-10 rounded-lg border bg-background px-3 focus-visible:outline-2 focus-visible:outline-ring">
            <option value="">All statuses</option>
            {catalogStatuses.map(status => <option key={status} value={status}>{templateStatusLabel(status)}</option>)}
          </select>
        </div>
        <button type="submit" className={buttonVariants({ size: 'lg' })}>Filter</button>
        {filtered && <a href={url(1, false)} className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Clear filters</a>}
      </form>
      {!catalog ? (
        <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Templates are temporarily unavailable. Refresh to try again.</p>
      ) : !catalog.templates.length ? (
        <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{filtered ? 'No templates match these filters.' : 'This workspace has no templates yet.'}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {catalog.templates.map(template => (
            <article key={template.id} className="min-w-0 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{template.name}</h3>
                <Badge variant="outline" className={statusStyles[template.status]}>{templateStatusLabel(template.status)}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{template.category} · {template.language}</p>
              {template.body_text && (
                <details className="mt-3 rounded-lg bg-muted/65 px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-medium"><FileText aria-hidden="true" className="mr-1 inline size-3.5" /> Message preview</summary>
                  <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{template.body_text}</p>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
      {catalog && (lastPage > 1 || filters.page > 1) && (
        <nav aria-label="Template pages" className="mt-4 flex flex-wrap items-center justify-end gap-3 text-sm">
          {filters.page > 1 && <a href={url(filters.page - 1)} className={buttonVariants({ variant: 'outline' })}>Previous</a>}
          <span className="text-muted-foreground">Page {filters.page} of {lastPage}</span>
          {filters.page < lastPage && filters.page < 1000 && <a href={url(filters.page + 1)} className={buttonVariants({ variant: 'outline' })}>Next</a>}
        </nav>
      )}
    </section>
  )
}
