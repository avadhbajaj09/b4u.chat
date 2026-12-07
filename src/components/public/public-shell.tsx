import type { ReactNode } from 'react';
import { MessageCircle } from 'lucide-react';
import { SiteHeader } from './site-header';
import { SiteFooter } from './site-footer';

const ADMIN_WA_URL = 'https://wa.me/918878933778?text=Hi%20B4U.chat%2C%20I%20would%20like%20to%20know%20more.';

export function PublicShell({
  children,
}: {
  children: ReactNode;
  heroBleed?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 selection:bg-[#5E4BF4] selection:text-white">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />

      {/* Floating WhatsApp Direct Chat Button */}
      <a
        href={ADMIN_WA_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with B4U on WhatsApp"
        className="fixed right-5 bottom-5 z-40 flex size-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_rgba(37,211,102,0.45)] transition-transform duration-200 hover:scale-105"
      >
        <MessageCircle className="size-6 fill-white" />
      </a>
    </div>
  );
}
