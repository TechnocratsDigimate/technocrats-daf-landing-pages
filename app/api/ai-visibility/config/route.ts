// Public configuration only. Never expose webhook or notification destinations.
export async function GET() {
  const id = process.env.NEXT_PUBLIC_GTM_ID || "";
  return Response.json(
    { gtmId: /^GTM-[A-Z0-9]+$/.test(id) ? id : null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
