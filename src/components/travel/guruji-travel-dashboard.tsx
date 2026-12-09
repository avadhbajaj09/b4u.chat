'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Globe,
  Mic,
  Plane,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type {
  GurujiTravelWebhookResult,
  TravelServiceId,
  TravelServiceModuleConfig,
  TravelSessionState,
  TravelWorkspaceConfig,
} from '@/lib/guruji-travel/types';

interface DashboardApiPayload {
  workspace: TravelWorkspaceConfig | null;
  catalog: TravelServiceModuleConfig[];
  kpis: {
    totalLeads: number;
    leadsByAd: Record<string, number>;
    activeConversations: number;
    incompleteBookings: number;
    quotesGenerated: number;
    paymentsReceived: number;
    confirmedBookings: number;
    revenueCadCents: number;
    refundsCadCents: number;
    failedTransactions: number;
    conversionRatePercent: number;
    languageDistribution: Record<string, number>;
    automatedFollowUpResults: { followUpsSent: number; followUpConverted: number };
    responseTimes: { count: number; avgMs: number; p50Ms: number; p95Ms: number; p99Ms: number };
    supplierApiHealth: Array<{
      domain: string;
      adapterName: string;
      mode: string;
      healthy: boolean;
      latencyMs: number;
      note: string;
    }>;
  };
  recentJobs: Array<{ id: string; job_type: string; status: string; attempts: number; last_error: string | null }>;
  recentIncidents: Array<{ id: string; severity: string; category: string; summary: string; resolved: boolean }>;
}

const DEMO_QUICK_PROMPTS = [
  { label: 'EN Round-Trip', text: 'Need round trip flight from Toronto YYZ to Delhi DEL 2027-03-15 to 2027-04-05 for 2 adults' },
  { label: 'Hindi Visa', text: 'मुझे कनाडा सुपर वीज़ा गाइडेंस चाहिए' },
  { label: 'Punjabi Insurance', text: 'ਮੈਨੂੰ ਸੁਪਰ ਵੀਜ਼ਾ ਬੀਮਾ ਚਾਹੀਦਾ ਹੈ 1962-05-14 2027-02-01 to 2028-02-05' },
  { label: 'Hinglish Hotel', text: 'Mujhe Cancun all inclusive resort chahiye YYZ se 2027-04-10 to 2027-04-17 for 2' },
  { label: 'Roman Punjabi', text: 'Sat sri akal, bhalke Toronto ton Amritsar ticket chahidi hai 1 passenger' },
  { label: 'Ambiguous Date', text: 'One way flight YYZ to DEL on 03/04/2027 for 1' },
  { label: 'Manage GJT-1001', text: 'Manage booking GJT-1001 last name Sharma' },
  { label: 'Voice Sample', text: '', voice: 'Sat sri akal ji mainu Toronto ton Delhi return flight chahidi hai 2027-05-10 to 2027-05-25 for 2 adults' },
];

export function GurujiTravelDashboard() {
  const [data, setData] = useState<DashboardApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoInput, setDemoInput] = useState('');
  const [demoSession, setDemoSession] = useState<TravelSessionState | undefined>(undefined);
  const [demoTranscript, setDemoTranscript] = useState<Array<{ role: 'user' | 'bot'; text: string }>>([]);
  const [sendingDemo, setSendingDemo] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/guruji-travel/dashboard', { cache: 'no-store' });
      const json = (await res.json()) as DashboardApiPayload;
      if (res.ok) setData(json);
    } catch {
      toast.error('Failed to load Guruji Travel dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/guruji-travel/dashboard', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<DashboardApiPayload>) : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .catch(() => {
        if (active) toast.error('Failed to load Guruji Travel dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleWorkspaceFlag(patch: {
    demoMode?: boolean;
    voiceRepliesEnabled?: boolean;
    serviceModuleToggle?: { serviceId: TravelServiceId; enabled: boolean };
  }) {
    const res = await fetch('/api/guruji-travel/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || 'Could not update setting');
      return;
    }
    toast.success('Guruji Travel setting updated');
    await loadDashboard();
  }

  async function sendDemoMessage(text: string, simulatedVoiceTranscript?: string) {
    const display = simulatedVoiceTranscript ? `Voice note: "${simulatedVoiceTranscript}"` : text;
    if (!display.trim()) return;

    setSendingDemo(true);
    setDemoTranscript((prev) => [...prev, { role: 'user', text: display }]);
    try {
      const res = await fetch('/api/guruji-travel/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text || undefined,
          simulatedVoiceTranscript,
          session: demoSession,
        }),
      });
      const result = (await res.json()) as GurujiTravelWebhookResult;
      if (!res.ok) {
        toast.error('Demo simulator request failed');
        return;
      }
      setDemoSession(result.state);
      const interactivePreview = result.interactiveList
        ? `\n[Menu: ${result.interactiveList.sections.flatMap((s) => s.rows.map((r) => r.title)).join(' • ')}]`
        : result.interactiveButtons
          ? `\n[Buttons: ${result.interactiveButtons.map((b) => b.title).join(' | ')}]`
          : '';
      setDemoTranscript((prev) => [
        ...prev,
        { role: 'bot', text: `${result.replyText || '(no reply)'}${interactivePreview}` },
      ]);
      setDemoInput('');
    } finally {
      setSendingDemo(false);
    }
  }

  async function handleRecoveryAction(action: 'replay_job' | 'resolve_incident', id: string) {
    const res = await fetch('/api/guruji-travel/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id }),
    });
    if (!res.ok) {
      toast.error('Recovery action failed');
      return;
    }
    toast.success(action === 'replay_job' ? 'Dead-letter job re-queued' : 'Incident resolved');
    await loadDashboard();
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Loading Guruji Travel Autonomous Platform...
      </div>
    );
  }

  const kpis = data?.kpis;
  const workspace = data?.workspace;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Plane className="h-5 w-5 text-[#5E4BF4]" />
            <h1 className="text-2xl font-bold tracking-tight">Guruji Travel Autonomous Platform</h1>
            <Badge variant={workspace?.demoMode !== false ? 'secondary' : 'default'}>
              {workspace?.demoMode !== false ? 'DEMO SANDBOX (NO REAL CHARGES)' : 'PRODUCTION'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Isolated tenant workspace for avadhbajaj02@gmail.com (+91 7282 316090) &bull; https://www.gurujitravel.ca/ &bull; Currency: CAD
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {workspace ? (
            <>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={workspace.demoMode}
                  onCheckedChange={(v) => void toggleWorkspaceFlag({ demoMode: v })}
                />
                Demo Mode
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={workspace.voiceRepliesEnabled}
                  onCheckedChange={(v) => void toggleWorkspaceFlag({ voiceRepliesEnabled: v })}
                />
                Voice Replies
              </label>
            </>
          ) : (
            <Badge variant="outline">Run SQL seed for avadhbajaj02@gmail.com to enable live DB persistence</Badge>
          )}
          <Button variant="outline" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Grid (All 14 Owner Metrics) */}
      {kpis && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Leads', value: kpis.totalLeads, sub: `${kpis.activeConversations} active conversations` },
            { label: 'Incomplete Bookings', value: kpis.incompleteBookings, sub: `Follow-ups: ${kpis.automatedFollowUpResults.followUpsSent} sent / ${kpis.automatedFollowUpResults.followUpConverted} booked` },
            { label: 'Quotes Generated (CAD)', value: kpis.quotesGenerated, sub: `${kpis.conversionRatePercent}% conversion rate` },
            { label: 'Confirmed Bookings', value: kpis.confirmedBookings, sub: `${kpis.paymentsReceived} payments received` },
            { label: 'Revenue (CAD)', value: `$${(kpis.revenueCadCents / 100).toFixed(2)}`, sub: `Refunds: $${(kpis.refundsCadCents / 100).toFixed(2)} CAD` },
            { label: 'Failed Transactions', value: kpis.failedTransactions, sub: 'Protected by idempotency & reconciliation' },
            { label: 'Response Latency (Avg / p50)', value: `${kpis.responseTimes.avgMs}ms / ${kpis.responseTimes.p50Ms}ms`, sub: `p95: ${kpis.responseTimes.p95Ms}ms • p99: ${kpis.responseTimes.p99Ms}ms` },
            { label: 'Languages Active', value: '5 Languages', sub: `EN:${kpis.languageDistribution.en ?? 0} HI:${kpis.languageDistribution.hi ?? 0} PA:${kpis.languageDistribution.pa ?? 0} HG:${kpis.languageDistribution.hinglish ?? 0} RP:${kpis.languageDistribution.roman_pa ?? 0}` },
          ].map((card) => (
            <Card key={card.label}>
              <CardHeader className="pb-2">
                <CardDescription>{card.label}</CardDescription>
                <CardTitle className="text-2xl">{card.value}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">{card.sub}</CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Interactive WhatsApp Demo Simulator + Supplier Health */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#5E4BF4]" />
                <CardTitle>Interactive Demo WhatsApp Simulator</CardTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDemoSession(undefined);
                  setDemoTranscript([]);
                }}
              >
                Reset Chat
              </Button>
            </div>
            <CardDescription>
              Test English, Hindi, Punjabi, Hinglish, Roman Punjabi, voice transcripts, date checks, and Manage Booking GJT-1001 in demo mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {DEMO_QUICK_PROMPTS.map((q) => (
                <Button
                  key={q.label}
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => void sendDemoMessage(q.text, q.voice)}
                >
                  {q.voice ? <Mic className="mr-1 h-3 w-3" /> : <Sparkles className="mr-1 h-3 w-3" />}
                  {q.label}
                </Button>
              ))}
            </div>

            <div className="h-72 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3 space-y-2.5 text-xs">
              {demoTranscript.length === 0 ? (
                <p className="text-muted-foreground">
                  Click any quick scenario above or type a message below to experience the autonomous Guruji Travel assistant.
                </p>
              ) : (
                demoTranscript.map((item, idx) => (
                  <div
                    key={idx}
                    className={
                      item.role === 'user'
                        ? 'ml-auto max-w-[82%] rounded-xl bg-[#5E4BF4] px-3 py-2 text-white whitespace-pre-wrap'
                        : 'mr-auto max-w-[88%] rounded-xl border border-border bg-card px-3 py-2 text-foreground whitespace-pre-wrap'
                    }
                  >
                    {item.text}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendDemoMessage(demoInput);
              }}
              className="flex gap-2"
            >
              <Input
                value={demoInput}
                onChange={(e) => setDemoInput(e.target.value)}
                placeholder="Type in English, Hindi, Punjabi, Hinglish, or 'menu'..."
              />
              <Button type="submit" disabled={sendingDemo}>
                <Send className="mr-1.5 h-4 w-4" /> Send
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-emerald-500" />
              <CardTitle>Supplier API Health & Leads by Ad</CardTitle>
            </div>
            <CardDescription>Live sales remain locked until credentials & contracts are verified.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {(kpis?.supplierApiHealth ?? []).map((sup) => (
                <div key={sup.domain} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold">{sup.adapterName}</p>
                    <p className="text-muted-foreground">{sup.note}</p>
                  </div>
                  <Badge variant={sup.healthy ? 'secondary' : 'destructive'}>
                    {sup.mode === 'demo_sandbox' ? `Sandbox (${sup.latencyMs}ms)` : sup.mode}
                  </Badge>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
                <Globe className="h-3.5 w-3.5" /> Leads by Advertisement / Source
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(kpis?.leadsByAd ?? {}).length === 0 ? (
                  <span className="text-xs text-muted-foreground">No ad-attributed leads captured yet.</span>
                ) : (
                  Object.entries(kpis?.leadsByAd ?? {}).map(([src, count]) => (
                    <Badge key={src} variant="outline">
                      {src}: {count}
                    </Badge>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Independent Service Module Switches */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#5E4BF4]" />
            <CardTitle>28 Independent Travel Service Modules</CardTitle>
          </div>
          <CardDescription>
            Enable or disable any service independently. Production live booking stays off until supplier onboarding completes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(data?.catalog ?? []).map((svc) => {
              const modState = workspace?.serviceModules?.[svc.id];
              const isEnabled = modState ? modState.enabled : svc.enabled;
              return (
                <div key={svc.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-xs">
                  <div className="pr-2">
                    <p className="font-semibold">{svc.label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {modState?.liveBookingEnabled ? 'Live Enabled' : 'Demo Only'}
                    </p>
                  </div>
                  <Switch
                    checked={isEnabled}
                    disabled={!workspace}
                    onCheckedChange={(next) =>
                      void toggleWorkspaceFlag({
                        serviceModuleToggle: { serviceId: svc.id, enabled: next },
                      })
                    }
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Durable Recovery Queue & Operational Incidents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Durable Queue & Replay</CardTitle>
            <CardDescription>Idempotent inbound capture with exponential backoff & dead-letter replay.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.recentJobs ?? []).length === 0 ? (
              <p className="text-muted-foreground">No queued jobs yet.</p>
            ) : (
              data?.recentJobs.slice(0, 8).map((job) => (
                <div key={job.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                  <div>
                    <p className="font-semibold">{job.job_type}</p>
                    <p className="text-muted-foreground">
                      Status: {job.status} &bull; Attempts: {job.attempts}
                    </p>
                  </div>
                  {job.status === 'dead_letter' && (
                    <Button size="sm" variant="outline" onClick={() => void handleRecoveryAction('replay_job', job.id)}>
                      Replay
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Operational Incident Log
            </CardTitle>
            <CardDescription>Automatic escalation records for supplier/voice/payment exceptions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.recentIncidents ?? []).length === 0 ? (
              <p className="flex items-center gap-1.5 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" /> Zero open operational incidents.
              </p>
            ) : (
              data?.recentIncidents.slice(0, 8).map((inc) => (
                <div key={inc.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                  <div>
                    <p className="font-semibold">[{inc.severity}] {inc.category}</p>
                    <p className="text-muted-foreground">{inc.summary}</p>
                  </div>
                  {!inc.resolved && (
                    <Button size="sm" variant="outline" onClick={() => void handleRecoveryAction('resolve_incident', inc.id)}>
                      Resolve
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
