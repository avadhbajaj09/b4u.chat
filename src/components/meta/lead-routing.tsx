'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorText, fieldClass, metaFetch } from './api';

type LeadData = {
  migrationRequired?: boolean;
  canManage?: boolean;
  connections?: Array<{ id: string; page_name: string; page_id: string }>;
  options?: { sender?: string; templates: Array<{ id: string; name: string; language: string }>; tags: Array<{ id: string; name: string }> };
  mappings: Array<{ id: string; form_id: string; form_name: string; tag_name: string | null; whatsapp_template_name: string | null; is_active: boolean }>;
  leads: Array<{ id: string; leadgen_id: string; full_name: string | null; phone: string | null; email: string | null; status: string; whatsapp_status: string; whatsapp_error: string | null; error_message: string | null; created_at: string }>;
};
type FormChoice = { id: string; name: string; status: string };
const path = '/api/meta/ads/leads';

export function LeadRouting() {
  const [data, setData] = useState<LeadData>({ mappings: [], leads: [] });
  const [page, setPage] = useState('');
  const [template, setTemplate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forms, setForms] = useState<FormChoice[]>([]);
  const [nextForms, setNextForms] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const refresh = useCallback(async () => {
    try { setData(await metaFetch<LeadData>(path)); setError(''); }
    catch (error) { setError(errorText(error)); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const loadForms = useCallback(async (connection: string, after = '') => {
    if (!connection) return;
    try {
      const params = new URLSearchParams({ view: 'forms', connection_id: connection, after });
      const result = await metaFetch<{ forms: FormChoice[]; next?: string | null }>(`${path}?${params}`);
      setForms((items) => after ? [...items, ...result.forms] : result.forms);
      setNextForms(result.next ?? null);
      setFormError('');
    } catch (error) { setFormError(errorText(error)); }
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      await metaFetch(path, 'POST', { ...Object.fromEntries(new FormData(form)), connection_id: page });
      setTemplate('');
      form.reset();
      toast.success('Lead routing saved');
      await refresh();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  async function patch(payload: object) {
    setBusy(true);
    try {
      await metaFetch(path, 'PATCH', payload);
      await refresh();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {data.migrationRequired && <p className="text-sm">The Meta workspace database migration is required.</p>}
      {data.canManage && (
        <Card>
          <CardHeader><CardTitle>Instant Form routing</CardTitle></CardHeader>
          <CardContent>
            <form className="grid gap-3 md:grid-cols-2" onSubmit={save}>
              <label className="text-sm">Facebook Page
                <select className={fieldClass} value={page} required onChange={(event) => {
                  const value = event.target.value;
                  setPage(value);
                  setForms([]);
                  setNextForms(null);
                  setFormError('');
                  void loadForms(value);
                }}>
                  <option value="">Select a connected Page</option>
                  {data.connections?.map((item) => <option key={item.id} value={item.id}>{item.page_name || item.page_id}</option>)}
                </select>
              </label>
              <label className="text-sm">Instant Form
                <select className={fieldClass} key={page} name="form_id" required>
                  <option value="">Select an active form</option>
                  {forms.filter((item) => item.status === 'ACTIVE').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              {formError && <p role="alert" className="text-sm text-destructive md:col-span-2">{formError}</p>}
              {nextForms && <Button size="sm" variant="outline" type="button" onClick={() => loadForms(page, nextForms)}>More forms</Button>}
              <label className="text-sm">CRM tag (optional)
                <select className={fieldClass} name="tag_id"><option value="">No tag</option>
                  {data.options?.tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
                </select>
              </label>
              <label className="text-sm">WhatsApp follow-up (optional)
                <select className={fieldClass} name="template_id" value={template} onChange={(event) => setTemplate(event.target.value)}>
                  <option value="">Capture in CRM only</option>
                  {data.options?.sender && data.options.templates.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.language}</option>)}
                </select>
              </label>
              {template && <>
                <label className="text-sm">WhatsApp sender
                  <select name="whatsapp_sender_id" className={fieldClass} required>
                    <option value="">Confirm sender</option>
                    <option value={data.options?.sender}>Phone Number ID {data.options?.sender}</option>
                  </select>
                </label>
                <label className="text-sm">Form’s WhatsApp opt-in checkbox key<Input name="whatsapp_consent_key" required maxLength={120} /></label>
              </>}
              <Button type="submit" disabled={busy}>Save routing</Button>
            </form>
            <div className="mt-4 space-y-2">
              {data.mappings.map((mapping) => (
                <div key={mapping.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
                  <span>{mapping.form_name || mapping.form_id} · {mapping.whatsapp_template_name || 'CRM only'}{mapping.tag_name && ` · ${mapping.tag_name}`}</span>
                  <Button size="sm" variant="outline" disabled={busy}
                    onClick={() => patch({ id: mapping.id, is_active: !mapping.is_active })}>{mapping.is_active ? 'Disable' : 'Enable'}</Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Recent leads</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Button size="sm" variant="outline" onClick={refresh}>Refresh leads</Button>
          {!data.leads.length && <p className="text-sm text-muted-foreground">No leads received.</p>}
          <div className="space-y-2">
            {data.leads.map((lead) => (
              <div key={lead.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
                <div>
                  <p className="font-medium">{lead.full_name || lead.leadgen_id} {lead.email || lead.phone}</p>
                  <p className="text-muted-foreground">{new Date(lead.created_at).toLocaleString()} · {lead.status} · WhatsApp {lead.whatsapp_status?.replaceAll('_', ' ')}</p>
                  {(lead.error_message || lead.whatsapp_error) && <p role="status" className="text-destructive">{lead.error_message || lead.whatsapp_error}</p>}
                </div>
                {data.canManage && lead.status === 'failed' && <Button size="sm" variant="outline" disabled={busy}
                  onClick={() => patch({ id: lead.id, action: 'retry_lead' })}>Retry capture</Button>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
