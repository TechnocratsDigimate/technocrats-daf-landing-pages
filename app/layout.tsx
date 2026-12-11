import type { Metadata } from "next";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { ConsentAwareTracking } from "@/components/ConsentAwareTracking";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://technocratsdigimate.com"),
  // Owner approved Search Console verification for the existing Google account.
  verification: { google: "PqizFeaVo5f4CkkaBlxYubWcFTHBDLh-pb4Mffd5mhw" },
  title: "Technocrats Digimate | Diagnostic Growth Audit",
  description:
    "Diagnostic audit funnels for real estate and study abroad businesses running paid ads without enough qualified leads.",
  icons: {
    icon: "/assets/brand/favicon.png.svg",
  },
  openGraph: {
    siteName: "Technocrats Digimate",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Technocrats Digimate — Performance Marketing & Lead Generation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@technocratsdigimate",
    images: ["/opengraph-image"],
  },
};

const orgSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://technocratsdigimate.com/#organization",
  name: "Technocrats Digimate",
  legalName: "Technocrats Digimate Pvt Ltd",
  url: "https://technocratsdigimate.com",
  logo: "https://technocratsdigimate.com/assets/brand/logo-white.svg",
  description: "India-based performance marketing agency specialising in Meta Ads, Google Ads, lead generation and conversion tracking, and operator of TDX AI Visibility: evidence-led AI search visibility assessments for US businesses and agencies.",
  telephone: "+919467744000",
  email: "info@technocratsdigimate.com",
  // Markets served remotely from India. No offices outside India are claimed.
  areaServed: ["IN", "US", "CA", "GB", "AU", "AE", "SA", "Europe", "Middle East"],
  knowsAbout: [
    "Performance marketing",
    "Meta Ads",
    "Google Ads",
    "Lead generation",
    "Conversion tracking",
    "AI search visibility",
    "Answer engine optimization",
    "Generative engine optimization",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+919467744000",
    contactType: "customer support",
    areaServed: ["IN", "US", "CA", "GB", "AU", "AE", "SA", "Europe", "Middle East"],
    availableLanguage: ["English", "Hindi"],
  },
  sameAs: [
    "https://www.instagram.com/technocratsdigimate",
    "https://www.linkedin.com/company/technocratsdigimate",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
      </head>
      <body>
        <ConsentAwareTracking />
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}
