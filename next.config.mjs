import fs from "node:fs";
import path from "node:path";

// Approved STEAL-001 articles that replace an older blog URL (see content/ai-visibility-articles).
// Drafts never create a redirect, so the existing page stays live until approval.
function aiArticleRedirects() {
  const dir = path.join(process.cwd(), "content", "ai-visibility-articles");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))
    .filter((a) => a.status === "approved" && a.datePublished && a.supersedes)
    .flatMap((a) => [a.supersedes, `${a.supersedes}/`].map((source) => ({ source, destination: a.path, permanent: true })));
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    qualities: [75, 100]
  },
  async redirects() {
    return [
      // www → non-www
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.technocratsdigimate.com" }],
        destination: "https://technocratsdigimate.com/:path*",
        permanent: true,
      },
      // Old WordPress pages → current equivalents
      { source: "/real-estate.html", destination: "/real-estate-growth-audit", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/home/", destination: "/", permanent: true },
      { source: "/contact-us", destination: "/audit", permanent: true },
      { source: "/contact-us/", destination: "/audit", permanent: true },
      { source: "/testimonial", destination: "/#proof", permanent: true },
      { source: "/testimonial/", destination: "/#proof", permanent: true },
      { source: "/search-engine-optimization", destination: "/services/performance-marketing-lead-generation", permanent: true },
      { source: "/search-engine-optimization/", destination: "/services/performance-marketing-lead-generation", permanent: true },
      // Duplicate blog slugs → canonical versions
      { source: "/blog/meta-ad-lead-quality-problem-fix", destination: "/blog/meta-ad-lead-quality-problem-fix-india", permanent: true },
      { source: "/blog/meta-ad-lead-quality-problem-fix/", destination: "/blog/meta-ad-lead-quality-problem-fix-india", permanent: true },
      // Old blog URL formats → current blog
      { source: "/blog/mellstroy", destination: "/blog", permanent: true },
      { source: "/blog/mellstroy/", destination: "/blog", permanent: true },
      { source: "/blog/2025/:path*", destination: "/blog", permanent: true },
      { source: "/what-are-the-7-email-marketing-strategies", destination: "/blog", permanent: true },
      { source: "/what-are-the-7-email-marketing-strategies/", destination: "/blog", permanent: true },
      { source: "/blog/what-are-the-7-email-marketing-strategies", destination: "/blog", permanent: true },
      { source: "/blog/what-are-the-7-email-marketing-strategies/", destination: "/blog", permanent: true },
      ...aiArticleRedirects(),
    ];
  },
};

export default nextConfig;
