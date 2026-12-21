import type { MetadataRoute } from "next";
import { getCanonicalBlogPosts } from "@/lib/blog/posts";
import { getPublishedAiArticles } from "@/lib/ai-visibility-articles";

const siteUrl = "https://technocratsdigimate.com";
const lastModified = new Date("2026-06-07T00:00:00.000Z");
const decemberReview = new Date("2026-12-19T00:00:00.000Z");
const tdx2Modified = new Date("2026-12-11T00:00:00.000Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const aiArticles = getPublishedAiArticles().map((article) => ({
    url: `${siteUrl}${article.path}`,
    lastModified: new Date(`${article.dateModified}T00:00:00Z`),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));
  const blogPosts = getCanonicalBlogPosts()
    .map((post) => ({
      url: `${siteUrl}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt || post.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  return [
    { url: `${siteUrl}/`, lastModified: tdx2Modified, changeFrequency: "weekly" as const, priority: 1 },
    { url: `${siteUrl}/free-growth-audit`, lastModified: decemberReview, changeFrequency: "monthly" as const, priority: 0.95 },
    { url: `${siteUrl}/scale`, lastModified: new Date("2026-12-21T00:00:00Z"), changeFrequency: "monthly" as const, priority: 0.85 },
    { url: `${siteUrl}/qualified-inquiry-calculator`, lastModified: decemberReview, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/blog`, lastModified: decemberReview, changeFrequency: "weekly" as const, priority: 0.9 },
    ...["/ai-visibility", "/ai-visibility-pilot.html", "/ai-visibility-self-assessment.html"].map((path) => ({
      url: `${siteUrl}${path}`, lastModified: path === "/ai-visibility-pilot.html" ? decemberReview : new Date("2026-12-05T00:00:00Z"),
      changeFrequency: "monthly" as const, priority: 0.85,
    })),
    ...aiArticles,
    ...[
      ["/services/performance-marketing-lead-generation", 0.9],
      ["/agency-partners", 0.9],
      ["/contact", 0.85],
      ["/services/conversion-funnels", 0.85],
      ["/services/ai-agents", 0.8],
      ["/services/business-automation", 0.8],
      ["/services/creative-studio", 0.8],
      ["/services/ai-video-production", 0.8],
      ["/products", 0.8],
      ["/work", 0.75],
      ["/about", 0.75],
    ].map(([path, priority]) => ({
      url: `${siteUrl}${path}`,
      lastModified: path === "/products" ? decemberReview : tdx2Modified,
      changeFrequency: "monthly" as const,
      priority: priority as number,
    })),
    { url: `${siteUrl}/courses`, lastModified, changeFrequency: "monthly" as const, priority: 0.85 },
    { url: `${siteUrl}/courses/meta-ads-quality-leads-webinar`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/courses/meta-ads-mastery-course`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/courses/performance-marketing-implementation-program`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/free-google-ai-tool`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/resources`, lastModified: decemberReview, changeFrequency: "weekly" as const, priority: 0.8 },
    { url: `${siteUrl}/services/social-media-marketing`, lastModified: tdx2Modified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/real-estate-growth-audit`, lastModified, changeFrequency: "monthly" as const, priority: 0.75 },
    { url: `${siteUrl}/study-abroad-growth-audit`, lastModified, changeFrequency: "monthly" as const, priority: 0.75 },
    { url: `${siteUrl}/performance-marketing-survival-kit`, lastModified, changeFrequency: "monthly" as const, priority: 0.7 },
    ...blogPosts,
    { url: `${siteUrl}/privacy-policy`, lastModified, changeFrequency: "yearly" as const, priority: 0.3 },
  ];
}
