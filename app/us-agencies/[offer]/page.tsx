import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fontVariables } from "@/components/tdx/fonts";
import { offers, type Offer } from "../offers";
import AgencyFunnel from "../AgencyFunnel";
import "../funnel.css";

type Props = { params: Promise<{ offer: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(offers).map((offer) => ({ offer }));
}

async function readOffer({ params }: Props) {
  const { offer } = await params;
  if (!Object.hasOwn(offers, offer)) notFound();
  return offer as Offer;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const key = await readOffer(props);
  const { title, intro } = offers[key];
  return {
    title: title + " | Technocrats Digimate",
    description: intro,
    alternates: { canonical: "https://technocratsdigimate.com/us-agencies/" + key },
    robots: { index: false, follow: true },
    openGraph: { title, description: intro, type: "website" },
  };
}

export default async function Page(props: Props) {
  return (
    <div className={fontVariables}>
      <AgencyFunnel offer={await readOffer(props)} />
    </div>
  );
}
