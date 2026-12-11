import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog/posts";
import { getPublishedAiArticles, getSupersededPaths } from "@/lib/ai-visibility-articles";

const siteUrl = "https://technocratsdigimate.com";
const lastModified = new Date("2026-06-07T00:00:00.000Z");
const tdx2Modified = new Date("2026-12-11T00:00:00.000Z");

const DUPLICATE_SLUGS = new Set(["meta-ad-lead-quality-problem-fix"]);

export default function sitemap(): MetadataRoute.Sitemap {
  const superseded = getSupersededPaths();
  const aiArticles = getPublishedAiArticles().map((article) => ({
    url: `${siteUrl}${article.path}`,
    lastModified: new Date(`${article.dateModified}T00:00:00Z`),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));
  const blogPosts = getAllPosts()
    .filter((post) => !DUPLICATE_SLUGS.has(post.slug) && !superseded.has(`/blog/${post.slug}`))
    .map((post) => ({
      url: `${siteUrl}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt || post.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  return [
    { url: `${siteUrl}/`, lastModified: tdx2Modified, changeFrequency: "weekly" as const, priority: 1 },
    { url: `${siteUrl}/free-growth-audit`, changeFrequency: "monthly" as const, priority: 0.95 },
    { url: `${siteUrl}/blog`, changeFrequency: "weekly" as const, priority: 0.9 },
    ...["/ai-visibility", "/ai-visibility-pilot.html", "/ai-visibility-self-assessment.html"].map((path) => ({
      url: `${siteUrl}${path}`, lastModified: new Date("2026-12-05T00:00:00Z"),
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
      lastModified: tdx2Modified,
      changeFrequency: "monthly" as const,
      priority: priority as number,
    })),
    { url: `${siteUrl}/courses`, lastModified, changeFrequency: "monthly" as const, priority: 0.85 },
    { url: `${siteUrl}/courses/meta-ads-quality-leads-webinar`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/courses/meta-ads-mastery-course`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/courses/performance-marketing-implementation-program`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/free-google-ai-tool`, lastModified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/resources`, lastModified, changeFrequency: "weekly" as const, priority: 0.8 },
    { url: `${siteUrl}/services/social-media-marketing`, lastModified: tdx2Modified, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${siteUrl}/real-estate-growth-audit`, lastModified, changeFrequency: "monthly" as const, priority: 0.75 },
    { url: `${siteUrl}/study-abroad-growth-audit`, lastModified, changeFrequency: "monthly" as const, priority: 0.75 },
    { url: `${siteUrl}/performance-marketing-survival-kit`, lastModified, changeFrequency: "monthly" as const, priority: 0.7 },
    ...blogPosts,
    { url: `${siteUrl}/privacy-policy`, lastModified, changeFrequency: "yearly" as const, priority: 0.3 },
  ];
}
