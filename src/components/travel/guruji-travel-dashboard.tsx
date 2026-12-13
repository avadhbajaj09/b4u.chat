'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Globe,
  Mic,
  Pause,
  Plane,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type {
  TravelOwnerNotificationSettings,
  TravelServiceId,
  TravelServiceModuleConfig,
  TravelSessionState,
  TravelWorkspaceConfig,
} from '@/lib/guruji-travel/types';

interface LeadRow {
  id: string;
  lead_code?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  source_channel?: string | null;
  ad_name?: string | null;
  language?: string | null;
  service_type?: string | null;
  lifecycle_stage?: string | null;
  lead_state?: string | null;
  priority?: string | null;
  received_via?: string | null;
  notification_status?: string | null;
  ai_paused?: boolean | null;
  original_message?: string | null;
  ai_summary?: string | null;
  owner_notes?: string | null;
  origin_airport_code?: string | null;
  destination_airport_code?: string | null;
  travellers?: string | null;
  extracted_requirement?: {
    origin?: string | null;
    origin_airport_code?: string | null;
    destination?: string | null;
    destination_airport_code?: string | null;
    travel_period?: string | null;
    travel_date?: string | null;
    customer_requirement?: string | null;
  } | null;
  updated_at?: string;
}

interface FollowupRow {
  id: string;
  lead_id: string;
  lead_code?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  language?: string | null;
  route_label?: string | null;
  followup_message: string;
  status: 'pending' | 'sent' | 'completed' | 'cancelled' | 'failed';
  scheduled_for?: string | null;
  owner_notified?: boolean;
  error_message?: string | null;
  sent_at?: string | null;
  updated_at?: string | null;
}

interface NotificationRow {
  id: string;
  lead_code?: string | null;
  recipient_phone: string;
  status: string;
  message_text: string;
  error_message?: string | null;
  created_at: string;
}

interface DashboardApiPayload {
  workspace: TravelWorkspaceConfig | null;
  settings?: TravelOwnerNotificationSettings | null;
  leads?: LeadRow[];
  followups?: FollowupRow[];
  notifications?: NotificationRow[];
  flowSubmissions?: Array<{ id: string; flow_name?: string; language?: string; created_at: string }>;
  audioTranscriptions?: Array<{ id: string; provider?: string; model?: string; status?: string; transcript?: string | null; detected_language?: string | null }>;
  catalog: TravelServiceModuleConfig[];
  kpis: {
    totalLeads: number;
    urgentLeads?: number;
    voiceLeads?: number;
    flowLeads?: number;
    awaitingQuotation?: number;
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

const LEAD_FILTER_TABS = [
  { id: 'all', label: 'All Leads' },
  { id: 'new', label: 'New Leads' },
  { id: 'qualified', label: 'Qualified' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'voice', label: 'Voice Enquiries' },
  { id: 'flow', label: 'Flow Submissions' },
  { id: 'facebook', label: 'Facebook Leads' },
  { id: 'website', label: 'Website Leads' },
  { id: 'awaiting_quotation', label: 'Awaiting Quotation' },
  { id: 'quotation_sent', label: 'Quotations Sent' },
  { id: 'completed', label: 'Completed' },
] as const;

const DEMO_QUICK_PROMPTS = [
  { label: 'Welcome ("Hi")', text: 'Hi' },
  { label: 'EN Flight (Skip Welcome)', text: 'Looking for flight ticket from Toronto to Amritsar in January' },
  { label: 'Hindi Package', text: 'मुझे दुबई का हॉलिडे पैकेज चाहिए अगले महीने' },
  { label: 'Punjabi Voice Note', text: '', voice: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ ਮੈਨੂੰ ਕੈਨੇਡਾ ਤੋਂ ਅੰਮ੍ਰਿਤਸਰ ਦੀ ਫਲਾਈਟ ਚਾਹੀਦੀ ਹੈ ਜਨਵਰੀ ਵਿੱਚ' },
  { label: 'Roman Punjabi Urgent', text: 'Sat sri akal veerji bhalke Toronto ton Delhi urgent ticket chahidi hai' },
  { label: 'Hinglish Visa', text: 'Mujhe Canada visitor visa ke liye help chahiye' },
  { label: 'Existing Booking', text: 'Need flight change for GJT-1001' },
];

export function GurujiTravelDashboard() {
  const [data, setData] = useState<DashboardApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoInput, setDemoInput] = useState('');
  const [demoSession, setDemoSession] = useState<TravelSessionState | undefined>(undefined);
  const [demoTranscript, setDemoTranscript] = useState<Array<{ role: 'user' | 'bot'; meta?: string; text: string }>>([]);
  const [sendingDemo, setSendingDemo] = useState(false);

  const [leadFilter, setLeadFilter] = useState<(typeof LEAD_FILTER_TABS)[number]['id']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [ownerPhoneInput, setOwnerPhoneInput] = useState('');
  const [ownerNameInput, setOwnerNameInput] = useState('');
  const [enquiryFlowIdInput, setEnquiryFlowIdInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [followupDrafts, setFollowupDrafts] = useState<Record<string, string>>({});
  const [sendingFollowupId, setSendingFollowupId] = useState<string | null>(null);
  const [importingXlsx, setImportingXlsx] = useState(false);
  const [liveSheetUrls, setLiveSheetUrls] = useState<{
    leads?: string | null;
    followups?: string | null;
    chatLog?: string | null;
  }>({});
  const [syncingGoogleSheet, setSyncingGoogleSheet] = useState(false);

  const applyDashboardPayload = useCallback((json: DashboardApiPayload | null) => {
    if (!json) return;
    setData(json);
    if (json.settings) {
      setOwnerPhoneInput(json.settings.ownerWhatsappNumber || '');
      setOwnerNameInput(json.settings.ownerName || 'Guruji Travel Owner');
      setEnquiryFlowIdInput(json.settings.enquiryFlowId || '');
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/guruji-travel/dashboard', { cache: 'no-store' });
      const json = (await res.json()) as DashboardApiPayload;
      if (res.ok) applyDashboardPayload(json);
    } catch {
      toast.error('Failed to load Guruji Travel dashboard');
    } finally {
      setLoading(false);
    }
  }, [applyDashboardPayload]);

  useEffect(() => {
    let active = true;
    fetch('/api/guruji-travel/dashboard', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<DashboardApiPayload>) : null))
      .then((json) => {
        if (active) applyDashboardPayload(json);
      })
      .catch(() => {
        if (active) toast.error('Failed to load Guruji Travel dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    fetch('/api/guruji-travel/sheets-sync', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            spreadsheetUrl?: string | null;
            sheets?: {
              leads?: { spreadsheetUrl?: string };
              followups?: { spreadsheetUrl?: string };
              chatLog?: { spreadsheetUrl?: string };
            } | null;
          } | null,
        ) => {
          if (!active || !json) return;
          setLiveSheetUrls({
            leads: json.sheets?.leads?.spreadsheetUrl ?? json.spreadsheetUrl ?? null,
            followups: json.sheets?.followups?.spreadsheetUrl ?? null,
            chatLog: json.sheets?.chatLog?.spreadsheetUrl ?? null,
          });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyDashboardPayload]);

  async function handleSyncLiveGoogleSheet() {
    setSyncingGoogleSheet(true);
    try {
      const res = await fetch('/api/guruji-travel/sheets-sync', { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as {
        synced?: boolean;
        spreadsheetUrl?: string;
        sheets?: {
          leads?: { spreadsheetUrl?: string };
          followups?: { spreadsheetUrl?: string };
          chatLog?: { spreadsheetUrl?: string };
        };
        leadsCount?: number;
        followupsCount?: number;
        error?: string;
      };
      if (!res.ok || !json.synced) {
        toast.error(json.error || 'Connect Google in Integrations first to sync live Google Sheet.');
        return;
      }
      setLiveSheetUrls({
        leads: json.sheets?.leads?.spreadsheetUrl ?? json.spreadsheetUrl ?? null,
        followups: json.sheets?.followups?.spreadsheetUrl ?? null,
        chatLog: json.sheets?.chatLog?.spreadsheetUrl ?? null,
      });
      toast.success(
        `Synced ${json.leadsCount ?? 0} lead(s) & ${json.followupsCount ?? 0} follow-up(s) to your live Google Sheets!`,
      );
    } finally {
      setSyncingGoogleSheet(false);
    }
  }

  async function toggleWorkspaceFlag(patch: {
    demoMode?: boolean;
    voiceRepliesEnabled?: boolean;
    phase2QuotingEnabled?: boolean;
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

  async function saveOwnerNotificationSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch('/api/guruji-travel/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerSettings: {
            ownerName: ownerNameInput,
            ownerWhatsappNumber: ownerPhoneInput,
            enquiryFlowId: enquiryFlowIdInput,
            sttProvider: 'sarvam',
            sttModel: 'saaras:v4',
            aiModel: 'sarvam-105b',
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'Failed to save owner settings');
        return;
      }
      toast.success('Owner notification & Sarvam AI settings saved');
      await loadDashboard();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleProvisionMetaFlow() {
    setCreatingFlow(true);
    try {
      const res = await fetch('/api/guruji-travel/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provisionEnquiryFlow: { language: 'en', publish: true },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Could not create Meta WhatsApp Flow');
        return;
      }
      toast.success(`Meta WhatsApp Enquiry Form ready (Flow ID: ${json.flowId})`);
      await loadDashboard();
    } finally {
      setCreatingFlow(false);
    }
  }

  async function handleLeadAction(
    leadId: string,
    action: 'pause_ai' | 'resume_ai' | 'mark_contacted' | 'mark_completed' | 'save_note',
    note?: string,
  ) {
    const res = await fetch('/api/guruji-travel/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadAction: { leadId, action, note } }),
    });
    if (!res.ok) {
      toast.error('Lead update failed');
      return;
    }
    toast.success('Lead updated');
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
      const result = await res.json();
      if (!res.ok) {
        toast.error('Demo simulator request failed');
        return;
      }
      setDemoSession(result.state);
      const buttonsPreview = Array.isArray(result.interactiveButtons)
        ? `\n[Buttons: ${result.interactiveButtons.map((b: { title: string }) => b.title).join(' | ')}]`
        : '';
      const meta = result.actionableLead
        ? `Lead Saved • Priority: ${result.priority} • Stage: ${result.lifecycleStage} • Owner Notify: ${result.shouldNotifyOwner ? 'TRIGGERED' : 'No'}`
        : `Lang: ${result.state?.language ?? 'en'} • Stage: ${result.lifecycleStage ?? 'NEW'}`;

      setDemoTranscript((prev) => [
        ...prev,
        { role: 'bot', meta, text: `${result.replyText || '(no reply)'}${buttonsPreview}` },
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

  async function handleSaveFollowup(followupId: string, message: string) {
    const res = await fetch('/api/guruji-travel/followups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save', followupId, message }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || 'Could not save follow-up');
      return;
    }
    toast.success('Follow-up message saved');
    await loadDashboard();
  }

  async function handleSendFollowups(followupIds: string[], overrideMessage?: string) {
    if (followupIds.length === 0) return;
    setSendingFollowupId(followupIds.length === 1 ? followupIds[0] : 'bulk');
    try {
      const res = await fetch('/api/guruji-travel/followups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', followupIds, overrideMessage }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok && !json.sentCount) {
        toast.error(json.error || 'Failed to send follow-up on WhatsApp');
        return;
      }
      toast.success(
        json.failedCount
          ? `Sent ${json.sentCount} follow-up(s), ${json.failedCount} failed`
          : `Sent ${json.sentCount} WhatsApp follow-up(s)!`,
      );
      await loadDashboard();
    } finally {
      setSendingFollowupId(null);
    }
  }

  async function handleImportFollowupsXlsx(file: File | null, autoSendMarked: boolean) {
    if (!file) return;
    setImportingXlsx(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('autoSendMarked', String(autoSendMarked));
      const res = await fetch('/api/guruji-travel/followups', {
        method: 'POST',
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Excel sync failed');
        return;
      }
      toast.success(
        `Synced ${json.updatedCount ?? 0} follow-up(s) from Excel${json.sentCount ? ` and sent ${json.sentCount} on WhatsApp` : ''}`,
      );
      await loadDashboard();
    } finally {
      setImportingXlsx(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Loading Guruji Travel Sales Automation...
      </div>
    );
  }

  const kpis = data?.kpis;
  const workspace = data?.workspace;
  const allLeads = data?.leads ?? [];

  const filteredLeads = allLeads.filter((lead) => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = [
        lead.lead_code,
        lead.customer_name,
        lead.customer_phone,
        lead.original_message,
        lead.ai_summary,
        lead.service_type,
        lead.extracted_requirement?.origin,
        lead.extracted_requirement?.destination,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    switch (leadFilter) {
      case 'new':
        return lead.lifecycle_stage === 'NEW_CONVERSATION' || lead.lifecycle_stage === 'REQUIREMENT_RECEIVED';
      case 'qualified':
        return ['QUALIFIED', 'AWAITING_QUOTATION', 'QUOTATION_SENT'].includes(lead.lifecycle_stage ?? '');
      case 'urgent':
        return lead.priority === 'URGENT' || lead.priority === 'HOT';
      case 'voice':
        return lead.received_via === 'voice';
      case 'flow':
        return lead.received_via === 'flow';
      case 'facebook':
        return lead.source_channel === 'ctwa_ad' || lead.source_channel === 'meta_lead_ad';
      case 'website':
        return lead.source_channel === 'website_form';
      case 'awaiting_quotation':
        return lead.lifecycle_stage === 'AWAITING_QUOTATION';
      case 'quotation_sent':
        return lead.lifecycle_stage === 'QUOTATION_SENT';
      case 'completed':
        return lead.lifecycle_stage === 'COMPLETED' || lead.lifecycle_stage === 'BOOKING_CONFIRMED';
      default:
        return true;
    }
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Plane className="h-5 w-5 text-[#5E4BF4]" />
            <h1 className="text-2xl font-bold tracking-tight">Guruji Travel — AI Sales Automation</h1>
            <Badge variant={workspace?.demoMode !== false ? 'secondary' : 'default'}>
              {workspace?.demoMode !== false ? 'DEMO SANDBOX' : 'PRODUCTION'}
            </Badge>
            <Badge variant="outline">
              {workspace?.phase2QuotingEnabled ? 'Phase 2 Quoting ON' : 'Phase 1: Fast Lead Capture'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            avadhbajaj02@gmail.com (+91 7282 316090) &bull; https://www.gurujitravel.ca/ &bull; Sarvam AI + Multilingual EN/HI/PA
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
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={Boolean(workspace.phase2QuotingEnabled)}
                  onCheckedChange={(v) => void toggleWorkspaceFlag({ phase2QuotingEnabled: v })}
                />
                Phase 2 Quoting
              </label>
            </>
          ) : (
            <Badge variant="outline">Run migrations to enable live DB persistence</Badge>
          )}
          <Button
            variant="default"
            size="sm"
            disabled={syncingGoogleSheet}
            onClick={() => void handleSyncLiveGoogleSheet()}
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
            {syncingGoogleSheet ? 'Syncing Sheet…' : 'Sync Live Google Sheet'}
          </Button>
          {liveSheetUrls.leads && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.open(liveSheetUrls.leads!, '_blank', 'noopener,noreferrer');
              }}
            >
              <Globe className="mr-1.5 h-3.5 w-3.5" /> Leads Sheet
            </Button>
          )}
          {liveSheetUrls.followups && liveSheetUrls.followups !== liveSheetUrls.leads && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.open(liveSheetUrls.followups!, '_blank', 'noopener,noreferrer');
              }}
            >
              <Globe className="mr-1.5 h-3.5 w-3.5" /> Follow-ups Sheet
            </Button>
          )}
          {liveSheetUrls.chatLog && liveSheetUrls.chatLog !== liveSheetUrls.leads && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.open(liveSheetUrls.chatLog!, '_blank', 'noopener,noreferrer');
              }}
            >
              <Globe className="mr-1.5 h-3.5 w-3.5" /> Chat Log Sheet
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              window.location.assign('/api/guruji-travel/export');
            }}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Download Excel (.xlsx)
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      {kpis && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Leads', value: kpis.totalLeads, sub: `${kpis.awaitingQuotation ?? 0} awaiting quotation` },
            { label: 'Urgent Requests', value: kpis.urgentLeads ?? 0, sub: `${kpis.voiceLeads ?? 0} voice • ${kpis.flowLeads ?? 0} flow` },
            { label: 'Quotes & Bookings', value: kpis.quotesGenerated, sub: `${kpis.confirmedBookings} confirmed (${kpis.conversionRatePercent}%)` },
            { label: 'Response Latency (p50 / p95)', value: `${kpis.responseTimes.p50Ms}ms / ${kpis.responseTimes.p95Ms}ms`, sub: `EN:${kpis.languageDistribution.en ?? 0} HI:${kpis.languageDistribution.hi ?? 0} PA:${kpis.languageDistribution.pa ?? 0}` },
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

      {/* Owner CRM Leads & Customer Journeys */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Travel Leads &amp; Customer Journeys</CardTitle>
              <CardDescription>
                Minimum Questions. Maximum Conversion. Actionable enquiries are saved and forwarded to the owner immediately.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search GT-1001, route, name..."
                className="pl-8 text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {LEAD_FILTER_TABS.map((tab) => (
              <Button
                key={tab.id}
                size="sm"
                variant={leadFilter === tab.id ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => setLeadFilter(tab.id)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredLeads.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No travel leads match the current filter. Incoming WhatsApp messages, voice notes, and Flow submissions will appear here automatically.
            </p>
          ) : (
            filteredLeads.slice(0, 25).map((lead) => (
              <div key={lead.id} className="rounded-xl border border-border p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{lead.lead_code || lead.id.slice(0, 8)}</Badge>
                    <span className="font-semibold">{lead.customer_name || lead.customer_phone || 'WhatsApp Lead'}</span>
                    <Badge variant={lead.priority === 'URGENT' ? 'destructive' : 'secondary'}>
                      {lead.priority || 'NORMAL'}
                    </Badge>
                    <Badge variant="outline">{lead.lifecycle_stage || lead.lead_state || 'NEW'}</Badge>
                    <Badge variant="outline">{lead.received_via || 'text'}</Badge>
                    <Badge variant="outline">Lang: {lead.language || 'en'}</Badge>
                    <Badge variant="outline">Notify: {lead.notification_status || 'pending'}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() =>
                        void handleLeadAction(lead.id, lead.ai_paused ? 'resume_ai' : 'pause_ai')
                      }
                    >
                      {lead.ai_paused ? <Play className="mr-1 h-3 w-3" /> : <Pause className="mr-1 h-3 w-3" />}
                      {lead.ai_paused ? 'Resume AI' : 'Pause AI'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => void handleLeadAction(lead.id, 'mark_contacted')}
                    >
                      Mark Contacted
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => void handleLeadAction(lead.id, 'mark_completed')}
                    >
                      Complete
                    </Button>
                  </div>
                </div>
                <p className="text-foreground">
                  <span className="font-semibold">Requirement:</span>{' '}
                  {lead.ai_summary || lead.extracted_requirement?.customer_requirement || lead.original_message || '—'}
                </p>
                <div className="flex flex-wrap gap-4 text-muted-foreground">
                  <span>
                    Route:{' '}
                    {[
                      lead.extracted_requirement?.origin
                        ? `${lead.extracted_requirement.origin}${lead.origin_airport_code || lead.extracted_requirement?.origin_airport_code ? ` (${lead.origin_airport_code || lead.extracted_requirement?.origin_airport_code})` : ''}`
                        : null,
                      lead.extracted_requirement?.destination
                        ? `${lead.extracted_requirement.destination}${lead.destination_airport_code || lead.extracted_requirement?.destination_airport_code ? ` (${lead.destination_airport_code || lead.extracted_requirement?.destination_airport_code})` : ''}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' → ') || 'Not specified'}
                  </span>
                  <span>
                    Timing: {lead.extracted_requirement?.travel_period || lead.extracted_requirement?.travel_date || 'Flexible'}
                  </span>
                  <span>Source: {lead.ad_name || lead.source_channel || 'Direct WhatsApp'}</span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Follow-up Sheet & One-Click WhatsApp Follow-up Sender */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[#5E4BF4]" />
                <CardTitle>Follow-up Sheet &amp; WhatsApp Sender (.xlsx Sync)</CardTitle>
              </div>
              <CardDescription>
                Every actionable chat automatically saves a Romanized Hinglish / Roman Punjabi follow-up and alerts the owner. Edit messages here or in Excel (.xlsx), then send directly on WhatsApp.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  window.location.assign('/api/guruji-travel/export');
                }}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Export .xlsx
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent">
                <Upload className="h-3.5 w-3.5" />
                {importingXlsx ? 'Syncing .xlsx…' : 'Sync Edited .xlsx'}
                <input
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  disabled={importingXlsx}
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = '';
                    void handleImportFollowupsXlsx(f, true);
                  }}
                />
              </label>
              <Button
                size="sm"
                disabled={
                  sendingFollowupId !== null ||
                  (data?.followups ?? []).filter((f) => f.status === 'pending').length === 0
                }
                onClick={() =>
                  void handleSendFollowups(
                    (data?.followups ?? []).filter((f) => f.status === 'pending').map((f) => f.id),
                  )
                }
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />
                Send All Pending ({(data?.followups ?? []).filter((f) => f.status === 'pending').length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {(data?.followups ?? []).length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No follow-ups saved yet. Once a customer chats or sends a voice note, their follow-up entry will appear here and in Sheet 2 of your .xlsx workbook.
            </p>
          ) : (
            (data?.followups ?? []).slice(0, 25).map((fu) => {
              const draftVal = followupDrafts[fu.id] ?? fu.followup_message;
              return (
                <div key={fu.id} className="rounded-xl border border-border p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="default">{fu.lead_code || fu.lead_id.slice(0, 8)}</Badge>
                      <span className="font-semibold">{fu.customer_name || fu.customer_phone || 'Customer'}</span>
                      {fu.route_label && <Badge variant="outline">{fu.route_label}</Badge>}
                      <Badge variant={fu.status === 'sent' ? 'secondary' : fu.status === 'failed' ? 'destructive' : 'outline'}>
                        {fu.status}
                      </Badge>
                      <Badge variant="outline">
                        Owner Alert: {fu.owner_notified ? 'Sent' : 'Pending'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => void handleSaveFollowup(fu.id, draftVal)}
                      >
                        Save Text
                      </Button>
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        disabled={sendingFollowupId !== null}
                        onClick={() => void handleSendFollowups([fu.id], draftVal)}
                      >
                        <Send className="mr-1 h-3 w-3" />
                        {sendingFollowupId === fu.id ? 'Sending…' : 'Send on WhatsApp'}
                      </Button>
                    </div>
                  </div>
                  <Input
                    value={draftVal}
                    onChange={(e) =>
                      setFollowupDrafts((prev) => ({ ...prev, [fu.id]: e.target.value }))
                    }
                    className="text-xs"
                  />
                  {fu.error_message && <p className="text-red-400">{fu.error_message}</p>}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Interactive Simulator + Owner Notification Config */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#5E4BF4]" />
                <CardTitle>Interactive Demo Simulator (Phase 1 Fast Capture)</CardTitle>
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
              Test Instant Welcome, zero-question lead qualification, voice transcripts, EN/HI/PA auto-detection, and guardrails.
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
                  Click any quick scenario above or type a message in English, Hindi, or Punjabi.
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
                    {item.meta && (
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#5E4BF4]">
                        {item.meta}
                      </p>
                    )}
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
                placeholder="Type in English, Hindi, Punjabi, Hinglish, or 'Hi'..."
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
              <Bell className="h-5 w-5 text-[#5E4BF4]" />
              <CardTitle>Owner WhatsApp Notifications &amp; Sarvam AI</CardTitle>
            </div>
            <CardDescription>
              Configure where instant lead alerts are sent (STT: Sarvam saaras:v4 &bull; AI: sarvam-105b).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-medium">Owner Name</label>
              <Input
                value={ownerNameInput}
                onChange={(e) => setOwnerNameInput(e.target.value)}
                placeholder="Guruji Travel Owner"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">Owner WhatsApp Recipient Number (E.164 digits)</label>
              <Input
                value={ownerPhoneInput}
                onChange={(e) => setOwnerPhoneInput(e.target.value)}
                placeholder="e.g. 17802632221 or 9198XXXXXXXX"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">Meta WhatsApp Enquiry Flow ID (Quick Travel Enquiry Form)</label>
              <Input
                value={enquiryFlowIdInput}
                onChange={(e) => setEnquiryFlowIdInput(e.target.value)}
                placeholder="Auto-filled when you click Create & Publish below"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!workspace || savingSettings}
                onClick={() => void saveOwnerNotificationSettings()}
              >
                {savingSettings ? 'Saving…' : 'Save Owner Settings'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!workspace || creatingFlow}
                onClick={() => void handleProvisionMetaFlow()}
              >
                {creatingFlow ? 'Creating Form on Meta…' : 'Create & Publish Form on Meta'}
              </Button>
            </div>

            <div className="border-t border-border pt-3 space-y-2">
              <p className="flex items-center gap-1.5 font-semibold">
                <Activity className="h-3.5 w-3.5 text-emerald-500" /> Recent Owner Alerts
              </p>
              {(data?.notifications ?? []).length === 0 ? (
                <p className="text-muted-foreground">No owner notifications dispatched yet.</p>
              ) : (
                data?.notifications?.slice(0, 4).map((n) => (
                  <div key={n.id} className="rounded-lg border border-border px-2.5 py-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{n.lead_code || 'Lead'} → {n.recipient_phone}</span>
                      <Badge variant={n.status === 'failed' ? 'destructive' : 'secondary'}>{n.status}</Badge>
                    </div>
                    {n.error_message && <p className="mt-1 text-red-400">{n.error_message}</p>}
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-2 flex items-center gap-1.5 font-semibold">
                <Globe className="h-3.5 w-3.5" /> Leads by Source / Campaign
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(kpis?.leadsByAd ?? {}).length === 0 ? (
                  <span className="text-muted-foreground">No leads captured yet.</span>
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
            <CardTitle>Service Registry &amp; Phase 2 Controls</CardTitle>
          </div>
          <CardDescription>
            Enable or disable individual travel services safely. Phase 2 live booking remains disabled until supplier contracts are approved.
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
                      {modState?.liveBookingEnabled ? 'Live Enabled' : 'Lead Capture Ready'}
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
            <CardTitle className="text-base">Durable Queue &amp; Replay</CardTitle>
            <CardDescription>Idempotent inbound capture with exponential backoff &amp; dead-letter replay.</CardDescription>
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
            <CardDescription>Automatic escalation records for voice/notification/supplier exceptions.</CardDescription>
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
