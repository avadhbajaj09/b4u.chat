'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { buttonVariants } from '@/components/ui/button'

function connectionError(status: number, code?: string) {
  if (code === 'invalid_origin') return 'Open the approval link again from WordPress on the B4U Cloud website.'
  if (status === 401) return 'Sign in to B4U Cloud and reopen the connection from WordPress.'
  if (status === 403) return 'A workspace administrator can update this connection.'
  if (status === 404) return 'This request has expired or was already used. Check Stores or reopen the connection from WordPress.'
  if (code === 'configuration_changed') return 'Someone changed these settings. Refresh the page and try again.'
  return 'B4U Cloud could not update this connection. Try again in a moment.'
}

export function ConnectionActions({ id, pending, enabled, canSend, offerTemplates, templateAccess, storeControlsAccess }: {
  id: string; pending?: boolean; enabled?: boolean; canSend?: boolean; offerTemplates?: boolean; templateAccess?: boolean; storeControlsAccess?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function change(action: string) {
    if (action === 'disconnect' && !window.confirm('Disconnect this store and revoke its credential?')) return
    if (action === 'templates' && !window.confirm('Submit the missing WooCommerce message templates to Meta for approval?')) return
    if (action === 'allow_wordpress_management' && !window.confirm('Allow this WordPress site’s administrators to preview and submit workspace templates and enable or pause this store’s live WhatsApp sending? Granting access will not enable live sending.')) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const response = await fetch('/api/woocommerce', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        setError(action === 'templates' && Array.isArray(result?.failures) && result.failures.length
          ? 'Submission failed for ' + result.failures.join(', ')
          : connectionError(response.status, result?.error))
        return
      }
      if (action === 'templates') {
        setNotice('Missing templates submitted. Check their approval status below.')
      }
      if (pending) router.replace('/connect/woocommerce')
      router.refresh()
    } catch {
      setError('Could not update this connection. Refresh and try again.')
    } finally {
      setBusy(false)
    }
  }
  const button = buttonVariants({ variant: 'outline' })
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {pending ? (
        <button className={buttonVariants()} disabled={busy} onClick={() => change('approve')}>Connect store</button>
      ) : (
        <>
          <button className={button} disabled={busy || (!enabled && !canSend)}
            onClick={() => change(enabled ? 'pause' : 'enable')}>
            {enabled ? 'Pause sending' : 'Enable WhatsApp sending'}
          </button>
          {offerTemplates && <button className={button} disabled={busy} onClick={() => change('templates')}>Submit starter templates</button>}
          {(!templateAccess || !storeControlsAccess) && (
            <button className={button} disabled={busy} onClick={() => change('allow_wordpress_management')}>Allow WordPress management</button>
          )}
          {(templateAccess || storeControlsAccess) && (
            <details className="relative text-sm">
              <summary className={button}>WordPress permissions</summary>
              <div className="mt-1 flex flex-wrap gap-2 rounded-lg border bg-card p-2">
                {templateAccess && <button className={button} disabled={busy} onClick={() => change('revoke_templates')}>Revoke template access</button>}
                {storeControlsAccess && <button className={button} disabled={busy} onClick={() => change('revoke_delivery')}>Revoke sending controls</button>}
              </div>
            </details>
          )}
          <button className={buttonVariants({ variant: 'destructive' })} disabled={busy} onClick={() => change('disconnect')}>Disconnect</button>
        </>
      )}
      {notice && <p role="status" className="basis-full text-sm">{notice}</p>}
      {error && <p role="alert" className="basis-full text-sm text-destructive">{error}</p>}
    </div>
  )
}
