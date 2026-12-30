'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorText, fieldClass, metaFetch } from './api';
import { LeadRouting } from './lead-routing';

type AdsView = 'campaigns' | 'adsets' | 'ads';
type Row = {
  id: string; name: string; status: string; effectiveStatus: string;
  dailyBudgetMinor: number | null; lifetimeBudgetMinor: number | null;
  spend: number; leads: number; clicks: number; roas: number | null;
};
type AdsData = {
  connected: boolean; migrationRequired?: boolean; canManage?: boolean;
  account?: { id: string; name: string; currency: string | null };
  accounts: Array<{ id: string; name: string }>;
  rows?: Row[]; next?: string | null;
  summary?: { totalSpend: number; totalLeads: number; totalClicks: number; avgCtrPercent: number; avgCpl: number | null; roas: number | null };
};
type Choice = { id: string; name: string };
const adsRoute = '/api/meta/ads/campaigns';
const rowTypes = { campaigns: 'Campaigns', adsets: 'Ad sets', ads: 'Ads' } as const;

function currencyFormatter(currency: string | null) {
  try {
    return currency ? new Intl.NumberFormat(undefined, { style: 'currency', currency }) : new Intl.NumberFormat();
  } catch { return new Intl.NumberFormat(); }
}

export function AdsManagementDashboard() {
  const [tab, setTab] = useState<'manage' | 'leads'>('manage');
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Meta Ads &amp; Lead Sync</h1>
        <a className="rounded-md border px-3 py-2 text-sm" href="/social">Meta connections</a>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Meta Ads">
        <Button size="sm" variant={tab === 'manage' ? 'default' : 'outline'} onClick={() => setTab('manage')}>Ads management</Button>
        <Button size="sm" variant={tab === 'leads' ? 'default' : 'outline'} onClick={() => setTab('leads')}>Lead routing</Button>
      </nav>
      {tab === 'manage' ? <AdsManager /> : <LeadRouting />}
    </div>
  );
}

function AdsManager() {
  const [data, setData] = useState<AdsData>({ connected: false, accounts: [] });
  const [account, setAccount] = useState('');
  const [view, setView] = useState<AdsView>('campaigns');
  const [range, setRange] = useState('last_30d');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [after, setAfter] = useState('');
  const [previous, setPrevious] = useState<string[]>([]);
  const [refresh, setRefresh] = useState(0);
  const currency = data.account?.currency ?? null;
  const display = currencyFormatter(currency);
  const fraction = currency ? display.resolvedOptions().maximumFractionDigits ?? 2 : 2;
  const scale = 10 ** fraction;

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ view, range, after, ...(account ? { account_id: account } : {}) });
    void metaFetch<AdsData>(`${adsRoute}?${params}`).then((data) => {
      if (current) { setData(data); setError(''); }
    }).catch((error) => {
      if (current) setError(errorText(error));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [account, view, range, after, refresh]);

  function restart() {
    setCreating(false);
    setEditing(null);
    setAfter('');
    setPrevious([]);
    setLoading(true);
  }

  async function update(row: Row, changes: Record<string, string | number>) {
    if (!data.account) return;
    setBusy(true);
    try {
      await metaFetch(adsRoute, 'PATCH', { id: row.id, type: view, account_id: data.account.id, ...changes });
      setEditing(null);
      setRefresh((value) => value + 1);
      toast.success('Saved in Meta');
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  const summary = data.summary;
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {data.migrationRequired && <p className="text-sm">The Meta workspace database migration is required.</p>}
      {loading && <p role="status" className="text-sm text-muted-foreground">Loading ad data…</p>}
      {!loading && !error && !data.connected && !data.migrationRequired &&
        <p className="text-sm text-muted-foreground">Connect a Meta ad account in Facebook &amp; Instagram.</p>}
      {data.account && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-48 text-sm">Ad account
            <select className={fieldClass} value={account || data.account.id} onChange={(event) => { restart(); setAccount(event.target.value); }}>
              {data.accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Date range
            <select className={fieldClass} value={range} onChange={(event) => { restart(); setRange(event.target.value); }}>
              <option value="last_7d">Last 7 days</option><option value="last_30d">Last 30 days</option><option value="last_90d">Last 90 days</option>
            </select>
          </label>
          <Button variant="outline" onClick={() => setRefresh((value) => value + 1)}>Refresh</Button>
          {data.canManage && <Button disabled={loading} onClick={() => setCreating((value) => !value)}>{creating ? 'Close ad form' : 'Create paused ad'}</Button>}
        </div>
      )}
      {!error && !loading && summary && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ['Spend', display.format(summary.totalSpend)], ['Leads', summary.totalLeads.toLocaleString()],
            ['Cost per lead', summary.avgCpl === null ? '—' : display.format(summary.avgCpl)],
            ['Purchase ROAS', summary.roas === null ? '—' : `${summary.roas.toFixed(2)}×`],
            ['CTR', `${summary.avgCtrPercent}%`],
          ].map(([name, value]) => (
            <Card key={name}><CardContent className="pt-4"><p className="text-sm text-muted-foreground">{name}</p><p className="text-xl font-semibold">{value}</p></CardContent></Card>
          ))}
        </div>
      )}
      {creating && data.account && <CreateAd key={data.account.id} accountId={data.account.id} onCreated={() => {
        restart();
        setView('ads');
        setRefresh((value) => value + 1);
      }} />}
      {!error && !loading && data.connected && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(rowTypes) as Array<[AdsView, string]>).map(([key, label]) => (
                <Button key={key} size="sm" variant={key === view ? 'secondary' : 'ghost'} onClick={() => {
                  if (key !== view) { restart(); setView(key); }
                }}>{label}</Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="text-muted-foreground"><tr>
                  {['Name', 'Delivery', 'Budget', 'Spend', 'Leads', 'CPL', 'ROAS', 'Actions'].map((heading) => <th className="px-2 py-2" key={heading}>{heading}</th>)}
                </tr></thead>
                <tbody>
                  {(data.rows ?? []).map((row) => {
                    const budget = row.dailyBudgetMinor ?? row.lifetimeBudgetMinor;
                    return (
                      <tr className="border-t" key={row.id}>
                        <td className="max-w-64 truncate px-2 py-2 font-medium" title={row.name}>{row.name}</td>
                        <td className="px-2">{row.effectiveStatus.replaceAll('_', ' ')}</td>
                        <td className="px-2">{budget === null ? '—' : `${display.format(budget / scale)} ${row.dailyBudgetMinor === null ? 'lifetime' : '/ day'}`}</td>
                        <td className="px-2">{display.format(row.spend)}</td><td className="px-2">{row.leads}</td>
                        <td className="px-2">{row.leads ? display.format(row.spend / row.leads) : '—'}</td>
                        <td className="px-2">{row.roas === null ? '—' : `${row.roas.toFixed(2)}×`}</td>
                        <td className="space-x-2 px-2 py-2">
                          {data.canManage && ['ACTIVE', 'PAUSED'].includes(row.status) && <Button size="sm" variant="outline" disabled={busy} onClick={() => {
                            if (row.status === 'ACTIVE' || window.confirm(`Resume ${row.name}? Delivery can spend from this ad account.`)) {
                              void update(row, { status: row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' });
                            }
                          }}>{row.status === 'ACTIVE' ? 'Pause' : 'Resume'}</Button>}
                          {data.canManage && currency && budget !== null && view !== 'ads' &&
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(row)}>Edit budget</Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!data.rows?.length && <p className="p-2 text-sm text-muted-foreground">No {rowTypes[view].toLowerCase()} to display.</p>}
            </div>
            {editing && (
              <form key={editing.id} className="flex flex-wrap items-end gap-2 rounded-md border p-3" onSubmit={(event) => {
                event.preventDefault();
                const value = Number(new FormData(event.currentTarget).get('budget'));
                if (value > 0 && window.confirm(`Set the budget for ${editing.name} to ${display.format(value)}?`)) {
                  void update(editing, { [editing.dailyBudgetMinor === null ? 'lifetime_budget_minor' : 'daily_budget_minor']: Math.round(value * scale) });
                }
              }}>
                <label className="text-sm">{editing.name} · {editing.dailyBudgetMinor === null ? 'Lifetime' : 'Daily'} budget ({currency})
                  <Input name="budget" type="number" step={1 / scale} min={1 / scale}
                    defaultValue={Number(editing.dailyBudgetMinor ?? editing.lifetimeBudgetMinor) / scale} required />
                </label>
                <Button type="submit" disabled={busy}>Save budget</Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              </form>
            )}
            <div className="flex gap-2">
              {previous.length > 0 && <Button size="sm" variant="outline" onClick={() => {
                setAfter(previous.at(-1) ?? ''); setPrevious(previous.slice(0, -1)); setLoading(true);
              }}>Previous</Button>}
              {data.next && <Button size="sm" variant="outline" onClick={() => {
                setPrevious([...previous, after]); setAfter(data.next ?? ''); setLoading(true);
              }}>Next page</Button>}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function CreateAd({ accountId, onCreated }: { accountId: string; onCreated: () => void }) {
  const [sets, setSets] = useState<Choice[]>([]);
  const [creatives, setCreatives] = useState<Choice[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function choices(view: string) {
      const params = new URLSearchParams({ account_id: accountId, view });
      return metaFetch<{ options: Choice[] }>(`${adsRoute}?${params}`);
    }
    void Promise.all([choices('adset_options'), choices('creatives')]).then(([adSets, creativeList]) => {
      if (active) { setSets(adSets.options); setCreatives(creativeList.options); }
    }).catch((error) => { if (active) setError(errorText(error)); });
    return () => { active = false; };
  }, [accountId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = requestId ?? crypto.randomUUID();
    setRequestId(request);
    setBusy(true);
    try {
      await metaFetch(adsRoute, 'POST', {
        ...Object.fromEntries(new FormData(event.currentTarget)), request_id: request, account_id: accountId,
      });
      toast.success('Paused ad created in Meta');
      onCreated();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Create a paused ad</CardTitle></CardHeader>
      <CardContent>
        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
        <form className="grid gap-3 md:grid-cols-3" onSubmit={submit} onChange={() => setRequestId(null)}>
          <label className="text-sm">Ad name<Input name="name" maxLength={255} required /></label>
          <label className="text-sm">Existing ad set ID
            <Input name="adset_id" list="meta-adsets" pattern="[0-9]+" inputMode="numeric" required />
            <datalist id="meta-adsets">{sets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</datalist>
          </label>
          <label className="text-sm">Existing creative ID
            <Input name="creative_id" list="meta-creatives" pattern="[0-9]+" inputMode="numeric" required />
            <datalist id="meta-creatives">{creatives.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</datalist>
          </label>
          <Button type="submit" disabled={busy}>Create paused ad</Button>
        </form>
      </CardContent>
    </Card>
  );
}
