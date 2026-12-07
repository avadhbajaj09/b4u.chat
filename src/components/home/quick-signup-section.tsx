'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Calendar, CheckCircle2, ShieldCheck } from 'lucide-react';

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+65', label: '🇸🇬 +65' },
  { code: '+61', label: '🇦🇺 +61' },
  { code: '+49', label: '🇩🇪 +49' },
  { code: '+966', label: '🇸🇦 +966' },
  { code: '+33', label: '🇫🇷 +33' },
  { code: '+62', label: '🇮🇩 +62' },
];

export function QuickSignupSection() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');

  const handleContinue = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (fullName.trim()) params.set('name', fullName.trim());
    if (email.trim()) params.set('email', email.trim());
    const cleanPhone = phone.replace(/[^\d]/g, '');
    if (cleanPhone) params.set('phone', `${countryCode}${cleanPhone}`);
    const query = params.toString();
    router.push(query ? `/signup?${query}` : '/signup');
  };

  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-[#F9FAFF] to-[#EEF2FF]/70 p-6 shadow-sm sm:p-10 lg:grid-cols-12 lg:items-center lg:p-12">
          {/* Left Column */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-500" />
              7-Day Free Trial
            </span>

            <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.08]">
              Start growing on{' '}
              <span className="text-emerald-600">WhatsApp today</span>
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Sign up right here in 2 minutes and get the official WhatsApp Business API. Broadcast offers, automate replies with AI and sell more on WhatsApp.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {[
                'Official WhatsApp Business API and verification support',
                'Zero markup on Meta WhatsApp API conversation rates',
                'Broadcasts, chatbots, AI agents and Click-to-WhatsApp ads in one place',
                'Direct support on WhatsApp, live chat, and email',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-slate-200/80 pt-5 text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <ShieldCheck className="size-4 text-[#5E4BF4]" />
                Official Meta Cloud API
              </span>
              <span>&bull;</span>
              <span>Multi-Tenant Workspace Security</span>
              <span>&bull;</span>
              <span>0% Markup</span>
            </div>
          </div>

          {/* Right Column Form Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
              <div className="text-center">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Create your FREE B4U.chat account
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Takes 2 minutes. No credit card needed.
                </p>
              </div>

              <form onSubmit={handleContinue} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="quick-full-name" className="block text-xs font-semibold text-slate-700">
                    Full name
                  </label>
                  <input
                    id="quick-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="quick-email" className="block text-xs font-semibold text-slate-700">
                    Email
                  </label>
                  <input
                    id="quick-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="quick-phone" className="block text-xs font-semibold text-slate-700">
                    Phone Number
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="quick-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter phone number"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              </form>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                <p>
                  <Calendar className="mr-1 inline size-3.5 text-emerald-600" />
                  Prefer a walkthrough?{' '}
                  <Link href="/contact" className="font-semibold text-emerald-600 hover:underline">
                    Book a demo
                  </Link>
                </p>
                <p>
                  Need help? Reach us at{' '}
                  <a href="mailto:hello@b4u.chat" className="font-semibold text-[#5E4BF4] hover:underline">
                    hello@b4u.chat
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
