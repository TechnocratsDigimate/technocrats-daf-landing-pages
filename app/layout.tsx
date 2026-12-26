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
  legalName: "Technocrats Digimate Private Limited",
  founder: { "@id": "https://gautampunj.com/#gautam-punj" },
  url: "https://technocratsdigimate.com",
  logo: "https://technocratsdigimate.com/assets/brand/logo-white.svg",
  description: "Global performance marketing and AI automation agency specialising in Meta Ads, Google Ads, lead generation and conversion tracking, and operator of TDX AI Visibility: evidence-led AI search visibility assessments for US businesses and agencies.",
  telephone: "+919467744000",
  email: "info@technocratsdigimate.com",
  // Markets served remotely. No offices outside the registered office are claimed.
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
  identifier: { "@type": "PropertyValue", propertyID: "CIN", value: "U73100HR2024PTC120278" },
  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: "+919467744000",
      contactType: "customer support",
      areaServed: ["IN", "US", "CA", "GB", "AU", "AE", "SA", "Europe", "Middle East"],
      availableLanguage: ["English", "Hindi"],
    },
    {
      "@type": "ContactPoint",
      telephone: "+18633029228",
      contactType: "sales",
      areaServed: ["US", "CA"],
      availableLanguage: ["English"],
    },
  ],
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
