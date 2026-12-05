import { redirect } from "next/navigation";

export default async function RealEstateThankyou({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const query = await searchParams;
  const name = query.name ? `&name=${encodeURIComponent(query.name)}` : "";
  redirect(`/thank-you?niche=Real+Estate${name}`);
}
