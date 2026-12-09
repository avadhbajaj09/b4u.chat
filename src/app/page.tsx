import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { WhatsAppSearchWidget } from '@/components/home/whatsapp-search-widget';
import { AiSuiteSection } from '@/components/home/ai-suite-section';
import { PricingPlansSection } from '@/components/public/pricing-plans';
import { TutorialsAndFaqs } from '@/components/home/tutorials-and-faqs';
import { QuickSignupSection } from '@/components/home/quick-signup-section';

export const metadata: Metadata = {
  title: 'B4U.chat — Official WhatsApp Business API Platform & CRM',
  description:
    'Send bulk WhatsApp campaigns, deploy AI chatbots, manage a shared team inbox & CRM, and automate WhatsApp workflows with 0% Meta API markup.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'B4U.chat — Official WhatsApp Business API Platform & CRM',
    description:
      'Market, Sell, Support, Automate. All On WhatsApp with 0% Meta API markup.',
    url: 'https://b4u.chat',
    siteName: 'b4u.chat',
    type: 'website',
  },
};

function MediaVideoBox({ src, label }: { src: string; label: string }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-[#5E4BF4]/15 bg-[#F3F1FF] p-3 sm:p-5">
      <video
        src={src}
        aria-label={label}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        className="w-full rounded-2xl bg-white shadow-sm"
      />
    </div>
  );
}

export default function LandingPage() {
  return (
    <PublicShell>
      {/* ── Clean Hero ─────────────────────────────────────────────────── */}
      <section className="pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold text-slate-700">
            <span className="size-2 rounded-full bg-emerald-500" />
            Official WhatsApp Business API &bull; 0% Meta Markup
          </div>

          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
            Market, Sell, Support, Automate.
            <span className="mt-1 block text-[#5E4BF4]">All On WhatsApp.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg">
            Send bulk WhatsApp campaigns, deploy AI chatbots, and manage leads from one shared team inbox with 0% markup on Meta rates.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#5E4BF4] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition-colors hover:bg-[#4E3CE0]"
            >
              Get started free <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
            >
              Book a demo
            </Link>
          </div>
        </div>
      </section>

      {/* ── Interactive WhatsApp Custom Message Search Box ──────────────── */}
      <section className="pb-20 pt-4">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <WhatsAppSearchWidget />
        </div>
      </section>

      {/* ── Everything you need to grow on WhatsApp ────────────────────── */}
      <section id="features" className="border-t border-slate-100 py-20">
        <div className="mx-auto max-w-6xl space-y-24 px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Everything you need to grow on{' '}
              <span className="text-[#5E4BF4]">WhatsApp</span>
            </h2>
          </div>

          {/* #Marketing — Bulk WhatsApp Campaigns */}
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xs font-bold text-[#5E4BF4]">#Marketing</span>
              <h3 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                Bulk WhatsApp Campaigns
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Send bulk WhatsApp messages and carousel campaigns using the official WhatsApp Business API, with real time analytics and scheduling.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  'Send text, images, videos, documents, and swipeable carousel templates',
                  'Upload your contacts from Excel or CSV in a few clicks',
                  'Add quick reply, website, call, and WhatsApp form buttons inside messages',
                  'Official WhatsApp Business API with Meta pricing and zero markup',
                  'Track sent, delivered, read, replied, and failed messages in real time',
                  'Schedule campaigns and retarget contacts by message status',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#5E4BF4]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7">
              <MediaVideoBox
                src="/media/home/whatsapp-bulk-broadcasting.webm"
                label="Bulk WhatsApp Campaigns animation"
              />
            </div>
          </div>

          {/* #Sales — AI WhatsApp Chatbot */}
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <MediaVideoBox
                src="/media/home/whatsapp-ai-chatbot.webm"
                label="AI WhatsApp Chatbot animation"
              />
            </div>
            <div className="order-1 lg:order-2 lg:col-span-5">
              <span className="text-xs font-bold text-[#5E4BF4]">#Sales</span>
              <h3 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                AI WhatsApp Chatbot
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Automate customer conversations, qualify leads, and book appointments using AI powered WhatsApp chatbots trained on your business data.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  'Create no code AI chatbots using your business data or drag and drop builder',
                  'Automatically qualify WhatsApp leads from Facebook and Instagram ads',
                  'Reply instantly to customer queries, qualify leads, and book appointments 24/7',
                  'Use advanced automation with Google Sheets, webhooks, time delays, and WhatsApp forms',
                  'Automatically route qualified chats to your team when needed',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#5E4BF4]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* #Support — WhatsApp Team Inbox & CRM */}
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xs font-bold text-[#5E4BF4]">#Support</span>
              <h3 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                WhatsApp Team Inbox &amp; CRM
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Manage WhatsApp leads, customer conversations, and your whole team from one shared inbox and built-in WhatsApp CRM, on one WhatsApp number.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  'Manage sales, support, and operations teams from one centralized WhatsApp inbox',
                  'Capture and manage all your WhatsApp leads from first message to final conversion',
                  'Assign, transfer, and distribute chats automatically between team members',
                  'Let multiple team members manage customers from one WhatsApp number',
                  'Track follow ups, notes, tags, and team activity in real time',
                  'Keep using the WhatsApp Business App on the same number with coexistence',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#5E4BF4]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7">
              <MediaVideoBox
                src="/media/home/live-chat.webm"
                label="WhatsApp Team Inbox and CRM animation"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── #Automation: Set it up once. Let it run forever. ───────────── */}
      <section className="border-t border-slate-100 bg-slate-50/50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold text-[#5E4BF4]">#Automation</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Set it up once. Let it run forever.
            </h2>
          </div>

          {/* Top 2 Cards */}
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Facebook &amp; Instagram Lead Ads &rarr; WhatsApp
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Automatically send a WhatsApp message the moment someone submits your Facebook or Instagram lead form, so you can qualify and convert leads before competitors reach them.
                </p>
              </div>
              <div className="mt-5 overflow-hidden rounded-2xl bg-[#F5F3FF] p-3">
                <Image
                  src="/media/home/lead-ads-whatsapp.webp"
                  alt="Facebook and Instagram Lead Ads to WhatsApp flow"
                  width={768}
                  height={540}
                  className="h-auto w-full rounded-xl object-contain"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  WhatsApp API Integration
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Trigger WhatsApp messages from your website, app, or CRM with a simple REST API (Python, PHP, Node.js), or connect Zapier, Pabbly, and n8n.
                </p>
              </div>
              <div className="mt-5 overflow-hidden rounded-2xl bg-[#F5F3FF] p-3">
                <Image
                  src="/media/home/whatsapp-api-integration.webp"
                  alt="WhatsApp REST API integration workflow"
                  width={768}
                  height={540}
                  className="h-auto w-full rounded-xl object-contain"
                />
              </div>
            </div>
          </div>

          {/* Bottom 3 Animated Cards */}
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  WhatsApp Drip Campaigns &amp; Follow-ups
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Send automated WhatsApp follow-up messages on scheduled days to nurture leads and increase conversions.
                </p>
              </div>
              <div className="mt-4">
                <MediaVideoBox
                  src="/media/home/whatsapp-drip-campaign.webm"
                  label="WhatsApp Drip Campaigns animation"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Reminder Automation
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Automatically send payment reminders, follow ups, birthday wishes, and appointment alerts on WhatsApp.
                </p>
              </div>
              <div className="mt-4">
                <MediaVideoBox
                  src="/media/home/reminder-automation.webm"
                  label="Reminder Automation animation"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Google Sheets &amp; Forms Automation
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Send WhatsApp messages from Google Sheets or automatically trigger messages when someone submits a Google Form.
                </p>
              </div>
              <div className="mt-4">
                <MediaVideoBox
                  src="/media/home/google-sheet-automation.webm"
                  label="Google Sheets and Forms Automation animation"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Collect leads and accept payments, inside WhatsApp. ────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Collect leads and accept payments,{' '}
              <span className="text-[#5E4BF4]">inside WhatsApp.</span>
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">WhatsApp Flows</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Capture leads, book appointments, and collect customer details with interactive WhatsApp forms directly inside the chat, without redirects or external links.
                </p>
              </div>
              <div className="mt-5 overflow-hidden rounded-2xl bg-[#F5F3FF] p-3">
                <Image
                  src="/media/home/whatsapp-flows.webp"
                  alt="WhatsApp Flows interactive form screens"
                  width={768}
                  height={620}
                  className="h-auto w-full rounded-xl object-contain"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">WhatsApp Payments</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Share payment instructions inside WhatsApp and collect payments using our two supported payment methods: Bank Transfer and UPI.
                </p>
              </div>
              <div className="mt-5 overflow-hidden rounded-2xl bg-[#F5F3FF] p-3">
                <Image
                  src="/media/home/whatsapp-payments.webp"
                  alt="WhatsApp Payments checkout experience"
                  width={768}
                  height={500}
                  className="h-auto w-full rounded-xl object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── AI Suite: Meet Your AI Team for WhatsApp Marketing ────────── */}
      <AiSuiteSection />

      {/* ── Pricing: 14 Days Free, 6 Months ($80) & 1 Year ($120) ──────── */}
      <PricingPlansSection showHeader id="pricing" />

      {/* ── Start with a 14-day free trial / Go live in 3 steps ────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 rounded-3xl border border-slate-200 bg-slate-50/70 p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
                Start with a 14-day free trial.
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                No credit card required. Try B4U.chat free for 14 days — then $80 USD for 6 months or $120 USD for 1 year via Bank Transfer or UPI.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/signup"
                  className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Get started free
                </Link>
                <Link
                  href="/contact"
                  className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:border-[#5E4BF4]"
                >
                  Book a demo
                </Link>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5E4BF4]">
                Go live in 3 steps
              </p>
              {[
                {
                  step: '1',
                  title: 'Create your free account',
                  desc: 'Sign up in 1 minute. No credit card needed.',
                },
                {
                  step: '2',
                  title: 'Connect your WhatsApp number',
                  desc: "Link your number through Meta's official signup, or keep using the WhatsApp Business App with coexistence.",
                },
                {
                  step: '3',
                  title: 'Send your first campaign',
                  desc: 'Upload contacts from Excel or CSV, pick a template message, and send bulk WhatsApp messages.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#EEF2FF] text-sm font-bold text-[#5E4BF4]">
                    {item.step}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Trusted Banner (Clean, No Invented Quotes) ─────────────────── */}
      <section className="py-10 text-center">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Trusted by businesses across industries.
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            E-commerce &bull; Retail &bull; Real Estate &bull; Healthcare &bull; Education &bull; Agencies
          </p>
        </div>
      </section>

      {/* ── Tutorials & FAQs ───────────────────────────────────────────── */}
      <TutorialsAndFaqs />

      {/* ── Quick Signup Card ─────────────────────────────────────────── */}
      <QuickSignupSection />
    </PublicShell>
  );
}
