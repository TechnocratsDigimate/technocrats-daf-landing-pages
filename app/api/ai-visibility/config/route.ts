// Public configuration only. Never expose webhook or notification destinations.
export async function GET() {
  const id = process.env.NEXT_PUBLIC_GTM_ID || "";
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID || "";
  // Verified existing .com web stream; not a newly created destination.
  const ga4 = process.env.NEXT_PUBLIC_GA4_ID || "G-BJE9N4D6Q2";
  return Response.json(
    { gtmId: /^GTM-[A-Z0-9]+$/.test(id) ? id : null,
      metaPixelId: /^\d{5,20}$/.test(pixel) ? pixel : null,
      ga4Id: /^G-[A-Z0-9]+$/.test(ga4) ? ga4 : null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
