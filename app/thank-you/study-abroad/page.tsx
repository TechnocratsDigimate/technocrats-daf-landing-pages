import { redirect } from "next/navigation";

export default async function StudyAbroadThankyou({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const query = await searchParams;
  const name = query.name ? `&name=${encodeURIComponent(query.name)}` : "";
  redirect(`/thank-you?niche=Study+Abroad${name}`);
}
