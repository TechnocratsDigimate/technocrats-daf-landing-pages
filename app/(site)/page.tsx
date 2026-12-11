import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import selfAssessment from "@/public/assets/ai-visibility/tdx-self-assessment-2026-12-05.json";
import { AutomationDemo } from "@/components/tdx/AutomationDemo";
import { DivisionExplorer } from "@/components/tdx/DivisionExplorer";
import { FunnelFlow } from "@/components/tdx/FunnelFlow";
import { GrowthCalculator } from "@/components/tdx/GrowthCalculator";
import {
  ArrowLink,
  Container,
  JsonLd,
  Kicker,
  SITE,
  StatusPill,
} from "@/components/tdx/Primitives";
import { ServiceFinder } from "@/components/tdx/ServiceFinder";
import { BOOK_HREF } from "@/lib/site/nav";

const TITLE =
  "Technocrats Digimate | Performance Marketing, AI Automation & Creative";
const DESCRIPTION =
  "Performance marketing, AI automation and AI search visibility, plus creative that converts. Technocrats Digimate connects ads, landing pages, CRM and follow-up for businesses in India and worldwide.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE}/` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE}/`,
    siteName: "Technocrats Digimate",
    type: "website",
  },
};

const STACK = [
  "Meta Ads",
  "Google Ads",
  "GA4",
  "Google Tag Manager",
  "Meta Conversions API",
  "HubSpot",
  "WhatsApp Business",
  "Google Sheets & Apps Script",
  "Next.js",
  "ChatGPT",
  "Gemini",
  "Perplexity",
  "Claude",
  "Razorpay",
];

type Entry = { platform: string; tdxMentioned: boolean; tdxCited: boolean };

function aiBaseline() {
  const entries = (selfAssessment as { entries: Entry[] }).entries;
  const answers = entries.length;
  const mentions = entries.filter((e) => e.tdxMentioned).length;
  const citations = entries.filter((e) => e.tdxCited).length;
  return { answers, mentions, citations };
}

export default function HomePage() {
  const ai = aiBaseline();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${SITE}/#website`,
          name: "Technocrats Digimate",
          url: SITE,
          publisher: { "@id": `${SITE}/#organization` },
        }}
      />

      {/* 01 · Hero */}
      <section className="relative overflow-hidden bg-tdx-ink">
        <div className="tdx-hero relative pt-28 md:pt-32">
          {/* Cinematic artwork (approved TDX 2.0 creative). Decorative: the headline carries the meaning. */}
          <picture className="tdx-hero-art pointer-events-none absolute block">
            <source
              media="(max-width: 767px)"
              sizes="100vw"
              srcSet="/assets/tdx/art/home-hero-m-420.webp 420w, /assets/tdx/art/home-hero-m-640.webp 640w, /assets/tdx/art/home-hero-m-828.webp 828w"
              type="image/webp"
            />
            <source
              sizes="100vw"
              srcSet="/assets/tdx/art/home-hero-960.webp 960w, /assets/tdx/art/home-hero-1440.webp 1440w, /assets/tdx/art/home-hero-1920.webp 1920w"
              type="image/webp"
            />
            <img
              alt=""
              className="h-full w-full object-cover object-[50%_30%] md:object-[72%_50%]"
              decoding="async"
              fetchPriority="high"
              height={1084}
              loading="eager"
              src="/assets/tdx/art/home-hero-1440.webp"
              width={1920}
            />
          </picture>
          <div aria-hidden="true" className="tdx-hero-scrim pointer-events-none absolute inset-0" />
        <Container className="relative grid items-center pb-16 pt-[min(52vw,240px)] md:pt-0 md:min-h-[min(calc(100svh-8rem),680px)] lg:min-h-[min(calc(100svh-8rem),760px)] lg:pb-20">
          <div className="relative z-10">
            <Kicker tone="signal">Technocrats Digimate · TDX</Kicker>
            <h1 className="t-mega mt-6">
              <span className="mask-line">
                <span style={{ ["--i" as string]: 0 }}>Growth meets</span>
              </span>
              <span className="mask-line">
                <span
                  className="t-serif text-tdx-signal"
                  style={{ ["--i" as string]: 1 }}
                >
                  artificial
                </span>
              </span>
              <span className="mask-line">
                <span
                  className="t-serif text-tdx-signal"
                  style={{ ["--i" as string]: 2 }}
                >
                  intelligence.
                </span>
              </span>
            </h1>
            <p className="t-lead mt-7 max-w-[40ch] text-tdx-mist/80">
              Performance marketing. Intelligent automation. Creative that
              converts.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                className="btn btn-signal"
                data-cta-id="hero-book-call"
                href={BOOK_HREF}
              >
                Book a growth strategy call{" "}
                <span aria-hidden="true" className="arr">
                  →
                </span>
              </Link>
              <Link
                className="btn btn-ghost"
                data-cta-id="hero-work"
                href="/work"
              >
                Explore our work
              </Link>
            </div>
            <p className="t-kicker mt-9 text-tdx-mute">
              India-based · Working with businesses worldwide
            </p>
          </div>
        </Container>
        </div>

        {/* 02 · Technology ecosystem */}
        <div className="relative border-y border-white/[0.07] py-6">
          <div className="marquee-wrap overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
            <div className="marquee">
              {[...STACK, ...STACK].map((t, i) => (
                <span
                  aria-hidden={i >= STACK.length ? true : undefined}
                  className="t-mono flex items-center whitespace-nowrap px-7 text-[13px] uppercase tracking-[0.14em] text-tdx-mute"
                  key={i}
                >
                  <span className="mr-7 h-1 w-1 rounded-full bg-tdx-rule" />
                  {/* Second copy is drawn from an attribute so the loop doesn't duplicate page text. */}
                  {i < STACK.length ? (
                    t
                  ) : (
                    <span
                      className="before:content-[attr(data-t)]"
                      data-t={t}
                    />
                  )}
                </span>
              ))}
            </div>
          </div>
          <Container>
            <p className="mt-4 text-[12px] text-tdx-mute/70">
              Platforms we work in daily. Not partnerships or endorsements.
            </p>
          </Container>
        </div>
      </section>

      {/* 03 · Divisions */}
      <section className="bg-tdx-ink py-24 md:py-32">
        <Container>
          <div className="mb-12 flex flex-wrap items-end justify-between gap-6 md:mb-16">
            <div data-reveal>
              <Kicker>Three divisions · one growth system</Kicker>
              <h2 className="t-h2 mt-5 max-w-[17ch]">
                One partner from first click to{" "}
                <span className="t-serif">closed deal.</span>
              </h2>
            </div>
          </div>
          <div data-tool="DivisionExplorer">
            <DivisionExplorer />
          </div>
        </Container>
      </section>

      {/* 04 · Performance system */}
      <section
        className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-32"
        id="system"
      >
        <Container>
          <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div data-reveal>
              <Kicker tone="stone">TDX Growth · The system</Kicker>
              <h2 className="t-h2 mt-5 max-w-[16ch]">
                Every lead travels{" "}
                <span className="t-serif text-tdx-signal-ink">six stages.</span>
              </h2>
            </div>
            <p className="max-w-[34ch] text-tdx-stone" data-reveal>
              Growth leaks in the hand-offs. Pick a stage.
            </p>
          </div>
          <div className="mt-14">
            <div data-tool="FunnelFlow">
              <FunnelFlow />
            </div>
          </div>
        </Container>
      </section>

      {/* 05 · Calculator */}
      <section className="bg-tdx-ink py-24 md:py-32">
        <Container>
          <div className="mb-12 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div data-reveal>
              <Kicker tone="signal">Growth calculator</Kicker>
              <h2 className="t-h2 mt-5 max-w-[15ch]">
                Model your funnel in{" "}
                <span className="t-serif">ten seconds.</span>
              </h2>
            </div>
            <p className="max-w-[34ch] text-tdx-mute" data-reveal>
              Small gains compound.
            </p>
          </div>
          <div data-tool="GrowthCalculator">
            <GrowthCalculator />
          </div>
        </Container>
      </section>

      {/* 06 · AI technology showcase */}
      <section
        className="relative overflow-hidden border-t border-white/[0.07] bg-tdx-night py-24 md:py-32"
        id="ai"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-64 -top-20 h-[760px] w-[760px] bg-[radial-gradient(circle,rgba(156,195,255,0.10)_0%,transparent_60%)]"
        />
        <Container className="relative">
          <div data-reveal>
            <Kicker tone="ice">TDX Intelligence</Kicker>
            <h2 className="t-h2 mt-5 max-w-[16ch]">
              Intelligence you can{" "}
              <span className="t-serif text-tdx-ice">inspect.</span>
            </h2>
          </div>
          <div className="mt-14 grid gap-6 lg:grid-cols-[.95fr_1.05fr]">
            <article
              className="flex flex-col rounded-[24px] border border-white/10 bg-tdx-ink p-6 md:p-8"
              data-reveal
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[19px] font-semibold tracking-[-0.02em]">
                  TDX AI Visibility
                </p>
                <StatusPill status="Available" />
              </div>
              <p className="mt-3 text-tdx-mute">
                Shows whether ChatGPT, Gemini and Perplexity mention and cite
                your business for real buyer questions.
              </p>
              <div className="mt-8 rounded-2xl border border-white/10 bg-tdx-night p-5">
                <p className="t-kicker text-tdx-mute">
                  Our own baseline · {selfAssessment.measurementDate}
                </p>
                <dl className="mt-5 space-y-4">
                  {[
                    ["Answers checked", ai.answers, ai.answers],
                    ["Mentioned Technocrats Digimate", ai.mentions, ai.answers],
                    ["Cited our website", ai.citations, ai.answers],
                  ].map(([k, n, d]) => (
                    <div className="relative flex items-baseline justify-between pb-3.5 text-[14px]" key={k as string}>
                      <dt className="text-tdx-mist">{k}</dt>
                      <dd className="t-mono text-white">
                        {n} / {d}
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <span
                            className="block h-full rounded-full bg-tdx-ice"
                            style={{ width: `${Math.max(((n as number) / (d as number)) * 100, 1.5)}%` }}
                          />
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 text-[13px] leading-5 text-tdx-mute">
                  We measured ourselves first. Result: invisible.
                </p>
              </div>
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                <Link
                  className="btn btn-signal"
                  data-cta-id="ai-snapshot"
                  href="/ai-visibility-pilot.html#request"
                >
                  Free snapshot{" "}
                  <span aria-hidden="true" className="arr">
                    →
                  </span>
                </Link>
                <a
                  className="btn btn-ghost"
                  data-cta-id="ai-audit-99"
                  href="https://tdxlive.technocratsdigimate.com/ai-visibility-audit?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=tdx2_home&utm_content=ai_showcase"
                >
                  $99 full audit
                </a>
                <ArrowLink
                  className="text-tdx-mist"
                  cta="ai-research"
                  href="/tdx-ai-visibility-baseline.html"
                >
                  Read the research
                </ArrowLink>
              </div>
            </article>

            <div className="flex flex-col gap-6" data-reveal>
              <div data-tool="AutomationDemo">
                <AutomationDemo />
              </div>
              <div className="grid gap-px overflow-hidden rounded-[20px] border border-white/10 bg-white/10 sm:grid-cols-2">
                <Link
                  className="group bg-tdx-ink p-5 transition-colors hover:bg-tdx-deep"
                  href="/services/ai-agents"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">AI agents</p>
                    <StatusPill status="Pilot" />
                  </div>
                </Link>
                <Link
                  className="group bg-tdx-ink p-5 transition-colors hover:bg-tdx-deep"
                  href="/products"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">Automation Factory</p>
                    <StatusPill status="In development" />
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 07 · Creative studio + selected work */}
      <section
        className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-32"
        id="work"
      >
        <Container>
          <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div data-reveal>
              <Kicker tone="stone">TDX Creative · Selected work</Kicker>
              <h2 className="t-h2 mt-5 max-w-[15ch]">
                Creative built to be{" "}
                <span className="t-serif text-tdx-sand-ink">tested.</span>
              </h2>
            </div>
            <ArrowLink
              className="text-tdx-ink"
              cta="home-all-work"
              href="/work"
            >
              All work
            </ArrowLink>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-12">
            <figure className="group md:col-span-7" data-reveal>
              <div className="overflow-hidden rounded-[22px] bg-tdx-ink">
                <Image
                  alt="TDX Live AI Marketing Workshop ad featuring Gautam Punj, landscape format"
                  className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.02]"
                  height={1024}
                  sizes="(min-width: 768px) 56vw, 100vw"
                  src="/assets/work/workshop-landscape.jpg"
                  width={1536}
                />
              </div>
              <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span className="font-semibold">
                  TDX Live · 4-day AI marketing workshop
                </span>
                <span className="t-kicker text-tdx-stone">
                  Own campaign · Meta ads · Nov 2026
                </span>
              </figcaption>
            </figure>
            <figure
              className="group md:col-span-5"
              data-reveal
              style={{ ["--rv-i" as string]: 1 }}
            >
              <div className="overflow-hidden rounded-[22px] bg-tdx-ink">
                <Image
                  alt="TDX Live ad: Turn AI into your business growth engine, vertical story format"
                  className="mx-auto h-auto max-h-[640px] w-auto transition-transform duration-700 group-hover:scale-[1.02]"
                  height={1672}
                  sizes="(min-width: 768px) 30vw, 80vw"
                  src="/assets/work/turn-ai-vertical.jpg"
                  width={941}
                />
              </div>
              <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span className="font-semibold">Story / Reels variant</span>
                <span className="t-kicker text-tdx-stone">
                  Own campaign · 9:16
                </span>
              </figcaption>
            </figure>
          </div>
          <p className="mt-8 max-w-[70ch] text-[13px] text-tdx-stone">
            Our own campaigns. Client work appears only with written approval.
          </p>
        </Container>
      </section>

      {/* 08 · Agency partners */}
      <section className="relative overflow-hidden bg-tdx-ink py-24 md:py-32">
        <Container className="grid items-center gap-14 lg:grid-cols-[1fr_1fr]">
          <div data-reveal>
            <Kicker tone="signal">Agency partners · White label</Kicker>
            <h2 className="t-display mt-5 max-w-[12ch]">
              Your clients. Your brand.{" "}
              <span className="t-serif text-tdx-signal">Our execution.</span>
            </h2>
            <p className="t-lead mt-6 max-w-[44ch] text-tdx-mist/75">
              Confidential delivery for agencies and consultants, by project or
              on retainer.
            </p>
            <Link
              className="btn btn-signal mt-9"
              data-cta-id="home-partner"
              href="/agency-partners"
            >
              Become an agency partner{" "}
              <span aria-hidden="true" className="arr">
                →
              </span>
            </Link>
          </div>
          <div
            aria-label="White-label workflow"
            className="relative"
            data-reveal
            role="img"
          >
            <svg aria-hidden="true" className="w-full" viewBox="0 0 560 420">
              <rect
                fill="#081521"
                height="110"
                rx="20"
                stroke="#2C3949"
                width="200"
                x="20"
                y="40"
              />
              <text
                className="t-mono"
                fill="#94A1B2"
                fontSize="11"
                letterSpacing="2"
                x="44"
                y="76"
              >
                YOUR AGENCY
              </text>
              <text
                fill="#F5F5F5"
                fontSize="19"
                fontWeight="600"
                x="44"
                y="110"
              >
                Strategy &amp;
              </text>
              <text
                fill="#F5F5F5"
                fontSize="19"
                fontWeight="600"
                x="44"
                y="134"
              >
                relationship
              </text>
              <rect
                fill="#081521"
                height="110"
                rx="20"
                stroke="#2C3949"
                width="200"
                x="340"
                y="40"
              />
              <text
                className="t-mono"
                fill="#94A1B2"
                fontSize="11"
                letterSpacing="2"
                x="364"
                y="76"
              >
                YOUR CLIENT
              </text>
              <text
                fill="#F5F5F5"
                fontSize="19"
                fontWeight="600"
                x="364"
                y="110"
              >
                Sees one
              </text>
              <text
                fill="#F5F5F5"
                fontSize="19"
                fontWeight="600"
                x="364"
                y="134"
              >
                brand: yours
              </text>
              <path
                className="dash-flow"
                d="M220 95 H340"
                stroke="#F02D2B"
                strokeWidth="2"
              />
              <rect
                fill="#F02D2B"
                height="130"
                rx="24"
                width="300"
                x="130"
                y="250"
              />
              <text
                className="t-mono"
                fill="#040E18"
                fillOpacity=".7"
                fontSize="11"
                letterSpacing="2"
                x="158"
                y="288"
              >
                TDX · UNBRANDED
              </text>
              <text
                fill="#040E18"
                fontSize="21"
                fontWeight="600"
                x="158"
                y="322"
              >
                Delivery, reporting,
              </text>
              <text
                fill="#040E18"
                fontSize="21"
                fontWeight="600"
                x="158"
                y="348"
              >
                automation, creative
              </text>
              <path
                className="dash-flow"
                d="M120 150 V 220 Q120 240 140 250"
                fill="none"
                stroke="#94A1B2"
              />
              <path
                className="dash-flow"
                d="M430 250 Q450 240 450 220 V150"
                fill="none"
                stroke="#94A1B2"
              />
              <text
                className="t-mono"
                fill="#94A1B2"
                fontSize="10.5"
                letterSpacing="1.5"
                x="20"
                y="205"
              >
                BRIEF
              </text>
              <text
                className="t-mono"
                fill="#94A1B2"
                fontSize="10.5"
                letterSpacing="1.5"
                textAnchor="end"
                x="540"
                y="205"
              >
                BRANDED REPORTS
              </text>
            </svg>
            <p className="sr-only">
              Your agency owns strategy and the client relationship. Technocrats
              Digimate delivers unbranded work and reports. Your client sees
              only your brand.
            </p>
          </div>
        </Container>
      </section>

      {/* 09 · Evidence */}
      <section className="on-paper bg-tdx-bone py-24 text-tdx-ink md:py-32">
        <Container className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div data-reveal>
            <Kicker tone="stone">Evidence</Kicker>
            <h2 className="t-h2 mt-5 max-w-[12ch]">
              What we can show <span className="t-serif">today.</span>
            </h2>
            <p className="mt-5 max-w-[36ch] text-tdx-stone">
              No borrowed logos. No invented numbers.
            </p>
          </div>
          <ul className="border-t border-tdx-ink/15">
            {[
              [
                "Published research",
                "Our AI visibility baseline and raw answers.",
                "/tdx-ai-visibility-baseline.html",
              ],
              ["Live products", "Free AI snapshot. $99 audit.", "/products"],
              ["Our own campaigns", "Creative behind TDX Live.", "/work"],
              [
                "Open learning",
                "Guides on ads, tracking and AI search.",
                "/blog",
              ],
            ].map(([t, d, h], i) => (
              <li data-reveal key={t} style={{ ["--rv-i" as string]: i }}>
                <Link
                  className="group grid grid-cols-[1fr_auto] items-center gap-6 border-b border-tdx-ink/15 py-6"
                  href={h}
                >
                  <span>
                    <span className="block text-[21px] font-semibold tracking-[-0.025em]">
                      {t}
                    </span>
                    <span className="mt-1 block text-tdx-stone">{d}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-11 place-items-center rounded-full border border-tdx-ink/20 transition-colors group-hover:bg-tdx-ink group-hover:text-tdx-paper"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 10 · Founder */}
      <section className="bg-tdx-ink py-24 md:py-32">
        <Container className="grid items-center gap-12 md:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <div className="relative" data-reveal>
            <div className="overflow-hidden rounded-[26px]">
              <Image
                alt="Gautam Punj, founder of Technocrats Digimate"
                className="aspect-[4/5] w-full object-cover"
                height={1402}
                sizes="(min-width: 768px) 38vw, 100vw"
                src="/assets/brand/founder.jpeg"
                width={1122}
              />
            </div>
            <span className="t-kicker absolute bottom-5 left-5 rounded-full bg-tdx-ink/80 px-3 py-1.5 text-tdx-mist backdrop-blur">
              Gautam Punj · Founder
            </span>
          </div>
          <div data-reveal>
            <Kicker tone="signal">Founder-led</Kicker>
            <blockquote className="t-h2 mt-6 max-w-[20ch]">
              “Ads, pages, data and follow-up should behave like{" "}
              <span className="t-serif text-tdx-signal">one system.</span>”
            </blockquote>
            <p className="mt-6 max-w-[48ch] text-tdx-mute">
              Every engagement starts with Gautam&apos;s own diagnosis.
            </p>
            <ArrowLink
              className="mt-6 text-tdx-paper"
              cta="home-about"
              href="/about"
            >
              About the company
            </ArrowLink>
          </div>
        </Container>
      </section>

      {/* 11–12 · Finder + pathways */}
      <section className="border-t border-white/[0.07] bg-tdx-night py-24 md:py-32">
        <Container>
          <div data-reveal>
            <Kicker tone="signal">Start here</Kicker>
            <h2 className="t-h2 mt-5 max-w-[14ch]">
              Find your <span className="t-serif">first step.</span>
            </h2>
          </div>
          <div className="mt-12">
            <div data-tool="ServiceFinder">
              <ServiceFinder />
            </div>
          </div>
          <nav
            aria-label="Enquiry pathways"
            className="mt-20 grid gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              [
                "Business growth",
                "Leads, funnels, creative",
                "/contact?journey=business#start",
              ],
              [
                "Agency partnership",
                "White-label delivery",
                "/agency-partners#start",
              ],
              [
                "AI demonstration",
                "Agents, automation, AI search",
                "/contact?journey=ai#start",
              ],
              [
                "Strategic partners",
                "Technology and investment",
                "/contact?journey=strategic#start",
              ],
            ].map(([t, d, h]) => (
              <Link
                className="group flex min-h-[170px] flex-col justify-between bg-tdx-ink p-6 transition-colors hover:bg-tdx-deep"
                data-cta-id={`pathway-${t.toLowerCase().replace(/\s+/g, "-")}`}
                href={h}
                key={t}
              >
                <span className="t-kicker text-tdx-mute">{d}</span>
                <span className="flex items-center justify-between text-[21px] font-semibold tracking-[-0.025em]">
                  {t}
                  <span
                    aria-hidden="true"
                    className="arr text-tdx-signal transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </span>
              </Link>
            ))}
          </nav>
        </Container>
      </section>
    </>
  );
}
