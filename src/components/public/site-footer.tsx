import Link from 'next/link';
import { B4uBrand } from '@/components/layout/b4u-brand';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-6xl px-4 pt-14 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex text-slate-900">
              <B4uBrand variant="violet" />
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-500">
              B4U.chat is an official WhatsApp Business API platform for bulk messaging, AI chatbots, team inbox and automation.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/#features" className="hover:text-[#5E4BF4]">Features</Link></li>
              <li><Link href="/solutions" className="hover:text-[#5E4BF4]">Use Cases</Link></li>
              <li><Link href="/#tutorials" className="hover:text-[#5E4BF4]">Tutorials</Link></li>
              <li><Link href="/pricing" className="hover:text-[#5E4BF4]">Pricing</Link></li>
              <li><Link href="/developers" className="hover:text-[#5E4BF4]">B4U API</Link></li>
              <li><Link href="/marketplace" className="hover:text-[#5E4BF4]">Integrations</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Free Tools</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/marketplace#whatsapp-tools" className="hover:text-[#5E4BF4]">WhatsApp Link Generator</Link></li>
              <li><Link href="/marketplace#whatsapp-tools" className="hover:text-[#5E4BF4]">WhatsApp QR Code Generator</Link></li>
              <li><Link href="/features" className="hover:text-[#5E4BF4]">Features Directory</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Legal</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/terms" className="hover:text-[#5E4BF4]">Terms and Conditions</Link></li>
              <li><Link href="/privacy" className="hover:text-[#5E4BF4]">Privacy Policy</Link></li>
              <li><Link href="/security" className="hover:text-[#5E4BF4]">Security</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/contact" className="hover:text-[#5E4BF4]">Contact Us</Link></li>
              <li><Link href="/help" className="hover:text-[#5E4BF4]">Help Center</Link></li>
              <li>
                <a href="mailto:hello@b4u.chat" className="hover:text-[#5E4BF4]">
                  hello@b4u.chat
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Clean Brand Wordmark */}
        <div className="mt-12 select-none overflow-hidden text-center">
          <span className="font-display text-6xl font-extrabold tracking-tight text-slate-900 sm:text-8xl">
            b4u<span className="text-[#5E4BF4]">.chat</span>
          </span>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} b4u.chat. All rights reserved.</p>
          <p>Official WhatsApp Business Cloud API &bull; 0% Markup</p>
        </div>
      </div>
    </footer>
  );
}
