import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Code2, KeyRound, Terminal, Webhook } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Developers, REST API & MCP Server',
  description:
    'Build on B4U.chat using the versioned REST API (/api/v1), scoped API keys, HMAC-SHA256 webhooks, and our official Model Context Protocol (MCP) server.',
  alternates: { canonical: '/developers' },
};

const API_ENDPOINTS = [
  { method: 'GET', path: '/api/v1/me', desc: 'Inspect authenticated workspace and scoped key permissions.' },
  { method: 'GET / POST', path: '/api/v1/contacts', desc: 'List, search, or upsert deduplicated CRM contacts.' },
  { method: 'GET', path: '/api/v1/conversations', desc: 'Retrieve active conversations and customer service windows.' },
  { method: 'GET / POST', path: '/api/v1/messages', desc: 'Fetch conversation history or send WhatsApp text & template messages.' },
  { method: 'GET / POST', path: '/api/v1/broadcasts', desc: 'Inspect and trigger WhatsApp template broadcasts.' },
  { method: 'GET / POST', path: '/api/v1/webhooks', desc: 'Register and manage outbound webhook endpoints.' },
];

export default function DevelopersPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-800 bg-[#0F172A] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#C4B5FD]">
              <Code2 className="h-3.5 w-3.5" /> B4U Developers
            </span>
            <h1
              className="mt-4 font-display font-bold tracking-[-0.03em] text-white"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              REST API, Signed Webhooks &amp; Official MCP Server
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
              Automate messaging, sync CRM contacts, and connect AI agents like Codex, Claude, Cursor, and Gemini directly to your workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <RolloverButton href="/settings?tab=api" variant="primary">
                Manage API Keys <ArrowRight className="h-4 w-4" />
              </RolloverButton>
              <RolloverButton href="/docs" variant="glass">
                Read Documentation
              </RolloverButton>
            </div>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1140px] space-y-12 px-4 sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Versioned REST API (`/api/v1`)</h2>
            <p className="mt-2 text-sm text-slate-600">
              Authenticate requests with a workspace-scoped Bearer token created in <Link href="/settings?tab=api" className="font-semibold text-[#5E4BF4] underline">Settings → API Keys</Link>.
            </p>
            <div className="mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-white">
              <div className="divide-y divide-slate-200">
                {API_ENDPOINTS.map((ep) => (
                  <div key={ep.path} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-[#5E4BF4]/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#5E4BF4]">
                        {ep.method}
                      </span>
                      <code className="font-mono text-sm font-semibold text-slate-900">{ep.path}</code>
                    </div>
                    <p className="text-sm text-slate-600">{ep.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div id="mcp" className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[24px] border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-5 w-5 text-[#5E4BF4]" />
                <h2 className="font-display text-xl font-bold text-slate-900">Official MCP Server</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Included in <code>mcp-server/</code>. Gives Codex, Claude, Cursor, and Gemini-based agents typed tools to read chats, reply, submit Meta templates, and send broadcasts with explicit permission flags.
              </p>
              <pre className="mt-4 overflow-x-auto rounded-2xl bg-[#0F172A] p-4 text-xs text-slate-100">
{`[mcp_servers.b4u]
command = "node"
args = ["/path/to/b4u.chat/mcp-server/dist/index.js"]
env_vars = ["WACRM_BASE_URL", "WACRM_API_KEY"]`}
              </pre>
            </div>

            <div id="webhooks" className="rounded-[24px] border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2.5">
                <Webhook className="h-5 w-5 text-[#5E4BF4]" />
                <h2 className="font-display text-xl font-bold text-slate-900">HMAC-Signed Webhooks &amp; Scoped Keys</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Every outbound webhook is validated against SSRF rules and signed with HMAC-SHA256 so your backend (or n8n / Make / Zapier) can verify authenticity.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-800">
                <li className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-600" /> Granular API scopes per workspace key
                </li>
                <li className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-600" /> Role-based enforcement on key creation
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
