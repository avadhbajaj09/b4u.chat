import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ForbiddenError } from '@/lib/auth/account'
import { wordpressDeliveryAccess, wordpressTemplateAccess } from '@/lib/woocommerce/cloud'
import { POST, PUT } from './route'

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  rpc: vi.fn(),
  requireRole: vi.fn(),
  send: vi.fn(),
  submitTemplate: vi.fn(),
  auditUser: vi.fn(),
}))

vi.mock('@/lib/auth/account', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/auth/account')>(),
  requireRole: mocks.requireRole,
}))
vi.mock('@/lib/flows/admin-client', () => ({ supabaseAdmin: () => ({ from: mocks.query, rpc: mocks.rpc }) }))
vi.mock('@/lib/whatsapp/meta-api', () => ({ sendTemplateMessage: mocks.send }))
vi.mock('@/lib/whatsapp/submit-account-template', () => ({ submitAccountTemplate: mocks.submitTemplate }))
vi.mock('@/lib/api/v1/contacts', () => ({ resolveAuditUserId: mocks.auditUser }))

const id = '6d2fa226-4e13-4ea0-ae13-241f5dbd2900'
const secret = 'a'.repeat(64)
const secretHash = createHash('sha256').update(secret).digest('hex')
const url = 'https://b4u.chat/api/woocommerce'
const event = {
  mode: 'event', id, key: '123', order: '123',
  type: 'order_placed', phone: '+12025550142', consent: true,
}

function submit(body: unknown, bearer: string | null) {
  return POST(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(bearer ? { authorization: 'Bearer ' + bearer } : {}) },
    body: JSON.stringify(body),
  }))
}

describe('WooCommerce event endpoint', () => {
  beforeEach(() => vi.resetAllMocks())

  it('creates a test-mode pairing with a hashed secret', async () => {
    const insert = vi.fn(() => ({ select: () => ({ single: async () => ({ data: { id } }) }) }))
    mocks.query.mockReturnValue({ insert })
    const response = await submit({ mode: 'connect', site: 'https://store.example/', secret_hash: secretHash }, null)

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id })
    expect(insert).toHaveBeenCalledWith({ site: 'https://store.example/', secret_hash: secretHash })
    expect(mocks.send).not.toHaveBeenCalled()
  })

  it('accepts a paired store event in test mode without looking up Meta credentials', async () => {
    const insert = vi.fn(async () => ({ error: null }))
    const lookup = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      maybeSingle: async () => ({ data: { id, account_id: 'workspace', site: 'https://store.example/', enabled: false } }),
    }
    mocks.query.mockImplementation((table: string) => table === 'woocommerce_connections' ? lookup : { insert })

    const response = await submit(event, secret)
    expect(await response.json()).toEqual({ status: 'preview' })
    expect(lookup.eq).toHaveBeenCalledWith('secret_hash', secretHash)
    expect(insert).toHaveBeenCalledWith({
      connection_id: id, event_key: 'preview:order_placed:123', event_type: 'order_placed', status: 'preview',
    })
    expect(mocks.query).not.toHaveBeenCalledWith('whatsapp_config')
    expect(mocks.send).not.toHaveBeenCalled()
  })

  it('rejects events from an unpaired caller', async () => {
    const response = await submit(event, null)
    expect(response.status).toBe(401)
    expect(mocks.query).not.toHaveBeenCalled()
    expect(mocks.send).not.toHaveBeenCalled()
  })
})

describe('WooCommerce workspace approval', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
  })
  afterEach(() => vi.unstubAllEnvs())

  function approve(origin?: string) {
    return PUT(new Request('http://127.0.0.1:3000/api/woocommerce', {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        ...(origin ? { origin } : {}),
      },
      body: JSON.stringify({ id, action: 'approve' }),
    }))
  }

  it.each(['https://b4u.chat', 'https://www.b4u.chat', 'https://staging.example'])(
    'approves a store when the public site is %s and Next.js receives an internal URL',
    async origin => {
      if (origin === 'https://staging.example') vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin + '/')
      mocks.requireRole.mockResolvedValue({ accountId: 'workspace' })
      const update = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: async () => ({ data: { id } }),
      }
      mocks.query.mockReturnValue(update)

      const response = await approve(origin)
      expect(response.status).toBe(200)
      expect(mocks.requireRole).toHaveBeenCalledWith('admin')
      expect(update.update).toHaveBeenCalledWith({ account_id: 'workspace' })
      expect(update.is).toHaveBeenCalledWith('account_id', null)
      expect(update.gt).toHaveBeenCalledWith('expires_at', expect.any(String))
    },
  )

  it.each(['https://store.example', undefined])('rejects an untrusted or missing origin %s', async origin => {
    const response = await approve(origin)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'invalid_origin' })
    expect(mocks.requireRole).not.toHaveBeenCalled()
    expect(mocks.query).not.toHaveBeenCalled()
  })

  it('keeps the administrator permission check for a trusted origin', async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError())
    const response = await approve('https://b4u.chat')
    expect(response.status).toBe(403)
    expect(mocks.query).not.toHaveBeenCalled()
  })
})

describe('WordPress template access', () => {
  const template = {
    mode: 'template_create', id, name: 'order_update', category: 'Utility',
    language: 'en_US', body_text: 'We received order {{1}}. Thanks!', samples: ['1042'],
  }

  function storeSettings(settings: Record<string, unknown>) {
    const lookup = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id, account_id: 'workspace', settings } }),
    }
    mocks.query.mockReturnValue(lookup)
    return lookup
  }

  beforeEach(() => vi.resetAllMocks())

  it('blocks template creation before a workspace grants the site access', async () => {
    storeSettings({})
    expect((await submit(template, secret)).status).toBe(403)
    expect(mocks.submitTemplate).not.toHaveBeenCalled()
  })

  it('lists all template statuses for this store with content hidden until approval', async () => {
    const lookup = storeSettings({})
    const templates = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      ilike: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [{ id, name: 'order_update', status: 'PAUSED' }], count: 40 }),
    }
    mocks.query.mockImplementation(table => table === 'message_templates' ? templates : lookup)

    const response = await submit({ mode: 'template_catalog', id, search: 'order_', status: 'PAUSED', page: 2, page_size: 36 }, secret)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ count: 40, can_create: false })
    expect(templates.select).toHaveBeenCalledWith('id,name,category,language,status', { count: 'exact' })
    expect(templates.eq).toHaveBeenCalledWith('account_id', 'workspace')
    expect(templates.eq).toHaveBeenCalledWith('status', 'PAUSED')
    expect(templates.ilike).toHaveBeenCalledWith('name', '%order\\_%')
    expect(templates.range).toHaveBeenCalledWith(36, 71)
  })

  it('keeps sending permission separate from template creation', async () => {
    const lookup = storeSettings({ [wordpressTemplateAccess]: { enabled: true } })
    const response = await submit({ mode: 'store_delivery', id, enabled: true }, secret)
    expect(response.status).toBe(403)
    expect(lookup.update).not.toHaveBeenCalled()
  })

  it('pauses only the authenticated store when separately authorized', async () => {
    const existing = { [wordpressDeliveryAccess]: { enabled: true } }
    const lookup = storeSettings(existing)
    const response = await submit({ mode: 'store_delivery', id, enabled: false }, secret)
    expect(response.status).toBe(200)
    expect(lookup.update).toHaveBeenCalledWith({ enabled: false })
    expect(lookup.eq).toHaveBeenCalledWith('id', id)
    expect(lookup.eq).toHaveBeenCalledWith('settings', JSON.stringify(existing))
  })

  it('submits a text template for the authenticated store workspace only', async () => {
    storeSettings({ [wordpressTemplateAccess]: { enabled: true } })
    mocks.auditUser.mockResolvedValue('workspace-auditor')
    mocks.submitTemplate.mockResolvedValue(Response.json({ template: { status: 'PENDING' } }))

    expect((await submit({ ...template, account_id: 'another-workspace' }, secret)).status).toBe(201)
    expect(mocks.auditUser).toHaveBeenCalledWith(expect.anything(), 'workspace')
    expect(mocks.submitTemplate).toHaveBeenCalledWith(expect.anything(), 'workspace', 'workspace-auditor', {
      name: 'order_update', category: 'Utility', language: 'en_US',
      body_text: template.body_text, sample_values: { body: ['1042'] },
    }, { createOnly: true })
    expect(mocks.send).not.toHaveBeenCalled()
  })

  it('rejects a request to elevate the store permission through rule configuration', async () => {
    storeSettings({})
    const response = await submit({ mode: 'configure', id, settings: { [wordpressTemplateAccess]: { enabled: true } } }, secret)
    expect(response.status).toBe(400)
    expect(mocks.query).not.toHaveBeenCalled()
  })

  it('preserves the workspace permission during a rule save and detects concurrent changes', async () => {
    const existing = { [wordpressTemplateAccess]: { enabled: true } }
    const lookup = storeSettings(existing)
    lookup.maybeSingle.mockResolvedValueOnce({ data: { id, account_id: 'workspace', settings: existing } })
      .mockResolvedValueOnce({ data: null })
    const settings = { order_placed: { enabled: true } }
    const response = await submit({ mode: 'configure', id, settings }, secret)

    expect(response.status).toBe(409)
    expect(lookup.update).toHaveBeenCalledWith({ settings: { ...settings, ...existing } })
    expect(lookup.eq).toHaveBeenCalledWith('settings', JSON.stringify(existing))
  })

  it('uses the workspace from the signed-in administrator for the access grant', async () => {
    mocks.requireRole.mockResolvedValue({ accountId: 'workspace' })
    mocks.rpc.mockResolvedValue({ data: true })
    const response = await PUT(new Request(url, {
      method: 'PUT', headers: { origin: 'https://b4u.chat' },
      body: JSON.stringify({ id, action: 'allow_templates', workspace: 'another-workspace' }),
    }))
    expect(response.status).toBe(200)
    expect(mocks.requireRole).toHaveBeenCalledWith('admin')
    expect(mocks.rpc).toHaveBeenCalledWith('b4u_set_wordpress_automation', {
      workspace: 'workspace', site_id: id, event_name: wordpressTemplateAccess, enabled_value: true,
    })
  })
})
