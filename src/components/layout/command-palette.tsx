'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Bot,
  Calendar,
  Code2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Plug,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Target,
  Users,
  Workflow,
  BarChart3,
  Zap,
  X,
} from 'lucide-react';

interface CommandItem {
  label: string;
  group: string;
  href: string;
  icon: typeof LayoutDashboard;
  keywords?: string;
}

const COMMAND_ITEMS: CommandItem[] = [
  { label: 'Overview Dashboard', group: 'Workspace', href: '/dashboard', icon: LayoutDashboard, keywords: 'home kpis' },
  { label: 'Inbox (Team Chats)', group: 'Communication', href: '/inbox', icon: MessageSquare, keywords: 'messages whatsapp chat' },
  { label: 'Contacts', group: 'CRM', href: '/contacts', icon: Users, keywords: 'customers csv' },
  { label: 'Leads', group: 'CRM', href: '/leads', icon: Target },
  { label: 'Sales Pipelines (Kanban)', group: 'CRM', href: '/pipelines', icon: Target, keywords: 'deals crm' },
  { label: 'Campaigns / Broadcasts', group: 'Marketing', href: '/broadcasts', icon: Megaphone },
  { label: 'WhatsApp Templates', group: 'Marketing', href: '/templates', icon: FileText },
  { label: 'AI Agents & Knowledge', group: 'Automation & AI', href: '/agents', icon: Bot, keywords: 'playground' },
  { label: 'Visual Flows', group: 'Automation & AI', href: '/flows', icon: Workflow },
  { label: 'Automations & Rules', group: 'Automation & AI', href: '/automations', icon: Zap },
  { label: 'Commerce (Discovery)', group: 'Growth & Revenue', href: '/commerce', icon: ShoppingBag, keywords: 'shopify woocommerce' },
  { label: 'Payments (Discovery)', group: 'Growth & Revenue', href: '/payments', icon: CreditCard, keywords: 'stripe razorpay' },
  { label: 'Bookings (Discovery)', group: 'Growth & Revenue', href: '/bookings', icon: Calendar },
  { label: 'Growth Tools & QR Links', group: 'Growth & Revenue', href: '/growth-tools', icon: Sparkles, keywords: 'qr wa.me' },
  { label: 'Analytics Hub', group: 'Platform', href: '/analytics', icon: BarChart3 },
  { label: 'Integrations & MCP', group: 'Platform', href: '/integrations', icon: Plug, keywords: 'google sheets codex' },
  { label: 'Developer Console', group: 'Platform', href: '/developer-console', icon: Code2, keywords: 'api webhooks' },
  { label: 'Notifications', group: 'Workspace', href: '/notifications', icon: Bell },
  { label: 'WhatsApp Connection Settings', group: 'Settings', href: '/settings?tab=whatsapp', icon: Settings },
  { label: 'API Keys Settings', group: 'Settings', href: '/settings?tab=api', icon: Settings },
  { label: 'Team Members & Roles', group: 'Settings', href: '/settings?tab=members', icon: Settings },
  { label: 'Billing & Wallet', group: 'Settings', href: '/settings?tab=billing', icon: Settings },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ITEMS;
    return COMMAND_ITEMS.filter((item) =>
      `${item.label} ${item.group} ${item.keywords ?? ''}`.toLowerCase().includes(q),
    );
  }, [query]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
        aria-label="Open command palette"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Quick jump...</span>
        <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-background/70 p-4 pt-20 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to module, settings, or tool..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close command palette"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No matching destinations</p>
              ) : (
                results.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-foreground">
                      <item.icon className="h-4 w-4 text-primary" />
                      {item.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{item.group}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
