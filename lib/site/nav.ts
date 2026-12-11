export type NavLink = { label: string; href: string; note?: string; status?: "Pilot" | "In development" };
export type NavGroup = { label: string; href?: string; columns?: { title: string; links: NavLink[] }[] };

export const BOOK_HREF = "/contact?journey=business#start";

export const NAV: NavGroup[] = [
  {
    label: "Solutions",
    columns: [
      {
        title: "TDX Growth",
        links: [
          { label: "Performance marketing", href: "/services/performance-marketing-lead-generation", note: "Meta, Google, lead generation" },
          { label: "Conversion funnels", href: "/services/conversion-funnels", note: "Landing pages, tracking, CRM" },
          { label: "Social media marketing", href: "/services/social-media-marketing", note: "Content and paid social" },
        ],
      },
      {
        title: "TDX Creative",
        links: [
          { label: "Creative studio", href: "/services/creative-studio", note: "Ad creative and brand content" },
          { label: "AI video production", href: "/services/ai-video-production", note: "Ads, explainers, product stories" },
        ],
      },
    ],
  },
  {
    label: "AI & Technology",
    columns: [
      {
        title: "TDX Intelligence",
        links: [
          { label: "AI search visibility", href: "/ai-visibility", note: "Be found in ChatGPT, Gemini, Perplexity" },
          { label: "AI agents", href: "/services/ai-agents", note: "Assistants for sales and support", status: "Pilot" },
          { label: "Business automation", href: "/services/business-automation", note: "Marketing, sales, operations", status: "Pilot" },
        ],
      },
      {
        title: "Products",
        links: [
          { label: "All products", href: "/products", note: "What is live, in pilot, in development" },
          { label: "Free AI visibility snapshot", href: "/ai-visibility-pilot.html", note: "One site, five prompts" },
        ],
      },
    ],
  },
  { label: "Our Work", href: "/work" },
  { label: "Agency Partners", href: "/agency-partners" },
  {
    label: "Resources",
    columns: [
      {
        title: "Learn",
        links: [
          { label: "Learning hub", href: "/blog", note: "Guides on ads, tracking and AI" },
          { label: "Free resources", href: "/resources", note: "Checklists and field guides" },
          { label: "TDX Academy", href: "/courses", note: "Courses and live workshops" },
        ],
      },
    ],
  },
  { label: "Company", href: "/about" },
  { label: "Contact", href: "/contact" },
];
