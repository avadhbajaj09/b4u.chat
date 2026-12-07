'use client';

import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { FadeUp } from '@/components/motion/primitives';

const SCENARIOS = [
  {
    role: 'E-commerce Founder',
    image: '/images/redesign/ecommerce-founder.webp',
    href: '/solutions/ecommerce',
    desc: 'Example use case: Automate order alerts, COD confirmation prompts, and shopper follow-ups in one inbox.',
  },
  {
    role: 'Restaurant Owner',
    image: '/images/redesign/local-business-owner.webp',
    href: '/solutions/restaurants',
    desc: 'Example use case: Reply instantly to menu and table inquiries during peak hours and share weekend specials.',
  },
  {
    role: 'Digital Marketing Agency',
    image: '/images/redesign/agency-founder.webp',
    href: '/solutions/marketing-agencies',
    desc: 'Example use case: Manage client workspaces with RBAC permissions and 0% Meta API markup.',
  },
  {
    role: 'Fitness Studio Owner',
    image: '/images/redesign/service-professional.webp',
    href: '/solutions/fitness',
    desc: 'Example use case: Follow up automatically with trial members and coordinate class updates on WhatsApp.',
  },
  {
    role: 'Independent Developer',
    image: '/images/redesign/developer-workspace.webp',
    href: '/developers',
    desc: 'Example use case: Connect apps via /api/v1 REST endpoints, HMAC webhooks, and the official MCP server.',
  },
  {
    role: 'Retail Business Owner',
    image: '/images/redesign/retail-owner.webp',
    href: '/solutions/retail',
    desc: 'Example use case: Turn counter QR scans into opted-in repeat shoppers with compliant broadcasts.',
  },
];

export function ScenariosCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByCard = (dir: -1 | 1) => {
    trackRef.current?.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  return (
    <section className="bg-[#F6F5F3] py-20 sm:py-24">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <FadeUp>
            <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
              Example Business Scenarios
            </span>
            <h2
              className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
              style={{ fontSize: 'clamp(2rem, 3.8vw, 3.35rem)', lineHeight: 1.08 }}
            >
              Designed for real teams across industries
            </h2>
          </FadeUp>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Previous scenarios"
              className="flex size-11 items-center justify-center rounded-full border border-[#E6E0D9] bg-white text-[#121212] transition-colors hover:border-[#C34B0B] hover:text-[#C34B0B]"
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Next scenarios"
              className="flex size-11 items-center justify-center rounded-full border border-[#E6E0D9] bg-white text-[#121212] transition-colors hover:border-[#C34B0B] hover:text-[#C34B0B]"
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          tabIndex={0}
          aria-label="Business scenarios carousel"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') scrollByCard(1);
            if (e.key === 'ArrowLeft') scrollByCard(-1);
          }}
          className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 focus:outline-none"
        >
          {SCENARIOS.map((item) => (
            <Link
              key={item.role}
              href={item.href}
              className="group relative flex h-[400px] w-[290px] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-[24px] border border-[#E6E0D9] bg-[#121212] p-6 text-white sm:w-[340px]"
            >
              <Image
                src={item.image}
                alt={item.role}
                fill
                sizes="340px"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#121212] via-[#121212]/45 to-transparent"
              />
              <div className="relative z-10">
                <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F4B942] backdrop-blur-xs">
                  Example Use Case
                </span>
                <h3 className="mt-2 font-display text-xl font-bold">{item.role}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/80">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
