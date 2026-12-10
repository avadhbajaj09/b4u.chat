'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

interface SnapshotData {
  verification?: {
    authorized: boolean;
    reason?: string;
    userId?: string;
    accountId?: string;
    workspaceName?: string | null;
    ownerEmail?: string;
    wabaId?: string | null;
    phoneNumberId?: string | null;
    metaAppId?: string | null;
    verifiedDisplayPhone?: string | null;
    accessTokenReference?: string;
  };
  workspace: {
    automationName: string;
    automationIdentifier: string;
    authorizedWhatsappNumber: string;
    enabled: boolean;
    templateName: string;
    templateStatus: string;
    metaTemplateId: string | null;
    verifiedDisplayPhone: string | null;
  } | null;
  stats: {
    totalEnquiries: number;
    websiteRequests: number;
    pricingRequests: number;
    pendingDocuments: number;
    documentsReceived: number;
    supportTickets: number;
    humanHandovers: number;
  };
  leads: Array<{
    id?: string;
    conversationId: string | null;
    customerProfileName: string | null;
    customerWaId: string;
    storeName: string | null;
    storeLocation: string | null;
    leadStatus: string;
    documentStatus: string;
    documentsReceived: number;
    automationPaused: boolean;
    selectedButton: string | null;
  }>;
  documents: Array<{
    id: string;
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    review_status: string;
    signed_url: string | null;
    created_at: string;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    description: string | null;
    status: string;
    created_at: string;
  }>;
  kbEntries: Array<{
    id: string;
    entry_key: string;
    title: string;
    content_hi: string;
    source_url: string | null;
    verified: boolean;
  }>;
  errorLogs: Array<{
    id: string;
    event_type: string;
    severity: string;
    message: string;
    routing_ms: number | null;
    created_at: string;
  }>;
}

export function MedicalStoreDashboard() {
  const [data, setData] = useState<SnapshotData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');
  const [kbSource, setKbSource] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/medical-store/dashboard', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to load Medical Store workspace');
      } else {
        setData(json);
      }
    } catch {
      setError('Network error loading dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleProvisionOrSync = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/medical-store/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncOrCreateTemplate: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Verification/sync failed');
      } else {
        setData(json);
        toast.success('Account verified & template synced with Meta.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (next: boolean) => {
    setBusy(true);
    try {
      const res = await fetch('/api/medical-store/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_enabled', enabled: next }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Could not update activation status');
      } else {
        setData(json);
        toast.success(next ? 'Medical Store automation activated.' : 'Medical Store automation paused.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResumeConversation = async (conversationId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/medical-store/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resume_conversation', conversationId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to resume');
      } else {
        setData(json);
        toast.success('Automation resumed for conversation.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDocument = async (documentId: string, reviewStatus: 'verified' | 'rejected') => {
    setBusy(true);
    try {
      const res = await fetch('/api/medical-store/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_document', documentId, reviewStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Document update failed');
      } else {
        setData(json);
        toast.success(`Document marked ${reviewStatus}.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddKb = async () => {
    if (!kbTitle.trim() || !kbContent.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/medical-store/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_kb',
          title: kbTitle,
          contentHi: kbContent,
          sourceUrl: kbSource,
          verified: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to save KB entry');
      } else {
        setData(json);
        setKbTitle('');
        setKbContent('');
        setKbSource('');
        toast.success('Verified FSDA reference saved.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Access Restricted / Error
          </CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const v = data?.verification;
  const ws = data?.workspace;
  const stats = data?.stats;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Stethoscope className="h-6 w-6 text-primary" />
            Medical Store Website Automation
          </h1>
          <p className="text-sm text-muted-foreground">
            ID: <code>medical_store_website_up_v1</code> • Hindi • Asia/Kolkata • Scoped strictly to{' '}
            <strong>+918878933778</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
            <span className="text-sm font-medium">Automation</span>
            <Switch
              checked={Boolean(ws?.enabled)}
              disabled={busy}
              onCheckedChange={handleToggleEnabled}
            />
            <Badge variant={ws?.enabled ? 'default' : 'secondary'}>
              {ws?.enabled ? 'ACTIVE' : 'DRAFT / OFF'}
            </Badge>
          </div>
          <Button onClick={handleProvisionOrSync} disabled={busy} size="sm">
            <RefreshCw className={`mr-2 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            Verify Account & Sync Template
          </Button>
        </div>
      </div>

      {/* Verification & Template Card */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Account & Phone Isolation Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Authorized Status</span>
              <Badge variant={v?.authorized ? 'default' : 'destructive'}>
                {v?.authorized ? 'VERIFIED MATCH' : 'MISMATCH / BLOCKED'}
              </Badge>
            </div>
            {v?.reason && <p className="text-xs text-destructive">{v.reason}</p>}
            <div className="grid grid-cols-2 gap-1 text-xs">
              <span className="text-muted-foreground">Account Email:</span>
              <span>{v?.ownerEmail ?? '—'}</span>
              <span className="text-muted-foreground">Display Phone:</span>
              <span>{v?.verifiedDisplayPhone ?? ws?.authorizedWhatsappNumber ?? '—'}</span>
              <span className="text-muted-foreground">WABA ID:</span>
              <code>{v?.wabaId ?? '—'}</code>
              <span className="text-muted-foreground">Phone Number ID:</span>
              <code>{v?.phoneNumberId ?? '—'}</code>
              <span className="text-muted-foreground">Meta App ID:</span>
              <code>{v?.metaAppId ?? '—'}</code>
              <span className="text-muted-foreground">Token Ref:</span>
              <code>{v?.accessTokenReference ?? '—'}</code>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Meta Template Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Template Name</span>
              <code>{ws?.templateName ?? 'medical_website_request_update'}</code>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Actual Meta Status</span>
              <Badge variant={ws?.templateStatus === 'APPROVED' ? 'default' : 'secondary'}>
                {ws?.templateStatus ?? 'NOT_CREATED'}
              </Badge>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Meta Template ID:</span>
              <code>{ws?.metaTemplateId ?? 'Not submitted yet'}</code>
            </div>
            <p className="text-xs text-muted-foreground">
              Note: Activation stays blocked until Meta actually returns APPROVED status for{' '}
              <code>medical_website_request_update</code>.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Total Enquiries', stats?.totalEnquiries ?? 0],
          ['Website Requests', stats?.websiteRequests ?? 0],
          ['Pending Docs', stats?.pendingDocuments ?? 0],
          ['Docs Received', stats?.documentsReceived ?? 0],
          ['Support Tickets', stats?.supportTickets ?? 0],
          ['Human Handovers', stats?.humanHandovers ?? 0],
        ].map(([label, val]) => (
          <Card key={String(label)}>
            <CardHeader className="p-3 pb-1">
              <CardDescription className="text-xs">{label}</CardDescription>
            </CardHeader>
            <CardContent className="p-3 pt-0">
              <p className="text-2xl font-bold">{val}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="conversations">
        <TabsList>
          <TabsTrigger value="conversations">Recent Conversations</TabsTrigger>
          <TabsTrigger value="documents">Private Documents</TabsTrigger>
          <TabsTrigger value="tickets">Support Tickets</TabsTrigger>
          <TabsTrigger value="kb">Verified Rules KB</TabsTrigger>
          <TabsTrigger value="logs">Error & Latency Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="conversations" className="mt-4 space-y-2">
          {(data?.leads ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No enquiries yet.</p>
          )}
          {(data?.leads ?? []).map((lead, idx) => (
            <Card key={lead.id ?? idx}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <span>{lead.storeName || lead.customerProfileName || lead.customerWaId}</span>
                    <Badge variant="outline">{lead.leadStatus}</Badge>
                    {lead.automationPaused && <Badge variant="destructive">Paused (Handover)</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    WhatsApp: {lead.customerWaId} • City: {lead.storeLocation || '—'} • Docs:{' '}
                    {lead.documentStatus} ({lead.documentsReceived})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {lead.automationPaused && lead.conversationId && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleResumeConversation(lead.conversationId!)}
                    >
                      <Play className="mr-1 h-3 w-3" />
                      Resume Automation
                    </Button>
                  )}
                  {lead.conversationId && (
                    <Link
                      href={`/inbox?c=${encodeURIComponent(lead.conversationId)}`}
                      className={buttonVariants({ size: 'sm', variant: 'secondary' })}
                    >
                      Open Inbox
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="documents" className="mt-4 space-y-2">
          {(data?.documents ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No private documents uploaded yet.</p>
          )}
          {(data?.documents ?? []).map((doc) => (
            <Card key={doc.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    <FileCheck2 className="h-4 w-4 text-primary" />
                    <span>{doc.file_name}</span>
                    <Badge variant={doc.review_status === 'verified' ? 'default' : 'secondary'}>
                      {doc.review_status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {doc.mime_type} • {(doc.file_size_bytes / 1024).toFixed(1)} KB • Private Signed Access Only
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {doc.signed_url && (
                    <a
                      href={doc.signed_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: 'sm', variant: 'outline' })}
                    >
                      <ExternalLink className="mr-1 h-3 w-3" />
                      View (Signed)
                    </a>
                  )}
                  {doc.review_status === 'pending_review' && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => handleVerifyDocument(doc.id, 'verified')}
                    >
                      Mark Verified
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="tickets" className="mt-4 space-y-2">
          {(data?.tickets ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No support tickets logged.</p>
          )}
          {(data?.tickets ?? []).map((t) => (
            <Card key={t.id}>
              <CardContent className="space-y-1 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{t.subject}</span>
                  <Badge variant="outline">{t.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{t.description || '—'}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="kb" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Verified Regulatory / FSDA Entry</CardTitle>
              <CardDescription>
                Only verified entries stored here are shared inside Flow C1 (Government Rules).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Title (e.g. UP FSDA Website Display Requirements)"
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
              />
              <Textarea
                placeholder="Verified Hindi summary..."
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
              />
              <Input
                placeholder="Official source URL (optional)"
                value={kbSource}
                onChange={(e) => setKbSource(e.target.value)}
              />
              <Button size="sm" onClick={handleAddKb} disabled={busy}>
                Save Verified KB Entry
              </Button>
            </CardContent>
          </Card>

          {(data?.kbEntries ?? []).map((k) => (
            <Card key={k.id}>
              <CardContent className="space-y-1 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{k.title}</span>
                  <Badge>{k.verified ? 'Verified' : 'Draft'}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{k.content_hi}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="logs" className="mt-4 space-y-2">
          {(data?.errorLogs ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No errors logged.</p>
          )}
          {(data?.errorLogs ?? []).map((log) => (
            <Card key={log.id}>
              <CardContent className="flex items-center justify-between p-3 text-xs">
                <div>
                  <span className="font-medium">[{log.event_type}]</span> {log.message}
                </div>
                <Badge variant={log.severity === 'error' ? 'destructive' : 'secondary'}>
                  {log.severity}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
