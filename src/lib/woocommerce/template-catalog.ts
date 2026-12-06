import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export const catalogStatuses = ['APPROVED', 'PENDING', 'REJECTED', 'DRAFT', 'PAUSED', 'DISABLED', 'IN_APPEAL', 'PENDING_DELETION'] as const
export const catalogStatus = z.enum(catalogStatuses)
export const catalogPageSize = 36
export const catalogPage = z.number().int().min(1).max(1000)
export const catalogSearch = z.string().trim().regex(/^[a-zA-Z0-9_]{0,80}$/)
export const templateStatusLabel = (status: string) =>
  status.replaceAll('_', ' ').toLowerCase().replace(/^./, letter => letter.toUpperCase())

export type TemplateCatalogFilters = {
  status?: z.infer<typeof catalogStatus>
  search?: string
  page: number
  page_size?: number
}

export type TemplateCatalogRow = {
  id: string
  name: string
  category: string
  language: string
  status: string
  body_text?: string
}

export async function getTemplateCatalog(
  db: SupabaseClient,
  accountId: string,
  { page, status, search, page_size = catalogPageSize }: TemplateCatalogFilters,
  includeBody: boolean,
) {
  const first = (page - 1) * page_size
  const templates = db.from('message_templates')
  let query = (includeBody
    ? templates.select('id,name,category,language,status,body_text', { count: 'exact' })
    : templates.select('id,name,category,language,status', { count: 'exact' }))
    .eq('account_id', accountId)
  if (status) query = query.eq('status', status)
  if (search) query = query.ilike('name', '%' + search.replaceAll('_', '\\_') + '%')
  const { error, data, count } = await query.order('name').order('language').order('id')
    .range(first, first + page_size - 1)
  if (error) throw error
  const rows: TemplateCatalogRow[] = data
  return { templates: rows, count: count ?? 0, page_size }
}
