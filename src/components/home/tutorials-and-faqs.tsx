'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AccordionItem } from '@/components/motion/primitives';
import { cn } from '@/lib/utils';

type TutorialCategory =
  | 'All'
  | 'Bulk Messaging'
  | 'Chatbot'
  | 'WhatsApp CRM'
  | 'WhatsApp Automation'
  | 'WhatsApp API Setup'
  | 'Fix Common WhatsApp API Issues';

const CATEGORIES: TutorialCategory[] = [
  'All',
  'Bulk Messaging',
  'Chatbot',
  'WhatsApp CRM',
  'WhatsApp Automation',
  'WhatsApp API Setup',
  'Fix Common WhatsApp API Issues',
];

const GUIDES: Array<{
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<TutorialCategory, 'All'>;
  image: string;
}> = [
  {
    id: '01-whatsapp-api-no-coding',
    title: 'Get WhatsApp Business API Fast Without Coding',
    subtitle: 'Connect API, configure templates, and start messaging in minutes.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/01-whatsapp-business-api-no-coding.webp',
  },
  {
    id: '02-connect-app-plus-api',
    title: 'Connect WhatsApp Business App with Cloud API',
    subtitle: 'Run both your WhatsApp Business App and Cloud API side-by-side.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/02-connect-whatsapp-business-app-api.webp',
  },
  {
    id: '03-bulk-whatsapp-official-api',
    title: 'Bulk WhatsApp Messages with Official API',
    subtitle: 'Broadcast template campaigns safely with Meta pricing and zero markup.',
    category: 'Bulk Messaging',
    image: '/media/tutorials/03-bulk-whatsapp-messaging-official-api.webp',
  },
  {
    id: '04-whatsapp-bulk-business-app',
    title: 'WhatsApp Bulk Messaging for Broadcast Lists',
    subtitle: 'Segment customers, leads, and members to send targeted offers.',
    category: 'Bulk Messaging',
    image: '/media/tutorials/04-bulk-messaging-whatsapp-business-app.webp',
  },
  {
    id: '05-increase-messaging-limits',
    title: 'Increase WhatsApp API Messaging Limits',
    subtitle: 'Scale seamlessly from 1K to 10K, 100K, and unlimited daily messages.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/05-increase-whatsapp-messaging-limits.webp',
  },
  {
    id: '06-whatsapp-ai-chatbot',
    title: 'WhatsApp AI Chatbot — Sell & Support 24/7',
    subtitle: 'Auto-reply, recommend products, book services, and qualify leads nonstop.',
    category: 'Chatbot',
    image: '/media/tutorials/06-whatsapp-ai-chatbot-sell-24-7.webp',
  },
  {
    id: '07-whatsapp-crm',
    title: 'WhatsApp CRM — Manage Leads & Sales Pipeline',
    subtitle: 'Move contacts smoothly from New Lead to Converted inside one workspace.',
    category: 'WhatsApp CRM',
    image: '/media/tutorials/07-whatsapp-crm-leads-sales.webp',
  },
  {
    id: '08-facebook-leads-whatsapp',
    title: 'Facebook Leads to WhatsApp Auto Follow-Up',
    subtitle: 'Message leads the moment they submit your Facebook or Instagram ad form.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/08-facebook-leads-to-whatsapp.webp',
  },
  {
    id: '09-drip-campaigns',
    title: 'Automatic WhatsApp Follow-Ups & Drip Campaigns',
    subtitle: 'Schedule Day 1, Day 3, and Day 7 sequences automatically.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/09-whatsapp-follow-up-drip-campaigns.webp',
  },
  {
    id: '10-whatsapp-flows-smart-forms',
    title: 'WhatsApp Flows & Smart In-Chat Forms',
    subtitle: 'Collect details, book appointments, and confirm services inside WhatsApp.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/10-whatsapp-flows-smart-forms.webp',
  },
  {
    id: '11-google-sheets-whatsapp',
    title: 'Google Sheets + WhatsApp Auto Messages',
    subtitle: 'Trigger personalized messages whenever rows are added or updated.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/11-google-sheets-whatsapp-automation.webp',
  },
  {
    id: '12-google-forms-whatsapp',
    title: 'Google Forms + WhatsApp Instant Replies',
    subtitle: 'Send automated confirmations the second someone submits a Google Form.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/12-google-forms-whatsapp-automation.webp',
  },
  {
    id: '13-payment-reminders',
    title: 'WhatsApp Payment Reminders — Get Paid Faster',
    subtitle: 'Automate invoice due reminders with instant one-tap Pay Now links.',
    category: 'WhatsApp Automation',
    image: '/media/tutorials/13-whatsapp-payment-reminders.webp',
  },
  {
    id: '14-whatsapp-python-api',
    title: 'WhatsApp + Python API Message Automation',
    subtitle: 'Integrate transactional WhatsApp messaging directly from your backend.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/14-whatsapp-python-messaging.webp',
  },
  {
    id: '15-meta-business-verification',
    title: 'Verify Facebook Business Manager Step by Step',
    subtitle: 'Prepare business details and registration documents for fast verification.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/15-meta-business-verification.webp',
  },
  {
    id: '16-whatsapp-api-payment-method',
    title: 'Add Payment Method in WhatsApp API',
    subtitle: 'Enable billing in Business Manager to activate paid conversation templates.',
    category: 'WhatsApp API Setup',
    image: '/media/tutorials/16-whatsapp-api-payment-method.webp',
  },
  {
    id: '17-marketing-vs-utility-templates',
    title: 'WhatsApp Marketing vs Utility Templates',
    subtitle: 'Choose the right Meta template category for promotions vs order updates.',
    category: 'Fix Common WhatsApp API Issues',
    image: '/media/tutorials/17-whatsapp-marketing-vs-utility-templates.webp',
  },
  {
    id: '18-message-delivery-troubleshooting',
    title: 'Fix WhatsApp Message Delivery Issues',
    subtitle: 'Diagnose setup checks, template limits, and delivery errors quickly.',
    category: 'Fix Common WhatsApp API Issues',
    image: '/media/tutorials/18-whatsapp-message-delivery-troubleshooting.webp',
  },
  {
    id: '19-ai-automation-platform-overview',
    title: 'WhatsApp AI Automation, CRM & Chatbot Setup',
    subtitle: 'Combine marketing, CRM, chatbots, and business flows in one hub.',
    category: 'Chatbot',
    image: '/media/tutorials/19-whatsapp-ai-automation-platform-overview.webp',
  },
];

const FAQS = [
  {
    q: 'What is B4U.chat?',
    a: 'B4U.chat is an official WhatsApp Business API platform for bulk messaging, AI chatbots, shared team inbox, CRM pipelines, and automation workflows — with 0% Meta API markup.',
  },
  {
    q: 'What is the WhatsApp Business API, and how is it different from the WhatsApp Business App?',
    a: 'The WhatsApp Business App is built for solo phone usage, while the Official WhatsApp Business Cloud API enables multi-agent shared inboxes, approved template broadcasts, AI chatbots, webhooks, and CRM automations at scale.',
  },
  {
    q: 'Is the WhatsApp Business API free or paid?',
    a: 'Meta charges per-conversation/message fees based on template category (Marketing, Utility, Authentication) and recipient country. B4U.chat adds 0% markup on top of Meta’s official rates.',
  },
  {
    q: 'How much does B4U.chat cost?',
    a: 'Start with a 14-day free trial. After that, choose $80 USD for 6 months or $100 USD for 1 year, with 0% markup on Meta WhatsApp API conversation charges. Only two payment methods are accepted: Bank Transfer and UPI.',
  },
  {
    q: 'How do I get the WhatsApp Business API?',
    a: 'Sign up on B4U.chat and connect your number in minutes via 1-click Facebook Embedded Signup or Direct API Credentials in Settings → WhatsApp.',
  },
  {
    q: 'Can I use the WhatsApp Business App and the API on the same number (coexistence)?',
    a: 'Yes! Meta Embedded Signup supports Coexistence Mode ("Use Existing WhatsApp Business Number") so eligible numbers can work in both the WhatsApp Business mobile app and B4U Cloud API.',
  },
  {
    q: 'How many WhatsApp messages can I send per day?',
    a: 'New accounts typically start at 250 business-initiated conversations per 24 hours and scale to 1,000, 10,000, 100,000, or Unlimited as your quality rating stays healthy and business verification is completed.',
  },
  {
    q: 'Can I send bulk WhatsApp messages without getting banned?',
    a: 'Yes, when using Meta-approved templates through the Official Cloud API with opted-in contacts and B4U’s built-in opt-out exclusions.',
  },
  {
    q: 'Which countries does B4U.chat work in?',
    a: 'B4U.chat works globally wherever Meta’s Official WhatsApp Business Cloud API is supported.',
  },
  {
    q: 'Is B4U.chat an alternative to AiSensy, Wati, Interakt or DoubleTick?',
    a: 'Yes — B4U.chat gives you official Cloud API broadcasts, AI agents, visual flows, team inbox, CRM pipelines, and REST/MCP APIs with 0% Meta API markup.',
  },
  {
    q: 'What kind of support does B4U.chat provide?',
    a: 'We provide direct WhatsApp onboarding support, setup documentation, interactive feature guides, and email assistance at hello@b4u.chat.',
  },
];

export function TutorialsAndFaqs() {
  const [selected, setSelected] = useState<TutorialCategory>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const visibleGuides = useMemo(() => {
    if (selected === 'All') return GUIDES;
    return GUIDES.filter((g) => g.category === selected);
  }, [selected]);

  const selectCategory = (cat: TutorialCategory) => {
    setSelected(cat);
    setActiveIndex(0);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const scrollByCard = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard ? firstCard.offsetWidth + 20 : 360;
    const nextIndex =
      direction === 'next'
        ? Math.min(activeIndex + 1, Math.max(visibleGuides.length - 1, 0))
        : Math.max(activeIndex - 1, 0);
    setActiveIndex(nextIndex);
    el.scrollBy({
      left: direction === 'next' ? cardWidth : -cardWidth,
      behavior: 'smooth',
    });
  };

  const jumpToCard = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const target = el.children[idx] as HTMLElement | undefined;
    if (target) {
      setActiveIndex(idx);
      el.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* ── Visual Feature & Workflow Carousel ────────────────────────── */}
      <section id="tutorials" className="border-t border-slate-100 bg-slate-50/70 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Not sure how to do something?{' '}
              <span className="text-[#5E4BF4]">Explore what you can automate on B4U.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
              Browse all {GUIDES.length} WhatsApp API workflows for bulk campaigns, AI chatbots, CRM pipelines, Google Sheets, verification, and payment reminders.
            </p>
          </div>

          {/* Filter Pills + Carousel Controls */}
          <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategory(cat)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    selected === cat
                      ? 'bg-[#5E4BF4] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-[#5E4BF4] hover:text-[#5E4BF4]',
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {visibleGuides.length > 1 && (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollByCard('prev')}
                  aria-label="Previous carousel slide"
                  className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCard('next')}
                  aria-label="Next carousel slide"
                  className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
                >
                  <ChevronRight className="size-5" />
                </button>
              </div>
            )}
          </div>

          {/* Horizontal Carousel Track */}
          <div className="relative mt-8">
            <div
              ref={trackRef}
              role="region"
              aria-label="WhatsApp API workflow carousel"
              className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {visibleGuides.map((item) => (
                <article
                  key={item.id}
                  className="flex w-full shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-[#5E4BF4]/50 hover:shadow-md sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.84rem)]"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <span className="w-fit rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5E4BF4]">
                      {item.category}
                    </span>
                    <h3 className="mt-2.5 text-base font-bold leading-snug text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {item.subtitle}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {/* Carousel Dots */}
            {visibleGuides.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                {visibleGuides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToCard(idx)}
                    aria-label={`Go to slide ${idx + 1}: ${item.title}`}
                    className={cn(
                      'h-2 rounded-full transition-all',
                      activeIndex === idx
                        ? 'w-6 bg-[#5E4BF4]'
                        : 'w-2 bg-slate-300 hover:bg-slate-400',
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── FAQs Section ──────────────────────────────────────────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Have questions? <span className="text-[#5E4BF4]">We have answers.</span>
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Everything you need to know about pricing, setup and getting started with B4U.chat.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((faq, idx) => (
              <AccordionItem
                key={faq.q}
                question={faq.q}
                answer={faq.a}
                defaultOpen={idx === 0}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
