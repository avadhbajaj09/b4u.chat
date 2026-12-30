'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { errorText, fieldClass, metaFetch } from './api';
import { SocialInbox, FacebookPageTools, InstagramPublishing } from './social-tools';

interface Connection {
  id: string;
  page_name: string | null;
  page_id: string;
  ig_account_id: string | null;
  ig_username: string | null;
  ad_account_name: string | null;
  webhook_subscribed_at: string | null;
  status: string;
  last_error: string | null;
}
type Overview = {
  migrationRequired?: boolean;
  canManage?: boolean;
  canReply?: boolean;
  connections: Connection[];
  rules: Array<{ id: string; connection_id: string | null; name: string; platform: string; trigger_type: string; hit_count: number; is_active: boolean }>;
  events: Array<{ id: string; channel: string; event_type: string; sender_name: string | null; content_text: string | null; action_taken: string | null; status: string; error_message: string | null; created_at: string }>;
};
type Grant = {
  pending: boolean;
  pages?: Array<{ id: string; name: string; instagram?: { username: string } }>;
  accounts?: Array<{ id: string; name: string }>;
};

const empty: Overview = { connections: [], rules: [], events: [] };
const views = [
  ['inbox', 'Inbox'], ['automation', 'Automation'], ['page', 'Facebook Page'],
  ['publishing', 'Instagram publishing'],
] as const;

export function SocialAutomationDashboard() {
  const [overview, setOverview] = useState<Overview>(empty);
  const [grant, setGrant] = useState<Grant | null>(null);
  const [pageChoice, setPageChoice] = useState('');
  const [adChoice, setAdChoice] = useState('');
  const [selected, setSelected] = useState('');
  const [view, setView] = useState<(typeof views)[number][0]>('inbox');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const connection = overview.connections.find((item) => item.id === selected && item.status === 'connected')
    ?? overview.connections.find((item) => item.status === 'connected');

  const refresh = useCallback(async () => {
    try {
      setOverview(await metaFetch<Overview>('/api/meta/social/overview'));
    } catch (error) {
      setError(errorText(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const params = new URLSearchParams(window.location.search);
    if (params.has('error')) toast.error(params.get('error'));
    if (params.get('select') === 'meta') {
      void metaFetch<Grant>('/api/meta/social/connections').then(setGrant).catch((error) => setError(errorText(error)));
    }
  }, [refresh]);

  async function saveConnection(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await metaFetch<{ connectionId: string }>('/api/meta/social/connections', 'POST', {
        page_id: pageChoice, ad_account_id: adChoice || null,
      });
      setGrant(null);
      setSelected(result.connectionId);
      window.history.replaceState(null, '', '/social');
      toast.success('Meta assets connected');
      await refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function subscribe() {
    if (!connection) return;
    setBusy(true);
    try {
      await metaFetch('/api/meta/social/connections', 'PATCH', { connection_id: connection.id });
      toast.success('Meta confirmed the Page subscription');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Facebook &amp; Instagram</h1>
        {overview.canManage && (
          <div className="flex flex-wrap gap-2">
            <a className="rounded-md border px-3 py-2 text-sm" href="/api/meta/oauth/start?ads=false">Connect social</a>
            <a className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" href="/api/meta/oauth/start?ads=true">Connect social and ads</a>
          </div>
        )}
      </header>
      {loading && <p className="text-sm text-muted-foreground">Loading Meta connections…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {overview.migrationRequired && <p role="status" className="text-sm">The Meta workspace database migration is required.</p>}
      {grant?.pending && (
        <Card>
          <CardHeader><CardTitle>Select assets for this workspace</CardTitle></CardHeader>
          <CardContent>
            {grant.pages?.length ? (
              <form onSubmit={saveConnection} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                <label className="space-y-1 text-sm">Facebook Page
                  <select className={fieldClass} required value={pageChoice} onChange={(event) => setPageChoice(event.target.value)}>
                    <option value="">Choose a Page</option>
                    {grant.pages.map((page) => <option key={page.id} value={page.id}>{page.name}{page.instagram ? ` · @${page.instagram.username}` : ''}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-sm">Ad account
                  <select className={fieldClass} value={adChoice} onChange={(event) => setAdChoice(event.target.value)}>
                    <option value="">Skip ad account</option>
                    {grant.accounts?.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                  </select>
                </label>
                <Button type="submit" disabled={busy}>Save connection</Button>
              </form>
            ) : <p className="text-sm">Meta returned no Facebook Pages. Select an available Page during Facebook sign-in.</p>}
          </CardContent>
        </Card>
      )}
      {!connection && !loading && !overview.migrationRequired &&
        <p className="text-sm text-muted-foreground">Connect a Facebook Page to use the inbox, automation, and Page tools.</p>}
      {connection && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 space-y-1 text-sm">Connected Page
              <select className={fieldClass} value={connection.id} onChange={(event) => setSelected(event.target.value)}>
                {overview.connections.filter((item) => item.status === 'connected').map((item) => (
                  <option key={item.id} value={item.id}>{item.page_name || item.page_id}</option>
                ))}
              </select>
            </label>
            {connection.ig_username && <Badge variant="secondary">@{connection.ig_username}</Badge>}
            {connection.ad_account_name && <Badge variant="secondary">{connection.ad_account_name}</Badge>}
            <Badge variant="outline">{connection.webhook_subscribed_at ? 'Page webhook subscribed' : 'Page webhook pending'}</Badge>
            {overview.canManage && <Button size="sm" variant="outline" onClick={subscribe} disabled={busy}>Subscribe Page webhooks</Button>}
          </div>
          {connection.last_error && <p role="status" className="text-sm text-destructive">{connection.last_error}</p>}
          <nav className="flex flex-wrap gap-2" aria-label="Meta Social">
            {views.map(([id, title]) => (
              <Button key={id} size="sm" variant={view === id ? 'default' : 'outline'} aria-pressed={view === id} onClick={() => setView(id)}>{title}</Button>
            ))}
          </nav>
          {view === 'inbox' && <SocialInbox key={connection.id} id={connection.id} hasInstagram={Boolean(connection.ig_account_id)} canReply={Boolean(overview.canReply)} />}
          {view === 'page' && <FacebookPageTools key={connection.id} id={connection.id} canReply={Boolean(overview.canReply)} />}
          {view === 'publishing' && (connection.ig_account_id
            ? <InstagramPublishing key={connection.id} id={connection.id} canPublish={Boolean(overview.canReply)} />
            : <p className="text-sm">Link an Instagram professional account to this Page, then reconnect it here.</p>)}
          {view === 'automation' && (
            <AutomationPanel key={connection.id} connection={connection} overview={overview} refresh={refresh} />
          )}
        </>
      )}
    </div>
  );
}

function AutomationPanel({ connection, overview, refresh }: { connection: Connection; overview: Overview; refresh: () => Promise<void> }) {
  const [platform, setPlatform] = useState(connection.ig_account_id ? 'instagram' : 'messenger');
  const [trigger, setTrigger] = useState(connection.ig_account_id ? 'comment' : 'dm');
  const [match, setMatch] = useState('contains');
  const [busy, setBusy] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      await metaFetch('/api/meta/social/rules', 'POST', {
        ...fields, connection_id: connection.id, platform, trigger_type: trigger, match_type: match,
      });
      form.reset();
      toast.success('Rule saved. Enable it when you’re ready to reply automatically.');
      await refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function changeRule(id: string, active?: boolean) {
    setBusy(true);
    try {
      if (active === undefined) {
        if (!window.confirm('Delete this automation rule?')) return;
        await metaFetch(`/api/meta/social/rules?id=${encodeURIComponent(id)}`, 'DELETE');
      } else {
        await metaFetch('/api/meta/social/rules', 'PATCH', { id, is_active: active });
      }
      await refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {overview.canManage && (
        <Card>
          <CardHeader><CardTitle>New auto-reply</CardTitle></CardHeader>
          <CardContent>
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={create}>
              <label className="space-y-1 text-sm">Rule name<Input required maxLength={100} name="name" /></label>
              <label className="space-y-1 text-sm">Channel
                <select className={fieldClass} value={platform} onChange={(event) => {
                  setPlatform(event.target.value);
                  setTrigger(event.target.value === 'messenger' ? 'dm' : 'comment');
                }}>
                  <option value="messenger">Messenger</option>
                  <option value="facebook_page">Facebook Page</option>
                  {connection.ig_account_id && <option value="instagram">Instagram</option>}
                </select>
              </label>
              <label className="space-y-1 text-sm">Trigger
                <select className={fieldClass} value={trigger} onChange={(event) => setTrigger(event.target.value)}>
                  {platform !== 'facebook_page' && <option value="dm">Incoming DM</option>}
                  {platform !== 'messenger' && <option value="comment">New comment</option>}
                  {platform === 'instagram' && <option value="story_reply">Story reply</option>}
                </select>
              </label>
              <label className="space-y-1 text-sm">Match
                <select className={fieldClass} value={match} onChange={(event) => setMatch(event.target.value)}>
                  <option value="contains">Contains a keyword</option><option value="exact">Exact match</option><option value="any">Every message or comment</option>
                </select>
              </label>
              {match !== 'any' && <label className="space-y-1 text-sm">Keywords, separated by commas<Input required name="keywords" maxLength={1000} /></label>}
              <label className="space-y-1 text-sm">WhatsApp link (optional)<Input type="url" name="whatsapp_cta_url" placeholder="https://wa.me/…" /></label>
              <label className="space-y-1 text-sm sm:col-span-2">Private reply
                <textarea className="min-h-20 w-full rounded-md border bg-background p-2" name="dm_reply_text" required maxLength={1000} />
              </label>
              {trigger === 'comment' && <label className="space-y-1 text-sm sm:col-span-2">Public reply (optional)<Input name="public_reply_text" maxLength={1000} /></label>}
              <Button type="submit" disabled={busy}>Save rule</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Rules</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {!overview.rules.some((rule) => rule.connection_id === connection.id) && <p className="text-sm text-muted-foreground">No rules for this Page.</p>}
          {overview.rules.filter((rule) => rule.connection_id === connection.id).map((rule) => (
            <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
              <span>{rule.name} · {rule.platform.replace('_', ' ')} · {rule.hit_count} matched</span>
              {overview.canManage && <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => changeRule(rule.id, !rule.is_active)} disabled={busy}>{rule.is_active ? 'Disable' : 'Enable'}</Button>
                <Button variant="ghost" size="sm" onClick={() => changeRule(rule.id)} disabled={busy}>Delete</Button>
              </div>}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Recent workspace events</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Button size="sm" variant="outline" onClick={refresh}>Refresh activity</Button>
          {overview.events.length === 0 && <p className="text-muted-foreground">No activity yet.</p>}
          {overview.events.map((event) => (
            <div key={event.id} className="border-b py-2">
              <p>{event.channel.replace('_', ' ')} · {event.event_type.replace('_', ' ')} · {event.status}</p>
              <p className="break-words text-muted-foreground">{event.content_text || event.sender_name} {event.error_message && `· ${event.error_message}`}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
