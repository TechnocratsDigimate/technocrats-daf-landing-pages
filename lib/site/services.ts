import type { Journey } from "./enquiry";
import type { Status } from "@/components/tdx/Primitives";

/** Content model for every commercial service page. Copy must be factual: see docs/tdx-2/CONTENT-RULES.md. */
export type ServiceData = {
  slug: string;
  path: string;
  division: "growth" | "intelligence" | "creative";
  status: Status;
  seo: { title: string; description: string };
  kicker: string;
  /** H1 is title + " " + accent (accent set in italic serif). */
  title: string;
  accent: string;
  lead: string;
  /** Key into components/tdx/visuals registry. */
  visual: string;
  problem: { title: string; points: string[] };
  explain: { title: string; body: string };
  deliverables: string[];
  proof: { kind: "verified" | "demonstration" | "none-yet"; title: string; body: string; href?: string; linkLabel?: string };
  process: { title: string; body: string }[];
  faqs: { q: string; a: string }[];
  cta: { journey: Journey; service: string; title: string };
  related: { label: string; href: string }[];
};

export const SERVICES: ServiceData[] = [
  {
    slug: "performance-marketing",
    path: "/services/performance-marketing-lead-generation",
    division: "growth",
    status: "Available",
    seo: {
      title: "Performance Marketing & Lead Generation Agency | Technocrats Digimate",
      description:
        "Performance marketing and lead generation with Meta Ads, Google Ads, landing pages, conversion tracking, CRM visibility and reporting that connects ad spend to lead quality.",
    },
    kicker: "Performance Marketing & Lead Generation",
    title: "Paid media built for",
    accent: "qualified leads.",
    lead: "We run Meta Ads and Google Ads as one lead system with your landing page, tracking and follow-up. The goal is more sales conversations worth having, not cheaper form fills.",
    visual: "performance",
    problem: {
      title: "Spend rises. Sales conversations do not.",
      points: [
        "Campaigns optimise for the cheapest form fill, so lead quality drops as volume grows.",
        "Meta and Google report conversions that the CRM and the sales team cannot find.",
        "Landing pages collect enquiries without filtering budget, timing or fit.",
        "Reports show spend and cost per lead, but not which leads became revenue.",
      ],
    },
    explain: {
      title: "One system from ad to sales stage.",
      body: "We plan B2B and B2C campaigns around the lead your sales team actually wants. Tracking feeds qualified outcomes back to Meta and Google, so the platforms learn from quality, not volume. Weekly reviews connect spend to pipeline movement.",
    },
    deliverables: [
      "Meta Ads and Google Ads account audit and campaign structure",
      "Offer, audience and creative testing plan",
      "Lead forms and landing pages that qualify intent",
      "Conversion tracking with GA4, GTM, Meta Pixel and Conversions API",
      "CRM stage mapping and lead-quality feedback to ad platforms",
      "Weekly performance review and monthly attribution report",
    ],
    proof: {
      kind: "verified",
      title: "Our own site runs this pipeline.",
      body: "Every enquiry on this website flows through our own consent-gated measurement (GA4, GTM, Meta Pixel and Conversions API) into a lead sheet, email alert and HubSpot. The free growth audit uses that pipeline.",
      href: "/free-growth-audit",
      linkLabel: "Get a free growth audit",
    },
    process: [
      { title: "Diagnose", body: "We review accounts, landing pages, tracking and follow-up to find where qualified leads leak." },
      { title: "Rebuild", body: "We fix measurement first, then restructure campaigns, offers and lead capture." },
      { title: "Launch and test", body: "Campaigns go live with a clear testing plan for audiences, creatives and offers." },
      { title: "Optimise weekly", body: "We shift budget towards what produces qualified leads and report what changed and why." },
    ],
    faqs: [
      {
        q: "What does a performance marketing agency do?",
        a: "It plans, runs and optimises paid campaigns against a measurable outcome. For us that outcome is qualified leads, tracked from the ad click to the CRM stage.",
      },
      {
        q: "Do you manage both Meta Ads and Google Ads?",
        a: "Yes. We manage Meta Ads (Facebook and Instagram) and Google Ads (Search, Performance Max and lead forms), usually as one budget with shared tracking.",
      },
      {
        q: "Do you work with B2B and B2C businesses?",
        a: "Yes. The best fit is any business where one lead is valuable enough to justify careful qualification, such as real estate, education, healthcare and high-ticket services.",
      },
      {
        q: "Can you guarantee a number of leads?",
        a: "No. Results depend on offer, market, budget and sales follow-up. We commit to a clear plan, transparent reporting and weekly optimisation.",
      },
      {
        q: "Which markets do you work with?",
        a: "We work remotely, across time zones, with businesses in several markets. Campaigns are planned around each market's language, currency and ad policies.",
      },
    ],
    cta: { journey: "business", service: "Performance marketing (Meta / Google)", title: "Plan my lead generation" },
    related: [
      { label: "Conversion funnels and tracking", href: "/services/conversion-funnels" },
      { label: "Creative studio", href: "/services/creative-studio" },
      { label: "White-label for agencies", href: "/agency-partners" },
    ],
  },
  {
    slug: "social-media-marketing",
    path: "/services/social-media-marketing",
    division: "growth",
    status: "Available",
    seo: {
      title: "Social Media Marketing Agency | Technocrats Digimate",
      description:
        "Social media marketing for brands that need content strategy, Instagram and LinkedIn content, reels, campaigns and organic content that supports paid ads and lead generation.",
    },
    kicker: "Social Media Marketing",
    title: "Social content that builds",
    accent: "trust first.",
    lead: "We turn your expertise, customer questions and proof into a repeatable content system. Each post has a job: educate, build trust or support a campaign.",
    visual: "social",
    problem: {
      title: "Posting often is not a strategy.",
      points: [
        "Content gets attention but does not move anyone closer to an enquiry.",
        "Founder knowledge stays private instead of becoming useful content.",
        "Organic posts and paid ads tell different stories.",
        "There is no repeatable process for ideas, production, publishing and learning.",
      ],
    },
    explain: {
      title: "A content system with clear jobs.",
      body: "We define positioning and content pillars, then plan a calendar across Instagram, LinkedIn, Facebook and YouTube. Reels, carousels and founder-led posts answer real buyer questions. Monthly reviews refine topics based on what people engage with and ask.",
    },
    deliverables: [
      "Positioning, content pillars and platform roles",
      "Monthly content calendar and posting cadence",
      "Reels, carousels, static posts and short-form video scripts",
      "Founder-led and brand-led content angles",
      "Campaign and lead-magnet promotion content",
      "Organic-to-paid message alignment and monthly insights",
    ],
    proof: {
      kind: "none-yet",
      title: "No published client results yet.",
      body: "We do not publish client results without an approved record. Our work page shows the products and funnels we build and run ourselves.",
      href: "/work",
      linkLabel: "See our work",
    },
    process: [
      { title: "Position", body: "We agree what the brand stands for and the role of each platform." },
      { title: "Plan", body: "We build content pillars and a monthly calendar from buyer questions and objections." },
      { title: "Produce and publish", body: "We script, design and schedule posts, with your approval at each stage." },
      { title: "Learn", body: "We review engagement and enquiries monthly and refine the next calendar." },
    ],
    faqs: [
      {
        q: "Which platforms do you manage?",
        a: "Instagram, LinkedIn, Facebook and YouTube. We choose platforms based on where your buyers spend time and what each one should do.",
      },
      {
        q: "Do you create the content as well as plan it?",
        a: "Yes. We write scripts and captions and design reels, carousels and static posts. Filming on location is handled by your team or a local crew we brief.",
      },
      {
        q: "How does organic social support paid ads?",
        a: "Organic content gives context and proof to people who see your ads. We keep both on the same message so retargeted visitors see a consistent story.",
      },
      {
        q: "Do you promise follower growth?",
        a: "No. We focus on content that builds trust and supports enquiries. Follower counts are reported, but they are not the main goal.",
      },
    ],
    cta: { journey: "business", service: "Social media marketing", title: "Plan my content system" },
    related: [
      { label: "Performance marketing and lead generation", href: "/services/performance-marketing-lead-generation" },
      { label: "Creative studio", href: "/services/creative-studio" },
      { label: "AI video production", href: "/services/ai-video-production" },
    ],
  },
  {
    slug: "conversion-funnels",
    path: "/services/conversion-funnels",
    division: "growth",
    status: "Available",
    seo: {
      title: "Conversion Funnels, Landing Pages & Tracking | Technocrats Digimate",
      description:
        "Landing pages, conversion rate optimisation, GA4, GTM, Meta Pixel and Conversions API tracking, plus CRM, WhatsApp and email follow-up built as one lead funnel.",
    },
    kicker: "Conversion Funnels",
    title: "Funnels that turn clicks into",
    accent: "conversations.",
    lead: "We build the path between your ad and your sales team. Landing page, tracking, CRM and follow-up are designed together, so fewer leads go cold.",
    visual: "funnels",
    problem: {
      title: "Most leads are lost after the click.",
      points: [
        "Landing pages are slow, generic or ask the wrong questions.",
        "Tracking is broken or blocked, so ad platforms optimise on bad data.",
        "Leads land in an inbox or sheet and wait hours for a reply.",
        "No one can see which source produced which sale.",
      ],
    },
    explain: {
      title: "Every step measured and followed up.",
      body: "We design landing pages and forms that qualify intent, then connect consent-gated tracking with GA4, GTM, Meta Pixel and Conversions API. Each lead is routed to your CRM with an instant WhatsApp or email follow-up. You see the funnel stage by stage.",
    },
    deliverables: [
      "Landing page strategy, copy and build",
      "Lead forms and multi-step qualification",
      "Conversion rate optimisation reviews and A/B tests",
      "Consent-gated tracking: GA4, GTM, Meta Pixel and Conversions API",
      "CRM setup or integration with lead source and stage fields",
      "WhatsApp and email follow-up sequences",
      "Funnel dashboard from visit to qualified lead",
    ],
    proof: {
      kind: "verified",
      title: "This site runs on the same funnel stack.",
      body: "Our own forms send each consented lead to a lead sheet, an email alert and HubSpot, with GA4, GTM, Meta Pixel and Conversions API measurement. You can test it with the free growth audit.",
      href: "/free-growth-audit",
      linkLabel: "Get a free growth audit",
    },
    process: [
      { title: "Map", body: "We map the current journey from ad to sale and mark every drop-off and tracking gap." },
      { title: "Build", body: "We build or rebuild the landing page, forms, tracking and CRM routing." },
      { title: "Connect follow-up", body: "We set up instant WhatsApp or email replies and clear handover to sales." },
      { title: "Test and improve", body: "We run conversion tests and review the funnel data every month." },
    ],
    faqs: [
      {
        q: "What is a conversion funnel?",
        a: "It is the sequence a prospect moves through, from ad or search to landing page, enquiry, follow-up and sale. Each step can be measured and improved.",
      },
      {
        q: "Which tracking tools do you set up?",
        a: "GA4, Google Tag Manager, Meta Pixel and the Meta Conversions API, with Google Ads conversion tracking where relevant. Tracking respects visitor consent.",
      },
      {
        q: "Can you work with our existing CRM?",
        a: "Usually yes. Our own pipeline runs on HubSpot and Google Sheets, and we can integrate other CRMs that accept forms, webhooks or API connections.",
      },
      {
        q: "Do you build the landing pages yourselves?",
        a: "Yes. We write and build landing pages, or improve pages on your current platform if that is the better option.",
      },
      {
        q: "How long does a funnel build take?",
        a: "It depends on the number of pages, integrations and approvals. We confirm a timeline in the proposal before work starts.",
      },
    ],
    cta: { journey: "business", service: "Lead generation and funnels", title: "Fix my funnel" },
    related: [
      { label: "Performance marketing and lead generation", href: "/services/performance-marketing-lead-generation" },
      { label: "Business automation", href: "/services/business-automation" },
      { label: "White-label for agencies", href: "/agency-partners" },
    ],
  },
  {
    slug: "ai-agents",
    path: "/services/ai-agents",
    division: "intelligence",
    status: "Pilot",
    seo: {
      title: "AI Agents for Lead Qualification & Support (Pilot) | Technocrats Digimate",
      description:
        "Pilot AI agents for lead qualification, customer support and internal knowledge, scoped per project with human review, clear limits and measurable checkpoints.",
    },
    kicker: "AI Agents",
    title: "AI agents that answer,",
    accent: "with humans in charge.",
    lead: "We scope and build AI assistants for lead qualification, support and internal knowledge. Each pilot has clear limits, human review and a defined success check.",
    visual: "agents",
    problem: {
      title: "Good leads wait. Teams answer the same questions.",
      points: [
        "Enquiries arrive out of hours and wait until someone is free.",
        "Sales teams spend time on leads that were never a fit.",
        "Support repeats the same answers that already exist in documents.",
        "Generic chatbots guess, and no one checks what they say.",
      ],
    },
    explain: {
      title: "Narrow scope. Human review. Clear handover.",
      body: "We start with one job, such as qualifying website enquiries or answering from your own documents. The assistant follows written rules, hands over to a person when unsure and logs every conversation for review. We expand only after the pilot is checked.",
    },
    deliverables: [
      "Use-case scoping and success criteria",
      "Knowledge preparation from your approved documents",
      "Assistant for lead qualification, support or internal questions",
      "Handover rules to a human and CRM notes",
      "Conversation logs and a weekly review during the pilot",
      "Pilot report with findings and next-step options",
    ],
    proof: {
      kind: "demonstration",
      title: "A labelled demonstration, not a case study.",
      body: "AI agents are a pilot service. There is no public client case study yet. Our homepage shows a labelled demonstration of how an enquiry is qualified and routed.",
      href: "/#ai",
      linkLabel: "See the demonstration",
    },
    process: [
      { title: "Scope", body: "We pick one use case, define what the assistant may and may not do, and agree success checks." },
      { title: "Prepare", body: "We organise approved knowledge and write qualification and handover rules." },
      { title: "Pilot", body: "The assistant runs with limited traffic while a person reviews its conversations." },
      { title: "Review", body: "We report what worked, what failed and whether to extend, change or stop." },
    ],
    faqs: [
      {
        q: "What is an AI agent for business?",
        a: "It is an AI assistant that follows set rules to complete a task, such as asking qualifying questions or answering from approved documents, and hands over to a person when needed.",
      },
      {
        q: "Why is this a pilot service?",
        a: "Each business has different data, rules and risks. We scope every project separately and have not yet published a client case study, so we label it Pilot.",
      },
      {
        q: "Will the agent replace my team?",
        a: "No. It handles first responses and routine questions. People review conversations and take over anything sensitive or uncertain.",
      },
      {
        q: "Which channels can it work on?",
        a: "Website chat and forms are the usual starting point. WhatsApp and email can be added where the channel and your provider allow it.",
      },
      {
        q: "What happens to our data?",
        a: "We use only the documents you approve, agree where data is stored and avoid sending sensitive personal data to AI models unless you have consent and a clear need.",
      },
    ],
    cta: { journey: "ai", service: "AI agents (pilot)", title: "Scope an AI pilot" },
    related: [
      { label: "Business automation", href: "/services/business-automation" },
      { label: "AI search visibility", href: "/ai-visibility" },
      { label: "Conversion funnels", href: "/services/conversion-funnels" },
    ],
  },
  {
    slug: "business-automation",
    path: "/services/business-automation",
    division: "intelligence",
    status: "Pilot",
    seo: {
      title: "Marketing, Sales & Business Automation (Pilot) | Technocrats Digimate",
      description:
        "Pilot automation for marketing, sales and operations: lead routing, CRM updates, follow-up and reporting, scoped per project with human checkpoints.",
    },
    kicker: "Business Automation",
    title: "Automate the handoffs that",
    accent: "slow you down.",
    lead: "We automate repeatable work between your forms, CRM, inbox and reports. Each workflow is scoped as a pilot, with human checkpoints where judgement matters.",
    visual: "automation",
    problem: {
      title: "Manual work sits between every tool.",
      points: [
        "Leads are copied by hand from forms into sheets and CRMs.",
        "Follow-up depends on someone remembering to send it.",
        "Weekly reports take hours to assemble from different dashboards.",
        "Errors and delays appear wherever data changes hands.",
      ],
    },
    explain: {
      title: "Small workflows, checked before they scale.",
      body: "We map one process, automate the routine steps and keep people on the decisions. Typical first workflows are lead routing, CRM updates, follow-up reminders and reporting. Every workflow has logs and a clear owner.",
    },
    deliverables: [
      "Process mapping and automation shortlist",
      "Lead routing from forms and ads to CRM and team",
      "CRM field updates and stage changes",
      "Follow-up triggers for WhatsApp and email",
      "Scheduled reporting from ad platforms, analytics and CRM",
      "Error alerts, run logs and handover documentation",
    ],
    proof: {
      kind: "none-yet",
      title: "Pilot service. Product in development.",
      body: "Automation projects are scoped per client and no public case study exists yet. TDX Automation Factory, our packaged automation product, is in development and not yet available.",
      href: "/#ai",
      linkLabel: "See the demonstration",
    },
    process: [
      { title: "Map", body: "We document the current process, the tools involved and where time is lost." },
      { title: "Prioritise", body: "We choose one or two workflows with clear value and low risk." },
      { title: "Build and test", body: "We build the workflow with logs, alerts and human checkpoints, then test with real cases." },
      { title: "Hand over", body: "We document the workflow, train your owner and review it after the first weeks." },
    ],
    faqs: [
      {
        q: "What can be automated first?",
        a: "Lead routing, CRM updates, follow-up reminders and recurring reports are usually the safest first steps. They are repetitive and easy to check.",
      },
      {
        q: "Which tools do you automate with?",
        a: "We choose tools per project, based on the systems you already use. We prefer standard integrations, webhooks and APIs that your team can maintain.",
      },
      {
        q: "Is TDX Automation Factory available?",
        a: "Not yet. TDX Automation Factory is in development. Today we deliver automation as scoped pilot projects.",
      },
      {
        q: "What if an automation fails?",
        a: "Each workflow logs its runs and sends an alert on error. A named person on your side owns it, and we document how to pause or fix it.",
      },
    ],
    cta: { journey: "ai", service: "Business automation (pilot)", title: "Scope an automation pilot" },
    related: [
      { label: "AI agents", href: "/services/ai-agents" },
      { label: "Conversion funnels", href: "/services/conversion-funnels" },
      { label: "AI search visibility", href: "/ai-visibility" },
    ],
  },
  {
    slug: "creative-studio",
    path: "/services/creative-studio",
    division: "creative",
    status: "Available",
    seo: {
      title: "Creative Studio for Ad Creatives & Social Content | Technocrats Digimate",
      description:
        "Ad creatives, social content, brand storytelling, creative strategy, content repurposing and product demos built to be tested in performance campaigns.",
    },
    kicker: "Creative Studio",
    title: "Creative made to be",
    accent: "tested.",
    lead: "We make ad creatives and social content that start from a clear message and a testing plan. Every asset has a hypothesis and a format for each placement.",
    visual: "creative-studio",
    problem: {
      title: "Ads fatigue faster than teams can produce.",
      points: [
        "Creatives are made one at a time, without a message to test.",
        "One design is stretched across every placement and ratio.",
        "Good long-form content is never cut into ads or posts.",
        "Product value is hard to explain in a static image.",
      ],
    },
    explain: {
      title: "Strategy first, then variations.",
      body: "We define angles from your customer questions, offers and proof. Then we produce sets of variations sized for each platform. Results from your campaigns decide what we make next.",
    },
    deliverables: [
      "Creative strategy and message angles",
      "Static and motion ad creatives for Meta, Google and LinkedIn",
      "Social content: reels, carousels and posts",
      "Brand storytelling and campaign concepts",
      "Repurposing long-form content into short assets",
      "Product demos and explainer visuals",
    ],
    proof: {
      kind: "none-yet",
      title: "Client creative shown only with approval.",
      body: "We show client creative only with an approved record. No client work is published here yet. Our work page shows the products and funnels we build and run ourselves.",
      href: "/work",
      linkLabel: "See our work",
    },
    process: [
      { title: "Brief", body: "We gather offer, audience, proof and brand rules, and agree the angles to test." },
      { title: "Concept", body: "We present concepts and scripts before production starts." },
      { title: "Produce", body: "We design and edit the set in every ratio needed." },
      { title: "Iterate", body: "We use campaign results to decide the next round of variations." },
    ],
    faqs: [
      {
        q: "What does a creative studio deliver?",
        a: "Ad creatives, social content, campaign concepts, repurposed clips and product visuals, produced in the sizes each platform needs.",
      },
      {
        q: "Do you only make creatives for campaigns you manage?",
        a: "No. We can produce creatives for your in-house team or another agency, with files delivered in agreed formats.",
      },
      {
        q: "How many variations do you make?",
        a: "It depends on budget and testing plan. We agree the number of angles and variations in each brief.",
      },
      {
        q: "Do you use AI in creative production?",
        a: "Sometimes, for drafts, variations or editing. A person directs and reviews every asset, and we follow platform rules on disclosure.",
      },
    ],
    cta: { journey: "business", service: "Creative and AI video", title: "Brief our creative studio" },
    related: [
      { label: "AI video production", href: "/services/ai-video-production" },
      { label: "Social media marketing", href: "/services/social-media-marketing" },
      { label: "White-label creative for agencies", href: "/agency-partners" },
    ],
  },
  {
    slug: "ai-video-production",
    path: "/services/ai-video-production",
    division: "creative",
    status: "Available",
    seo: {
      title: "AI Video Production for Ads & Explainers | Technocrats Digimate",
      description:
        "AI-assisted video ads, explainers, product stories and localised versions with voice, directed and edited by people, with clear rules on rights and disclosure.",
    },
    kicker: "AI Video Production",
    title: "AI-assisted video,",
    accent: "human-directed.",
    lead: "We use AI tools to make video ads, explainers and product stories faster. A person writes, directs, edits and checks every frame before it ships.",
    visual: "ai-video",
    problem: {
      title: "Video is needed everywhere. Shoots are slow.",
      points: [
        "Every platform wants fresh video, in several ratios, every month.",
        "Traditional shoots are slow to plan and costly to change.",
        "Reaching new markets needs versions in other languages.",
        "Unchecked AI video can look generic or raise rights questions.",
      ],
    },
    explain: {
      title: "AI speed, human standards.",
      body: "We script each video, generate or adapt scenes with AI tools, then edit with real footage, graphics and sound. Voice and language versions are reviewed by a person. We use only assets you have rights to and disclose AI use where platforms require it.",
    },
    deliverables: [
      "Scripts and storyboards for ads and explainers",
      "AI-assisted scenes combined with your footage and product shots",
      "Editing, motion graphics, captions and sound",
      "Localised versions with voice-over and subtitles",
      "Cut-downs for reels, shorts and story placements",
      "Rights and disclosure checklist for each delivery",
    ],
    proof: {
      kind: "none-yet",
      title: "No client claims.",
      body: "We have no published client case study for AI video yet. Our work page shows the products and funnels we build and run ourselves.",
      href: "/work",
      linkLabel: "See our work",
    },
    process: [
      { title: "Script", body: "We agree the message, audience, length and placements, then write the script." },
      { title: "Storyboard", body: "We plan each scene and mark which parts use AI, footage or graphics." },
      { title: "Produce and edit", body: "We generate, edit, voice and caption the video, with review at each cut." },
      { title: "Version", body: "We deliver ratios, cut-downs and language versions for each platform." },
    ],
    faqs: [
      {
        q: "What is AI video production?",
        a: "It is video made with the help of AI tools for scenes, voice or editing. In our process, a person scripts, directs and approves the final video.",
      },
      {
        q: "Can you make videos in other languages?",
        a: "Yes. We create localised versions with voice-over and subtitles, and a reviewer checks the language before delivery.",
      },
      {
        q: "Do you create AI likenesses of real people?",
        a: "Only with documented consent from the person. We do not imitate public figures or use voices or faces without permission.",
      },
      {
        q: "Do you label AI-generated video?",
        a: "We follow each platform's disclosure rules, such as AI content labels on Meta and YouTube, and advise where disclosure is wise even if not required.",
      },
      {
        q: "Who owns the final video?",
        a: "You receive the final files for your use. Rights for stock, music and AI tool outputs follow each provider's licence, which we document per project.",
      },
    ],
    cta: { journey: "business", service: "Creative and AI video", title: "Plan my AI video" },
    related: [
      { label: "Creative studio", href: "/services/creative-studio" },
      { label: "Social media marketing", href: "/services/social-media-marketing" },
      { label: "White-label creative for agencies", href: "/agency-partners" },
    ],
  },
];

export function getService(slug: string) {
  return SERVICES.find((s) => s.slug === slug);
}
