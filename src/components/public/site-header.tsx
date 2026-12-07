'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Calendar, ChevronDown, Menu, X } from 'lucide-react';
import { B4uBrand } from '@/components/layout/b4u-brand';
import { cn } from '@/lib/utils';

export function SiteHeader() {
  const pathname = usePathname();
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setResourcesOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header
      className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur-md"
      onMouseLeave={() => setResourcesOpen(false)}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="text-slate-900">
          <B4uBrand variant="violet" />
        </Link>

        {/* Clean Minimal Desktop Nav */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <Link href="/pricing" className="transition-colors hover:text-[#5E4BF4]">
            Pricing
          </Link>
          <Link href="/features" className="transition-colors hover:text-[#5E4BF4]">
            Features
          </Link>
          <Link href="/marketplace" className="transition-colors hover:text-[#5E4BF4]">
            Integrations
          </Link>

          <div className="relative">
            <button
              type="button"
              aria-expanded={resourcesOpen}
              onMouseEnter={() => setResourcesOpen(true)}
              onClick={() => setResourcesOpen((v) => !v)}
              className="inline-flex items-center gap-1 transition-colors hover:text-[#5E4BF4]"
            >
              Resources <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', resourcesOpen && 'rotate-180')} />
            </button>

            {resourcesOpen && (
              <div className="absolute top-full left-0 mt-3 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                {[
                  { href: '/docs', label: 'Documentation' },
                  { href: '/marketplace', label: 'Integrations' },
                  { href: '/solutions', label: 'Solutions' },
                  { href: '/blog', label: 'Blog & Guides' },
                  { href: '/roadmap', label: 'Roadmap' },
                  { href: '/help', label: 'Help Center' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setResourcesOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-[#EEF2FF] hover:text-[#5E4BF4]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link href="/developers" className="transition-colors hover:text-[#5E4BF4]">
            API
          </Link>
          <Link href="/solutions" className="transition-colors hover:text-[#5E4BF4]">
            Solutions
          </Link>
        </nav>

        {/* Right CTAs */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
          >
            <Calendar className="h-3.5 w-3.5" /> Book Demo
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5E4BF4] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4E3CE0]"
          >
            Login <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium text-slate-700">
            <Link href="/features" className="rounded-lg px-3 py-2 hover:bg-slate-50">Features</Link>
            <Link href="/pricing" className="rounded-lg px-3 py-2 hover:bg-slate-50">Pricing</Link>
            <Link href="/marketplace" className="rounded-lg px-3 py-2 hover:bg-slate-50">Integrations</Link>
            <Link href="/solutions" className="rounded-lg px-3 py-2 hover:bg-slate-50">Solutions</Link>
            <Link href="/developers" className="rounded-lg px-3 py-2 hover:bg-slate-50">API</Link>
            <Link href="/docs" className="rounded-lg px-3 py-2 hover:bg-slate-50">Docs</Link>
          </div>
          <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <Link href="/contact" className="flex-1 rounded-xl border border-slate-200 py-2 text-center text-sm font-semibold text-slate-700">
              Book Demo
            </Link>
            <Link href="/login" className="flex-1 rounded-xl bg-[#5E4BF4] py-2 text-center text-sm font-semibold text-white">
              Login
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
