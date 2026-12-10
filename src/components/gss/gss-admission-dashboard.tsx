'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  PhoneCall,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type {
  GssConversationState,
  GssExamConfig,
  GssTurnOutcome,
  GssWorkspaceConfig,
} from '@/lib/gss/types';

interface GssDashboardResponse {
  authorization: {
    authorized: boolean;
    reason: string | null;
    accountEmail: string;
    authorizedWhatsappNumber: string;
  };
  workspace: GssWorkspaceConfig | null;
  examConfig: GssExamConfig;
  metrics: {
    totalImportedContacts: number;
    eligibleContacts: number;
    uniqueRespondingParents: number;
    submittedApplications: number;
    confirmedExamParticipation: number;
    notSubmittedApplications: number;
    incompleteApplications: number;
    missedDeadlines: number;
    unknownApplicationStatus: number;
    hindiResponses: number;
    englishResponses: number;
    interestedInGss: number;
    preferringTraditionalSainik: number;
    consideringNewSainik: number;
    convertedAfterCounselling: number;
    examUpdateSubscribers: number;
    schoolUpdateSubscribers: number;
    callbacksRequested: number;
    campusVisitsRequested: number;
    confirmedAdmissions: number;
    optOuts: number;
    hotLeads: number;
    warmLeads: number;
    potentialLeads: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
  };
  applicants: Array<Record<string, unknown>>;
  knowledgeEntries: Array<Record<string, unknown>>;
  mediaAssets: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  campaigns: Array<Record<string, unknown>>;
  templates?: Array<{
    id: string;
    name: string;
    status: string;
    meta_template_id: string | null;
    submission_error: string | null;
    rejection_reason: string | null;
  }>;
}

const SIM_QUICK_TRIGGERS = [
  { label: 'Template: हाँ, भरा है', payloadId: 'gss27_applied_hi', text: 'हाँ, भरा है' },
  { label: 'Template: No, Not Applied', payloadId: 'gss27_not_applied_en', text: 'No, Not Applied' },
  { label: 'Hinglish Form Reply', text: 'Haan form bhar diya hai' },
  { label: 'Traditional Only', text: 'Only government Sainik School' },
  { label: 'Fees Objection', text: 'Fees bahut jyada hai' },
  { label: 'Callback Request', text: 'कल सुबह 10 बजे कॉल करवाएँ' },
  { label: 'Opt-Out STOP', text: 'STOP' },
];

export function GssAdmissionDashboard() {
  const [data, setData] = useState<GssDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [provisioning, setProvisioning] = useState(false);

  // Filter state for Confirmed AISSEE Applicants 2027
  const [filterApp, setFilterApp] = useState('all');
  const [filterExam, setFilterExam] = useState('all');
  const [filterInterest, setFilterInterest] = useState('all');
  const [filterLeadCat, setFilterLeadCat] = useState('all');

  // Simulator state
  const [simInput, setSimInput] = useState('');
  const [simState, setSimState] = useState<GssConversationState | undefined>(undefined);
  const [simTranscript, setSimTranscript] = useState<
    Array<{ role: 'parent' | 'assistant'; text: string; meta?: string }>
  >([]);
  const [simRunning, setSimRunning] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/gss/dashboard', { cache: 'no-store' });
      const json = await res.json();
      if (res.status === 403) {
        setForbiddenMessage(json.error ?? 'Restricted workspace');
        return;
      }
      if (res.ok) {
        setData(json as GssDashboardResponse);
      }
    } catch {
      toast.error('Failed to load GSS Admission Intelligence dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/gss/dashboard', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (res.status === 403) {
          setForbiddenMessage(json.error ?? 'Restricted workspace');
          return;
        }
        if (res.ok) {
          setData(json as GssDashboardResponse);
        }
      })
      .catch(() => {
        if (active) toast.error('Failed to load GSS Admission Intelligence dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleProvision = async (submitTemplateToMeta: boolean) => {
    setProvisioning(true);
    try {
      const res = await fetch('/api/gss/provision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submitTemplateToMeta, verifyMetaLive: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? 'Provisioning aborted by verification guard');
        return;
      }
      if (json.templateSubmissionError) {
        toast.error(`Template submit error: ${json.templateSubmissionError}`);
      } else if (json.skatingTemplateSubmissionError) {
        toast.error(
          `Skating template submit error: ${json.skatingTemplateSubmissionError}`,
        );
      } else {
        toast.success(
          submitTemplateToMeta
            ? `Provisioned · AISSEE: ${json.templateStatus}${json.templateFallbackUsed ? ' (2-button fallback)' : ''} · Skating: ${json.skatingTemplateStatus ?? 'Draft'}`
            : 'GSS workspace provisioned safely in draft mode',
        );
      }
      await load();
    } catch {
      toast.error('Provision request failed');
    } finally {
      setProvisioning(false);
    }
  };

  const patchDashboard = async (payload: Record<string, unknown>, okMessage: string) => {
    try {
      const res = await fetch('/api/gss/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error ?? 'Update failed');
        return;
      }
      toast.success(okMessage);
      await load();
    } catch {
      toast.error('Network error updating GSS configuration');
    }
  };

  const runSim = async (text: string, payloadId?: string) => {
    if (!text.trim() && !payloadId) return;
    setSimRunning(true);
    setSimTranscript((prev) => [...prev, { role: 'parent', text: text || payloadId || '' }]);
    try {
      const res = await fetch('/api/gss/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, payloadId, state: simState }),
      });
      const outcome = (await res.json()) as GssTurnOutcome;
      if (!res.ok) {
        toast.error('Simulator error');
        return;
      }
      setSimState(outcome.nextState);
      for (const msg of outcome.outbound) {
        setSimTranscript((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: msg.body,
            meta: `${outcome.nextState.currentModule} · Score ${outcome.nextState.leadScore}/100 (${outcome.nextState.leadCategory})`,
          },
        ]);
      }
    } finally {
      setSimRunning(false);
      setSimInput('');
    }
  };

  const filteredApplicants = useMemo(() => {
    const list = data?.applicants ?? [];
    return list.filter((r) => {
      if (filterApp !== 'all' && r.application_status !== filterApp) return false;
      if (filterExam !== 'all' && r.exam_appearance_status !== filterExam) return false;
      if (filterInterest !== 'all' && r.current_gss_interest !== filterInterest) return false;
      if (filterLeadCat !== 'all' && r.lead_category !== filterLeadCat) return false;
      return true;
    });
  }, [data?.applicants, filterApp, filterExam, filterInterest, filterLeadCat]);

  if (loading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Loading GSS Admission Intelligence 2027…
      </div>
    );
  }

  if (forbiddenMessage) {
    return (
      <div className="p-6">
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
              Strict Workspace Isolation Enforced
            </CardTitle>
            <CardDescription>{forbiddenMessage}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const m = data?.metrics;
  const ws = data?.workspace;
  const ec = data?.examConfig;
  const primaryCampaign = data?.campaigns?.[0] as Record<string, unknown> | undefined;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              GSS Admission Intelligence 2027
            </h1>
            <Badge variant="outline">AISSEE Class 9 · 2027–28</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Gokuldas Sainik School, Khargone · Asia/Kolkata · Target DB ~5,000 parents
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={provisioning}
            onClick={() => void handleProvision(false)}
          >
            Sync Schema &amp; Draft Assets
          </Button>
          <Button
            size="sm"
            disabled={provisioning}
            onClick={() => void handleProvision(true)}
          >
            Provision &amp; Submit Meta Template
          </Button>
        </div>
      </div>

      {/* Phase 1 Connection Verification & Runtime Mode Banner */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              {data?.authorization.authorized ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              )}
              Workspace Authorization &amp; Mode Control
            </span>
            <Badge variant={ws?.mode === 'live' ? 'default' : 'secondary'}>
              Mode: {ws?.mode ?? 'not provisioned'}
            </Badge>
          </CardTitle>
          <CardDescription>
            Restricted to {data?.authorization.accountEmail} ·{' '}
            {data?.authorization.authorizedWhatsappNumber}
            {data?.authorization.reason ? ` — ${data.authorization.reason}` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={Boolean(ws?.enabled)}
                onCheckedChange={(checked) =>
                  void patchDashboard(
                    { workspacePatch: { enabled: checked } },
                    checked ? 'GSS runtime enabled' : 'GSS runtime paused',
                  )
                }
              />
              Bot Active
            </label>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Stage:</span>
              {(['draft', 'test', 'live'] as const).map((modeOption) => (
                <Button
                  key={modeOption}
                  size="sm"
                  variant={ws?.mode === modeOption ? 'default' : 'outline'}
                  onClick={() =>
                    void patchDashboard(
                      { workspacePatch: { mode: modeOption } },
                      `Workspace switched to ${modeOption} mode`,
                    )
                  }
                >
                  {modeOption.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
          {ws?.flowId && (
            <Link
              href={`/flows/${ws.flowId}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              Open Visual Flow Builder →
            </Link>
          )}
        </CardContent>
        {data?.templates && data.templates.length > 0 && (
          <CardContent className="border-t pt-3 text-xs space-y-1">
            {data.templates.map((tpl) => (
              <div key={tpl.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono">{tpl.name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant={tpl.status === 'Approved' ? 'default' : 'secondary'}>
                    {tpl.status}
                  </Badge>
                  {(tpl.submission_error || tpl.rejection_reason) && (
                    <span className="text-amber-500">
                      {tpl.submission_error ?? tpl.rejection_reason}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unique Responding Parents</CardDescription>
            <CardTitle className="text-2xl">{m?.uniqueRespondingParents ?? 0}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Imported: {m?.totalImportedContacts ?? 0} · Eligible: {m?.eligibleContacts ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>AISSEE Form Submitted / Confirmed</CardDescription>
            <CardTitle className="text-2xl">
              {m?.submittedApplications ?? 0} / {m?.confirmedExamParticipation ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Not Submitted: {m?.notSubmittedApplications ?? 0} · Incomplete: {m?.incompleteApplications ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>GSS Interested &amp; Converted</CardDescription>
            <CardTitle className="text-2xl">
              {m?.interestedInGss ?? 0}{' '}
              <span className="text-sm font-normal text-emerald-500">
                (+{m?.convertedAfterCounselling ?? 0} converted)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Hot: {m?.hotLeads ?? 0} · Warm: {m?.warmLeads ?? 0} · Potential: {m?.potentialLeads ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Counselling, Visits &amp; Latency</CardDescription>
            <CardTitle className="text-2xl">
              {m?.callbacksRequested ?? 0} / {m?.campusVisitsRequested ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            p50: {m?.p50LatencyMs ?? 0}ms · p95: {m?.p95LatencyMs ?? 0}ms · Opt-outs: {m?.optOuts ?? 0}
          </CardContent>
        </Card>
      </div>

      {/* Distribution & Consent Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4" /> School Preference Split
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Traditional Sainik Preferred</span>
              <span className="font-semibold">{m?.preferringTraditionalSainik ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span>Considering New Sainik</span>
              <span className="font-semibold">{m?.consideringNewSainik ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span>Missed Application Deadline</span>
              <span className="font-semibold">{m?.missedDeadlines ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4" /> Language &amp; Consents
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Hindi / Hinglish Responses</span>
              <span className="font-semibold">{m?.hindiResponses ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span>English Responses</span>
              <span className="font-semibold">{m?.englishResponses ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span>Exam Updates / School Updates Consent</span>
              <span className="font-semibold">
                {m?.examUpdateSubscribers ?? 0} / {m?.schoolUpdateSubscribers ?? 0}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4" /> Dynamic NTA Schedule (IST)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <div>Regular Deadline: {ec?.regularRegistrationDeadline}</div>
            <div>
              Late Deadline: {ec?.lateRegistrationDeadline} (Fee: ₹{ec?.lateFee})
            </div>
            <div>
              Correction Window: {ec?.correctionStart} to {ec?.correctionEnd}
            </div>
            <div>Exam Scheduled: {ec?.examDate} · Admit Card: {ec?.admitCardDate}</div>
            <div className="pt-1 font-medium text-foreground">
              Portal Status: {ec?.manualStatusOverride ?? ec?.registrationStatus}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Confirmed AISSEE Applicants 2027 Table + CSV Export */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4" /> Confirmed AISSEE Applicants 2027
              </CardTitle>
              <CardDescription>
                Filter and export unique parent qualification records scoped to Gokuldas Sainik School.
              </CardDescription>
            </div>
            <a
              href={`/api/gss/dashboard?export=csv`}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" /> Export Filtered CSV
            </a>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <select
              className="rounded-md border bg-background px-2 py-1 text-xs"
              value={filterApp}
              onChange={(e) => setFilterApp(e.target.value)}
            >
              <option value="all">All Application Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="not_submitted">Not Submitted</option>
              <option value="incomplete">Incomplete</option>
              <option value="payment_pending">Payment Pending</option>
            </select>
            <select
              className="rounded-md border bg-background px-2 py-1 text-xs"
              value={filterExam}
              onChange={(e) => setFilterExam(e.target.value)}
            >
              <option value="all">All Exam Participation</option>
              <option value="confirmed_by_parent">Confirmed</option>
              <option value="undecided">Undecided</option>
              <option value="not_appearing">Not Appearing</option>
            </select>
            <select
              className="rounded-md border bg-background px-2 py-1 text-xs"
              value={filterInterest}
              onChange={(e) => setFilterInterest(e.target.value)}
            >
              <option value="all">All GSS Interest</option>
              <option value="interested">Interested</option>
              <option value="undecided">Undecided</option>
              <option value="not_interested">Not Interested</option>
            </select>
            <select
              className="rounded-md border bg-background px-2 py-1 text-xs"
              value={filterLeadCat}
              onChange={(e) => setFilterLeadCat(e.target.value)}
            >
              <option value="all">All Lead Categories</option>
              <option value="hot">Hot (70–100)</option>
              <option value="warm">Warm (40–69)</option>
              <option value="potential">Potential (1–39)</option>
              <option value="do_not_contact">Do Not Contact</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredApplicants.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No parent records match the current filter yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Contact</th>
                    <th className="py-2 pr-3">Lang</th>
                    <th className="py-2 pr-3">Application</th>
                    <th className="py-2 pr-3">Exam</th>
                    <th className="py-2 pr-3">School Pref</th>
                    <th className="py-2 pr-3">Objection</th>
                    <th className="py-2 pr-3">Score / Category</th>
                    <th className="py-2">Stage</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplicants.slice(0, 50).map((r) => (
                    <tr key={String(r.id)} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-mono">{String(r.contact_id).slice(0, 8)}…</td>
                      <td className="py-2 pr-3">{String(r.preferred_language)}</td>
                      <td className="py-2 pr-3">{String(r.application_status)}</td>
                      <td className="py-2 pr-3">{String(r.exam_appearance_status)}</td>
                      <td className="py-2 pr-3">{String(r.preferred_school_type)}</td>
                      <td className="py-2 pr-3">{String(r.primary_objection ?? '—')}</td>
                      <td className="py-2 pr-3">
                        {String(r.lead_score)} ({String(r.lead_category)})
                      </td>
                      <td className="py-2">{String(r.admission_stage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Draft Broadcast Campaign + Interactive Simulator */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PhoneCall className="h-4 w-4" /> Draft Broadcast Campaign &amp; Approval Lock
            </CardTitle>
            <CardDescription>
              {String(primaryCampaign?.name ?? 'GSS | AISSEE 2027 | Application Status Survey')} ·
              Status: {String(primaryCampaign?.status ?? 'draft')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              Bulk sending is locked by default until verified contacts pass E.164 normalization,
              opt-out suppression, and explicit administrator approval.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void patchDashboard(
                    { campaignAction: { action: 'pause' } },
                    'Campaign paused',
                  )
                }
              >
                Pause Queue
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void patchDashboard(
                    { campaignAction: { action: 'cancel' } },
                    'Campaign cancelled',
                  )
                }
              >
                Cancel Campaign
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  void patchDashboard(
                    { campaignAction: { action: 'approve_bulk' } },
                    'Administrator approval recorded (ready for authorized pilot)',
                  )
                }
              >
                Approve Campaign Launch
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" /> Interactive Bilingual Flow Simulator
            </CardTitle>
            <CardDescription>
              Test Hindi, English, Hinglish, buttons, deadlines, callbacks &amp; STOP safely in draft mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SIM_QUICK_TRIGGERS.map((q) => (
                <Button
                  key={q.label}
                  size="sm"
                  variant="outline"
                  disabled={simRunning}
                  onClick={() => void runSim(q.text, q.payloadId)}
                >
                  {q.label}
                </Button>
              ))}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSimState(undefined);
                  setSimTranscript([]);
                }}
              >
                Reset
              </Button>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3 text-xs">
              {simTranscript.length === 0 ? (
                <p className="text-muted-foreground">
                  Click any quick scenario above or type a parent message below.
                </p>
              ) : (
                simTranscript.map((item, idx) => (
                  <div
                    key={idx}
                    className={
                      item.role === 'parent'
                        ? 'ml-8 rounded-md bg-primary/10 p-2 text-right'
                        : 'mr-8 rounded-md bg-muted p-2 whitespace-pre-wrap'
                    }
                  >
                    <div>{item.text}</div>
                    {item.meta && (
                      <div className="mt-1 text-[10px] text-muted-foreground">
                        {item.meta}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void runSim(simInput);
              }}
            >
              <Input
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Type Hindi, Hinglish, or English parent message..."
              />
              <Button type="submit" size="sm" disabled={simRunning}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Knowledge Base & Tasks Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" /> Knowledge Base Governance
            </CardTitle>
            <CardDescription>
              Draft entries never reach parents as verified facts until approved.
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-64 space-y-2 overflow-y-auto text-xs">
            {(data?.knowledgeEntries ?? []).map((kb) => (
              <div
                key={String(kb.entry_key)}
                className="flex items-center justify-between rounded-md border p-2"
              >
                <div>
                  <div className="font-medium">{String(kb.title)}</div>
                  <div className="text-muted-foreground">{String(kb.category)}</div>
                </div>
                <Badge
                  variant={kb.approval_status === 'approved' ? 'default' : 'secondary'}
                >
                  {String(kb.approval_status)}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Counsellor Tasks &amp; Visit Requests</CardTitle>
          </CardHeader>
          <CardContent className="max-h-64 space-y-2 overflow-y-auto text-xs">
            {(data?.tasks ?? []).length === 0 ? (
              <p className="text-muted-foreground">No callbacks, visits or content tasks logged yet.</p>
            ) : (
              (data?.tasks ?? []).map((t) => (
                <div key={String(t.id)} className="rounded-md border p-2">
                  <div className="flex items-center justify-between font-medium">
                    <span>{String(t.task_type)}</span>
                    <Badge variant="outline">{String(t.status)}</Badge>
                  </div>
                  <div className="mt-1 text-muted-foreground">{String(t.summary)}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
