export const offers = {
  "white-label": {
    title: "White-label performance marketing for US agencies",
    label: "White-label performance marketing",
    headline: "Take on the next account.",
    emphasis: "Keep your team lean.",
    intro:
      "Keep strategy and client conversations with your agency. Technocrats Digimate handles the Meta or Google Ads work behind your brand, starting with one account.",
    cta: "Scope my first account",
    note: "One pilot • Pricing by scope • No client names needed",
    section: "How a one-account pilot works",
    steps: [
      [
        "Choose the handoff",
        "Bring one brief without client identifiers. We agree on the qualified lead definition, launch date and who can approve spend.",
      ],
      [
        "Review the build",
        "We prepare the campaign structure, copy, tracking checks and a launch checklist. Your team signs off before anything runs.",
      ],
      [
        "Decide what stays",
        "Review a weekly report in your brand. Compare delivery time, revisions and cost per qualified inquiry before adding another account.",
      ],
    ],
    faq: [
      [
        "Will you contact our clients?",
        "Only with your permission. We work through your agency and can sign an NDA before you share client details.",
      ],
      [
        "How do we grant access?",
        "After scope approval, grant partner permissions only for the assets in scope. Keep account ownership and billing. Never send passwords.",
      ],
      [
        "What will it cost?",
        "We quote a defined pilot after the fit call. Get the management fee, deliverables, exclusions and media budget in writing before deciding on a retainer.",
      ],
    ],
    service: "White-label performance marketing",
    question: "What would you like to hand off?",
    needs: ["Meta Ads management", "Google Ads management", "Both paid channels", "Reporting and tracking"],
    extra: "Client accounts in the first handoff",
    options: ["One account", "2–5 accounts", "6+ accounts", "Still exploring"],
    submit: "Request a pilot scope",
    next: "Bring a redacted brief, your target launch date and the work you want to keep in-house. We’ll use the call to outline one pilot.",
  },
  "growth-audit": {
    title: "Free client acquisition audit for US agencies",
    label: "Free agency growth audit",
    headline: "Where do your best prospects",
    emphasis: "drop out?",
    intro:
      "Get a free review of how your agency wins new clients. We’ll look at one offer, one landing page and the path from inquiry to booked call.",
    cta: "Request my free audit",
    note: "Your own agency • One acquisition path • No ad login",
    section: "What your audit covers",
    steps: [
      [
        "Offer and audience",
        "We compare your public landing page with the promise that attracts prospects. You get a specific headline or call-to-action change to test.",
      ],
      [
        "Inquiry and response",
        "We review the form, qualification questions and reply process. Identify the first point where a good prospect could get stuck.",
      ],
      [
        "Three priority actions",
        "We organize the findings into a one-page action plan with an owner and metric for each change. Choose one experiment for the next review.",
      ],
    ],
    faq: [
      [
        "Is this for our clients?",
        "This audit focuses on your agency’s own new-business pipeline. For delivery on a client account, ask us about a white-label pilot.",
      ],
      [
        "What should I bring?",
        "A public agency page is enough to start. For a deeper review, bring aggregate counts for inquiries, qualified prospects, bookings and attended calls over the same 30 days.",
      ],
      [
        "Do I have to buy anything?",
        "No. The audit is free. If you want help implementing the plan, we’ll scope that separately.",
      ],
    ],
    service: "Agency client acquisition audit",
    question: "Where does your pipeline slow down?",
    needs: ["Too few inquiries", "Poor-fit inquiries", "Few bookings", "Missed calls", "We can’t tell yet"],
    extra: "Main source of new clients",
    options: ["Paid search", "Paid social", "Referrals", "Outbound", "Other or mixed"],
    submit: "Send my audit request",
    next: "Bring your agency’s public landing page and any 30-day stage counts you have. We’ll agree on the one acquisition path to review. You can also coordinate by email.",
  },
  "case-study": {
    title: "Case study | How TDX compares campaigns beyond cost per lead",
    label: "Case study • Inside our calculator",
    headline: "Would you pick the",
    emphasis: "$20 lead?",
    intro:
      "See why we built the Qualified Inquiry Calculator and how a $40 lead can cost your client less per attended call. Then bring one reporting question to TDX.",
    cta: "Review my campaign metrics",
    note: "TDX product walkthrough • Illustrative campaign data",
    section: "The decision behind the calculator",
    steps: [
      [
        "The reporting problem",
        "Two campaigns can look very different at the top of the funnel. A cheaper inquiry says little about whether the person fits the brief or shows up.",
      ],
      [
        "What TDX built",
        "Our calculator compares spend, inquiries, qualified inquiries and attended calls side by side. It keeps campaign figures in the browser.",
      ],
      [
        "How to use it",
        "Compare the same market and dates, remove duplicates and let bookings mature. Review call quality and close rates before reallocating spend.",
      ],
    ],
    faq: [
      [
        "Are these client results?",
        "No. This is a case study of a TDX tool. Both campaigns use illustrative numbers to demonstrate the decision. They are not performance forecasts.",
      ],
      [
        "How do we define a qualified inquiry?",
        "Agree on the service need, location, decision authority and any other essential criteria with your client before comparing campaigns.",
      ],
      [
        "What if we don’t record attendance?",
        "Start with cost per verified qualified inquiry. Add a simple attended, canceled or no-show field and have sales update it after each call.",
      ],
    ],
    service: "Agency campaign measurement review",
    question: "What do you want to compare?",
    needs: ["Lead quality by channel", "Cost per attended call", "CRM attribution", "Client reporting"],
    extra: "Deepest stage you can verify",
    options: ["Inquiry", "Qualified inquiry", "Booked call", "Attended call", "Closed sale", "Unknown"],
    submit: "Request a reporting review",
    next: "Bring two campaigns from the same period and anonymized counts of inquiries, qualified leads and attended calls. Mark missing figures as unknown.",
  },
};

export type Offer = keyof typeof offers;
export const booking = "https://calendly.com/punj-sunny/new-meeting";
